"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Flame,
  Globe,
  LayoutGrid,
  List,
  LogOut,
  PlusCircle,
  RefreshCw,
  Search,
  Sparkles,
  Wallet,
} from "lucide-react";
import {
  ArtDrop,
  DELIVERY_CITIES,
  DeliveryCity,
  FrameFinish,
  FrameSize,
  INITIAL_DROPS,
  RedemptionPass,
  getCurrentPrice,
  getGraduationProgress,
  getRemainingPhysicalFrames,
} from "@/lib/dbc";
import {
  DevnetPoolsResponse,
  HANGA_DBC_CONFIG_KEY,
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

type NavTab = "board" | "launch" | "redeem" | "docs";
type SortMode = "live" | "price" | "progress";

function mapLivePoolToDrop(pool: LiveDevnetPool): ArtDrop {
  return {
    id: pool.poolAddress,
    symbol: pool.symbol,
    title: pool.name,
    artist: pool.artist || "Hanga Studio",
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
  const [activeTab, setActiveTab] = useState<NavTab>("board");
  const [liveDrops, setLiveDrops] = useState<ArtDrop[]>([]);
  const [loadingPools, setLoadingPools] = useState<boolean>(true);
  const [poolsError, setPoolsError] = useState<string | null>(null);
  const [selectedDropId, setSelectedDropId] = useState<string | null>(null);
  const [openBuyOnSelect, setOpenBuyOnSelect] = useState<boolean>(false);
  const [redeemTargetDropId, setRedeemTargetDropId] = useState<string | null>(
    null
  );
  const [launchPrefill, setLaunchPrefill] = useState<LaunchPrefill | null>(
    null
  );

  // Board controls
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sortMode, setSortMode] = useState<SortMode>("live");
  const [liveOnly, setLiveOnly] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Wallet state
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
  const allDrops = useMemo(() => {
    const liveSymbols = new Set(liveDrops.map((d) => d.symbol.toUpperCase()));
    const remainingCurated = INITIAL_DROPS.filter(
      (d) => !liveSymbols.has(d.symbol.toUpperCase())
    );
    return [...liveDrops, ...remainingCurated];
  }, [liveDrops]);

  const selectedDrop = useMemo(
    () => allDrops.find((d) => d.id === selectedDropId) || null,
    [allDrops, selectedDropId]
  );

  // Real aggregate stats from devnet pools (never invented)
  const realStats = useMemo(() => {
    const totalReserve = liveDrops.reduce((s, d) => s + d.reserveSol, 0);
    const totalArtistFees = liveDrops.reduce(
      (s, d) => s + d.creatorFeesEarnedSol,
      0
    );
    const totalRedeemed = liveDrops.reduce((s, d) => s + d.redeemedCount, 0);
    return {
      liveCount: liveDrops.length,
      totalReserve,
      totalArtistFees,
      totalRedeemed,
    };
  }, [liveDrops]);

  // Real top-bar ticker items from live devnet pools/transactions
  const tickerItems = useMemo(() => {
    const items: {
      id: string;
      label: string;
      detail: string;
      href?: string;
      onClick?: () => void;
    }[] = [];
    for (const d of liveDrops) {
      items.push({
        id: `pool-${d.id}`,
        label: `$${d.symbol}`,
        detail: `${getCurrentPrice(d).toFixed(4)} SOL · ${getRemainingPhysicalFrames(
          d
        )}/${d.editionCap} left`,
        onClick: () => {
          setSelectedDropId(d.id);
          setOpenBuyOnSelect(false);
          setActiveTab("board");
        },
      });
      if (d.recentTxs && d.recentTxs[0]) {
        items.push({
          id: `tx-${d.recentTxs[0].signature}`,
          label: `$${d.symbol} TX`,
          detail: shortAddress(d.recentTxs[0].signature),
          href: explorerTxUrl(d.recentTxs[0].signature),
        });
      }
    }
    return items;
  }, [liveDrops]);

  // Filtered + sorted board drops
  const filteredDrops = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = allDrops.filter((d) => {
      if (liveOnly && !d.isLiveDevnet) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.symbol.toLowerCase().includes(q) ||
        d.artist.toLowerCase().includes(q)
      );
    });
    if (sortMode === "price") {
      list = [...list].sort((a, b) => getCurrentPrice(b) - getCurrentPrice(a));
    } else if (sortMode === "progress") {
      list = [...list].sort(
        (a, b) => getGraduationProgress(b) - getGraduationProgress(a)
      );
    } else {
      list = [...list].sort(
        (a, b) => Number(Boolean(b.isLiveDevnet)) - Number(Boolean(a.isLiveDevnet))
      );
    }
    return list;
  }, [allDrops, liveOnly, searchQuery, sortMode]);

  // Solflare-safe wallet connect (handles boolean connect() + delayed publicKey)
  async function handleConnectWallet(id: WalletProviderId) {
    setWalletConnecting(true);
    setWalletError(null);
    try {
      const provider = getWalletProvider(id);
      if (!provider) throw new Error(id + " wallet not detected.");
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
            ? `Bought ≈ ${Number(data.estimatedOut || 0).toFixed(2)} $${params.symbol}`
            : `Sold ${params.amount} $${params.symbol} for ≈ ${Number(
                data.estimatedOut || 0
              ).toFixed(4)} SOL`,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : "Transaction cancelled.",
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
      return { ok: false, message: "Missing base mint for this drop." };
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
        editionNumber: params.drop.redeemedCount + 1,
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
        message: `Burned 1 $${params.drop.symbol} · Framed print queued`,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : "Burn cancelled.",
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
  }): Promise<{
    ok: boolean;
    message: string;
    signature?: string;
    baseMint?: string;
  }> {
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
      await fetchDevnetState(walletAddress);
      return {
        ok: true,
        signature,
        baseMint: data.baseMint,
        message: `Launched $${params.symbol} on Solana Devnet`,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : "Launch cancelled.",
      };
    }
  }

  function openDrop(dropId: string, openBuy = false) {
    setSelectedDropId(dropId);
    setOpenBuyOnSelect(openBuy);
    setActiveTab("board");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function handleLaunchFromCurated(drop: ArtDrop) {
    setLaunchPrefill({
      presetId: drop.id,
      title: drop.title,
      symbol: drop.symbol,
      artist: "Hanga Studio",
      origin: drop.origin,
      description: drop.description,
      finish: drop.defaultFinish,
    });
    setSelectedDropId(null);
    setActiveTab("launch");
  }

  const navItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: "board", label: "Board", icon: <LayoutGrid className="h-4 w-4" /> },
    {
      id: "launch",
      label: "Launch Drop",
      icon: <PlusCircle className="h-4 w-4" />,
    },
    { id: "redeem", label: "Redeem", icon: <Flame className="h-4 w-4" /> },
    { id: "docs", label: "Docs", icon: <BookOpen className="h-4 w-4" /> },
  ];

  const isViewingDrop = activeTab === "board" && Boolean(selectedDrop);

  return (
    <div className="min-h-screen bg-canvas text-ink flex">
      {/* DESKTOP LEFT SIDEBAR (OePen Fund layout) */}
      <aside className="hidden lg:flex lg:w-[228px] lg:shrink-0 lg:flex-col border-r border-hairline bg-rail sticky top-0 h-screen">
        {/* Brand */}
        <button
          type="button"
          onClick={() => {
            setSelectedDropId(null);
            setActiveTab("board");
          }}
          className="flex h-14 items-center gap-2.5 border-b border-hairline px-5 text-left"
        >
          <img
            src="/brand/logo-dark.jpg"
            alt="Hanga DBC"
            className="h-7 w-7 rounded-md border border-hairline object-cover"
          />
          <div className="flex items-center gap-2">
            <span className="font-serif text-xl tracking-tight text-ink">
              Hanga DBC
            </span>
            <span className="rounded bg-vermilion/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-vermilion">
              Devnet
            </span>
          </div>
        </button>

        {/* Main menu */}
        <div className="flex-1 px-3 py-5 space-y-6">
          <div className="space-y-1">
            <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-stone/70">
              Main Menu
            </p>
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedDropId(null);
                    setActiveTab(item.id);
                  }}
                  className={`relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-gradient-to-r from-vermilion/15 to-transparent text-ink"
                      : "text-stone hover:bg-surfaceHover/60 hover:text-ink"
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-vermilion" />
                  )}
                  <span className={active ? "text-vermilion" : "text-stone"}>
                    {item.icon}
                  </span>
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom config / links */}
        <div className="border-t border-hairline p-4 space-y-2 text-[11px] text-stone">
          <a
            href={explorerAddressUrl(HANGA_DBC_CONFIG_KEY)}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between hover:text-ink transition-colors tabular-nums"
          >
            <span>DBC Config</span>
            <span className="inline-flex items-center gap-0.5">
              {shortAddress(HANGA_DBC_CONFIG_KEY)}
              <ArrowUpRight className="h-3 w-3" />
            </span>
          </a>
          <a
            href="https://www.hangaframes.art"
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between hover:text-ink transition-colors"
          >
            <span>Hanga Store</span>
            <span className="inline-flex items-center gap-0.5">
              hangaframes.art
              <ArrowUpRight className="h-3 w-3" />
            </span>
          </a>
        </div>
      </aside>

      {/* MAIN CONTENT SHELL */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* TOP BAR WITH LIVE DEVNET TICKER + CONNECT WALLET */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-hairline bg-rail/95 backdrop-blur-md px-4 lg:px-6">
          {/* Mobile brand */}
          <button
            type="button"
            onClick={() => {
              setSelectedDropId(null);
              setActiveTab("board");
            }}
            className="flex lg:hidden items-center gap-2 shrink-0"
          >
            <img
              src="/brand/logo-dark.jpg"
              alt="Hanga DBC"
              className="h-6 w-6 rounded border border-hairline object-cover"
            />
            <span className="font-serif text-lg text-ink">Hanga</span>
            <span className="rounded bg-vermilion/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-vermilion">
              Devnet
            </span>
          </button>

          {/* Desktop Live Devnet Ticker */}
          <div className="hidden lg:flex items-center gap-2.5 min-w-0 overflow-x-auto">
            {tickerItems.length > 0 ? (
              tickerItems.slice(0, 3).map((item) =>
                item.href ? (
                  <a
                    key={item.id}
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg border border-hairline bg-surface px-3 py-1.5 text-xs whitespace-nowrap hover:border-vermilion/40 transition-colors"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald" />
                    <span className="font-semibold text-ink">{item.label}</span>
                    <span className="text-stone tabular-nums">{item.detail}</span>
                    <ArrowUpRight className="h-3 w-3 text-stone" />
                  </a>
                ) : (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    className="inline-flex items-center gap-2 rounded-lg border border-vermilion/30 bg-vermilion/10 px-3 py-1.5 text-xs whitespace-nowrap hover:bg-vermilion/15 transition-colors"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-vermilion animate-pulse" />
                    <span className="font-semibold text-ink">{item.label}</span>
                    <span className="text-ink/80 tabular-nums">{item.detail}</span>
                  </button>
                )
              )
            ) : (
              <span className="text-xs text-stone">
                {loadingPools ? "Syncing Solana Devnet…" : "Meteora DBC · Devnet"}
              </span>
            )}
          </div>

          {/* Right actions: Hanga link + Connect Wallet */}
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="https://www.hangaframes.art"
              target="_blank"
              rel="noreferrer"
              aria-label="Hanga Frames"
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-surface text-stone hover:text-ink hover:border-stone/50 transition-colors"
            >
              <Globe className="h-4 w-4" />
            </a>

            {walletAddress ? (
              <div className="flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-2.5 py-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald" />
                <span className="text-xs font-semibold text-ink tabular-nums">
                  {walletSol.toFixed(2)} SOL
                </span>
                <span className="hidden sm:inline text-xs text-stone tabular-nums">
                  · {shortAddress(walletAddress)}
                </span>
                <button
                  type="button"
                  onClick={handleDisconnectWallet}
                  aria-label="Disconnect wallet"
                  className="ml-1 rounded p-1 text-stone hover:bg-surfaceHover hover:text-ink transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setWalletError(null);
                  setWalletModalOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-hairline bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:border-vermilion/60 hover:bg-surfaceHover transition-colors"
              >
                <Wallet className="h-3.5 w-3.5 text-vermilion" />
                Connect Wallet
              </button>
            )}
          </div>
        </header>

        {/* PAGE BODY */}
        <main className="flex-1 mx-auto w-full max-w-[1280px] px-4 sm:px-6 py-5 sm:py-7">
          {poolsError && (
            <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-vermilion/40 bg-vermilion/10 px-4 py-3 text-xs text-ink">
              <span>{poolsError}</span>
              <button
                type="button"
                onClick={() => fetchDevnetState(walletAddress)}
                className="inline-flex items-center gap-1 font-semibold text-vermilion hover:underline"
              >
                <RefreshCw className="h-3 w-3" />
                Retry
              </button>
            </div>
          )}

          {/* VIEW 1: TOKEN / DROP PAGE */}
          {activeTab === "board" && selectedDrop && (
            <DropTerminal
              key={selectedDrop.id}
              drop={selectedDrop}
              walletAddress={walletAddress}
              walletSol={walletSol}
              userTokenBalance={
                selectedDrop.baseMint
                  ? tokenBalances[selectedDrop.baseMint] || 0
                  : 0
              }
              onBack={() => setSelectedDropId(null)}
              onOpenWalletModal={() => {
                setWalletError(null);
                setWalletModalOpen(true);
              }}
              onRefreshState={() => fetchDevnetState(walletAddress)}
              onLiveSwap={handleLiveSwap}
              onGoToRedeem={(id) => {
                setRedeemTargetDropId(id);
                setSelectedDropId(null);
                setActiveTab("redeem");
              }}
              onLaunchCurated={handleLaunchFromCurated}
              initialBuySheetOpen={openBuyOnSelect}
            />
          )}

          {/* VIEW 2: BOARD (DROPS HOME) */}
          {activeTab === "board" && !selectedDrop && (
            <div className="animate-gallery space-y-8 pb-20 lg:pb-10">
              {/* FEATURED LIVE DROP HERO ("King" Token Hero) */}
              {featuredLiveDrop && (
                <section className="mx-auto max-w-3xl space-y-5">
                  <div className="rounded-2xl border border-hairline bg-surface p-5 sm:p-6 shadow-frame-sm">
                    <div className="flex flex-col sm:flex-row items-center sm:items-stretch gap-6">
                      {/* Artwork */}
                      <button
                        type="button"
                        onClick={() => openDrop(featuredLiveDrop.id, false)}
                        className="shrink-0 group focus:outline-none"
                      >
                        <FramedArtwork
                          src={featuredLiveDrop.image}
                          alt={featuredLiveDrop.title}
                          finish={featuredLiveDrop.defaultFinish}
                          size="md"
                          priority
                          className="w-[170px] sm:w-[190px] group-hover:-translate-y-0.5"
                        />
                      </button>

                      {/* Info & Buy-First Actions */}
                      <div className="flex-1 min-w-0 w-full flex flex-col justify-between gap-4 text-center sm:text-left">
                        <div className="space-y-1.5">
                          <div className="inline-flex items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-vermilion/15 border border-vermilion/35 px-2.5 py-0.5 text-[11px] font-semibold text-vermilion">
                              <span className="h-1.5 w-1.5 rounded-full bg-vermilion animate-pulse" />
                              LIVE DROP
                            </span>
                            <span className="text-xs font-semibold text-stone">
                              ${featuredLiveDrop.symbol}
                            </span>
                          </div>

                          <h1 className="font-serif text-3xl sm:text-4xl text-ink tracking-tight leading-tight">
                            {featuredLiveDrop.title}
                          </h1>

                          <p className="text-xs text-stone">
                            CREATED BY:{" "}
                            <span className="font-medium text-vermilion">
                              {featuredLiveDrop.artist}
                            </span>
                          </p>

                          <p className="text-xs text-stone">
                            50-edition framed print · Burn 1 token for 3-day Hanga
                            delivery.
                          </p>
                        </div>

                        {/* Progress + Spot Price */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs tabular-nums">
                            <span className="text-stone">
                              SPOT PRICE{" "}
                              <strong className="text-ink font-semibold ml-1">
                                {getCurrentPrice(featuredLiveDrop).toFixed(4)} SOL
                              </strong>
                            </span>
                            <span className="text-stone">
                              {getRemainingPhysicalFrames(featuredLiveDrop)} /{" "}
                              {featuredLiveDrop.editionCap} left
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-rail">
                            <div
                              className="h-full rounded-full bg-emerald"
                              style={{
                                width: `${Math.max(
                                  3,
                                  Math.min(
                                    100,
                                    getGraduationProgress(featuredLiveDrop)
                                  )
                                )}%`,
                              }}
                            />
                          </div>
                        </div>

                        {/* Primary Buy + Launch CTA */}
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => openDrop(featuredLiveDrop.id, true)}
                            className="flex-1 rounded-lg bg-vermilion px-5 py-3 text-sm font-semibold text-white shadow-glow-accent hover:bg-vermilionDeep transition-colors"
                          >
                            Buy ${featuredLiveDrop.symbol}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setLaunchPrefill(null);
                              setActiveTab("launch");
                            }}
                            className="rounded-lg border border-hairline bg-ink px-5 py-3 text-sm font-semibold text-canvas hover:bg-white transition-colors"
                          >
                            Launch a Drop
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {/* REAL DEVNET STATS STRIP (4 Tiles with vermilion corner brackets) */}
              <section className="relative rounded-xl border border-hairline bg-surface/70 px-4 py-5">
                {/* Corner accents */}
                <span className="pointer-events-none absolute -bottom-px -left-px h-3.5 w-3.5 border-b-2 border-l-2 border-vermilion rounded-bl-sm" />
                <span className="pointer-events-none absolute -top-px -right-px h-3.5 w-3.5 border-t-2 border-r-2 border-vermilion rounded-tr-sm" />

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 divide-y sm:divide-y-0 lg:divide-x divide-hairline/70 text-center">
                  <div className="pt-1 sm:pt-0">
                    <p className="text-xl sm:text-2xl font-bold text-ink tabular-nums">
                      {realStats.liveCount}
                    </p>
                    <p className="text-xs text-stone mt-0.5">Live Devnet Drops</p>
                  </div>
                  <div className="pt-3 sm:pt-0">
                    <p className="text-xl sm:text-2xl font-bold text-ink tabular-nums">
                      {realStats.totalReserve.toFixed(2)} SOL
                    </p>
                    <p className="text-xs text-stone mt-0.5">Curve Liquidity</p>
                  </div>
                  <div className="pt-3 lg:pt-0">
                    <p className="text-xl sm:text-2xl font-bold text-ink tabular-nums">
                      {realStats.totalArtistFees.toFixed(4)} SOL
                    </p>
                    <p className="text-xs text-stone mt-0.5">Artist Fees (80%)</p>
                  </div>
                  <div className="pt-3 lg:pt-0">
                    <p className="text-xl sm:text-2xl font-bold text-ink tabular-nums">
                      {realStats.totalRedeemed}
                    </p>
                    <p className="text-xs text-stone mt-0.5">Frames Redeemed</p>
                  </div>
                </div>
              </section>

              {/* SEARCH + SORT + LIVE TOGGLE + VIEW SWITCHER */}
              <section className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search art drops or ticker…"
                    className="w-full rounded-lg border border-hairline bg-surface pl-10 pr-4 py-2.5 text-xs text-ink outline-none focus:border-vermilion placeholder:text-stone"
                  />
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as SortMode)}
                    aria-label="Sort drops"
                    className="rounded-lg border border-hairline bg-surface px-3 py-2.5 text-xs text-ink outline-none focus:border-vermilion"
                  >
                    <option value="live">Live First</option>
                    <option value="price">Price: High → Low</option>
                    <option value="progress">Curve Progress</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setLiveOnly((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors ${
                      liveOnly
                        ? "border-vermilion bg-vermilion/15 text-ink"
                        : "border-hairline bg-surface text-stone hover:text-ink"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        liveOnly ? "bg-vermilion" : "bg-stone/50"
                      }`}
                    />
                    Live Only
                  </button>

                  <div className="hidden sm:flex items-center rounded-lg border border-hairline bg-surface p-0.5">
                    <button
                      type="button"
                      onClick={() => setViewMode("grid")}
                      aria-label="Grid view"
                      className={`rounded-md p-2 transition-colors ${
                        viewMode === "grid"
                          ? "bg-surfaceHover text-ink"
                          : "text-stone hover:text-ink"
                      }`}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("list")}
                      aria-label="List view"
                      className={`rounded-md p-2 transition-colors ${
                        viewMode === "list"
                          ? "bg-surfaceHover text-ink"
                          : "text-stone hover:text-ink"
                      }`}
                    >
                      <List className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </section>

              {/* 4-COLUMN DROP CARD GRID (OR LIST VIEW) */}
              {viewMode === "grid" ? (
                <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {filteredDrops.map((drop) => {
                    const isLive = Boolean(drop.isLiveDevnet);
                    const price = getCurrentPrice(drop);
                    const progress = getGraduationProgress(drop);
                    const rem = getRemainingPhysicalFrames(drop);
                    return (
                      <article
                        key={drop.id}
                        className="group flex flex-col overflow-hidden rounded-xl border border-hairline bg-surface hover:border-stone/50 transition-all"
                      >
                        {/* Artwork Top */}
                        <button
                          type="button"
                          onClick={() => openDrop(drop.id, false)}
                          className="relative aspect-[4/3] w-full overflow-hidden bg-[#0D0D11] text-left focus:outline-none"
                        >
                          <img
                            src={drop.image}
                            alt={drop.title}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                          />
                          <span
                            className={`absolute top-2.5 right-2.5 rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider backdrop-blur-md ${
                              isLive
                                ? "bg-vermilion text-white"
                                : "bg-black/70 text-stone border border-white/10"
                            }`}
                          >
                            {isLive ? "Live · DBC" : "Coming Soon"}
                          </span>
                        </button>

                        {/* Card Body */}
                        <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
                          <div className="space-y-1">
                            <p className="text-[10px] uppercase tracking-wider text-stone">
                              Created by:{" "}
                              <span className="font-semibold text-vermilion">
                                {drop.artist}
                              </span>
                            </p>
                            <button
                              type="button"
                              onClick={() => openDrop(drop.id, false)}
                              className="block text-left"
                            >
                              <h2 className="text-base font-semibold text-ink group-hover:text-vermilion transition-colors">
                                {drop.title}{" "}
                                <span className="text-xs font-normal text-stone">
                                  (${drop.symbol})
                                </span>
                              </h2>
                            </button>
                            <p className="line-clamp-1 text-xs text-stone">
                              {drop.description}
                            </p>
                          </div>

                          <div className="space-y-2.5 pt-1">
                            {isLive ? (
                              <>
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between text-[11px] tabular-nums">
                                    <span className="font-semibold text-ink">
                                      {price.toFixed(4)} SOL
                                    </span>
                                    <span className="text-stone">
                                      {rem}/{drop.editionCap} left
                                    </span>
                                  </div>
                                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-rail">
                                    <div
                                      className="h-full rounded-full bg-emerald"
                                      style={{
                                        width: `${Math.max(
                                          3,
                                          Math.min(100, progress)
                                        )}%`,
                                      }}
                                    />
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => openDrop(drop.id, true)}
                                  className="w-full rounded-lg bg-vermilion py-2 text-xs font-semibold text-white hover:bg-vermilionDeep transition-colors"
                                >
                                  Buy ${drop.symbol}
                                </button>
                              </>
                            ) : (
                              <div className="flex items-center justify-between border-t border-hairline pt-2.5">
                                <span className="text-[11px] font-medium uppercase tracking-wider text-stone">
                                  Coming soon
                                </span>
                                <button
                                  type="button"
                                  onClick={() => openDrop(drop.id, false)}
                                  className="text-[11px] font-medium text-ink/80 hover:text-vermilion transition-colors"
                                >
                                  Preview →
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </section>
              ) : (
                <section className="rounded-xl border border-hairline bg-surface divide-y divide-hairline">
                  {filteredDrops.map((drop) => {
                    const isLive = Boolean(drop.isLiveDevnet);
                    return (
                      <div
                        key={drop.id}
                        className="flex items-center justify-between gap-4 p-3.5 hover:bg-surfaceHover/60 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => openDrop(drop.id, false)}
                          className="flex items-center gap-3.5 min-w-0 text-left"
                        >
                          <img
                            src={drop.image}
                            alt={drop.title}
                            loading="lazy"
                            className="h-12 w-12 rounded-lg object-cover border border-hairline shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-ink truncate">
                              {drop.title}{" "}
                              <span className="text-xs font-normal text-stone">
                                (${drop.symbol})
                              </span>
                            </p>
                            <p className="text-xs text-stone truncate">
                              {drop.artist} · {drop.origin}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-4 shrink-0">
                          {isLive ? (
                            <>
                              <div className="hidden sm:block text-right tabular-nums">
                                <p className="text-xs font-semibold text-ink">
                                  {getCurrentPrice(drop).toFixed(4)} SOL
                                </p>
                                <p className="text-[11px] text-stone">
                                  {getRemainingPhysicalFrames(drop)}/
                                  {drop.editionCap} left
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => openDrop(drop.id, true)}
                                className="rounded-lg bg-vermilion px-4 py-2 text-xs font-semibold text-white hover:bg-vermilionDeep"
                              >
                                Buy
                              </button>
                            </>
                          ) : (
                            <span className="rounded-md border border-hairline bg-rail px-2.5 py-1 text-[11px] text-stone">
                              Coming soon
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </section>
              )}
            </div>
          )}

          {/* VIEW 3: LAUNCH DROP */}
          {activeTab === "launch" && (
            <LaunchStudio
              walletAddress={walletAddress}
              prefill={launchPrefill}
              onOpenWalletModal={() => {
                setWalletError(null);
                setWalletModalOpen(true);
              }}
              onLiveLaunchDrop={handleLiveLaunchDrop}
            />
          )}

          {/* VIEW 4: REDEEM STUDIO */}
          {activeTab === "redeem" && (
            <RedeemStudio
              drops={allDrops}
              walletAddress={walletAddress}
              holdings={tokenBalances}
              redemptions={redemptions}
              initialDropId={redeemTargetDropId}
              onOpenWalletModal={() => {
                setWalletError(null);
                setWalletModalOpen(true);
              }}
              onLiveBurnRedeem={handleLiveBurnRedeem}
            />
          )}

          {/* VIEW 5: DOCS */}
          {activeTab === "docs" && (
            <div className="animate-gallery max-w-2xl space-y-5 pb-20 lg:pb-10">
              <div className="space-y-1">
                <h1 className="font-serif text-3xl sm:text-4xl text-ink">
                  How Hanga DBC Works
                </h1>
                <p className="text-xs text-stone">
                  Meteora Dynamic Bonding Curve · Solana Devnet · Fulfilled by Hanga
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-hairline bg-surface p-5 space-y-1.5">
                  <p className="text-xs font-semibold text-vermilion">01 · Curve</p>
                  <h2 className="text-sm font-semibold text-ink">
                    50-Edition Bonding Curve
                  </h2>
                  <p className="text-xs text-stone leading-relaxed">
                    Every art drop launches with 50 capped tokens. Price moves
                    along Meteora&apos;s DBC curve as collectors buy and sell.
                  </p>
                </div>

                <div className="rounded-xl border border-hairline bg-surface p-5 space-y-1.5">
                  <p className="text-xs font-semibold text-vermilion">
                    02 · Royalties
                  </p>
                  <h2 className="text-sm font-semibold text-ink">
                    Anti-Sniper + 80% Artist Share
                  </h2>
                  <p className="text-xs text-stone leading-relaxed">
                    Launch fees decay from 15% to 3% over 15 minutes to deter
                    bots. 80% of all trading fees accrue to the artist.
                  </p>
                </div>

                <div className="rounded-xl border border-hairline bg-surface p-5 space-y-1.5">
                  <p className="text-xs font-semibold text-vermilion">
                    03 · Graduation
                  </p>
                  <h2 className="text-sm font-semibold text-ink">
                    Meteora DAMM v2 Pool
                  </h2>
                  <p className="text-xs text-stone leading-relaxed">
                    At ~2.79 SOL in reserve, liquidity migrates automatically
                    into a Meteora DAMM v2 pool for perpetual trading.
                  </p>
                </div>

                <div className="rounded-xl border border-hairline bg-surface p-5 space-y-1.5">
                  <p className="text-xs font-semibold text-vermilion">
                    04 · Physical Print
                  </p>
                  <h2 className="text-sm font-semibold text-ink">
                    Burn 1 Token → Framed Art
                  </h2>
                  <p className="text-xs text-stone leading-relaxed">
                    Holders can burn 1 token anytime to redeem a museum-framed
                    print shipped by Hanga within 3 business days.
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-hairline bg-surface p-4 flex items-center justify-between text-xs">
                <span className="text-stone">Devnet DBC Config</span>
                <a
                  href={explorerAddressUrl(HANGA_DBC_CONFIG_KEY)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-vermilion hover:underline tabular-nums"
                >
                  {shortAddress(HANGA_DBC_CONFIG_KEY)}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* MOBILE BOTTOM NAVIGATION (hidden when viewing a Drop so the Sticky Buy Bar owns the bottom) */}
      {!isViewingDrop && (
        <nav className="fixed bottom-0 inset-x-0 z-30 lg:hidden border-t border-hairline bg-rail/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
          <div className="grid grid-cols-4">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedDropId(null);
                    setActiveTab(item.id);
                  }}
                  className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${
                    active ? "text-vermilion" : "text-stone hover:text-ink"
                  }`}
                >
                  {item.icon}
                  <span>{item.label === "Launch Drop" ? "Launch" : item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <WalletModal
        open={walletModalOpen}
        connecting={walletConnecting}
        error={walletError}
        onClose={() => setWalletModalOpen(false)}
        onConnect={handleConnectWallet}
      />
    </div>
  );
}
