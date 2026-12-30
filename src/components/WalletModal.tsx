"use client";

import React, { useEffect, useState } from "react";
import { ArrowUpRight, ExternalLink, Smartphone, Wallet, X } from "lucide-react";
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
  const [deepLinks, setDeepLinks] = useState<{
    phantom: string;
    solflare: string;
  }>({
    phantom: "https://phantom.app/",
    solflare: "https://solflare.com/",
  });

  useEffect(() => {
    if (!open) return;
    setWallets(detectInstalledWallets());
    if (typeof window !== "undefined") {
      const currentUrl = window.location.href;
      const currentOrigin = window.location.origin;
      setDeepLinks({
        phantom: `https://phantom.app/ul/browse/${encodeURIComponent(
          currentUrl
        )}?ref=${encodeURIComponent(currentOrigin)}`,
        solflare: `https://solflare.com/ul/v1/browse/${encodeURIComponent(
          currentUrl
        )}?ref=${encodeURIComponent(currentOrigin)}`,
      });
    }
  }, [open]);

  if (!open) return null;

  const detected = wallets.filter((w) => w.installed);
  const notDetected = wallets.filter((w) => !w.installed);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-sheet w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl border border-hairline bg-surface p-5 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">Connect wallet</h2>
            <p className="text-xs text-stone mt-0.5">
              Solana Devnet · Phantom, Solflare or Backpack
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-stone hover:bg-surfaceHover hover:text-ink transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Detected injected wallets */}
        {detected.length > 0 && (
          <div className="space-y-2">
            {detected.map((w) => (
              <button
                key={w.id}
                type="button"
                disabled={connecting}
                onClick={() => onConnect(w.id)}
                className="flex w-full items-center justify-between rounded-xl border border-vermilion/40 bg-vermilion/10 px-4 py-3 text-left hover:bg-vermilion/15 disabled:opacity-50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-vermilion/20 text-vermilion">
                    <Wallet className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-ink">{w.name}</p>
                    <p className="text-[11px] text-emerald">Detected</p>
                  </div>
                </div>
                <span className="rounded-lg bg-vermilion px-3 py-1.5 text-xs font-semibold text-white">
                  {connecting ? "Connecting…" : "Connect"}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Mobile wallet browser deep links when no wallet is injected */}
        {detected.length === 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-stone uppercase tracking-wider">
              <Smartphone className="h-3.5 w-3.5 text-vermilion" />
              Open in wallet app
            </div>
            <a
              href={deepLinks.phantom}
              className="flex w-full items-center justify-between rounded-xl border border-hairline bg-rail px-4 py-3 text-sm font-medium text-ink hover:border-vermilion/50 hover:bg-surfaceHover transition-colors"
            >
              <span>Open in Phantom</span>
              <ExternalLink className="h-4 w-4 text-vermilion" />
            </a>
            <a
              href={deepLinks.solflare}
              className="flex w-full items-center justify-between rounded-xl border border-hairline bg-rail px-4 py-3 text-sm font-medium text-ink hover:border-vermilion/50 hover:bg-surfaceHover transition-colors"
            >
              <span>Open in Solflare</span>
              <ExternalLink className="h-4 w-4 text-vermilion" />
            </a>
          </div>
        )}

        {/* Other wallets (install links) */}
        {notDetected.length > 0 && (
          <div className="divide-y divide-hairline border-t border-hairline pt-2">
            {notDetected.map((w) => (
              <div
                key={w.id}
                className="flex items-center justify-between py-2.5"
              >
                <span className="text-xs text-stone">{w.name}</span>
                <a
                  href={w.installUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-stone hover:text-ink transition-colors"
                >
                  Install
                  <ArrowUpRight className="h-3 w-3" />
                </a>
              </div>
            ))}
          </div>
        )}

        {error && (
          <p className="rounded-lg border border-vermilion/40 bg-vermilion/10 px-3 py-2 text-xs text-ink">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between border-t border-hairline pt-3 text-xs text-stone">
          <span>Switch your wallet to Devnet</span>
          <a
            href="https://faucet.solana.com"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-0.5 font-medium text-vermilion hover:underline"
          >
            Free Devnet SOL
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>
      </div>
    </div>
  );
}
