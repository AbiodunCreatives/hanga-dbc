"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  Flame,
  Loader2,
  RefreshCw,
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
  onBack,
  onOpenWalletModal,
  onRefreshDevnet,
  onLiveSwap,
  onGoToRedeem,
}: DropTerminalProps) {
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [solAmount, setSolAmount] = useState<string>("0.04");
  const [sellQty, setSellQty] = useState<string>("1");
  const [finish, setFinish] = useState<FrameFinish>(drop.defaultFinish);
  const [submitting, setSubmitting] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
    signature?: string;
  } | null>(null);

  const spotPrice = getCurrentPrice(drop);
  const progress = getGraduationProgress(drop);
  const remainingPhysical = getRemainingPhysicalFrames(drop);

  const estimatedOut = useMemo(() => {
    const val = parseFloat(side === "buy" ? solAmount : sellQty);
    if (!Number.isFinite(val) || val <= 0 || spotPrice <= 0) return 0;
    return side === "buy" ? (val * 0.97) / spotPrice : val * spotPrice * 0.97;
  }, [side, solAmount, sellQty, spotPrice]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!walletAddress) {
      onOpenWalletModal();
      return;
    }
    if (!drop.poolAddress) return;
    const amount = parseFloat(side === "buy" ? solAmount : sellQty);
    if (!Number.isFinite(amount) || amount <= 0) {
      setFeedback({ ok: false, message: "Enter a valid amount." });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    const res = await onLiveSwap({
      poolAddress: drop.poolAddress,
      side,
      amount,
      symbol: drop.symbol,
    });
    setSubmitting(false);
    setFeedback(res);
  }

  return (
    <div className="space-y-10 animate-gallery">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-stone hover:text-ink transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Gallery</span>
        </button>

        <div className="flex items-center gap-5 text-xs text-stone">
          {drop.poolAddress && (
            <a
              href={explorerAddressUrl(drop.poolAddress)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-vermilion transition-colors"
            >
              Pool {shortAddress(drop.poolAddress)}
              <ArrowUpRight className="h-3 w-3" />
            </a>
          )}
          {drop.baseMint && (
            <a
              href={explorerAddressUrl(drop.baseMint)}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1 hover:text-vermilion transition-colors"
            >
              Mint {shortAddress(drop.baseMint)}
              <ArrowUpRight className="h-3 w-3" />
            </a>
          )}
          <button
            type="button"
            onClick={onRefreshDevnet}
            className="inline-flex items-center gap-1 hover:text-ink transition-colors"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Sync</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-plinth px-6 py-10 sm:px-14 sm:py-14 flex items-center justify-center">
            <div className="w-[230px] sm:w-[300px]">
              <FramedArtwork
                src={drop.image}
                alt={drop.title}
                finish={finish}
                size="lg"
                priority
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-serif text-3xl sm:text-4xl text-ink leading-tight">
                {drop.title}
              </h1>
              <p className="text-sm text-stone mt-0.5">
                {drop.artist} · {drop.origin}
              </p>
            </div>

            <div className="flex items-center gap-2" aria-label="Frame finish">
              {(Object.keys(FRAME_FINISHES) as FrameFinish[]).map((f) => {
                const info = FRAME_FINISHES[f];
                const active = finish === f;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFinish(f)}
                    className={
                      "inline-flex items-center gap-1.5 px-2.5 py-1 text-xs border transition-colors " +
                      (active
                        ? "border-ink text-ink bg-surface"
                        : "border-transparent text-stone hover:text-ink")
                    }
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-black/15"
                      style={{ backgroundColor: info.swatch }}
                    />
                    <span>{info.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 lg:sticky lg:top-8 space-y-6">
          <div className="border-t border-ink pt-5 space-y-5">
            <div className="flex items-baseline justify-between">
              <div>
                <p className="text-xs text-stone">{"$" + drop.symbol}</p>
                <p className="text-2xl font-medium tabular-nums text-ink mt-0.5">
                  {spotPrice.toFixed(4)} SOL
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-stone">{formatUsd(spotPrice)}</p>
                <p className="text-xs text-stone tabular-nums mt-0.5">
                  {remainingPhysical}/{drop.editionCap} left
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 border border-hairline bg-surface p-0.5">
              <button
                type="button"
                onClick={() => {
                  setSide("buy");
                  setFeedback(null);
                }}
                className={
                  "py-2 text-xs font-medium transition-colors " +
                  (side === "buy"
                    ? "bg-ink text-canvas"
                    : "text-stone hover:text-ink")
                }
              >
                Buy
              </button>
              <button
                type="button"
                onClick={() => {
                  setSide("sell");
                  setFeedback(null);
                }}
                className={
                  "py-2 text-xs font-medium transition-colors " +
                  (side === "sell"
                    ? "bg-ink text-canvas"
                    : "text-stone hover:text-ink")
                }
              >
                Sell
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-stone">
                  <span>{side === "buy" ? "Amount (SOL)" : "Amount (" + drop.symbol + ")"}</span>
                  <span className="tabular-nums">
                    {walletAddress
                      ? side === "buy"
                        ? walletSol.toFixed(3) + " SOL"
                        : userHolding.toFixed(2) + " " + drop.symbol
                      : "Wallet disconnected"}
                  </span>
                </div>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={side === "buy" ? solAmount : sellQty}
                  onChange={(e) =>
                    side === "buy"
                      ? setSolAmount(e.target.value)
                      : setSellQty(e.target.value)
                  }
                  className="w-full border border-hairline bg-surface px-3.5 py-3 text-lg tabular-nums text-ink focus:border-ink focus:outline-none"
                />
                <div className="grid grid-cols-4 gap-1.5">
                  {(side === "buy"
                    ? ["0.02", "0.04", "0.08", "0.15"]
                    : ["0.5", "1", "2", "5"]
                  ).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        side === "buy" ? setSolAmount(preset) : setSellQty(preset)
                      }
                      className="border border-hairline py-1.5 text-xs tabular-nums text-stone hover:border-ink hover:text-ink transition-colors"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-stone border-t border-hairline pt-3">
                <span>Est. receive</span>
                <span className="tabular-nums text-ink font-medium">
                  {side === "buy"
                    ? "~" + estimatedOut.toFixed(3) + " " + drop.symbol
                    : "~" + estimatedOut.toFixed(4) + " SOL"}
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-ink py-3.5 text-sm font-medium text-canvas hover:bg-ink/85 disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {!walletAddress
                  ? "Connect Devnet Wallet"
                  : side === "buy"
                  ? "Buy $" + drop.symbol
                  : "Sell $" + drop.symbol}
              </button>
            </form>

            {feedback && (
              <div
                className={
                  "text-xs leading-relaxed " +
                  (feedback.ok ? "text-emerald" : "text-vermilion")
                }
              >
                <p>{feedback.message}</p>
                {feedback.signature && (
                  <a
                    href={explorerTxUrl(feedback.signature)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 underline mt-1"
                  >
                    View transaction
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}

            <div className="border-t border-hairline pt-4 flex items-center justify-between text-xs">
              <span className="text-stone">Burn 1 token → framed print</span>
              <button
                type="button"
                onClick={() => onGoToRedeem(drop.id)}
                className="inline-flex items-center gap-1 text-vermilion hover:underline font-medium"
              >
                <Flame className="h-3.5 w-3.5" />
                <span>Redeem</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-hairline pt-4">
        <button
          type="button"
          onClick={() => setDetailsOpen((o) => !o)}
          className="w-full flex items-center justify-between py-2 text-left group"
          aria-expanded={detailsOpen}
        >
          <span className="text-sm font-medium text-ink">
            Curve &amp; on-chain details
          </span>
          <span className="inline-flex items-center gap-2 text-xs text-stone group-hover:text-ink transition-colors">
            <span className="tabular-nums">{progress.toFixed(1)}% to DAMM v2</span>
            <ChevronDown
              className={
                "h-4 w-4 transition-transform duration-200 " +
                (detailsOpen ? "rotate-180" : "")
              }
            />
          </span>
        </button>

        {detailsOpen && (
          <div className="pt-6 pb-2 space-y-8 animate-gallery">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 border-b border-hairline pb-6">
              <div>
                <p className="text-xs text-stone">Reserve</p>
                <p className="text-base tabular-nums text-ink mt-1">
                  {drop.reserveSol.toFixed(4)} / {drop.graduationTargetSol} SOL
                </p>
              </div>
              <div>
                <p className="text-xs text-stone">Burned</p>
                <p className="text-base tabular-nums text-ink mt-1">
                  {drop.redeemedCount} / {drop.editionCap}
                </p>
              </div>
              <div>
                <p className="text-xs text-stone">Artist fees (80%)</p>
                <p className="text-base tabular-nums text-ink mt-1">
                  {drop.creatorFeesEarnedSol.toFixed(4)} SOL
                </p>
              </div>
              <div>
                <p className="text-xs text-stone">Anti-sniper fee</p>
                <p className="text-base tabular-nums text-ink mt-1">
                  15% → 3% (15m)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 space-y-3">
                <div className="flex items-center justify-between text-xs text-stone">
                  <span>Meteora Dynamic Bonding Curve</span>
                  <a
                    href={explorerAddressUrl(HANGA_DBC_CONFIG_KEY)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 text-vermilion hover:underline"
                  >
                    Config
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                </div>
                <BondingCurveChart
                  basePriceSol={drop.basePriceSol}
                  peakMultiplier={drop.peakMultiplier}
                  editionCap={drop.editionCap}
                  currentSupply={Math.min(drop.editionCap, drop.circulatingSupply + drop.redeemedCount)}
                  compact
                />
              </div>

              <div className="lg:col-span-5 space-y-3">
                <p className="text-xs text-stone">Recent devnet transactions</p>
                {drop.recentTxs && drop.recentTxs.length > 0 ? (
                  <div className="divide-y divide-hairline border-y border-hairline">
                    {drop.recentTxs.slice(0, 5).map((tx) => (
                      <a
                        key={tx.signature}
                        href={explorerTxUrl(tx.signature)}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between py-2.5 text-xs hover:text-vermilion transition-colors"
                      >
                        <span className="tabular-nums text-ink">
                          {shortAddress(tx.signature)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-stone">
                          Confirmed
                          <ArrowUpRight className="h-3 w-3" />
                        </span>
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-stone">No recent transactions yet.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
