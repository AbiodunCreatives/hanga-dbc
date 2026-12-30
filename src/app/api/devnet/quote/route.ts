import { NextRequest, NextResponse } from "next/server";
import BN from "bn.js";
import { Connection, PublicKey, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { DynamicBondingCurveClient } from "@meteora-ag/dynamic-bonding-curve-sdk";
import { DEVNET_RPC_URL, HANGA_DBC_CONFIG_KEY } from "@/lib/devnet-config";

export const dynamic = "force-dynamic";

function sqrtPriceToSolPerToken(sqrtPrice: BN): number {
  const Q64 = Math.pow(2, 64);
  const sp = Number(sqrtPrice.toString()) / Q64;
  // Base token has 6 decimals, quote SOL has 9 decimals -> scale by 1e6 / 1e9 = 1e-3
  return sp * sp * 1e-3;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const poolAddress = searchParams.get("pool");
    const side = (searchParams.get("side") || "buy") as "buy" | "sell";
    const amount = Number(searchParams.get("amount") || "0");

    if (!poolAddress || !Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: "Missing pool or positive amount" },
        { status: 400 }
      );
    }

    const connection = new Connection(DEVNET_RPC_URL, "confirmed");
    const client = new DynamicBondingCurveClient(connection, "confirmed");
    const pool = new PublicKey(poolAddress);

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

    const swapBaseForQuote = side === "sell";
    const amountIn = swapBaseForQuote
      ? new BN(Math.floor(amount * 1e6))
      : new BN(Math.floor(amount * LAMPORTS_PER_SOL));

    if (amountIn.lte(new BN(0))) {
      return NextResponse.json({ error: "Amount too small" }, { status: 400 });
    }

    const currentPoint = new BN(Math.floor(Date.now() / 1000));
    const quote = client.pool.swapQuote({
      virtualPool,
      config: poolConfig,
      swapBaseForQuote,
      amountIn,
      slippageBps: 300,
      hasReferral: false,
      currentPoint,
    });

    const estimatedOut = swapBaseForQuote
      ? Number(quote.outputAmount.toString()) / LAMPORTS_PER_SOL
      : Number(quote.outputAmount.toString()) / 1e6;

    const minimumOut = swapBaseForQuote
      ? Number(quote.minimumAmountOut.toString()) / LAMPORTS_PER_SOL
      : Number(quote.minimumAmountOut.toString()) / 1e6;

    const spotPriceBefore = sqrtPriceToSolPerToken(virtualPool.poolState.sqrtPrice);
    const spotPriceAfter = sqrtPriceToSolPerToken(quote.nextSqrtPrice);
    const priceImpactPct =
      spotPriceBefore > 0
        ? Math.min(
            99,
            Math.abs((spotPriceAfter - spotPriceBefore) / spotPriceBefore) * 100
          )
        : 0;

    // Fee calculation: total fee = tradingFee + protocolFee in quote units (lamports)
    const totalFeeLamports =
      Number(quote.tradingFee?.toString() || "0") +
      Number(quote.protocolFee?.toString() || "0");
    const quoteVolumeLamports = swapBaseForQuote
      ? Number(quote.outputAmount.toString()) + totalFeeLamports
      : Number(amountIn.toString());
    const feePct =
      quoteVolumeLamports > 0
        ? (totalFeeLamports / quoteVolumeLamports) * 100
        : 3.0;

    const activationSec = Number(virtualPool.poolState.activationPoint?.toString() || "0");
    const nowSec = Math.floor(Date.now() / 1000);
    const antiSniperRemainingSec = Math.max(0, activationSec + 15 * 60 - nowSec);

    return NextResponse.json({
      side,
      amountIn: amount,
      estimatedOut,
      minimumOut,
      spotPriceBefore,
      spotPriceAfter,
      priceImpactPct: Number(priceImpactPct.toFixed(2)),
      feePct: Number(Math.max(0, Math.min(20, feePct)).toFixed(2)),
      isAntiSniperActive: antiSniperRemainingSec > 0 || feePct > 3.2,
      antiSniperRemainingSec,
      slippagePct: 3,
    });
  } catch (err) {
    console.error("GET /api/devnet/quote error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to compute devnet quote",
      },
      { status: 500 }
    );
  }
}
