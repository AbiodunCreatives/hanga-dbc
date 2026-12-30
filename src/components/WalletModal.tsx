"use client";

import React, { useEffect, useState } from "react";
import { ArrowUpRight, X } from "lucide-react";
import { WalletProviderId, detectInstalledWallets } from "@/lib/wallet";

interface WalletModalProps {
  open: boolean;
  connecting: boolean;
  error: string | null;
  onClose: () => void;
  onConnect: (id: WalletProviderId) => void;
}

export function WalletModal({
  open,
  connecting,
  error,
  onClose,
  onConnect,
}: WalletModalProps) {
  const [wallets, setWallets] = useState<
    ReturnType<typeof detectInstalledWallets>
  >([]);

  useEffect(() => {
    if (open) setWallets(detectInstalledWallets());
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Connect Devnet Wallet"
        className="w-full max-w-sm border border-hairline bg-canvas p-6 shadow-2xl space-y-5 animate-gallery"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-vermilion">
              <span className="h-1.5 w-1.5 rounded-full bg-vermilion" />
              Solana Devnet
            </div>
            <h2 className="font-serif text-2xl text-ink">Connect wallet</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wallet modal"
            className="p-1 text-stone hover:text-ink transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y divide-hairline border-y border-hairline">
          {wallets.map((w) => (
            <div
              key={w.id}
              className="flex items-center justify-between py-3.5"
            >
              <div>
                <p className="text-sm font-medium text-ink">{w.name}</p>
                <p className="text-xs text-stone">
                  {w.installed ? "Detected" : "Not installed"}
                </p>
              </div>
              {w.installed ? (
                <button
                  type="button"
                  disabled={connecting}
                  onClick={() => onConnect(w.id)}
                  className="bg-ink px-4 py-1.5 text-xs font-medium text-canvas hover:bg-ink/85 disabled:opacity-50 transition-colors"
                >
                  {connecting ? "Connecting…" : "Connect"}
                </button>
              ) : (
                <a
                  href={w.installUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-stone hover:text-ink transition-colors"
                >
                  Install
                  <ArrowUpRight className="h-3 w-3" />
                </a>
              )}
            </div>
          ))}
        </div>

        {error && <p className="text-xs text-vermilion">{error}</p>}

        <div className="flex items-center justify-between text-xs text-stone">
          <span>Switch wallet to Devnet</span>
          <a
            href="https://faucet.solana.com"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-0.5 text-vermilion hover:underline"
          >
            Free SOL
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>
      </div>
    </div>
  );
}
