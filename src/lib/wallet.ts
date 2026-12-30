"use client";

import { Transaction } from "@solana/web3.js";

export type WalletProviderId = "phantom" | "solflare" | "backpack";

export interface SolanaWalletProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  isBackpack?: boolean;
  publicKey?: { toBase58(): string } | null;
  connect: () => Promise<unknown>;
  disconnect?: () => Promise<void>;
  signTransaction?: (tx: Transaction) => Promise<Transaction>;
  signAndSendTransaction?: (
    tx: Transaction
  ) => Promise<{ signature: string } | string>;
}

declare global {
  interface Window {
    phantom?: { solana?: SolanaWalletProvider };
    solflare?: SolanaWalletProvider;
    backpack?: SolanaWalletProvider;
    solana?: SolanaWalletProvider;
  }
}

export function getWalletProvider(
  id: WalletProviderId
): SolanaWalletProvider | null {
  if (typeof window === "undefined") return null;
  if (id === "phantom") {
    if (window.phantom?.solana?.isPhantom) return window.phantom.solana;
    if (window.solana?.isPhantom) return window.solana;
    return null;
  }
  if (id === "solflare") {
    if (window.solflare?.isSolflare) return window.solflare;
    if (window.solana?.isSolflare) return window.solana;
    return null;
  }
  if (id === "backpack") {
    if (window.backpack) return window.backpack;
    return null;
  }
  return null;
}

export function detectInstalledWallets(): {
  id: WalletProviderId;
  name: string;
  installed: boolean;
  installUrl: string;
}[] {
  return [
    {
      id: "phantom",
      name: "Phantom",
      installed: Boolean(getWalletProvider("phantom")),
      installUrl: "https://phantom.app/",
    },
    {
      id: "solflare",
      name: "Solflare",
      installed: Boolean(getWalletProvider("solflare")),
      installUrl: "https://solflare.com/",
    },
    {
      id: "backpack",
      name: "Backpack",
      installed: Boolean(getWalletProvider("backpack")),
      installUrl: "https://backpack.app/",
    },
  ];
}

export function shortAddress(addr: string): string {
  if (!addr || addr.length < 10) return addr;
  return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
}

export async function signAndBroadcastBase64Tx(
  provider: SolanaWalletProvider,
  base64Tx: string,
  blockhash?: string,
  lastValidBlockHeight?: number
): Promise<string> {
  const bytes = Uint8Array.from(atob(base64Tx), (c) => c.charCodeAt(0));
  const tx = Transaction.from(bytes);

  // Prefer signTransaction + our /api/devnet/send relay so we always target Solana Devnet
  // regardless of browser RPC CORS issues.
  if (provider.signTransaction) {
    const signed = await provider.signTransaction(tx);
    const signedBytes = signed.serialize();
    let binary = "";
    for (let i = 0; i < signedBytes.length; i++) {
      binary += String.fromCharCode(signedBytes[i]);
    }
    const signedBase64 = btoa(binary);
    const res = await fetch("/api/devnet/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        signedTransaction: signedBase64,
        blockhash,
        lastValidBlockHeight,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Devnet broadcast failed");
    }
    return data.signature as string;
  }

  if (provider.signAndSendTransaction) {
    const out = await provider.signAndSendTransaction(tx);
    return typeof out === "string" ? out : out.signature;
  }

  throw new Error("Connected wallet does not support transaction signing.");
}
