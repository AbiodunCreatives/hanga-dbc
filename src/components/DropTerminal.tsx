"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Flame,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  ArtDrop,
  FRAME_FINISHES,
  FrameFinish,
  TradeRecord,
  formatUsd,
  getAntiSniperFeePct,
  getAvailableToMint,
  getCurrentPrice,
  getGraduationProgress,
  getRemainingPhysicalFrames,
  getTotalMinted,
  quoteBuy,
  quoteSell,
} from "@/lib/dbc";
import { FramedArtwork } from "./FramedArtwork";
import { BondingCurveChart } from "./BondingCurveChart";

interface DropTerminalProps {
  drop: ArtDrop;
  walletSol: number;
  userHolding: number;
  activities: TradeRecord[];
  onBack: () => void;
  onTrade: (
    dropId: string,
    side: "buy" | "sell",
    qty: number,
    antiSniperActive: boolean
  ) => { ok: boolean; message: string };
  onGoToRedeem: (dropId: string) => void;
}

export function DropTerminal({
  drop,
  walletSol,
  userHolding,
  activities,
  onBack,
  onTrade,
  onGoToRedeem,
}: DropTerminalProps) {
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [qty, setQty] = useState<number>(1);
  const [antiSniper, setAntiSniper] = useState<boolean>(false);
  const [previewFinish, setPreviewFinish] = useState<FrameFinish>(drop.defaultFinish);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const minted = getTotalMinted(drop);
  const availableToMint = getAvailableToMint(drop);
  const physicalLeft = getRemainingPhysicalFrames(drop);
  const spotPrice = getCurrentPrice(drop);
  const gradPct = getGraduationProgress(drop);

  const maxQty =
    side === "buy" ? Math.max(1, Math.min(10, availableToMint)) : Math.max(1, userHolding);
  const safeQty = Math.max(1, Math.min(qty, maxQty));

  const quote = useMemo(() => {
    return side === "buy"
      ? quoteBuy(drop, safeQty, antiSniper)
      : quoteSell(drop, safeQty, antiSniper);
  }, [drop, safeQty, side, antiSniper]);

  const previewSupply =
    side === "buy"
      ? Math.min(drop.editionCap, minted + safeQty)
      : Math.max(drop.redeemedCount, minted - safeQty);

  const canExecute =
    side === "buy"
      ? availableToMint >= safeQty && walletSol >= quote.totalSol
      : userHolding >= safeQty;

  const dropActivities = activities.filter((a) => a.dropId === drop.id);

  function handleExecute() {
    const res = onTrade(drop.id, side, safeQty, antiSniper);
    setFeedback({ ok: res.ok, text: res.message });
    if (res.ok && side === "sell" && userHolding - safeQty <= 0) {
      setSide("buy");
      setQty(1);
    }
  }

  return (
    <div className="space-y-8">
      {/* Breadcrumb bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-5">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-stone hover:text-ink transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Curated Drops
        </button>

        <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-stone">
          <span className="rounded-full border border-hairline bg-surface px-3 py-1 text-ink">
            {drop.symbol}
          </span>
          <span>Meteora DBC Pool</span>
          <span className="text-hairline">•</span>
          <span className="text-emerald font-medium">
            {drop.graduated ? "Graduated to DAMM v2" : gradPct.toFixed(1) + "% to DAMM v2"}
          </span>
        </div>
      </div>

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left Column: Framed Artwork + Provenance + Interactive DBC Curve */}
        <div className="lg:col-span-7 space-y-6">
          {/* Gallery Pedestal */}
          <div className="rounded-2xl border border-hairline bg-surface overflow-hidden shadow-card-soft">
            <div className="relative bg-[#F1EFE9] px-6 py-10 sm:px-12 sm:py-14 flex flex-col items-center justify-center">
              <div className="w-full max-w-[330px] sm:max-w-[360px]">
                <FramedArtwork
                  src={drop.image}
                  alt={drop.title}
                  finish={previewFinish}
                  size="lg"
                  className="w-full"
                />
              </div>

              {/* Frame finish preview switcher */}
              <div className="mt-8 inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface/95 backdrop-blur px-2 py-1.5 shadow-sm">
                {(Object.keys(FRAME_FINISHES) as FrameFinish[]).map((key) => {
                  const active = previewFinish === key;
                  return (
                    <button
                      key={key}
                      onClick={() => setPreviewFinish(key)}
                      className={
                        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all " +
                        (active
                          ? "bg-ink text-white"
                          : "text-stone hover:text-ink hover:bg-canvas")
                      }
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-black/15"
                        style={{ backgroundColor: FRAME_FINISHES[key].swatch }}
                      />
                      {FRAME_FINISHES[key].shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Artwork Placard */}
            <div className="p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-mono uppercase tracking-[0.14em] text-stone">
                    {drop.artist} · {drop.origin} · {drop.year}
                  </p>
                  <h1 className="mt-1.5 font-serif text-3xl sm:text-4xl tracking-[-0.015em] text-ink leading-tight">
                    {drop.title}
                  </h1>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-stone">
                    Spot Curve Price
                  </p>
                  <p className="mt-0.5 font-mono text-2xl font-medium text-ink tabular-nums">
                    {spotPrice.toFixed(3)} SOL
                  </p>
                  <p className="text-xs font-mono text-stone tabular-nums">
                    {formatUsd(spotPrice)} per edition
                  </p>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-stone">{drop.description}</p>

              {/* Provenance Specs Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-hairline">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-stone">
                    Edition Cap
                  </p>
                  <p className="mt-1 text-sm font-mono font-medium text-ink tabular-nums">
                    {drop.editionCap} Prints
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-stone">
                    Frames Remaining
                  </p>
                  <p className="mt-1 text-sm font-mono font-medium text-ink tabular-nums">
                    {physicalLeft} / {drop.editionCap}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-stone">
                    Artist Royalty
                  </p>
                  <p className="mt-1 text-sm font-mono font-medium text-emerald tabular-nums">
                    {drop.creatorFeePct.toFixed(1)}% Perpetual
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-stone">
                    Fulfillment
                  </p>
                  <p className="mt-1 text-sm font-medium text-ink">3-Day Hanga</p>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Meteora DBC Curve Card */}
          <div className="rounded-2xl border border-hairline bg-surface p-6 sm:p-8 shadow-card-soft space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-stone">
                  Meteora Dynamic Bonding Curve
                </p>
                <h2 className="mt-1 font-serif text-2xl text-ink">
                  Price Discovery & DAMM v2 Graduation
                </h2>
              </div>
              <div className="text-right">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald/10 px-3 py-1 text-xs font-mono font-medium text-emerald tabular-nums">
                  {drop.graduated
                    ? "Graduated · DAMM v2 Live"
                    : gradPct.toFixed(1) + "% Graduated"}
                </span>
              </div>
            </div>

            <BondingCurveChart
              basePriceSol={drop.basePriceSol}
              peakMultiplier={drop.peakMultiplier}
              editionCap={drop.editionCap}
              currentSupply={minted}
              previewSupply={previewSupply}
              previewMode={side}
            />

            {/* Graduation progress bar */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                <span className="text-stone">
                  Pool Reserve: <strong className="text-ink">{drop.reserveSol.toFixed(2)} SOL</strong>
                </span>
                <span className="text-stone">
                  Target: <strong className="text-ink">{drop.graduationTargetSol} SOL</strong>
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-canvas border border-hairline/70">
                <div
                  className="h-full rounded-full bg-emerald transition-all duration-500 ease-out"
                  style={{ width: Math.min(100, gradPct) + "%" }}
                />
              </div>
            </div>

            {/* Live Curve Telemetry */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-hairline">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-stone">
                  Minted Supply
                </p>
                <p className="mt-1 font-mono text-sm font-medium text-ink tabular-nums">
                  {minted} / {drop.editionCap}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-stone">
                  Burned for Art
                </p>
                <p className="mt-1 font-mono text-sm font-medium text-vermilion tabular-nums">
                  {drop.redeemedCount} Frames
                </p>
              </div>
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-stone">
                  Drop Volume
                </p>
                <p className="mt-1 font-mono text-sm font-medium text-ink tabular-nums">
                  {drop.volumeSol.toFixed(2)} SOL
                </p>
              </div>
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-stone">
                  Artist Fees Earned
                </p>
                <p className="mt-1 font-mono text-sm font-medium text-emerald tabular-nums">
                  {drop.creatorFeesEarnedSol.toFixed(3)} SOL
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Sticky Trade Panel & Activity Tape */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
          <div className="rounded-2xl border border-hairline bg-surface p-6 shadow-card-soft space-y-5">
            {/* Segmented Buy / Sell Control */}
            <div className="grid grid-cols-2 rounded-xl bg-canvas p-1 border border-hairline">
              <button
                onClick={() => {
                  setSide("buy");
                  setQty(1);
                  setFeedback(null);
                }}
                className={
                  "rounded-lg py-2.5 text-sm font-semibold transition-all " +
                  (side === "buy"
                    ? "bg-surface text-ink shadow-sm"
                    : "text-stone hover:text-ink")
                }
              >
                Buy Edition
              </button>
              <button
                onClick={() => {
                  setSide("sell");
                  setQty(1);
                  setFeedback(null);
                }}
                className={
                  "rounded-lg py-2.5 text-sm font-semibold transition-all " +
                  (side === "sell"
                    ? "bg-surface text-ink shadow-sm"
                    : "text-stone hover:text-ink")
                }
              >
                Sell Edition
              </button>
            </div>

            {/* Simulated Wallet & Position Strip */}
            <div className="flex items-center justify-between rounded-xl bg-canvas px-4 py-3 text-xs font-mono tabular-nums">
              <div>
                <span className="text-stone">Demo Wallet</span>
                <p className="mt-0.5 text-sm font-medium text-ink">{walletSol.toFixed(2)} SOL</p>
              </div>
              <div className="text-right">
                <span className="text-stone">Your {drop.symbol}</span>
                <p className="mt-0.5 text-sm font-medium text-ink">
                  {userHolding} {userHolding === 1 ? "Token" : "Tokens"}
                </p>
              </div>
            </div>

            {/* Quantity Selector */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-stone">
                  Edition Quantity ({side === "buy" ? availableToMint + " available" : userHolding + " held"})
                </label>
                <span className="font-mono text-sm font-semibold text-ink tabular-nums">
                  {safeQty} {drop.symbol}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 5].map((preset) => {
                  const disabled = preset > maxQty || (side === "sell" && userHolding < preset);
                  return (
                    <button
                      key={preset}
                      disabled={disabled}
                      onClick={() => setQty(preset)}
                      className={
                        "rounded-lg border py-2 text-xs font-mono font-medium transition-all " +
                        (safeQty === preset && !disabled
                          ? "border-ink bg-ink text-white"
                          : "border-hairline bg-surface text-ink hover:border-ink/40 disabled:opacity-40 disabled:cursor-not-allowed")
                      }
                    >
                      {preset}x
                    </button>
                  );
                })}
                <button
                  disabled={maxQty <= 0 || (side === "sell" && userHolding === 0)}
                  onClick={() => setQty(maxQty)}
                  className={
                    "rounded-lg border py-2 text-xs font-mono font-medium transition-all " +
                    (safeQty === maxQty && maxQty > 5
                      ? "border-ink bg-ink text-white"
                      : "border-hairline bg-surface text-stone hover:text-ink hover:border-ink/40 disabled:opacity-40")
                  }
                >
                  Max
                </button>
              </div>

              <input
                type="range"
                min={1}
                max={Math.max(1, maxQty)}
                step={1}
                value={safeQty}
                disabled={side === "sell" && userHolding === 0}
                onChange={(e) => setQty(Number(e.target.value))}
                className="gallery-slider"
              />
            </div>

            {/* Meteora Anti-Sniper Fee Decay Toggle */}
            <div className="rounded-xl border border-hairline bg-canvas/70 p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  {antiSniper ? (
                    <ShieldAlert className="h-4 w-4 text-vermilion mt-0.5 shrink-0" />
                  ) : (
                    <ShieldCheck className="h-4 w-4 text-emerald mt-0.5 shrink-0" />
                  )}
                  <div>
                    <p className="text-xs font-semibold text-ink">
                      Meteora Anti-Sniper Fee Decay
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-stone">
                      {antiSniper
                        ? "Simulating Launch Minute 2 of " +
                          drop.antiSniperWindowMin +
                          "m — high sniper fee (" +
                          getAntiSniperFeePct(drop).toFixed(1) +
                          "%) routes directly to artist & deters launch bots."
                        : "Standard market window — fee settled at " +
                          drop.creatorFeePct.toFixed(1) +
                          "% perpetual creator royalty."}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={antiSniper}
                  onClick={() => setAntiSniper((v) => !v)}
                  className={
                    "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 " +
                    (antiSniper
                      ? "bg-vermilion border-vermilion"
                      : "bg-hairline border-hairline")
                  }
                >
                  <span
                    className={
                      "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 " +
                      (antiSniper ? "translate-x-5" : "translate-x-0")
                    }
                  />
                </button>
              </div>

              {/* Mini visual decay bar */}
              <div className="flex items-center gap-2 text-[10px] font-mono text-stone">
                <span>T+0m (25%)</span>
                <div className="h-1.5 flex-1 rounded-full overflow-hidden bg-hairline">
                  <div
                    className={
                      "h-full transition-all duration-300 " +
                      (antiSniper ? "bg-vermilion w-[72%]" : "bg-emerald w-[18%]")
                    }
                  />
                </div>
                <span>T+{drop.antiSniperWindowMin}m ({drop.creatorFeePct}%)</span>
              </div>
            </div>

            {/* Crisp Trade Receipt Breakdown */}
            <div className="space-y-2.5 border-t border-hairline pt-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-stone">Average Fill Price</span>
                <span className="font-mono text-ink tabular-nums">
                  {quote.avgPriceSol.toFixed(3)} SOL ({formatUsd(quote.avgPriceSol)})
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone">Curve Price Impact</span>
                <span
                  className={
                    "font-mono tabular-nums " +
                    (quote.priceImpactPct >= 0 ? "text-vermilion" : "text-emerald")
                  }
                >
                  {quote.priceImpactPct >= 0 ? "+" : ""}
                  {quote.priceImpactPct.toFixed(2)}%
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone">
                  Artist Royalty ({quote.creatorFeePct.toFixed(1)}%)
                </span>
                <span className="font-mono text-emerald tabular-nums">
                  {quote.creatorFeeSol.toFixed(4)} SOL
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone">Meteora Protocol Fee (0.25%)</span>
                <span className="font-mono text-stone tabular-nums">
                  {quote.protocolFeeSol.toFixed(4)} SOL
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-hairline pt-3 text-sm font-semibold text-ink">
                <span>{side === "buy" ? "Total Cost" : "Estimated Proceeds"}</span>
                <div className="text-right font-mono tabular-nums">
                  <p>{quote.totalSol.toFixed(3)} SOL</p>
                  <p className="text-[11px] font-normal text-stone">
                    {formatUsd(quote.totalSol)}
                  </p>
                </div>
              </div>
            </div>

            {/* Primary Action Button */}
            <button
              onClick={handleExecute}
              disabled={!canExecute}
              className={
                "w-full rounded-xl py-3.5 px-5 text-sm font-semibold transition-all flex items-center justify-center gap-2 " +
                (side === "buy"
                  ? "bg-ink text-white hover:bg-ink/90 disabled:bg-hairline disabled:text-stone"
                  : "bg-vermilion text-white hover:bg-vermilion/90 disabled:bg-hairline disabled:text-stone")
              }
            >
              {side === "buy"
                ? availableToMint === 0
                  ? "Edition Sold Out on Curve"
                  : "Buy " + safeQty + " " + drop.symbol + " · " + quote.totalSol.toFixed(2) + " SOL"
                : userHolding === 0
                ? "Hold at least 1 " + drop.symbol + " to sell"
                : "Sell " + safeQty + " " + drop.symbol + " · Receive " + quote.totalSol.toFixed(2) + " SOL"}
            </button>

            {feedback && (
              <div
                className={
                  "rounded-xl px-4 py-3 text-xs flex items-start gap-2.5 border " +
                  (feedback.ok
                    ? "bg-emerald/5 border-emerald/20 text-emerald"
                    : "bg-vermilion/5 border-vermilion/20 text-vermilion")
                }
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{feedback.text}</span>
              </div>
            )}

            {/* Burn-to-Redeem Quick Jump */}
            <div className="rounded-xl border border-hairline bg-canvas/60 p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Flame className="h-4 w-4 text-vermilion shrink-0" />
                <div className="text-xs">
                  <p className="font-semibold text-ink">Ready for your wall?</p>
                  <p className="text-stone">
                    {userHolding > 0
                      ? "You hold " + userHolding + " redeemable edition token(s)."
                      : "Hold 1 token to burn for a framed Hanga print."}
                  </p>
                </div>
              </div>
              <button
                onClick={() => onGoToRedeem(drop.id)}
                className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:border-ink transition-colors"
              >
                Redeem
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Live Drop Activity Tape */}
          <div className="rounded-2xl border border-hairline bg-surface p-6 shadow-card-soft space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-stone">
                Recent Pool Activity
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald">
                <Sparkles className="h-3 w-3" />
                Live Sim
              </span>
            </div>

            {dropActivities.length === 0 ? (
              <p className="text-xs text-stone py-3">
                No trades recorded for this pool yet. Execute a simulated buy above to move the curve.
              </p>
            ) : (
              <div className="divide-y divide-hairline">
                {dropActivities.slice(0, 6).map((act) => (
                  <div
                    key={act.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={
                            "inline-block rounded px-1.5 py-0.5 font-mono text-[10px] uppercase font-semibold " +
                            (act.type === "buy"
                              ? "bg-emerald/10 text-emerald"
                              : act.type === "burn"
                              ? "bg-vermilion/10 text-vermilion"
                              : "bg-canvas text-stone")
                          }
                        >
                          {act.type}
                        </span>
                        <span className="font-mono text-ink font-medium truncate">
                          {act.qty} {act.symbol}
                        </span>
                        {act.antiSniper && (
                          <span className="text-[10px] font-mono text-vermilion">
                            Anti-Sniper
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-stone">
                        {act.actor} · {act.timestamp}
                      </p>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <p className="text-ink font-medium">{act.totalSol.toFixed(2)} SOL</p>
                      {act.creatorFeeSol > 0 && (
                        <p className="text-[10px] text-emerald">
                          +{act.creatorFeeSol.toFixed(3)} artist
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
