"use client";

import React, { useMemo, useState } from "react";
import { ArrowUpRight, Flame, Plus, Wallet } from "lucide-react";
import {
  ArtDrop,
  DELIVERY_CITIES,
  DeliveryCity,
  FrameFinish,
  FrameSize,
  INITIAL_ACTIVITY,
  INITIAL_DROPS,
  INITIAL_WALLET_SOL,
  RedemptionPass,
  TradeRecord,
  formatUsd,
  getAvailableToMint,
  getCurrentPrice,
  getGraduationProgress,
  getRemainingPhysicalFrames,
  getTotalMinted,
  makeSimulatedSignature,
  quoteBuy,
  quoteSell,
} from "@/lib/dbc";
import { FramedArtwork } from "./FramedArtwork";
import { DropTerminal } from "./DropTerminal";
import { RedeemStudio } from "./RedeemStudio";
import { LaunchStudio } from "./LaunchStudio";

type Tab = "drops" | "redeem" | "launch";

export function HangaDbcApp() {
  const [activeTab, setActiveTab] = useState<Tab>("drops");
  const [drops, setDrops] = useState<ArtDrop[]>(INITIAL_DROPS);
  const [selectedDropId, setSelectedDropId] = useState<string | null>(null);
  const [redeemTargetDropId, setRedeemTargetDropId] = useState<string | null>(null);
  const [walletSol, setWalletSol] = useState<number>(INITIAL_WALLET_SOL);
  const [holdings, setHoldings] = useState<Record<string, number>>({});
  const [activities, setActivities] = useState<TradeRecord[]>(INITIAL_ACTIVITY);
  const [redemptions, setRedemptions] = useState<RedemptionPass[]>([]);
  const [banner, setBanner] = useState<string | null>(null);

  const selectedDrop = useMemo(
    () => drops.find((d) => d.id === selectedDropId) || null,
    [drops, selectedDropId]
  );

  const totalVolumeSol = useMemo(
    () => drops.reduce((acc, d) => acc + d.volumeSol, 0),
    [drops]
  );
  const totalCreatorFeesSol = useMemo(
    () => drops.reduce((acc, d) => acc + d.creatorFeesEarnedSol, 0),
    [drops]
  );
  const totalHeldTokens = useMemo(
    () => Object.values(holdings).reduce((acc, n) => acc + n, 0),
    [holdings]
  );

  function handleTrade(
    dropId: string,
    side: "buy" | "sell",
    qty: number,
    antiSniperActive: boolean
  ): { ok: boolean; message: string } {
    const target = drops.find((d) => d.id === dropId);
    if (!target) return { ok: false, message: "Drop not found." };

    if (side === "buy") {
      const available = getAvailableToMint(target);
      if (qty > available) {
        return { ok: false, message: "Only " + available + " edition(s) remain on the curve." };
      }
      const q = quoteBuy(target, qty, antiSniperActive);
      if (walletSol < q.totalSol) {
        return { ok: false, message: "Insufficient simulated SOL balance." };
      }

      setWalletSol((prev) => Number((prev - q.totalSol).toFixed(4)));
      setHoldings((prev) => ({ ...prev, [dropId]: (prev[dropId] || 0) + qty }));
      setDrops((prev) =>
        prev.map((d) => {
          if (d.id !== dropId) return d;
          const nextReserve = d.reserveSol + q.subtotalSol;
          return {
            ...d,
            circulatingSupply: d.circulatingSupply + qty,
            reserveSol: nextReserve,
            volumeSol: d.volumeSol + q.subtotalSol,
            creatorFeesEarnedSol: d.creatorFeesEarnedSol + q.creatorFeeSol,
            graduated: d.graduated || nextReserve >= d.graduationTargetSol,
          };
        })
      );
      setActivities((prev) => [
        {
          id: "tx-" + Date.now(),
          dropId: target.id,
          dropTitle: target.title,
          symbol: target.symbol,
          type: "buy",
          qty,
          priceSol: q.avgPriceSol,
          totalSol: q.totalSol,
          creatorFeeSol: q.creatorFeeSol,
          timestamp: "Just now",
          actor: "You (Demo)",
          antiSniper: antiSniperActive,
        },
        ...prev,
      ]);

      return {
        ok: true,
        message:
          "Acquired " +
          qty +
          " " +
          target.symbol +
          " at avg " +
          q.avgPriceSol.toFixed(3) +
          " SOL. " +
          q.creatorFeeSol.toFixed(3) +
          " SOL routed to " +
          target.artist +
          ".",
      };
    } else {
      const held = holdings[dropId] || 0;
      if (qty > held) {
        return { ok: false, message: "You only hold " + held + " " + target.symbol + "." };
      }
      const q = quoteSell(target, qty, antiSniperActive);

      setWalletSol((prev) => Number((prev + q.totalSol).toFixed(4)));
      setHoldings((prev) => ({ ...prev, [dropId]: Math.max(0, (prev[dropId] || 0) - qty) }));
      setDrops((prev) =>
        prev.map((d) => {
          if (d.id !== dropId) return d;
          return {
            ...d,
            circulatingSupply: Math.max(0, d.circulatingSupply - qty),
            reserveSol: Math.max(0, d.reserveSol - q.subtotalSol),
            volumeSol: d.volumeSol + q.subtotalSol,
            creatorFeesEarnedSol: d.creatorFeesEarnedSol + q.creatorFeeSol,
          };
        })
      );
      setActivities((prev) => [
        {
          id: "tx-" + Date.now(),
          dropId: target.id,
          dropTitle: target.title,
          symbol: target.symbol,
          type: "sell",
          qty,
          priceSol: q.avgPriceSol,
          totalSol: q.totalSol,
          creatorFeeSol: q.creatorFeeSol,
          timestamp: "Just now",
          actor: "You (Demo)",
          antiSniper: antiSniperActive,
        },
        ...prev,
      ]);

      return {
        ok: true,
        message:
          "Sold " +
          qty +
          " " +
          target.symbol +
          " for " +
          q.totalSol.toFixed(3) +
          " SOL net proceeds.",
      };
    }
  }

  function handleQuickAcquire(dropId: string) {
    return handleTrade(dropId, "buy", 1, false);
  }

  function handleBurnRedeem(params: {
    dropId: string;
    finish: FrameFinish;
    size: FrameSize;
    city: DeliveryCity;
    recipient: string;
  }): { ok: boolean; pass?: RedemptionPass; message: string } {
    const target = drops.find((d) => d.id === params.dropId);
    if (!target) return { ok: false, message: "Drop not found." };
    const held = holdings[params.dropId] || 0;
    if (held < 1) {
      return { ok: false, message: "Acquire at least 1 token before burning." };
    }

    const nextEditionNum = target.redeemedCount + 1;
    const spot = getCurrentPrice(target);
    const pass: RedemptionPass = {
      id: "pass-" + Date.now(),
      dropId: target.id,
      dropTitle: target.title,
      artist: target.artist,
      symbol: target.symbol,
      image: target.image,
      editionNumber: nextEditionNum,
      editionCap: target.editionCap,
      finish: params.finish,
      size: params.size,
      city: params.city,
      recipient: params.recipient,
      burnSignature: makeSimulatedSignature(),
      createdAt: "Just now",
      etaText: DELIVERY_CITIES[params.city].eta,
    };

    setHoldings((prev) => ({
      ...prev,
      [params.dropId]: Math.max(0, (prev[params.dropId] || 0) - 1),
    }));
    setDrops((prev) =>
      prev.map((d) => {
        if (d.id !== params.dropId) return d;
        return {
          ...d,
          circulatingSupply: Math.max(0, d.circulatingSupply - 1),
          redeemedCount: d.redeemedCount + 1,
        };
      })
    );
    setRedemptions((prev) => [pass, ...prev]);
    setActivities((prev) => [
      {
        id: "burn-" + Date.now(),
        dropId: target.id,
        dropTitle: target.title,
        symbol: target.symbol,
        type: "burn",
        qty: 1,
        priceSol: spot,
        totalSol: spot,
        creatorFeeSol: 0,
        timestamp: "Just now",
        actor: "You (Demo)",
      },
      ...prev,
    ]);

    return {
      ok: true,
      pass,
      message:
        "Burn confirmed! Edition #" +
        nextEditionNum +
        " of " +
        target.editionCap +
        " queued for framing at Hanga.",
    };
  }

  function handlePublishDrop(newDrop: ArtDrop) {
    setDrops((prev) => [newDrop, ...prev]);
    setSelectedDropId(newDrop.id);
    setActiveTab("drops");
    setBanner(
      'Published "' +
        newDrop.title +
        '" (' +
        newDrop.symbol +
        ") to the live Meteora DBC gallery."
    );
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function openDrop(id: string) {
    setSelectedDropId(id);
    setActiveTab("drops");
    setBanner(null);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function goToRedeem(dropId?: string) {
    if (dropId) setRedeemTargetDropId(dropId);
    setSelectedDropId(null);
    setActiveTab("redeem");
    setBanner(null);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Top Prototype Bar */}
      <div className="border-b border-hairline bg-surface/80 backdrop-blur-md">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between text-[11px] font-mono text-stone">
          <div className="flex items-center gap-2 truncate">
            <span className="h-1.5 w-1.5 rounded-full bg-vermilion shrink-0" />
            <span className="truncate">Meteora #Shipmas · Interactive DBC Prototype</span>
          </div>
          <span className="hidden sm:inline text-stone/80">
            Simulated Solana Curve & Wallet · Framing by Hanga
          </span>
        </div>
      </div>

      {/* Main Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-hairline bg-canvas/90 backdrop-blur-xl">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Brand Wordmark */}
          <button
            onClick={() => {
              setActiveTab("drops");
              setSelectedDropId(null);
              setBanner(null);
            }}
            className="flex items-center gap-2.5 text-left group shrink-0"
          >
            <span className="font-serif text-[26px] leading-none tracking-[-0.02em] text-ink">
              Hanga
            </span>
            <span className="rounded-md border border-hairline bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-stone group-hover:text-ink transition-colors">
              DBC
            </span>
          </button>

          {/* Desktop Center Segmented Nav */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center rounded-full border border-hairline bg-surface p-1 shadow-sm"
          >
            <button
              onClick={() => {
                setActiveTab("drops");
                setSelectedDropId(null);
                setBanner(null);
              }}
              className={
                "rounded-full px-4 py-1.5 text-xs font-semibold transition-all " +
                (activeTab === "drops"
                  ? "bg-ink text-white"
                  : "text-stone hover:text-ink")
              }
            >
              Drops
            </button>
            <button
              onClick={() => goToRedeem()}
              className={
                "rounded-full px-4 py-1.5 text-xs font-semibold transition-all inline-flex items-center gap-1.5 " +
                (activeTab === "redeem"
                  ? "bg-ink text-white"
                  : "text-stone hover:text-ink")
              }
            >
              Redeem Frame
              {(totalHeldTokens > 0 || redemptions.length > 0) && (
                <span
                  className={
                    "rounded-full px-1.5 py-0.2 text-[10px] font-mono tabular-nums " +
                    (activeTab === "redeem"
                      ? "bg-white/20 text-white"
                      : "bg-vermilion/10 text-vermilion")
                  }
                >
                  {totalHeldTokens > 0 ? totalHeldTokens : redemptions.length}
                </span>
              )}
            </button>
            <button
              onClick={() => {
                setActiveTab("launch");
                setSelectedDropId(null);
                setBanner(null);
              }}
              className={
                "rounded-full px-4 py-1.5 text-xs font-semibold transition-all inline-flex items-center gap-1 " +
                (activeTab === "launch"
                  ? "bg-ink text-white"
                  : "text-stone hover:text-ink")
              }
            >
              Launch a Drop
            </button>
          </nav>

          {/* Simulated Wallet Pill */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-hairline bg-surface px-3.5 py-1.5 text-xs font-mono tabular-nums shadow-sm">
              <Wallet className="h-3.5 w-3.5 text-stone" />
              <span className="font-medium text-ink">{walletSol.toFixed(2)} SOL</span>
              {totalHeldTokens > 0 && (
                <span className="hidden sm:inline-flex items-center rounded-full bg-emerald/10 px-2 py-0.5 text-[10px] font-semibold text-emerald">
                  {totalHeldTokens} held
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Nav Bar */}
        <div className="md:hidden border-t border-hairline bg-surface/95 px-4 py-2">
          <div className="grid grid-cols-3 gap-1.5 rounded-full bg-canvas p-1 border border-hairline">
            <button
              onClick={() => {
                setActiveTab("drops");
                setSelectedDropId(null);
                setBanner(null);
              }}
              className={
                "rounded-full py-1.5 text-xs font-semibold transition-all " +
                (activeTab === "drops" ? "bg-ink text-white" : "text-stone")
              }
            >
              Drops
            </button>
            <button
              onClick={() => goToRedeem()}
              className={
                "rounded-full py-1.5 text-xs font-semibold transition-all " +
                (activeTab === "redeem" ? "bg-ink text-white" : "text-stone")
              }
            >
              Redeem{totalHeldTokens > 0 ? " (" + totalHeldTokens + ")" : ""}
            </button>
            <button
              onClick={() => {
                setActiveTab("launch");
                setSelectedDropId(null);
                setBanner(null);
              }}
              className={
                "rounded-full py-1.5 text-xs font-semibold transition-all " +
                (activeTab === "launch" ? "bg-ink text-white" : "text-stone")
              }
            >
              Launch
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        {banner && (
          <div className="mb-8 rounded-xl border border-emerald/25 bg-emerald/[0.06] px-4 py-3 text-xs sm:text-sm text-emerald font-medium flex items-center justify-between gap-4">
            <span>{banner}</span>
            <button
              onClick={() => setBanner(null)}
              className="text-xs font-mono underline underline-offset-2 shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* VIEW 1: Drop Detail Terminal */}
        {activeTab === "drops" && selectedDrop && (
          <DropTerminal
            drop={selectedDrop}
            walletSol={walletSol}
            userHolding={holdings[selectedDrop.id] || 0}
            activities={activities}
            onBack={() => setSelectedDropId(null)}
            onTrade={handleTrade}
            onGoToRedeem={(id) => goToRedeem(id)}
          />
        )}

        {/* VIEW 2: Curated Drops Gallery (Home) */}
        {activeTab === "drops" && !selectedDrop && (
          <div className="space-y-12 sm:space-y-16">
            {/* Editorial Hero */}
            <section className="space-y-8">
              <div className="max-w-3xl space-y-4">
                <p className="text-xs font-mono uppercase tracking-[0.18em] text-vermilion font-medium">
                  Meteora Dynamic Bonding Curve × Hanga Framing
                </p>
                <h1 className="font-serif text-[42px] sm:text-[62px] lg:text-[70px] leading-[1.03] tracking-[-0.025em] text-ink">
                  Collectible African Art, Priced on a Curve, Framed for Your Wall.
                </h1>
                <p className="text-base sm:text-lg text-stone leading-relaxed max-w-2xl">
                  Artists launch capped physical print editions on Meteora DBC with anti-sniper
                  protection and perpetual trading fees—collectors trade liquid editions or burn 1
                  token for 3-day framed delivery via Hanga.
                </p>
              </div>

              {/* Quick View Actions */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => openDrop(drops[0].id)}
                  className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-ink/90 transition-all"
                >
                  Trade Featured Drop
                  <ArrowUpRight className="h-4 w-4" />
                </button>
                <button
                  onClick={() => goToRedeem()}
                  className="inline-flex items-center gap-2 rounded-full border border-hairline bg-surface px-5 py-2.5 text-sm font-semibold text-ink hover:border-ink transition-all"
                >
                  <Flame className="h-4 w-4 text-vermilion" />
                  Redeem Physical Frame
                </button>
                <button
                  onClick={() => setActiveTab("launch")}
                  className="inline-flex items-center gap-2 rounded-full border border-hairline bg-surface px-5 py-2.5 text-sm font-semibold text-ink hover:border-ink transition-all"
                >
                  <Plus className="h-4 w-4" />
                  Launch a Drop
                </button>
              </div>

              {/* Crisp Swiss Editorial Summary Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-hairline divide-y lg:divide-y-0 lg:divide-x divide-hairline bg-surface/60 rounded-xl overflow-hidden">
                <div className="p-5 sm:p-6">
                  <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-stone">
                    Active Drops
                  </p>
                  <p className="mt-1.5 font-mono text-lg sm:text-2xl font-medium text-ink tabular-nums whitespace-nowrap">
                    {drops.length} Editions
                  </p>
                </div>
                <div className="p-5 sm:p-6">
                  <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-stone">
                    Simulated Volume
                  </p>
                  <p className="mt-1.5 font-mono text-lg sm:text-2xl font-medium text-ink tabular-nums whitespace-nowrap">
                    {totalVolumeSol.toFixed(1)} SOL
                  </p>
                  <p className="text-[11px] font-mono text-stone tabular-nums">
                    {formatUsd(totalVolumeSol)}
                  </p>
                </div>
                <div className="p-5 sm:p-6">
                  <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-stone">
                    Creator Fees Accrued
                  </p>
                  <p className="mt-1.5 font-mono text-lg sm:text-2xl font-medium text-emerald tabular-nums whitespace-nowrap">
                    {totalCreatorFeesSol.toFixed(2)} SOL
                  </p>
                  <p className="text-[11px] font-mono text-stone tabular-nums">
                    {formatUsd(totalCreatorFeesSol)} perpetual
                  </p>
                </div>
                <div className="p-5 sm:p-6">
                  <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-stone">
                    Physical Fulfillment
                  </p>
                  <p className="mt-1.5 font-mono text-lg sm:text-2xl font-medium text-ink whitespace-nowrap">3 Days</p>
                  <p className="text-[11px] text-stone">Custom framing via Hanga</p>
                </div>
              </div>
            </section>

            {/* Curated Gallery Grid */}
            <section className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-mono uppercase tracking-[0.16em] text-stone">
                    Curated Exhibition · Season 01
                  </p>
                  <h2 className="mt-1 font-serif text-3xl sm:text-4xl tracking-[-0.015em] text-ink">
                    Live Meteora DBC Drops
                  </h2>
                </div>
                <p className="text-xs font-mono text-stone">
                  Click any framed edition to open its curve terminal
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {drops.map((drop) => {
                  const spot = getCurrentPrice(drop);
                  const minted = getTotalMinted(drop);
                  const framesLeft = getRemainingPhysicalFrames(drop);
                  const gradPct = getGraduationProgress(drop);
                  const userOwned = holdings[drop.id] || 0;

                  return (
                    <article
                      key={drop.id}
                      onClick={() => openDrop(drop.id)}
                      className="group cursor-pointer rounded-2xl border border-hairline bg-surface overflow-hidden shadow-card-soft hover:border-ink/35 hover:shadow-frame-sm transition-all duration-300 flex flex-col"
                    >
                      {/* Museum Wall Plinth */}
                      <div className="relative bg-[#F1EFE9] px-8 pt-12 pb-10 flex items-center justify-center overflow-hidden">
                        {/* Top metadata pills */}
                        <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2 text-[11px] font-mono">
                          <span className="rounded-full bg-surface/90 backdrop-blur border border-hairline px-2.5 py-1 text-ink tabular-nums">
                            {drop.editionCap} Ed. · {framesLeft} Frames Left
                          </span>
                          <span className="rounded-full bg-surface/90 backdrop-blur border border-hairline px-2.5 py-1 text-emerald font-medium tabular-nums">
                            {drop.creatorFeePct.toFixed(1)}% Artist Fee
                          </span>
                        </div>

                        <div className="w-[210px] sm:w-[235px] transition-transform duration-500 ease-out group-hover:-translate-y-1">
                          <FramedArtwork
                            src={drop.image}
                            alt={drop.title}
                            finish={drop.defaultFinish}
                            size="md"
                            className="w-full"
                          />
                        </div>

                        {userOwned > 0 && (
                          <div className="absolute bottom-3 right-4 rounded-full bg-ink text-white px-2.5 py-1 text-[10px] font-mono">
                            You hold {userOwned} {drop.symbol}
                          </div>
                        )}
                      </div>

                      {/* Card Placard & Curve Telemetry */}
                      <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between space-y-5">
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <p className="text-xs font-mono text-stone truncate">
                              {drop.artist} · {drop.origin}
                            </p>
                            <h3 className="mt-1 font-serif text-[26px] leading-tight text-ink group-hover:text-vermilion transition-colors">
                              {drop.title}
                            </h3>
                          </div>
                          <div className="text-right font-mono tabular-nums shrink-0">
                            <p className="text-lg font-medium text-ink">{spot.toFixed(2)} SOL</p>
                            <p className="text-xs text-stone">{formatUsd(spot)}</p>
                          </div>
                        </div>

                        {/* Meteora DBC Graduation Progress */}
                        <div className="space-y-2 pt-3 border-t border-hairline">
                          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                            <span className="text-stone">
                              DBC Curve · {minted}/{drop.editionCap} minted
                            </span>
                            <span className="text-emerald font-medium">
                              {drop.graduated
                                ? "DAMM v2 Graduated"
                                : gradPct.toFixed(0) + "% to DAMM v2"}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-canvas border border-hairline/70">
                            <div
                              className="h-full rounded-full bg-ink group-hover:bg-vermilion transition-all duration-500"
                              style={{ width: Math.min(100, gradPct) + "%" }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs pt-1">
                          <span className="font-mono text-stone">{drop.symbol} · Meteora DBC</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-ink group-hover:translate-x-0.5 transition-transform">
                            Open Terminal
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* VIEW 3: Burn-to-Redeem Physical Frame Studio */}
        {activeTab === "redeem" && (
          <RedeemStudio
            drops={drops}
            holdings={holdings}
            redemptions={redemptions}
            initialDropId={redeemTargetDropId}
            onQuickAcquire={handleQuickAcquire}
            onBurnRedeem={handleBurnRedeem}
          />
        )}

        {/* VIEW 4: Artist Launch Studio */}
        {activeTab === "launch" && <LaunchStudio onPublishDrop={handlePublishDrop} />}
      </main>

      {/* Minimal Editorial Colophon Footer */}
      <footer className="border-t border-hairline bg-surface/60 mt-16">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-stone">
          <div className="flex items-center gap-3">
            <span className="font-serif text-lg text-ink">Hanga DBC</span>
            <span className="text-hairline">|</span>
            <span>Built for Meteora #Shipmas Day 5</span>
          </div>
          <p className="font-mono text-[11px]">
            Interactive Meteora DBC Prototype · Physical Framing by Hanga (hangaframes.art)
          </p>
        </div>
      </footer>
    </div>
  );
}
