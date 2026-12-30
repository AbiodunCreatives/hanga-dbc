"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  Flame,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import {
  ArtDrop,
  FRAME_FINISHES,
  FrameFinish,
  TradeRecord,
  formatUsd,
  getCurrentPrice,
  getGraduationProgress,
  getRemainingPhysicalFrames,
  getTotalMinted,
} from "@/lib/dbc";
import {
  HANGA_DBC_CONFIG_KEY,
  explorerAddressUrl,
  explorerTxUrl,
} from "@/lib/devnet-config";
import { shortAddress } from "@/lib/wallet";
import { FramedArtwork } from "./FramedArtwork";
import { BondingCurveChart } from "./BondingCurveChart";

interface DropTerminalProps {
  drop: ArtDrop;
  walletAddress: string | null;
  walletSol: number;
  userHolding: number;
  activities: TradeRecord[];
  onBack: () => void;
  onOpenWalletModal: () => void;
  onRefreshDevnet: () => void;
  onLiveSwap: (params: {
    poolAddress: string;
    side: "buy" | "sell";
    amount: number;
    symbol: string;
  }) => Promise<{ ok: boolean; message: string; signature?: string }>;
  onGoToRedeem: (dropId: string) => void;
}

export function DropTerminal({
  drop,
  walletAddress,
  walletSol,
  userHolding,
  activities,
  onBack,
  onOpenWalletModal,
  onRefreshDevnet,
  onLiveSwap,
  onGoToRedeem,
}: DropTerminalProps) {
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [amountStr, setAmountStr] = useState<string>("0.04");
  const [previewFinish, setPreviewFinish] = useState<FrameFinish>(
    drop.defaultFinish
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
    signature?: string;
  } | null>(null);

  const spotPrice = getCurrentPrice(drop);
  const progress = getGraduationProgress(drop);
  const remainingPhysical = getRemainingPhysicalFrames(drop);
  const totalMinted = getTotalMinted(drop);
  const parsedAmount = Math.max(0, Number(amountStr) || 0);

  const estOutput = useMemo(() => {
    if (parsedAmount <= 0 || spotPrice <= 0) return 0;
    if (side === "buy") {
      return (parsedAmount * 0.96) / spotPrice;
    }
    return parsedAmount * spotPrice * 0.96;
  }, [parsedAmount, side, spotPrice]);

  async function handleSubmit() {
    if (!drop.isLiveDevnet || !drop.poolAddress) {
      setFeedback({
        ok: false,
        message:
          "This catalog piece is not deployed on Devnet yet. Launch it in the Launch Drop tab.",
      });
      return;
    }
    if (!walletAddress) {
      onOpenWalletModal();
      return;
    }
    if (parsedAmount <= 0) {
      setFeedback({ ok: false, message: "Enter a positive amount." });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await onLiveSwap({
        poolAddress: drop.poolAddress,
        side,
        amount: parsedAmount,
        symbol: drop.symbol,
      });
      setFeedback(res);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone hover:text-ink transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Gallery
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {drop.isLiveDevnet ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600/10 px-3 py-1 text-[11px] font-mono uppercase tracking-[0.12em] text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              Live on Solana Devnet
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-3 py-1 text-[11px] font-mono uppercase tracking-[0.12em] text-stone">
              Preview Catalog · Not Deployed
            </span>
          )}

          {drop.poolAddress && (
            <a
              href={explorerAddressUrl(drop.poolAddress)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-hairline bg-surface px-3 py-1 text-[11px] font-mono text-ink hover:border-ink/40 transition-colors"
            >
              Pool {shortAddress(drop.poolAddress)}
              <ExternalLink className="h-3 w-3 text-stone" />
            </a>
          )}
          {drop.baseMint && (
            <a
              href={explorerAddressUrl(drop.baseMint)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-hairline bg-surface px-3 py-1 text-[11px] font-mono text-ink hover:border-ink/40 transition-colors"
            >
              Mint {shortAddress(drop.baseMint)}
              <ExternalLink className="h-3 w-3 text-stone" />
            </a>
          )}
          <button
            type="button"
            onClick={onRefreshDevnet}
            title="Refresh live devnet pool state"
            className="inline-flex items-center gap-1 rounded-full border border-hairline bg-surface px-2.5 py-1 text-[11px] font-mono text-stone hover:text-ink transition-colors"
          >
            <RefreshCw className="h-3 w-3" />
            Sync
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl border border-hairline bg-surface p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-stone">
                  {"$" + drop.symbol} · {drop.artist} · {drop.origin}
                </p>
                <h1 className="font-serif text-3xl sm:text-4xl tracking-tight text-ink mt-1">
                  {drop.title}
                </h1>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-stone">
                  Live DBC Spot Price
                </p>
                <p className="font-mono text-2xl font-semibold tabular-nums text-ink">
                  {spotPrice.toFixed(4)} SOL
                </p>
                <p className="text-xs font-mono text-stone tabular-nums">
                  ≈ {formatUsd(spotPrice)}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-canvas p-6 flex flex-col items-center gap-4">
              <div className="w-full max-w-[260px]">
                <FramedArtwork
                  src={drop.image}
                  alt={drop.title}
                  finish={previewFinish}
                />
              </div>
              <div className="flex items-center gap-2">
                {(Object.keys(FRAME_FINISHES) as FrameFinish[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setPreviewFinish(f)}
                    className={
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium border transition-colors " +
                      (previewFinish === f
                        ? "border-ink bg-ink text-canvas"
                        : "border-hairline bg-surface text-stone hover:text-ink")
                    }
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-black/15"
                      style={{ backgroundColor: FRAME_FINISHES[f].swatch }}
                    />
                    {FRAME_FINISHES[f].shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-sm text-stone leading-relaxed">
              {drop.description}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-hairline">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-stone">
                  Quote Reserve
                </p>
                <p className="font-mono text-sm font-semibold tabular-nums text-ink mt-0.5">
                  {drop.reserveSol.toFixed(4)} SOL
                </p>
              </div>
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-stone">
                  DAMM v2 Progress
                </p>
                <p className="font-mono text-sm font-semibold tabular-nums text-ink mt-0.5">
                  {progress.toFixed(2)}%
                </p>
              </div>
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-stone">
                  Burned / Cap
                </p>
                <p className="font-mono text-sm font-semibold tabular-nums text-ink mt-0.5">
                  {drop.redeemedCount} / {drop.editionCap}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-stone">
                  Artist Fees (80%)
                </p>
                <p className="font-mono text-sm font-semibold tabular-nums text-ink mt-0.5">
                  {drop.creatorFeesEarnedSol.toFixed(4)} SOL
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-hairline bg-surface p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-stone">
                  Meteora Dynamic Bonding Curve
                </p>
                <h2 className="font-serif text-xl text-ink">
                  Price Discovery → DAMM v2 Graduation ({drop.graduationTargetSol.toFixed(2)} SOL)
                </h2>
              </div>
              <a
                href={explorerAddressUrl(HANGA_DBC_CONFIG_KEY)}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-mono text-vermilion hover:underline inline-flex items-center gap-0.5"
              >
                Config
                <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <BondingCurveChart
              basePriceSol={drop.basePriceSol}
              peakMultiplier={drop.peakMultiplier}
              editionCap={drop.editionCap}
              currentSupply={Math.min(drop.editionCap, Math.max(0, totalMinted))}
            />
          </div>

          {drop.isLiveDevnet && drop.recentTxs && drop.recentTxs.length > 0 && (
            <div className="rounded-2xl border border-hairline bg-surface p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-stone">
                  Recent On-Chain Devnet Transactions
                </h3>
                <span className="text-[11px] font-mono text-stone">
                  {drop.recentTxs.length} verified
                </span>
              </div>
              <div className="divide-y divide-hairline">
                {drop.recentTxs.map((tx) => (
                  <a
                    key={tx.signature}
                    href={explorerTxUrl(tx.signature)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between py-2.5 text-xs hover:text-vermilion transition-colors"
                  >
                    <span className="font-mono text-ink">
                      {shortAddress(tx.signature)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-stone">
                      {tx.err ? "Failed" : "Confirmed"}
                      <ExternalLink className="h-3 w-3" />
                    </span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
          <div className="rounded-2xl border border-hairline bg-surface p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="inline-flex rounded-full border border-hairline bg-canvas p-1">
                <button
                  type="button"
                  onClick={() => {
                    setSide("buy");
                    setAmountStr("0.04");
                    setFeedback(null);
                  }}
                  className={
                    "rounded-full px-4 py-1.5 text-xs font-medium transition-colors " +
                    (side === "buy"
                      ? "bg-ink text-canvas"
                      : "text-stone hover:text-ink")
                  }
                >
                  Buy {"$" + drop.symbol}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSide("sell");
                    setAmountStr(
                      userHolding > 0 ? Math.min(1, userHolding).toFixed(2) : "0.5"
                    );
                    setFeedback(null);
                  }}
                  className={
                    "rounded-full px-4 py-1.5 text-xs font-medium transition-colors " +
                    (side === "sell"
                      ? "bg-ink text-canvas"
                      : "text-stone hover:text-ink")
                  }
                >
                  Sell {"$" + drop.symbol}
                </button>
              </div>

              <span className="text-[11px] font-mono text-stone">
                Devnet DBC
              </span>
            </div>

            <div className="rounded-xl bg-canvas px-4 py-3 flex items-center justify-between text-xs">
              <span className="text-stone">
                {side === "buy" ? "Your Devnet SOL" : "Your $" + drop.symbol}
              </span>
              <span className="font-mono font-medium tabular-nums text-ink">
                {walletAddress
                  ? side === "buy"
                    ? walletSol.toFixed(4) + " SOL"
                    : userHolding.toFixed(4) + " " + drop.symbol
                  : "Wallet not connected"}
              </span>
            </div>

            <div className="space-y-2">
              <label className="block text-[11px] font-mono uppercase tracking-[0.12em] text-stone">
                {side === "buy"
                  ? "Pay Amount (Devnet SOL)"
                  : "Sell Amount ($" + drop.symbol + ")"}
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step={side === "buy" ? "0.01" : "0.1"}
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  className="w-full rounded-xl border border-hairline bg-canvas px-4 py-3 pr-16 font-mono text-lg tabular-nums text-ink focus:border-ink focus:outline-none"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 font-mono text-xs font-medium text-stone">
                  {side === "buy" ? "SOL" : drop.symbol}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {(side === "buy"
                  ? ["0.02", "0.04", "0.08", "0.15"]
                  : ["0.25", "0.5", "1.0"]
                ).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmountStr(preset)}
                    className="flex-1 rounded-lg border border-hairline bg-canvas py-1.5 text-[11px] font-mono text-stone hover:border-ink hover:text-ink transition-colors"
                  >
                    {preset} {side === "buy" ? "SOL" : drop.symbol}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-hairline bg-canvas/50 p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-stone">Estimated Receive</span>
                <span className="font-mono font-semibold tabular-nums text-ink">
                  ~{estOutput.toFixed(4)} {side === "buy" ? drop.symbol : "SOL"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone">Artist Fee Split</span>
                <span className="font-mono text-ink">80% Creator / 20% Hanga</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone">Anti-Sniper Fee Decay</span>
                <span className="font-mono text-ink">15% → 3% (15 min)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone">Slippage Protection</span>
                <span className="font-mono text-ink">3.0% (DBC SDK Quote)</span>
              </div>
            </div>

            {!walletAddress ? (
              <button
                type="button"
                onClick={onOpenWalletModal}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-3.5 text-sm font-medium text-canvas hover:bg-ink/90 transition-colors"
              >
                <Wallet className="h-4 w-4" />
                Connect Devnet Wallet to Trade
              </button>
            ) : (
              <button
                type="button"
                disabled={busy || !drop.isLiveDevnet}
                onClick={handleSubmit}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-vermilion px-5 py-3.5 text-sm font-medium text-white hover:bg-vermilion/90 disabled:opacity-50 transition-colors"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {busy
                  ? "Signing & Confirming on Devnet…"
                  : side === "buy"
                    ? "Buy $" + drop.symbol + " on Devnet"
                    : "Sell $" + drop.symbol + " on Devnet"}
              </button>
            )}

            {feedback && (
              <div
                className={
                  "rounded-xl border px-4 py-3 text-xs space-y-1.5 " +
                  (feedback.ok
                    ? "border-emerald-600/30 bg-emerald-600/5 text-emerald-800"
                    : "border-vermilion/30 bg-vermilion/5 text-vermilion")
                }
              >
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{feedback.message}</span>
                </div>
                {feedback.signature && (
                  <a
                    href={explorerTxUrl(feedback.signature)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono underline underline-offset-2"
                  >
                    View on Solana Explorer (Devnet)
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}

            <div className="flex items-center gap-2 text-[11px] text-stone pt-1">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
              <span>
                Real Meteora DBC swap on Solana Devnet. Zero mainnet funds used.
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-hairline bg-surface p-5 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-vermilion">
                Burn 1 {"$" + drop.symbol} → Framed Print
              </p>
              <p className="text-xs text-stone">
                {remainingPhysical} physical editions remaining · 3-day Hanga fulfillment.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onGoToRedeem(drop.id)}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-ink px-4 py-2 text-xs font-medium text-ink hover:bg-ink hover:text-canvas transition-colors"
            >
              <Flame className="h-3.5 w-3.5" />
              Redeem
            </button>
          </div>
        </div>
      </div>

      {activities.length < 0 && null}
    </div>
  );
}
