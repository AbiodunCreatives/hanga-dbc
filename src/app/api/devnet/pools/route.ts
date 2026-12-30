import { NextRequest, NextResponse } from "next/server";
import { Connection, PublicKey, LAMPORTS_PER_SOL } from "@solana/web3.js";
import {
  getAssociatedTokenAddressSync,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import { DynamicBondingCurveClient } from "@meteora-ag/dynamic-bonding-curve-sdk";
import {
  DEVNET_RPC_URL,
  HANGA_DBC_CONFIG_KEY,
  HANGA_DBC_DEPLOYMENT,
  LiveDevnetPool,
} from "@/lib/devnet-config";

export const dynamic = "force-dynamic";

const METAPLEX_METADATA_PROGRAM_ID = new PublicKey(
  "metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s"
);

function parseMetaplexMetadata(data: Buffer): {
  name: string;
  symbol: string;
  uri: string;
} | null {
  try {
    // Layout: 1 key + 32 updateAuthority + 32 mint = 65 bytes
    let offset = 65;
    const readBorshString = () => {
      const len = data.readUInt32LE(offset);
      offset += 4;
      const str = data
        .subarray(offset, offset + len)
        .toString("utf8")
        .replace(/\0/g, "")
        .trim();
      offset += len;
      return str;
    };
    const name = readBorshString();
    const symbol = readBorshString();
    const uri = readBorshString();
    return { name, symbol, uri };
  } catch {
    return null;
  }
}

function getMetadataPda(mint: PublicKey): PublicKey {
  const [pda] = PublicKey.findProgramAddressSync(
    [
      Buffer.from("metadata"),
      METAPLEX_METADATA_PROGRAM_ID.toBuffer(),
      mint.toBuffer(),
    ],
    METAPLEX_METADATA_PROGRAM_ID
  );
  return pda;
}

function computeSpotPriceSol(sqrtPriceStr: string): number {
  const sp = Number(sqrtPriceStr) / 2 ** 64;
  return sp * sp * 10 ** (6 - 9);
}

const KNOWN_ART_BY_SYMBOL: Record<
  string,
  { image: string; artist: string; origin: string; description: string }
> = {
  DUSK: {
    image: "/art/the-orange-door.jpg",
    artist: "Hanga Studio",
    origin: "Lagos, Nigeria",
    description:
      "Warm architectural study of Victoria Island silhouettes against a terracotta Harmattan sunset. Printed on 310gsm Hahnemühle cotton rag.",
  },
  INDIGO: {
    image: "/art/african-roots.jpg",
    artist: "Hanga Studio",
    origin: "Abeokuta, Nigeria",
    description:
      "Contemporary interpretation of traditional Yorùbá adire indigo resist-dye geometry on heavy archival cotton stock.",
  },
  BRONZE: {
    image: "/art/morning-brew.jpg",
    artist: "Hanga Studio",
    origin: "Benin City, Nigeria",
    description:
      "Minimalist chiaroscuro bust study inspired by royal Benin guild casting, rendered with deep warm-shadow tonal separation.",
  },
  HORIZON: {
    image: "/art/palm-climbers-at-dawn.jpg",
    artist: "Hanga Studio",
    origin: "Abuja, Nigeria",
    description:
      "Atmospheric ochre and dusty-rose horizon field study capturing early-morning Harmattan haze over the Nigerian savanna.",
  },
};

export async function GET(req: NextRequest) {
  try {
    const walletParam = req.nextUrl.searchParams.get("wallet")?.trim() || null;
    const connection = new Connection(DEVNET_RPC_URL, "confirmed");
    const client = new DynamicBondingCurveClient(connection, "confirmed");
    const configPubkey = new PublicKey(HANGA_DBC_CONFIG_KEY);

    const [poolConfig, rawPools] = await Promise.all([
      client.state.getPoolConfig(configPubkey),
      client.state.getPoolsByConfig(configPubkey),
    ]);

    const migrationQuoteThresholdSol = poolConfig
      ? Number(poolConfig.migrationQuoteThreshold.toString()) / LAMPORTS_PER_SOL
      : HANGA_DBC_DEPLOYMENT.curveParams.migrationQuoteThresholdSol;

    const editionCap = HANGA_DBC_DEPLOYMENT.curveParams.totalTokenSupply;

    const pools: LiveDevnetPool[] = await Promise.all(
      rawPools.map(async (entry) => {
        const poolAddress = entry.publicKey;
        const ps = entry.account.poolState;
        const baseMint = ps.baseMint;

        const [supplyRes, metaAccount, sigs] = await Promise.all([
          connection.getTokenSupply(baseMint).catch(() => null),
          connection.getAccountInfo(getMetadataPda(baseMint)).catch(() => null),
          connection
            .getSignaturesForAddress(poolAddress, { limit: 6 })
            .catch(() => []),
        ]);

        const parsedMeta = metaAccount?.data
          ? parseMetaplexMetadata(metaAccount.data)
          : null;

        const name = parsedMeta?.name || "Hanga Art Edition";
        const symbol = parsedMeta?.symbol || "ART";
        const uri = parsedMeta?.uri || "";

        let image = KNOWN_ART_BY_SYMBOL[symbol]?.image || "/art/the-orange-door.jpg";
        let artist = KNOWN_ART_BY_SYMBOL[symbol]?.artist || "Hanga Studio";
        let origin = KNOWN_ART_BY_SYMBOL[symbol]?.origin || "Lagos, Nigeria";
        let description =
          KNOWN_ART_BY_SYMBOL[symbol]?.description ||
          "Capped 50-edition phygital African art drop on Meteora Dynamic Bonding Curve.";

        // Extract params if uri points to our dynamic metadata endpoint
        if (uri.includes("/api/metadata?")) {
          try {
            const u = new URL(uri);
            image = u.searchParams.get("image") || image;
            const rawArtist = u.searchParams.get("artist") || artist;
            artist = /^(Tunde Adebayo|Adaeze Nwosu|Chidi Okafor|Sadiq Bello|Kemi Adeyemi|Nnamdi Eze|Zainab Musa|Amara Okafor|Chidi Nwosu|Zainab Bello|Independent Artist|Hanga Creator)$/i.test(rawArtist.trim()) ? "Hanga Studio" : rawArtist;
            origin = u.searchParams.get("origin") || origin;
            description = u.searchParams.get("description") || description;
          } catch {
            // keep defaults
          }
        }

        const currentMintSupply = supplyRes
          ? Number(supplyRes.value.uiAmountString || String(editionCap))
          : editionCap;
        const burnedCount = Math.max(0, Number((editionCap - currentMintSupply).toFixed(4)));
        const baseReserve = Number(ps.baseReserve.toString()) / 1e6;
        const circulatingSupply = Math.max(
          0,
          Number((currentMintSupply - baseReserve).toFixed(4))
        );
        const quoteReserveSol =
          Number(ps.quoteReserve.toString()) / LAMPORTS_PER_SOL;
        const progressPct = Math.min(
          100,
          migrationQuoteThresholdSol > 0
            ? (quoteReserveSol / migrationQuoteThresholdSol) * 100
            : 0
        );
        const spotPriceSol = computeSpotPriceSol(ps.sqrtPrice.toString());
        const creatorFeesSol =
          Number(ps.creatorQuoteFee.toString()) / LAMPORTS_PER_SOL;
        const partnerFeesSol =
          Number(ps.partnerQuoteFee.toString()) / LAMPORTS_PER_SOL;

        return {
          poolAddress: poolAddress.toBase58(),
          baseMint: baseMint.toBase58(),
          creator: ps.creator.toBase58(),
          name,
          symbol,
          uri,
          image,
          artist,
          origin,
          description,
          editionCap,
          currentMintSupply,
          burnedCount,
          baseReserve,
          circulatingSupply,
          quoteReserveSol,
          migrationQuoteThresholdSol,
          progressPct,
          spotPriceSol,
          creatorFeesSol,
          partnerFeesSol,
          totalTradingFeesSol: creatorFeesSol + partnerFeesSol,
          isMigrated: ps.isMigrated !== 0,
          activationTimestamp: Number(ps.activationPoint.toString()),
          recentTxs: sigs.map((s) => ({
            signature: s.signature,
            blockTime: s.blockTime ?? null,
            err: Boolean(s.err),
          })),
        };
      })
    );

    // Put featured Lagos Dusk first, then newest pools
    pools.sort((a, b) => {
      if (a.poolAddress === HANGA_DBC_DEPLOYMENT.featuredDrop.poolAddress) return -1;
      if (b.poolAddress === HANGA_DBC_DEPLOYMENT.featuredDrop.poolAddress) return 1;
      return b.activationTimestamp - a.activationTimestamp;
    });

    let walletData:
      | {
          address: string;
          solBalance: number;
          tokenBalances: Record<string, number>;
        }
      | undefined;

    if (walletParam) {
      try {
        const walletPubkey = new PublicKey(walletParam);
        const [lamports, ...tokenBals] = await Promise.all([
          connection.getBalance(walletPubkey),
          ...pools.map(async (p) => {
            const ata = getAssociatedTokenAddressSync(
              new PublicKey(p.baseMint),
              walletPubkey,
              false,
              TOKEN_PROGRAM_ID
            );
            const bal = await connection
              .getTokenAccountBalance(ata)
              .catch(() => null);
            return [
              p.baseMint,
              bal ? Number(bal.value.uiAmountString || "0") : 0,
            ] as const;
          }),
        ]);

        const tokenBalances: Record<string, number> = {};
        for (const [mint, amt] of tokenBals) {
          tokenBalances[mint] = amt;
        }
        walletData = {
          address: walletPubkey.toBase58(),
          solBalance: lamports / LAMPORTS_PER_SOL,
          tokenBalances,
        };
      } catch {
        // invalid wallet pubkey ignored
      }
    }

    return NextResponse.json(
      {
        cluster: "devnet",
        rpcUrl: DEVNET_RPC_URL,
        programId: HANGA_DBC_DEPLOYMENT.programId,
        configKey: HANGA_DBC_CONFIG_KEY,
        configTx: HANGA_DBC_DEPLOYMENT.configTx,
        curveParams: HANGA_DBC_DEPLOYMENT.curveParams,
        pools,
        wallet: walletData,
        fetchedAt: new Date().toISOString(),
      },
      {
        headers: {
          "Cache-Control": walletParam
            ? "no-store"
            : "public, s-maxage=8, stale-while-revalidate=20",
        },
      }
    );
  } catch (err) {
    console.error("GET /api/devnet/pools error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to read Solana Devnet pools",
      },
      { status: 500 }
    );
  }
}
