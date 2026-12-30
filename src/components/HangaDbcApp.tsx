"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowUpRight, LogOut, X } from "lucide-react";
import {
  ArtDrop,
  DELIVERY_CITIES,
  DeliveryCity,
  FrameFinish,
  FrameSize,
  INITIAL_DROPS,
  RedemptionPass,
  TradeRecord,
  getCurrentPrice,
  getGraduationProgress,
  getRemainingPhysicalFrames,
} from "@/lib/dbc";
import {
  DevnetPoolsResponse,
  HANGA_DBC_CONFIG_KEY,
  HANGA_DBC_DEPLOYMENT,
  LiveDevnetPool,
  explorerAddressUrl,
  explorerTxUrl,
} from "@/lib/devnet-config";
import {
  SolanaWalletProvider,
  WalletProviderId,
  getWalletProvider,
  shortAddress,
  signAndBroadcastBase64Tx,
} from "@/lib/wallet";
import { FramedArtwork } from "./FramedArtwork";
import { DropTerminal } from "./DropTerminal";
import { RedeemStudio } from "./RedeemStudio";
import { LaunchPrefill, LaunchStudio } from "./LaunchStudio";
import { WalletModal } from "./WalletModal";

type Tab = "drops" | "redeem" | "launch";

function mapLivePoolToDrop(pool: LiveDevnetPool): ArtDrop {
  return {
    id: pool.poolAddress,
    symbol: pool.symbol,
    title: pool.name,
    artist: pool.artist,
    origin: pool.origin,
    medium: "Archival Pigment Print · 310gsm Rag",
    year: "2026",
    description: pool.description,
    image: pool.image,
    editionCap: pool.editionCap,
    circulatingSupply: pool.circulatingSupply,
    redeemedCount: pool.burnedCount,
    basePriceSol: 0.03,
    peakMultiplier: 6.67,
    graduationTargetSol: pool.migrationQuoteThresholdSol,
    reserveSol: pool.quoteReserveSol,
    volumeSol: pool.quoteReserveSol,
    creatorFeePct: 3.0,
    creatorFeesEarnedSol: pool.creatorFeesSol,
    antiSniperWindowMin: 15,
    graduated: pool.isMigrated,
    defaultFinish: "obsidian",
    isLiveDevnet: true,
    poolAddress: pool.poolAddress,
    baseMint: pool.baseMint,
    creatorAddress: pool.creator,
    liveSpotPriceSol: pool.spotPriceSol,
    liveProgressPct: pool.progressPct,
    recentTxs: pool.recentTxs,
  };
}

