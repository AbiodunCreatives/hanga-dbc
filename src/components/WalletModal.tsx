"use client";

import React, { useEffect, useState } from "react";
import { ArrowUpRight, ExternalLink, Wallet, X } from "lucide-react";
import {
  WalletProviderId,
  detectInstalledWallets,
} from "@/lib/wallet";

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
    if (open) {
      setWallets(detectInstalledWallets());
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-hairline bg-surface p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-vermilion/10 px-2.5 py-0.5 text-[11px] font-mono uppercase tracking-[0.12em] text-vermilion">
              <span className="h-1.5 w-1.5 rounded-full bg-vermilion" />
              Solana Devnet
            </div>
            <h2 className="font-serif text-2xl tracking-tight text-ink">
              Connect Devnet Wallet
            </h2>
            <p className="text-xs text-stone leading-relaxed">
              Switch your wallet network to <strong>Devnet</strong> to trade real
              Hanga DBC pools, burn tokens for physical frames, or launch new
              50-edition art drops.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wallet modal"
            className="rounded-full p-1.5 text-stone hover:bg-canvas hover:text-ink transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2">
          {wallets.map((w) => (
            <div
              key={w.id}
              className="flex items-center justify-between rounded-xl border border-hairline bg-canvas/60 px-4 py-3"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink text-canvas">
                  <Wallet className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-medium text-ink">{w.name}</p>
                  <p className="text-[11px] font-mono text-stone">
                    {w.installed ? "Detected in browser" : "Not installed"}
                  </p>
                </div>
              </div>

              {w.installed ? (
                <button
                  type="button"
                  disabled={connecting}
                  onClick={() => onConnect(w.id)}
                  className="rounded-full bg-ink px-4 py-1.5 text-xs font-medium text-canvas hover:bg-ink/90 disabled:opacity-50 transition-colors"
                >
                  {connecting ? "Connecting…" : "Connect"}
                </button>
              ) : (
                <a
                  href={w.installUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-stone hover:text-ink transition-colors"
                >
                  Install
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          ))}
        </div>

        {error && (
          <div className="rounded-xl border border-vermilion/30 bg-vermilion/5 px-3.5 py-2.5 text-xs text-vermilion">
            {error}
          </div>
        )}

        <div className="rounded-xl border border-hairline bg-canvas px-4 py-3 space-y-1.5">
          <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-stone">
            Need Free Devnet SOL?
          </p>
          <p className="text-xs text-stone leading-relaxed">
            Devnet SOL is free test money. Grab some from{" "}
            <a
              href="https://faucet.solana.com"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-ink underline decoration-hairline underline-offset-2 hover:text-vermilion"
            >
              faucet.solana.com
              <ArrowUpRight className="h-3 w-3" />
            </a>{" "}
            or{" "}
            <a
              href="https://www.devnetfaucet.org"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-ink underline decoration-hairline underline-offset-2 hover:text-vermilion"
            >
              devnetfaucet.org
              <ArrowUpRight className="h-3 w-3" />
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
