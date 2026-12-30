import { NextRequest, NextResponse } from "next/server";
import { Connection } from "@solana/web3.js";
import { DEVNET_RPC_URL } from "@/lib/devnet-config";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { signedTransaction, blockhash, lastValidBlockHeight } =
      (await req.json()) as {
        signedTransaction: string;
        blockhash?: string;
        lastValidBlockHeight?: number;
      };

    if (!signedTransaction) {
      return NextResponse.json(
        { error: "Missing signedTransaction" },
        { status: 400 }
      );
    }

    const connection = new Connection(DEVNET_RPC_URL, "confirmed");
    const raw = Buffer.from(signedTransaction, "base64");
    const signature = await connection.sendRawTransaction(raw, {
      skipPreflight: false,
      preflightCommitment: "confirmed",
      maxRetries: 3,
    });

    if (blockhash && lastValidBlockHeight) {
      await connection.confirmTransaction(
        { signature, blockhash, lastValidBlockHeight },
        "confirmed"
      );
    } else {
      await connection.confirmTransaction(signature, "confirmed");
    }

    return NextResponse.json({ signature });
  } catch (err) {
    console.error("POST /api/devnet/send error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to broadcast devnet transaction",
      },
      { status: 500 }
    );
  }
}
