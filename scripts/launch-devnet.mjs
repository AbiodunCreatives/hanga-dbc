import fs from "node:fs";
import path from "node:path";
import BN from "bn.js";
import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  sendAndConfirmTransaction,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import {
  getAssociatedTokenAddressSync,
  createBurnInstruction,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import { DynamicBondingCurveClient } from "@meteora-ag/dynamic-bonding-curve-sdk";

const RPC_URL = process.env.RPC_URL || "https://api.devnet.solana.com";
const KEYPAIR_PATH =
  process.env.KEYPAIR_PATH || "/workspace/hanga-dbc-devnet-keys/deployer.json";
const OUT_PATH =
  process.env.OUT_PATH ||
  "/workspace/hanga-dbc/src/lib/devnet-deployment.json";

const EXISTING_CONFIG_KEY = "5EjdnaAcKuDWeA2nvx1LSV4SKorvPpTaMJ2zwiuoB3TY";
const EXISTING_CONFIG_TX =
  "4PN46bgRvVwX2ZjpyeTB3AriihNd6BsoqJwCvqhReCxi2eSFpr8dk8uzzvArTRzNDARkGbtmjWS1x3ZUWoRPr4MD";

function loadKeypair(filePath) {
  const secret = JSON.parse(fs.readFileSync(filePath, "utf8"));
  return Keypair.fromSecretKey(Uint8Array.from(secret));
}

async function main() {
  const connection = new Connection(RPC_URL, "confirmed");
  const deployer = loadKeypair(KEYPAIR_PATH);
  const client = new DynamicBondingCurveClient(connection, "confirmed");
  const configPubkey = new PublicKey(EXISTING_CONFIG_KEY);

  const startBalance = await connection.getBalance(deployer.publicKey);
  console.log("Deployer:", deployer.publicKey.toBase58());
  console.log("Balance before pool:", (startBalance / LAMPORTS_PER_SOL).toFixed(6), "SOL");

  const poolConfig = await client.state.getPoolConfig(configPubkey);
  if (!poolConfig) {
    throw new Error("Config account not found on devnet!");
  }
  console.log(
    "Verified config on devnet. migrationQuoteThreshold:",
    poolConfig.migrationQuoteThreshold.toString()
  );

  // 2. Create First Art Drop Pool: Lagos Dusk ($DUSK)
  const baseMintKeypair = Keypair.generate();
  const createPoolTx = await client.creator.createPool({
    name: "Lagos Dusk",
    symbol: "DUSK",
    uri: "https://hanga-dbc.vercel.app/metadata/dusk.json",
    payer: deployer.publicKey,
    poolCreator: deployer.publicKey,
    config: configPubkey,
    baseMint: baseMintKeypair.publicKey,
  });

  const poolSig = await sendAndConfirmTransaction(
    connection,
    createPoolTx,
    [deployer, baseMintKeypair],
    { commitment: "confirmed" }
  );
  console.log("Base mint created:", baseMintKeypair.publicKey.toBase58());
  console.log("Pool create tx:", poolSig);

  // Fetch pool address via SDK state
  let poolAccount = null;
  for (let i = 0; i < 8; i++) {
    poolAccount = await client.state.getPoolByBaseMint(baseMintKeypair.publicKey);
    if (poolAccount) break;
    await new Promise((r) => setTimeout(r, 1500));
  }
  if (!poolAccount) {
    throw new Error("Failed to fetch created pool by baseMint");
  }
  const poolAddress = poolAccount.publicKey;
  console.log("Pool address:", poolAddress.toBase58());

  const balAfterPool = await connection.getBalance(deployer.publicKey);
  console.log("Balance after pool:", (balAfterPool / LAMPORTS_PER_SOL).toFixed(6), "SOL");

  // 3. Execute real devnet BUY on the DBC curve (use safe amount leaving ~0.015 SOL for rent/fees)
  const safeBuySol = Math.min(0.045, Math.max(0.01, (balAfterPool / LAMPORTS_PER_SOL) - 0.015));
  const buyLamports = new BN(Math.floor(safeBuySol * LAMPORTS_PER_SOL));
  console.log("Buying with", safeBuySol.toFixed(4), "SOL...");

  const swapTx = await client.pool.swap({
    owner: deployer.publicKey,
    pool: poolAddress,
    amountIn: buyLamports,
    minimumAmountOut: new BN(1),
    swapBaseForQuote: false, // SOL -> DUSK
    referralTokenAccount: null,
  });

  const buySig = await sendAndConfirmTransaction(
    connection,
    swapTx,
    [deployer],
    { commitment: "confirmed" }
  );
  console.log("Buy tx:", buySig);

  // Check token balance after buy
  const ata = getAssociatedTokenAddressSync(
    baseMintKeypair.publicKey,
    deployer.publicKey,
    false,
    TOKEN_PROGRAM_ID
  );
  const tokenBal = await connection.getTokenAccountBalance(ata, "confirmed");
  console.log("DUSK balance after buy:", tokenBal.value.uiAmountString);

  // 4. Execute real devnet BURN of 1.0 DUSK (or half if < 1.0) to prove burn-to-redeem on-chain
  const rawBal = BigInt(tokenBal.value.amount);
  const burnRaw = rawBal >= 1_000_000n ? 1_000_000n : rawBal / 2n;
  const burnUi = Number(burnRaw) / 1_000_000;

  let burnSig = null;
  if (burnRaw > 0n) {
    const burnTx = new Transaction().add(
      createBurnInstruction(
        ata,
        baseMintKeypair.publicKey,
        deployer.publicKey,
        burnRaw,
        [],
        TOKEN_PROGRAM_ID
      )
    );
    burnSig = await sendAndConfirmTransaction(
      connection,
      burnTx,
      [deployer],
      { commitment: "confirmed" }
    );
    console.log("Burn tx (" + burnUi + " DUSK):", burnSig);
  }

  const endBalance = await connection.getBalance(deployer.publicKey);
  console.log("End balance:", (endBalance / LAMPORTS_PER_SOL).toFixed(6), "SOL");

  const deployment = {
    cluster: "devnet",
    rpcUrl: RPC_URL,
    programId: client.program.programId.toBase58(),
    deployer: deployer.publicKey.toBase58(),
    configKey: EXISTING_CONFIG_KEY,
    configTx: EXISTING_CONFIG_TX,
    featuredDrop: {
      id: "lagos-dusk",
      name: "Lagos Dusk",
      symbol: "DUSK",
      uri: "https://hanga-dbc.vercel.app/metadata/dusk.json",
      baseMint: baseMintKeypair.publicKey.toBase58(),
      poolAddress: poolAddress.toBase58(),
      poolTx: poolSig,
      buyTx: buySig,
      buyAmountSol: Number(safeBuySol.toFixed(4)),
      boughtTokensUi: Number(tokenBal.value.uiAmountString || "0"),
      burnTx: burnSig,
      burnedTokensUi: burnUi,
    },
    curveParams: {
      totalTokenSupply: 50,
      decimals: 6,
      initialMarketCapSol: 1.5,
      migrationMarketCapSol: 10,
      migrationQuoteThresholdSol:
        Number(poolConfig.migrationQuoteThreshold.toString()) / LAMPORTS_PER_SOL,
      startingFeeBps: 1500,
      endingFeeBps: 300,
      feeDecayDurationSec: 900,
      creatorTradingFeePct: 80,
      migrationOption: "MET_DAMM_V2",
    },
    deployedAt: new Date().toISOString(),
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(deployment, null, 2) + "\n");
  console.log("Saved deployment to", OUT_PATH);
}

main().catch((err) => {
  console.error("LAUNCH FAILED:", err);
  process.exit(1);
});
