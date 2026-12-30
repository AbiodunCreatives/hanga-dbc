import { NextRequest, NextResponse } from "next/server";
import BN from "bn.js";
import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import {
  getAssociatedTokenAddressSync,
  createBurnInstruction,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import { DynamicBondingCurveClient } from "@meteora-ag/dynamic-bonding-curve-sdk";
import { DEVNET_RPC_URL, HANGA_DBC_CONFIG_KEY } from "@/lib/devnet-config";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action } = body as { action?: string };

    const connection = new Connection(DEVNET_RPC_URL, "confirmed");
    const client = new DynamicBondingCurveClient(connection, "confirmed");

    if (action === "swap") {
      const { wallet, poolAddress, side, amount } = body as {
        wallet: string;
        poolAddress: string;
        side: "buy" | "sell";
        amount: number; // SOL for buy, tokens for sell
      };

      if (!wallet || !poolAddress || !amount || amount <= 0) {
        return NextResponse.json(
          { error: "Missing wallet, poolAddress, or positive amount" },
          { status: 400 }
        );
      }

      const owner = new PublicKey(wallet);
      const pool = new PublicKey(poolAddress);
      const swapBaseForQuote = side === "sell";
      const amountIn = swapBaseForQuote
        ? new BN(Math.floor(amount * 1e6))
        : new BN(Math.floor(amount * LAMPORTS_PER_SOL));

      if (amountIn.lte(new BN(0))) {
        return NextResponse.json(
          { error: "Amount is too small." },
          { status: 400 }
        );
      }

      const [virtualPool, poolConfig] = await Promise.all([
        client.state.getPool(pool),
        client.state.getPoolConfig(new PublicKey(HANGA_DBC_CONFIG_KEY)),
      ]);
      if (!virtualPool || !poolConfig) {
        return NextResponse.json(
          { error: "Devnet DBC pool or config not found." },
          { status: 404 }
        );
      }

      const currentPoint = new BN(Math.floor(Date.now() / 1000));
      const quote = client.pool.swapQuote({
        virtualPool,
        config: poolConfig,
        swapBaseForQuote,
        amountIn,
        slippageBps: 300, // 3% slippage buffer for devnet
        hasReferral: false,
        currentPoint,
      });

      const tx = await client.pool.swap({
        owner,
        pool,
        amountIn,
        minimumAmountOut: quote.minimumAmountOut.gt(new BN(0))
          ? quote.minimumAmountOut
          : new BN(1),
        swapBaseForQuote,
        referralTokenAccount: null,
      });

      const { blockhash, lastValidBlockHeight } =
        await connection.getLatestBlockhash("confirmed");
      tx.feePayer = owner;
      tx.recentBlockhash = blockhash;

      const serialized = tx.serialize({
        requireAllSignatures: false,
        verifySignatures: false,
      });

      const estimatedOut = swapBaseForQuote
        ? Number(quote.outputAmount.toString()) / LAMPORTS_PER_SOL
        : Number(quote.outputAmount.toString()) / 1e6;

      return NextResponse.json({
        transaction: serialized.toString("base64"),
        blockhash,
        lastValidBlockHeight,
        estimatedOut,
        minimumOut: swapBaseForQuote
          ? Number(quote.minimumAmountOut.toString()) / LAMPORTS_PER_SOL
          : Number(quote.minimumAmountOut.toString()) / 1e6,
      });
    }

    if (action === "burn") {
      const { wallet, baseMint, amountTokens = 1 } = body as {
        wallet: string;
        baseMint: string;
        amountTokens?: number;
      };
      if (!wallet || !baseMint) {
        return NextResponse.json(
          { error: "Missing wallet or baseMint" },
          { status: 400 }
        );
      }
      const owner = new PublicKey(wallet);
      const mint = new PublicKey(baseMint);
      const ata = getAssociatedTokenAddressSync(
        mint,
        owner,
        false,
        TOKEN_PROGRAM_ID
      );
      const rawAmount = BigInt(Math.floor(amountTokens * 1_000_000));
      const tx = new Transaction().add(
        createBurnInstruction(
          ata,
          mint,
          owner,
          rawAmount,
          [],
          TOKEN_PROGRAM_ID
        )
      );
      const { blockhash, lastValidBlockHeight } =
        await connection.getLatestBlockhash("confirmed");
      tx.feePayer = owner;
      tx.recentBlockhash = blockhash;

      const serialized = tx.serialize({
        requireAllSignatures: false,
        verifySignatures: false,
      });

      return NextResponse.json({
        transaction: serialized.toString("base64"),
        blockhash,
        lastValidBlockHeight,
      });
    }

    if (action === "createPool") {
      const { wallet, name, symbol, artist, origin, description, image } =
        body as {
          wallet: string;
          name: string;
          symbol: string;
          artist?: string;
          origin?: string;
          description?: string;
          image?: string;
        };

      if (!wallet || !name || !symbol) {
        return NextResponse.json(
          { error: "Missing wallet, name, or symbol" },
          { status: 400 }
        );
      }

      const owner = new PublicKey(wallet);
      const configPubkey = new PublicKey(HANGA_DBC_CONFIG_KEY);
      const baseMintKeypair = Keypair.generate();

      const cleanSymbol = symbol
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, 10);
      const cleanName = name.trim().slice(0, 32);

      const metaParams = new URLSearchParams({
        name: cleanName,
        symbol: cleanSymbol,
        artist: (artist || "Independent Artist").slice(0, 48),
        origin: (origin || "Lagos, Nigeria").slice(0, 48),
        image: image || "/art/indigo-study.jpg",
        description: (
          description ||
          "Capped 50-edition phygital African art & framed print drop on Hanga DBC."
        ).slice(0, 220),
      });
      // Keep URI well under Metaplex's 200-char URI limit
      let uri = `https://hanga-dbc.vercel.app/api/metadata?${metaParams.toString()}`;
      if (uri.length > 195) {
        const shortParams = new URLSearchParams({
          name: cleanName,
          symbol: cleanSymbol,
          artist: (artist || "Hanga Artist").slice(0, 32),
          image: image || "/art/indigo-study.jpg",
        });
        uri = `https://hanga-dbc.vercel.app/api/metadata?${shortParams.toString()}`.slice(
          0,
          195
        );
      }

      const tx = await client.creator.createPool({
        name: cleanName,
        symbol: cleanSymbol,
        uri,
        payer: owner,
        poolCreator: owner,
        config: configPubkey,
        baseMint: baseMintKeypair.publicKey,
      });

      const { blockhash, lastValidBlockHeight } =
        await connection.getLatestBlockhash("confirmed");
      tx.feePayer = owner;
      tx.recentBlockhash = blockhash;
      // Partial-sign with the freshly generated baseMint keypair
      tx.partialSign(baseMintKeypair);

      const serialized = tx.serialize({
        requireAllSignatures: false,
        verifySignatures: false,
      });

      return NextResponse.json({
        transaction: serialized.toString("base64"),
        baseMint: baseMintKeypair.publicKey.toBase58(),
        uri,
        blockhash,
        lastValidBlockHeight,
      });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    console.error("POST /api/devnet/tx error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to build devnet transaction",
      },
      { status: 500 }
    );
  }
}
