"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  Flame,
  Globe,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  ArtDrop,
  FRAME_FINISHES,
  FrameFinish,
  SOL_USD,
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
import { CurveChart } from "./CurveChart";
import { BuyPanel } from "./BuyPanel";

interface DropTerminalProps {
  drop: ArtDrop;
  walletAddress: string | null;
  walletSol: number;
  userTokenBalance: number;
  onBack: () => void;
  onOpenWalletModal: () => void;
  onRefreshState: () => void;
  onLiveSwap: (params: {
    poolAddress: string;
    side: "buy" | "sell";
    amount: number;
    symbol: string;
  }) => Promise<{ ok: boolean; message: string; signature?: string }>;
  onGoToRedeem: (dropId: string) => void;
  onLaunchCurated?: (drop: ArtDrop) => void;
  initialBuySheetOpen?: boolean;
}

function formatBlockTime(blockTime: number | null): string {
  if (!blockTime) return "Devnet";
  const diffSec = Math.max(0, Math.floor(Date.now() / 1000) - blockTime);
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export function DropTerminal({
  drop,
  walletAddress,
  walletSol,
  userTokenBalance,
  onBack,
  onOpenWalletModal,
  onRefreshState,
  onLiveSwap,
  onGoToRedeem,
  onLaunchCurated,
  initialBuySheetOpen = false,
}: DropTerminalProps) {
  const [finish, setFinish] = useState<FrameFinish>(drop.defaultFinish);
  const [activeSubTab, setActiveSubTab] = useState<"trades" | "details">("trades");
  const [mobileSheetOpen, setMobileSheetOpen] = useState<boolean>(
    initialBuySheetOpen && Boolean(drop.isLiveDevnet)
  );
  const [detailsDrawerOpen, setDetailsDrawerOpen] = useState<boolean>(false);

  const spotPrice = getCurrentPrice(drop);
  const progressPct = getGraduationProgress(drop);
  const remaining = getRemainingPhysicalFrames(drop);
  const isLive = Boolean(drop.isLiveDevnet && drop.poolAddress);
  const recentTxs = drop.recentTxs || [];

  // Real supply distribution percentages
  const cap = Math.max(1, drop.editionCap);
  const burnedPct = Math.min(100, (drop.redeemedCount / cap) * 100);
  const circulatingPct = Math.min(
    100 - burnedPct,
    (drop.circulatingSupply / cap) * 100
  );
  const curveReservePct = Math.max(0, 100 - burnedPct - circulatingPct);

  return (
    <>
    <div className="animate-gallery pb-24 lg:pb-12 space-y-5">
      {/* Top breadcrumb bar */}
      <div className="flex items-center justify-between gap-3 border-b border-hairline pb-3.5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone hover:text-ink transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Board
        </button>

        <div className="flex items-center gap-3">
          {drop.poolAddress && (
            <a
              href={explorerAddressUrl(drop.poolAddress)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs text-stone hover:text-ink transition-colors tabular-nums"
            >
              Pool {shortAddress(drop.poolAddress)}
              <ArrowUpRight className="h-3 w-3" />
            </a>
          )}
          <a
            href="https://www.hangaframes.art"
            target="_blank"
            rel="noreferrer"
            className="hidden sm:inline-flex items-center gap-1 text-xs text-stone hover:text-ink transition-colors"
          >
            <Globe className="h-3 w-3" />
            hangaframes.art
          </a>
          {isLive && (
            <button
              type="button"
              onClick={onRefreshState}
              className="inline-flex items-center gap-1 rounded-md border border-hairline bg-surface px-2.5 py-1 text-xs text-stone hover:text-ink transition-colors"
            >
              <RefreshCw className="h-3 w-3" />
              Sync
            </button>
          )}
        </div>
      </div>

      {/* Main 2-column OePen Fund layout: Left (Artwork + Chart + Trades) / Right (Buy/Sell + Progress + Redeem + Distribution) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-8 space-y-5">
          {/* Token / Artwork Hero Header Card — Mobile-first above the fold */}
          <div className="rounded-xl border border-hairline bg-surface overflow-hidden">
            <div className="grid grid-cols-1 sm:grid-cols-12">
              {/* Framed Artwork Stage */}
              <div className="sm:col-span-5 flex flex-col items-center justify-center bg-[#0C0C10] p-5 sm:p-6 border-b sm:border-b-0 sm:border-r border-hairline">
                <FramedArtwork
                  src={drop.image}
                  alt={drop.title}
                  finish={finish}
                  size="md"
                  priority
                  className="w-[185px] sm:w-[200px]"
                />
                {/* Compact frame finish swatch dots */}
                <div className="mt-4 flex items-center gap-2">
                  {(Object.keys(FRAME_FINISHES) as FrameFinish[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFinish(f)}
                      title={FRAME_FINISHES[f].shortLabel}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
                        finish === f
                          ? "border-ink/60 bg-surface text-ink"
                          : "border-hairline bg-transparent text-stone hover:text-ink"
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full border border-white/20"
                        style={{ backgroundColor: FRAME_FINISHES[f].swatch }}
                      />
                      <span className="hidden sm:inline">
                        {FRAME_FINISHES[f].shortLabel.split(" ")[1] ||
                          FRAME_FINISHES[f].shortLabel}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Token Identity + Price + Mobile Primary Buy CTA */}
              <div className="sm:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2">
                      {isLive ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-vermilion/15 border border-vermilion/35 px-2.5 py-0.5 text-[11px] font-semibold text-vermilion">
                          <span className="h-1.5 w-1.5 rounded-full bg-vermilion animate-pulse" />
                          LIVE · DBC
                        </span>
                      ) : (
                        <span className="rounded-full bg-rail border border-hairline px-2.5 py-0.5 text-[11px] font-medium text-stone">
                          COMING SOON
                        </span>
                      )}
                      <span className="text-xs font-semibold text-stone">
                        ${drop.symbol}
                      </span>
                    </div>
                    <span className="text-xs text-stone">
                      CREATED BY:{" "}
                      <span className="font-medium text-ink">{drop.artist}</span>
                    </span>
                  </div>

                  <div>
                    <h1 className="font-serif text-3xl sm:text-4xl text-ink tracking-tight leading-none">
                      {drop.title}
                    </h1>
                    <p className="mt-1.5 text-xs text-stone">
                      {drop.origin} · {drop.medium}
                    </p>
                  </div>
                </div>

                {/* Price + Editions Left + Progress Bar */}
                <div className="space-y-3 pt-1">
                  <div className="flex items-end justify-between border-t border-hairline pt-3.5">
                    <div>
                      <p className="text-[11px] text-stone uppercase tracking-wider">
                        Spot price
                      </p>
                      <div className="mt-0.5 flex items-baseline gap-2">
                        <span className="text-2xl font-bold text-ink tabular-nums">
                          {spotPrice.toFixed(4)} SOL
                        </span>
                        <span className="text-xs text-stone tabular-nums">
                          ~${(spotPrice * SOL_USD).toFixed(2)}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-stone uppercase tracking-wider">
                        Editions
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-ink tabular-nums">
                        {remaining} / {drop.editionCap} left
                      </p>
                    </div>
                  </div>

                  {/* Green bonding curve progress bar */}
                  <div className="space-y-1">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-rail">
                      <div
                        className="h-full rounded-full bg-emerald transition-all duration-500"
                        style={{
                          width: `${Math.max(isLive ? 2 : 0, Math.min(100, progressPct))}%`,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-stone tabular-nums">
                      <span>{progressPct.toFixed(1)}% to DAMM v2</span>
                      <span>1 ${drop.symbol} = 1 framed print</span>
                    </div>
                  </div>

                  {/* Mobile Above-the-Fold Primary Buy CTA */}
                  <div className="lg:hidden pt-1 flex items-center gap-2">
                    {isLive ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setMobileSheetOpen(true)}
                          className="flex-1 rounded-lg bg-vermilion px-4 py-3 text-sm font-semibold text-white shadow-glow-accent hover:bg-vermilionDeep transition-colors"
                        >
                          Buy ${drop.symbol}
                        </button>
                        {userTokenBalance >= 1 && (
                          <button
                            type="button"
                            onClick={() => onGoToRedeem(drop.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-rail px-3.5 py-3 text-xs font-semibold text-ink hover:bg-surfaceHover"
                          >
                            <Flame className="h-3.5 w-3.5 text-vermilion" />
                            Redeem
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onLaunchCurated?.(drop)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-hairline bg-rail px-4 py-3 text-xs font-semibold text-ink hover:bg-surfaceHover transition-colors"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-vermilion" />
                        Launch this edition on Devnet
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Real Bonding Curve Price Chart */}
          <CurveChart drop={drop} />

          {/* Trades / Details Tabs (OePen Fund table structure, real devnet data only) */}
          <div className="rounded-xl border border-hairline bg-surface overflow-hidden">
            <div className="flex items-center justify-between border-b border-hairline bg-rail px-3 pt-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveSubTab("trades")}
                  className={`rounded-t-lg px-4 py-2 text-xs font-semibold transition-colors ${
                    activeSubTab === "trades"
                      ? "bg-surface text-ink border-t border-x border-hairline -mb-px"
                      : "text-stone hover:text-ink"
                  }`}
                >
                  Trades ({recentTxs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSubTab("details")}
                  className={`rounded-t-lg px-4 py-2 text-xs font-semibold transition-colors ${
                    activeSubTab === "details"
                      ? "bg-surface text-ink border-t border-x border-hairline -mb-px"
                      : "text-stone hover:text-ink"
                  }`}
                >
                  On-chain Details
                </button>
              </div>
            </div>

            {activeSubTab === "trades" ? (
              <div className="overflow-x-auto">
                {recentTxs.length === 0 ? (
                  <div className="px-5 py-10 text-center space-y-1.5">
                    <p className="text-sm font-medium text-ink">
                      No devnet transactions yet
                    </p>
                    <p className="text-xs text-stone">
                      {isLive
                        ? "Confirmed buys, sells and burns on this pool appear here."
                        : "Launch this piece on Devnet to open its bonding curve."}
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-hairline text-[11px] uppercase tracking-wider text-stone">
                        <th className="px-4 py-3 font-medium">Signature</th>
                        <th className="px-4 py-3 font-medium">Status</th>
                        <th className="px-4 py-3 font-medium">Time</th>
                        <th className="px-4 py-3 font-medium text-right">Txn</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline/70">
                      {recentTxs.map((tx) => (
                        <tr
                          key={tx.signature}
                          className="hover:bg-surfaceHover/60 transition-colors"
                        >
                          <td className="px-4 py-3 font-medium text-ink tabular-nums">
                            {shortAddress(tx.signature)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium ${
                                tx.err
                                  ? "bg-vermilion/15 text-vermilion"
                                  : "bg-emerald/15 text-emerald"
                              }`}
                            >
                              {tx.err ? "Failed" : "Confirmed"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-stone tabular-nums">
                            {formatBlockTime(tx.blockTime)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <a
                              href={explorerTxUrl(tx.signature)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-vermilion hover:underline"
                            >
                              Explorer
                              <ArrowUpRight className="h-3 w-3" />
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            ) : (
              <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-hairline bg-rail p-3 space-y-1">
                  <span className="text-stone">DBC Config</span>
                  <a
                    href={explorerAddressUrl(HANGA_DBC_CONFIG_KEY)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between font-medium text-ink hover:text-vermilion tabular-nums"
                  >
                    {shortAddress(HANGA_DBC_CONFIG_KEY)}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
                {drop.baseMint && (
                  <div className="rounded-lg border border-hairline bg-rail p-3 space-y-1">
                    <span className="text-stone">Token Mint</span>
                    <a
                      href={explorerAddressUrl(drop.baseMint)}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between font-medium text-ink hover:text-vermilion tabular-nums"
                    >
                      {shortAddress(drop.baseMint)}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
                <div className="rounded-lg border border-hairline bg-rail p-3 space-y-1">
                  <span className="text-stone">Anti-sniper fee decay</span>
                  <p className="font-medium text-ink">
                    15% → 3% over 15 min · 80% artist
                  </p>
                </div>
                <div className="rounded-lg border border-hairline bg-rail p-3 space-y-1">
                  <span className="text-stone">Physical fulfillment</span>
                  <p className="font-medium text-ink">
                    Burn 1 ${drop.symbol} · Shipped by Hanga in 3 days
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (Sticky on Desktop) */}
        <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
          {/* Desktop Buy / Sell Panel (on mobile, users open the Bottom Sheet) */}
          <div className="hidden lg:block">
            {isLive ? (
              <BuyPanel
                drop={drop}
                walletAddress={walletAddress}
                walletSol={walletSol}
                userTokenBalance={userTokenBalance}
                onOpenWalletModal={onOpenWalletModal}
                onRefreshState={onRefreshState}
                onLiveSwap={onLiveSwap}
                onGoToRedeem={onGoToRedeem}
              />
            ) : (
              <div className="rounded-xl border border-hairline bg-surface p-5 space-y-3">
                <span className="inline-block rounded-full border border-hairline bg-rail px-2.5 py-0.5 text-[11px] font-medium text-stone">
                  COMING SOON
                </span>
                <h3 className="text-sm font-semibold text-ink">
                  Curated Hanga Edition
                </h3>
                <p className="text-xs text-stone">
                  Not yet live on Devnet. Launch this piece on the Hanga DBC
                  curve to enable trading.
                </p>
                <button
                  type="button"
                  onClick={() => onLaunchCurated?.(drop)}
                  className="w-full rounded-lg bg-vermilion px-4 py-3 text-xs font-semibold text-white hover:bg-vermilionDeep transition-colors"
                >
                  Launch on Devnet
                </button>
              </div>
            )}
          </div>

          {/* Bonding Curve Progress Card (OePen Fund signature card) */}
          <div className="rounded-xl border border-hairline bg-surface p-5 space-y-4">
            <div className="text-center space-y-1">
              <p className="text-xs text-stone">Bonding Curve Progress</p>
              <p className="text-2xl font-bold text-ink tabular-nums">
                {progressPct.toFixed(1)}%
              </p>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-rail border border-hairline/70">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald/80 to-emerald transition-all duration-500"
                style={{
                  width: `${Math.max(isLive ? 3 : 0, Math.min(100, progressPct))}%`,
                }}
              />
            </div>

            <div className="grid grid-cols-3 gap-2 border-y border-hairline py-3 text-center">
              <div>
                <p className="text-xs font-semibold text-ink tabular-nums">
                  {spotPrice.toFixed(3)}
                </p>
                <p className="text-[11px] text-stone">Price (SOL)</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-ink tabular-nums">
                  {drop.reserveSol.toFixed(2)} SOL
                </p>
                <p className="text-[11px] text-stone">Reserve</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-ink tabular-nums">
                  {remaining}/{drop.editionCap}
                </p>
                <p className="text-[11px] text-stone">Left</p>
              </div>
            </div>

            <p className="text-xs text-stone leading-relaxed">
              At{" "}
              <span className="font-medium text-ink tabular-nums">
                ~{drop.graduationTargetSol.toFixed(2)} SOL
              </span>
              , liquidity migrates automatically to a{" "}
              <span className="font-medium text-ink">Meteora DAMM v2</span> pool.
            </p>
          </div>

          {/* Redeem Framed Print Card */}
          {isLive && (
            <div className="rounded-xl border border-hairline bg-surface p-4 flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-ink flex items-center gap-1.5">
                  <Flame className="h-3.5 w-3.5 text-vermilion" />
                  Redeem framed print
                </p>
                <p className="text-[11px] text-stone">
                  {userTokenBalance >= 1
                    ? `You hold ${userTokenBalance.toFixed(2)} $${drop.symbol} · Ready to redeem`
                    : `Burn 1 $${drop.symbol} · 3-day Hanga shipping`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onGoToRedeem(drop.id)}
                className="shrink-0 rounded-lg border border-vermilion/40 bg-vermilion/10 px-3 py-2 text-xs font-semibold text-vermilion hover:bg-vermilion hover:text-white transition-colors"
              >
                Redeem
              </button>
            </div>
          )}

          {/* Supply Breakdown / Distribution Card (real on-chain numbers only) */}
          <div className="rounded-xl border border-hairline bg-surface overflow-hidden">
            <button
              type="button"
              onClick={() => setDetailsDrawerOpen((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 text-xs font-semibold text-ink border-b border-hairline/70 lg:cursor-default"
            >
              <span>Edition Distribution</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-normal text-stone">
                {drop.editionCap} max
                <ChevronDown
                  className={`h-3.5 w-3.5 lg:hidden transition-transform ${
                    detailsDrawerOpen ? "rotate-180" : ""
                  }`}
                />
              </span>
            </button>

            <div
              className={`divide-y divide-hairline/70 text-xs ${
                detailsDrawerOpen ? "block" : "hidden lg:block"
              }`}
            >
              <div className="flex items-center justify-between px-4 py-2.5">
                <span className="text-stone flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald" />
                  Bonding Curve Pool
                </span>
                <span className="font-medium text-ink tabular-nums">
                  {curveReservePct.toFixed(1)}%
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5">
                <span className="text-stone">Collectors (Circulating)</span>
                <span className="font-medium text-ink tabular-nums">
                  {circulatingPct.toFixed(1)}%
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5">
                <span className="text-stone">Burned for Prints</span>
                <span className="font-medium text-vermilion tabular-nums">
                  {burnedPct.toFixed(1)}% ({drop.redeemedCount})
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>

      {/* MOBILE STICKY BOTTOM BUY BAR */}
      {isLive && (
        <div className="fixed bottom-0 inset-x-0 z-30 lg:hidden border-t border-hairline bg-rail/95 backdrop-blur-md px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5">
                <span className="text-sm font-bold text-ink tabular-nums">
                  {spotPrice.toFixed(4)} SOL
                </span>
                <span className="text-[11px] font-medium text-stone">
                  ${drop.symbol}
                </span>
              </div>
              <p className="text-[11px] text-stone tabular-nums">
                {remaining} / {drop.editionCap} left · {progressPct.toFixed(1)}%
                curve
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMobileSheetOpen(true)}
              className="shrink-0 rounded-lg bg-vermilion px-6 py-2.5 text-sm font-semibold text-white shadow-glow-accent hover:bg-vermilionDeep transition-colors"
            >
              Buy
            </button>
          </div>
        </div>
      )}

      {/* MOBILE BUY / SELL BOTTOM SHEET */}
      {isLive && mobileSheetOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex items-end bg-black/75 backdrop-blur-sm"
          onClick={() => setMobileSheetOpen(false)}
        >
          <div
            className="animate-sheet w-full max-h-[90vh] overflow-y-auto rounded-t-2xl bg-surface pb-[max(1rem,env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center pt-2.5 pb-1">
              <div className="h-1 w-10 rounded-full bg-hairline" />
            </div>
            <BuyPanel
              drop={drop}
              walletAddress={walletAddress}
              walletSol={walletSol}
              userTokenBalance={userTokenBalance}
              onOpenWalletModal={onOpenWalletModal}
              onRefreshState={onRefreshState}
              onLiveSwap={onLiveSwap}
              onGoToRedeem={onGoToRedeem}
              isSheet
              onClose={() => setMobileSheetOpen(false)}
            />
          </div>
        </div>
      )}
    </>
  );
}