export function HangaDbcApp() {
  const [activeTab, setActiveTab] = useState<Tab>("drops");
  const [liveDrops, setLiveDrops] = useState<ArtDrop[]>([]);
  const [loadingPools, setLoadingPools] = useState<boolean>(true);
  const [poolsError, setPoolsError] = useState<string | null>(null);
  const [selectedDropId, setSelectedDropId] = useState<string | null>(null);
  const [redeemTargetDropId, setRedeemTargetDropId] = useState<string | null>(
    null
  );
  const [launchPrefill, setLaunchPrefill] = useState<LaunchPrefill | null>(
    null
  );
  const [guideOpen, setGuideOpen] = useState<boolean>(false);

  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [walletConnecting, setWalletConnecting] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [walletProvider, setWalletProvider] =
    useState<SolanaWalletProvider | null>(null);
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [walletSol, setWalletSol] = useState<number>(0);
  const [tokenBalances, setTokenBalances] = useState<Record<string, number>>(
    {}
  );

  const [activities] = useState<TradeRecord[]>([]);
  const [redemptions, setRedemptions] = useState<RedemptionPass[]>([]);

  const fetchDevnetState = useCallback(async (addr?: string | null) => {
    setLoadingPools(true);
    setPoolsError(null);
    try {
      const qs = addr ? "?wallet=" + encodeURIComponent(addr) : "";
      const res = await fetch("/api/devnet/pools" + qs, { cache: "no-store" });
      const data = (await res.json()) as DevnetPoolsResponse & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Failed to load Solana Devnet pools");
      }
      setLiveDrops(data.pools.map(mapLivePoolToDrop));
      if (data.wallet) {
        setWalletSol(data.wallet.solBalance);
        setTokenBalances(data.wallet.tokenBalances);
      }
    } catch (err) {
      setPoolsError(
        err instanceof Error ? err.message : "Could not reach Solana Devnet RPC"
      );
    } finally {
      setLoadingPools(false);
    }
  }, []);

  useEffect(() => {
    fetchDevnetState(walletAddress);
  }, [fetchDevnetState, walletAddress]);

  const featuredLiveDrop = liveDrops[0] || null;
  const extraLiveDrops = liveDrops.slice(1);
  const curatedDrops = INITIAL_DROPS;

  const allDrops = useMemo(
    () => [...liveDrops, ...curatedDrops],
    [liveDrops, curatedDrops]
  );

  const selectedDrop = useMemo(
    () => allDrops.find((d) => d.id === selectedDropId) || null,
    [allDrops, selectedDropId]
  );

  async function handleConnectWallet(id: WalletProviderId) {
    setWalletConnecting(true);
    setWalletError(null);
    try {
      const provider = getWalletProvider(id);
      if (!provider) throw new Error(id + " wallet not detected.");
      // Solflare's in-app browser resolves connect() with a boolean, Phantom with
      // an object, so read the key from either shape and wait briefly for it.
      const res: unknown = await provider.connect();
      const fromRes =
        res && typeof res === "object" && "publicKey" in res
          ? (res as { publicKey?: { toBase58(): string } | null }).publicKey
          : null;
      let pubkey = fromRes?.toBase58?.() || provider.publicKey?.toBase58?.();
      for (let i = 0; !pubkey && i < 20; i++) {
        await new Promise((r) => setTimeout(r, 100));
        pubkey = provider.publicKey?.toBase58?.();
      }
      if (!pubkey) throw new Error("No public key returned.");
      setWalletProvider(provider);
      setWalletAddress(pubkey);
      setWalletModalOpen(false);
    } catch (err) {
      setWalletError(
        err instanceof Error ? err.message : "Connection cancelled."
      );
    } finally {
      setWalletConnecting(false);
    }
  }

  async function handleDisconnectWallet() {
    try {
      await walletProvider?.disconnect?.();
    } catch {
      // ignore
    }
    setWalletProvider(null);
    setWalletAddress(null);
    setWalletSol(0);
    setTokenBalances({});
  }

  async function handleLiveSwap(params: {
    poolAddress: string;
    side: "buy" | "sell";
    amount: number;
    symbol: string;
  }): Promise<{ ok: boolean; message: string; signature?: string }> {
    if (!walletAddress || !walletProvider) {
      setWalletModalOpen(true);
      return { ok: false, message: "Connect a Devnet wallet first." };
    }
    try {
      const res = await fetch("/api/devnet/tx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "swap",
          wallet: walletAddress,
          poolAddress: params.poolAddress,
          side: params.side,
          amount: params.amount,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to build swap tx");

      const signature = await signAndBroadcastBase64Tx(
        walletProvider,
        data.transaction,
        data.blockhash,
        data.lastValidBlockHeight
      );
      await fetchDevnetState(walletAddress);
      return {
        ok: true,
        signature,
        message:
          params.side === "buy"
            ? "Bought ~" + Number(data.estimatedOut || 0).toFixed(4) + " " + params.symbol
            : "Sold " + params.amount + " " + params.symbol + " for ~" + Number(data.estimatedOut || 0).toFixed(4) + " SOL",
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : "Swap failed.",
      };
    }
  }

  async function handleLiveBurnRedeem(params: {
    drop: ArtDrop;
    finish: FrameFinish;
    size: FrameSize;
    city: DeliveryCity;
    recipient: string;
  }): Promise<{ ok: boolean; pass?: RedemptionPass; message: string }> {
    if (!walletAddress || !walletProvider) {
      setWalletModalOpen(true);
      return { ok: false, message: "Connect a Devnet wallet first." };
    }
    if (!params.drop.baseMint) {
      return { ok: false, message: "Drop has no devnet mint." };
    }
    try {
      const res = await fetch("/api/devnet/tx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "burn",
          wallet: walletAddress,
          baseMint: params.drop.baseMint,
          amountTokens: 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to build burn tx");

      const signature = await signAndBroadcastBase64Tx(
        walletProvider,
        data.transaction,
        data.blockhash,
        data.lastValidBlockHeight
      );
      const pass: RedemptionPass = {
        id: "pass-" + Date.now(),
        dropId: params.drop.id,
        dropTitle: params.drop.title,
        artist: params.drop.artist,
        symbol: params.drop.symbol,
        image: params.drop.image,
        editionNumber: Math.round(params.drop.redeemedCount) + 1,
        editionCap: params.drop.editionCap,
        finish: params.finish,
        size: params.size,
        city: params.city,
        recipient: params.recipient,
        burnSignature: signature,
        createdAt: "Just now",
        etaText: DELIVERY_CITIES[params.city].eta,
      };
      setRedemptions((prev) => [pass, ...prev]);
      await fetchDevnetState(walletAddress);
      return {
        ok: true,
        pass,
        message: "Burned 1 " + params.drop.symbol + " · Frame Pass #" + pass.editionNumber + " issued.",
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : "Burn failed.",
      };
    }
  }

  async function handleLiveLaunchDrop(params: {
    name: string;
    symbol: string;
    artist: string;
    origin: string;
    description: string;
    image: string;
  }) {
    if (!walletAddress || !walletProvider) {
      setWalletModalOpen(true);
      return { ok: false, message: "Connect a Devnet wallet first." };
    }
    try {
      const res = await fetch("/api/devnet/tx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "createPool",
          wallet: walletAddress,
          ...params,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to build pool tx");

      const signature = await signAndBroadcastBase64Tx(
        walletProvider,
        data.transaction,
        data.blockhash,
        data.lastValidBlockHeight
      );
      await new Promise((r) => setTimeout(r, 1500));
      await fetchDevnetState(walletAddress);
      return {
        ok: true,
        signature,
        baseMint: data.baseMint as string,
        message: "Launched " + params.name + " ($" + params.symbol + ") on Devnet.",
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : "Pool creation failed.",
      };
    }
  }

  function openCuratedInLaunch(drop: ArtDrop) {
    setLaunchPrefill({
      presetId: drop.id,
      title: drop.title,
      symbol: drop.symbol,
      artist: drop.artist,
      origin: drop.origin + ", Nigeria",
      description: drop.description,
      finish: drop.defaultFinish,
    });
    setSelectedDropId(null);
    setActiveTab("launch");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const navItems: { id: Tab; label: string }[] = [
    { id: "drops", label: "Gallery" },
    { id: "redeem", label: "Redeem" },
    { id: "launch", label: "Launch" },
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col lg:flex-row">
      {/* Desktop Left Editorial Rail (adapted from Figma Minimalist Art Gallery) */}
      <aside className="hidden lg:flex lg:flex-col lg:justify-between lg:w-[220px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen px-8 py-8 border-r border-hairline/70">
        <div className="space-y-16">
          <button
            type="button"
            onClick={() => {
              setSelectedDropId(null);
              setActiveTab("drops");
            }}
            className="flex items-center gap-2.5 text-left group"
          >
            <img
              src="/brand/logo-dark.jpg"
              alt="Hanga DBC"
              className="h-6 w-6 object-cover"
            />
            <span className="font-serif text-xl tracking-tight text-ink">
              hanga
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.14em] text-vermilion">
              <span className="h-1.5 w-1.5 rounded-full bg-vermilion" />
              Devnet
            </span>
          </button>

          <nav className="flex flex-col gap-3.5" aria-label="Primary">
            {navItems.map((item) => {
              const active = activeTab === item.id && !selectedDrop;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedDropId(null);
                    setActiveTab(item.id);
                  }}
                  className={
                    "text-left text-sm transition-colors " +
                    (active
                      ? "text-ink font-medium"
                      : "text-stone hover:text-ink")
                  }
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="text-left text-sm text-stone hover:text-ink transition-colors"
            >
              How it works
            </button>
          </nav>
        </div>

        <div className="space-y-3">
          {walletAddress ? (
            <div className="space-y-1.5">
              <p className="text-xs text-ink tabular-nums">
                {shortAddress(walletAddress)}
              </p>
              <div className="flex items-center justify-between text-xs text-stone tabular-nums">
                <span>{walletSol.toFixed(3)} SOL</span>
                <button
                  type="button"
                  onClick={handleDisconnectWallet}
                  aria-label="Disconnect wallet"
                  className="hover:text-vermilion transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setWalletModalOpen(true)}
              className="text-sm font-medium text-vermilion hover:underline underline-offset-4 transition-colors"
            >
              Connect Wallet
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Minimal Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-canvas/95 backdrop-blur-sm border-b border-hairline">
        <div className="flex items-center justify-between px-5 h-14">
          <button
            type="button"
            onClick={() => {
              setSelectedDropId(null);
              setActiveTab("drops");
            }}
            className="flex items-center gap-2"
          >
            <img
              src="/brand/logo-dark.jpg"
              alt="Hanga DBC"
              className="h-5 w-5 object-cover"
            />
            <span className="font-serif text-lg text-ink">hanga</span>
            <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.12em] text-vermilion">
              <span className="h-1.5 w-1.5 rounded-full bg-vermilion" />
              Devnet
            </span>
          </button>

          {walletAddress ? (
            <button
              type="button"
              onClick={handleDisconnectWallet}
              className="text-xs text-ink tabular-nums"
            >
              {shortAddress(walletAddress)}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setWalletModalOpen(true)}
              className="text-xs font-medium text-vermilion"
            >
              Connect
            </button>
          )}
        </div>

        <nav
          className="flex items-center gap-6 px-5 h-10 border-t border-hairline/60 text-xs"
          aria-label="Mobile navigation"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id && !selectedDrop;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedDropId(null);
                  setActiveTab(item.id);
                }}
                className={active ? "text-ink font-medium" : "text-stone"}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="text-stone ml-auto"
          >
            Guide
          </button>
        </nav>
      </header>

      {/* Right Main Gallery Canvas */}
      <div className="flex-1 min-w-0 flex flex-col">
        <main className="w-full max-w-[1080px] mx-auto px-5 sm:px-10 lg:px-14 py-6 sm:py-8 lg:py-9 flex-1">
          {selectedDrop ? (
            <DropTerminal
              drop={selectedDrop}
              walletAddress={walletAddress}
              walletSol={walletSol}
              userHolding={
                selectedDrop.baseMint
                  ? tokenBalances[selectedDrop.baseMint] || 0
                  : 0
              }
              activities={activities}
              onBack={() => setSelectedDropId(null)}
              onOpenWalletModal={() => setWalletModalOpen(true)}
              onRefreshDevnet={() => fetchDevnetState(walletAddress)}
              onLiveSwap={handleLiveSwap}
              onGoToRedeem={(id) => {
                setRedeemTargetDropId(id);
                setSelectedDropId(null);
                setActiveTab("redeem");
              }}
            />
          ) : activeTab === "redeem" ? (
            <RedeemStudio
              drops={allDrops}
              walletAddress={walletAddress}
              holdings={tokenBalances}
              redemptions={redemptions}
              initialDropId={redeemTargetDropId}
              onOpenWalletModal={() => setWalletModalOpen(true)}
              onLiveBurnRedeem={handleLiveBurnRedeem}
            />
          ) : activeTab === "launch" ? (
            <LaunchStudio
              walletAddress={walletAddress}
              prefill={launchPrefill}
              onOpenWalletModal={() => setWalletModalOpen(true)}
              onLiveLaunchDrop={handleLiveLaunchDrop}
            />
          ) : (
            <div className="space-y-12 sm:space-y-16 animate-gallery">
              {/* Top Editorial Strip */}
              {featuredLiveDrop && (
                <section
                  aria-label="Live exhibition status"
                  className="grid grid-cols-2 sm:grid-cols-4 gap-6 border-b border-hairline pb-6 text-xs"
                >
                  <div className="text-stone">On View</div>
                  <div>
                    <p className="text-ink font-medium">
                      {featuredLiveDrop.title}
                    </p>
                    <p className="font-serif italic text-sm text-stone tabular-nums">
                      {getCurrentPrice(featuredLiveDrop).toFixed(4)} SOL
                    </p>
                    <button
                      type="button"
                      onClick={() => setSelectedDropId(featuredLiveDrop.id)}
                      className="text-vermilion hover:underline mt-1 inline-block"
                    >
                      {"Trade $" + featuredLiveDrop.symbol}
                    </button>
                  </div>
                  <div className="hidden sm:block">
                    <p className="text-ink font-medium">Meteora DBC</p>
                    <p className="font-serif italic text-sm text-stone tabular-nums">
                      {getGraduationProgress(featuredLiveDrop).toFixed(1)}% to
                      DAMM v2
                    </p>
                    {featuredLiveDrop.poolAddress && (
                      <a
                        href={explorerAddressUrl(featuredLiveDrop.poolAddress)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-vermilion hover:underline mt-1 inline-block"
                      >
                        Pool
                      </a>
                    )}
                  </div>
                  <div className="hidden sm:block">
                    <p className="text-ink font-medium">Hanga Frames</p>
                    <p className="font-serif italic text-sm text-stone tabular-nums">
                      {featuredLiveDrop.redeemedCount}/
                      {featuredLiveDrop.editionCap} burned
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setRedeemTargetDropId(featuredLiveDrop.id);
                        setActiveTab("redeem");
                      }}
                      className="text-vermilion hover:underline mt-1 inline-block"
                    >
                      Redeem
                    </button>
                  </div>
                </section>
              )}

              {/* Restrained Gallery Statement */}
              <section className="max-w-2xl">
                <h1 className="font-serif text-4xl sm:text-[52px] leading-[1.06] tracking-[-0.015em] text-ink">
                  Limited-edition framed art, priced onchain.
                </h1>
              </section>

              {/* Hero Live Artwork Exhibition */}
              {poolsError ? (
                <div className="border border-hairline bg-surface p-6 flex items-center justify-between gap-4 text-xs">
                  <span className="text-vermilion">{poolsError}</span>
                  <button
                    type="button"
                    onClick={() => fetchDevnetState(walletAddress)}
                    className="underline text-ink"
                  >
                    Retry
                  </button>
                </div>
              ) : loadingPools && !featuredLiveDrop ? (
                <div className="h-[420px] bg-plinth animate-pulse" />
              ) : (
                featuredLiveDrop && (
                  <section className="space-y-5">
                    <div
                      onClick={() => setSelectedDropId(featuredLiveDrop.id)}
                      className="group cursor-pointer bg-plinth px-6 py-12 sm:px-16 sm:py-16 flex items-center justify-center transition-colors hover:bg-[#EAE6DE]"
                    >
                      <div className="w-[240px] sm:w-[320px] group-hover:-translate-y-1 transition-transform duration-500">
                        <FramedArtwork
                          src={featuredLiveDrop.image}
                          alt={featuredLiveDrop.title}
                          finish={featuredLiveDrop.defaultFinish}
                          size="lg"
                          priority
                        />
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 pt-1">
                      <div>
                        <p className="font-serif text-2xl sm:text-3xl text-ink">
                          {featuredLiveDrop.title}
                        </p>
                        <p className="text-sm text-stone mt-0.5 tabular-nums">
                          {featuredLiveDrop.artist} ·{" "}
                          {getCurrentPrice(featuredLiveDrop).toFixed(4)} SOL ·{" "}
                          {getRemainingPhysicalFrames(featuredLiveDrop)}/
                          {featuredLiveDrop.editionCap} left
                        </p>
                      </div>

                      <div className="flex items-center gap-4">
                        <button
                          type="button"
                          onClick={() => setSelectedDropId(featuredLiveDrop.id)}
                          className="bg-ink px-6 py-2.5 text-xs font-medium text-canvas hover:bg-ink/85 transition-colors"
                        >
                          {"Trade $" + featuredLiveDrop.symbol}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRedeemTargetDropId(featuredLiveDrop.id);
                            setActiveTab("redeem");
                          }}
                          className="text-xs text-stone hover:text-vermilion transition-colors"
                        >
                          Redeem
                        </button>
                      </div>
                    </div>
                  </section>
                )
              )}

              {/* Extra live devnet drops if any */}
              {extraLiveDrops.length > 0 && (
                <section className="space-y-6 border-t border-hairline pt-10">
                  <p className="text-xs text-stone">More live drops</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
                    {extraLiveDrops.map((drop) => (
                      <article
                        key={drop.id}
                        onClick={() => setSelectedDropId(drop.id)}
                        className="group cursor-pointer space-y-3.5"
                      >
                        <div className="bg-plinth aspect-[4/5] p-8 flex items-center justify-center">
                          <div className="w-[74%] group-hover:-translate-y-1 transition-transform duration-500">
                            <FramedArtwork
                              src={drop.image}
                              alt={drop.title}
                              finish={drop.defaultFinish}
                              size="md"
                            />
                          </div>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <div>
                            <h2 className="font-serif text-xl text-ink">
                              {drop.title}
                            </h2>
                            <p className="text-xs text-stone">{drop.artist}</p>
                          </div>
                          <span className="text-xs tabular-nums text-ink">
                            {getCurrentPrice(drop).toFixed(4)} SOL
                          </span>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              )}

              {/* Curated Hanga Editions — 3x2 Gallery Grid */}
              <section className="space-y-8 border-t border-hairline pt-10">
                <div className="flex items-baseline justify-between">
                  <p className="text-xs text-stone">Curated Editions</p>
                  <button
                    type="button"
                    onClick={() => {
                      setLaunchPrefill(null);
                      setActiveTab("launch");
                    }}
                    className="text-xs text-vermilion hover:underline"
                  >
                    New drop →
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
                  {curatedDrops.map((drop) => (
                    <article
                      key={drop.id}
                      onClick={() => openCuratedInLaunch(drop)}
                      className="group cursor-pointer space-y-3.5"
                    >
                      <div className="bg-plinth aspect-[4/5] p-8 flex items-center justify-center transition-colors group-hover:bg-[#EAE6DE]">
                        <div className="w-[74%] group-hover:-translate-y-1 transition-transform duration-500">
                          <FramedArtwork
                            src={drop.image}
                            alt={drop.title}
                            finish={drop.defaultFinish}
                            size="md"
                          />
                        </div>
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <div>
                          <h2 className="font-serif text-xl text-ink">
                            {drop.title}
                          </h2>
                          <p className="text-xs text-stone">{drop.artist}</p>
                        </div>
                        <span className="text-xs text-stone group-hover:text-vermilion transition-colors">
                          →
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            </div>
          )}
        </main>

        {/* Quiet Editorial Footer */}
        <footer className="w-full max-w-[1080px] mx-auto px-5 sm:px-10 lg:px-14 py-8 border-t border-hairline flex flex-wrap items-center justify-between gap-4 text-xs text-stone">
          <span>Hanga DBC · Solana Devnet</span>
          <div className="flex items-center gap-5">
            <a
              href={explorerAddressUrl(HANGA_DBC_CONFIG_KEY)}
              target="_blank"
              rel="noreferrer"
              className="hover:text-ink transition-colors"
            >
              Config {shortAddress(HANGA_DBC_CONFIG_KEY)}
            </a>
            <a
              href="https://www.hangaframes.art"
              target="_blank"
              rel="noreferrer"
              className="hover:text-ink transition-colors"
            >
              hangaframes.art
            </a>
          </div>
        </footer>
      </div>

      {/* Minimal "How it works" Sheet */}
      {guideOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-ink/35 backdrop-blur-[2px]"
          onClick={() => setGuideOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="How Hanga DBC works"
            className="w-full max-w-md bg-canvas h-full border-l border-hairline p-7 sm:p-9 overflow-y-auto space-y-8 animate-gallery"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="font-serif text-2xl text-ink">How it works</p>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Close guide"
                className="p-1 text-stone hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ol className="space-y-5 text-sm text-stone border-y border-hairline py-6">
              <li className="flex gap-3">
                <span className="font-serif italic text-ink">01</span>
                <span>
                  <strong className="text-ink font-medium">50-edition curve.</strong>{" "}
                  Each print launches on Meteora DBC with anti-sniper fee decay
                  (15% → 3% over 15 min).
                </span>
              </li>
              <li className="flex gap-3">
                <span className="font-serif italic text-ink">02</span>
                <span>
                  <strong className="text-ink font-medium">80% artist fees.</strong>{" "}
                  Every buy and sell streams royalties to the artist and
                  migrates to DAMM v2 at 2.79 SOL.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="font-serif italic text-ink">03</span>
                <span>
                  <strong className="text-ink font-medium">Burn to frame.</strong>{" "}
                  Burn 1 token anytime to receive a framed print from Hanga in 3
                  business days.
                </span>
              </li>
            </ol>

            <div className="space-y-2.5 text-xs">
              <p className="text-stone">Verified Solana Devnet links</p>
              <div className="divide-y divide-hairline border-y border-hairline">
                {[
                  {
                    label: "DBC Config",
                    href: explorerAddressUrl(HANGA_DBC_CONFIG_KEY),
                    val: shortAddress(HANGA_DBC_CONFIG_KEY),
                  },
                  {
                    label: "$DUSK Pool",
                    href: explorerAddressUrl(
                      HANGA_DBC_DEPLOYMENT.featuredDrop.poolAddress
                    ),
                    val: shortAddress(
                      HANGA_DBC_DEPLOYMENT.featuredDrop.poolAddress
                    ),
                  },
                  {
                    label: "$DUSK Mint",
                    href: explorerAddressUrl(
                      HANGA_DBC_DEPLOYMENT.featuredDrop.baseMint
                    ),
                    val: shortAddress(
                      HANGA_DBC_DEPLOYMENT.featuredDrop.baseMint
                    ),
                  },
                  {
                    label: "Verified Buy Tx",
                    href: explorerTxUrl(
                      HANGA_DBC_DEPLOYMENT.featuredDrop.buyTx
                    ),
                    val: shortAddress(
                      HANGA_DBC_DEPLOYMENT.featuredDrop.buyTx
                    ),
                  },
                  {
                    label: "Verified Burn Tx",
                    href: explorerTxUrl(
                      HANGA_DBC_DEPLOYMENT.featuredDrop.burnTx
                    ),
                    val: shortAddress(
                      HANGA_DBC_DEPLOYMENT.featuredDrop.burnTx
                    ),
                  },
                ].map((row) => (
                  <a
                    key={row.label}
                    href={row.href}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between py-2.5 hover:text-vermilion transition-colors"
                  >
                    <span className="text-ink">{row.label}</span>
                    <span className="inline-flex items-center gap-1 text-stone tabular-nums">
                      {row.val}
                      <ArrowUpRight className="h-3 w-3" />
                    </span>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <WalletModal
        open={walletModalOpen}
        connecting={walletConnecting}
        error={walletError}
        onClose={() => {
          setWalletModalOpen(false);
          setWalletError(null);
        }}
        onConnect={handleConnectWallet}
      />
    </div>
  );
}
