"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  Flame,
  LogOut,
  Plus,
  RefreshCw,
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
  TradeRecord,
  formatUsd,
  getCurrentPrice,
  getGraduationProgress,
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
import { LaunchStudio } from "./LaunchStudio";
import { WalletModal } from "./WalletModal";

type Tab = "drops" | "redeem" | "launch";

function mapLivePoolToDrop(pool: LiveDevnetPool): ArtDrop {
  return {
    id: pool.poolAddress,
    symbol: pool.symbol,
    title: pool.name,
    artist: pool.artist,
    origin: pool.origin,
    medium: "Archival Pigment Print · 310gsm Hahnemuhle Rag",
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

  const previewDrops = useMemo(
    () => INITIAL_DROPS.filter((d) => d.symbol !== "DUSK"),
    []
  );
  const allDrops = useMemo(
    () => [...liveDrops, ...previewDrops],
    [liveDrops, previewDrops]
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
      if (!provider) {
        throw new Error(id + " wallet extension not detected.");
      }
      const res = await provider.connect();
      const pubkey =
        (res && "publicKey" in res && res.publicKey?.toBase58()) ||
        provider.publicKey?.toBase58();
      if (!pubkey) {
        throw new Error("Wallet connected without returning a public key.");
      }
      setWalletProvider(provider);
      setWalletAddress(pubkey);
      setWalletModalOpen(false);
    } catch (err) {
      setWalletError(
        err instanceof Error ? err.message : "Wallet connection cancelled."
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
            ? "Bought ~" +
              Number(data.estimatedOut || 0).toFixed(4) +
              " " +
              params.symbol +
              " on Solana Devnet!"
            : "Sold " +
              params.amount +
              " " +
              params.symbol +
              " for ~" +
              Number(data.estimatedOut || 0).toFixed(4) +
              " SOL on Solana Devnet!",
      };
    } catch (err) {
      return {
        ok: false,
        message:
          err instanceof Error ? err.message : "Devnet swap transaction failed.",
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
      return { ok: false, message: "Drop has no devnet token mint." };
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
        message:
          "Burned 1.0 " +
          params.drop.symbol +
          " on Solana Devnet and issued Hanga Frame Pass #" +
          pass.editionNumber +
          ".",
      };
    } catch (err) {
      return {
        ok: false,
        message:
          err instanceof Error ? err.message : "Devnet burn transaction failed.",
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
        message:
          "Launched " +
          params.name +
          " ($" +
          params.symbol +
          ") live on Solana Devnet!",
      };
    } catch (err) {
      return {
        ok: false,
        message:
          err instanceof Error ? err.message : "Devnet pool creation failed.",
      };
    }
  }

  const totalLiveReserveSol = useMemo(
    () => liveDrops.reduce((acc, d) => acc + d.reserveSol, 0),
    [liveDrops]
  );
  const totalLiveBurned = useMemo(
    () => liveDrops.reduce((acc, d) => acc + d.redeemedCount, 0),
    [liveDrops]
  );

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedDropId(null);
              setActiveTab("drops");
            }}
            className="flex items-center gap-2.5 text-left"
          >
            <img
              src="/brand/logo-dark.jpg"
              alt="Hanga DBC"
              className="h-8 w-8 rounded-lg object-cover border border-hairline"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-serif text-xl tracking-tight text-ink leading-none">
                  Hanga DBC
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-vermilion/10 px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.12em] text-vermilion">
                  <span className="h-1.5 w-1.5 rounded-full bg-vermilion" />
                  Devnet
                </span>
              </div>
              <p className="hidden sm:block text-[10px] font-mono text-stone tracking-wide">
                Meteora Dynamic Bonding Curve · Phygital Art
              </p>
            </div>
          </button>

          <nav className="hidden md:flex items-center gap-1 rounded-full border border-hairline bg-surface p-1">
            {(
              [
                { id: "drops", label: "Live Drops" },
                { id: "redeem", label: "Burn & Redeem" },
                { id: "launch", label: "Launch Drop" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setSelectedDropId(null);
                  setActiveTab(t.id);
                }}
                className={
                  "rounded-full px-4 py-1.5 text-xs font-medium transition-colors " +
                  (activeTab === t.id && !selectedDrop
                    ? "bg-ink text-canvas"
                    : "text-stone hover:text-ink")
                }
              >
                {t.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {walletAddress ? (
              <div className="flex items-center gap-1.5 rounded-full border border-hairline bg-surface pl-3 pr-1.5 py-1">
                <span className="font-mono text-xs text-ink tabular-nums">
                  {walletSol.toFixed(3)} SOL
                </span>
                <span className="text-hairline">|</span>
                <span className="font-mono text-xs text-stone">
                  {shortAddress(walletAddress)}
                </span>
                <button
                  type="button"
                  onClick={handleDisconnectWallet}
                  title="Disconnect wallet"
                  className="rounded-full p-1 text-stone hover:bg-canvas hover:text-ink"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setWalletModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-medium text-canvas hover:bg-ink/90 transition-colors"
              >
                <Wallet className="h-3.5 w-3.5" />
                <span>Connect Wallet</span>
              </button>
            )}
          </div>
        </div>

        <div className="md:hidden border-t border-hairline px-4 py-2 flex items-center justify-around bg-canvas">
          {(
            [
              { id: "drops", label: "Live Drops" },
              { id: "redeem", label: "Burn & Redeem" },
              { id: "launch", label: "Launch Drop" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSelectedDropId(null);
                setActiveTab(t.id);
              }}
              className={
                "rounded-full px-3.5 py-1 text-xs font-medium " +
                (activeTab === t.id && !selectedDrop
                  ? "bg-ink text-canvas"
                  : "text-stone")
              }
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-8 sm:py-12 flex-1">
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
            onGoToRedeem={(dropId) => {
              setSelectedDropId(null);
              setRedeemTargetDropId(dropId);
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
            onOpenWalletModal={() => setWalletModalOpen(true)}
            onLiveLaunchDrop={handleLiveLaunchDrop}
          />
        ) : (
          <div className="space-y-12">
            <section className="space-y-6">
              <div className="max-w-3xl space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-hairline bg-surface px-3 py-1 text-[11px] font-mono text-stone">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" />
                  LIVE ON SOLANA DEVNET · METEORA DYNAMIC BONDING CURVE → DAMM V2
                </div>
                <h1 className="font-serif text-4xl sm:text-6xl tracking-tight text-ink leading-[1.05]">
                  Limited-edition African art, priced onchain and framed in 3 days.
                </h1>
                <p className="text-sm sm:text-base text-stone max-w-2xl leading-relaxed">
                  Hanga DBC launches capped 50-edition wall prints on Meteora’s
                  Dynamic Bonding Curve with anti-sniper fee decay, 80% perpetual
                  artist fees, DAMM v2 graduation, and 1-token burn-to-redeem
                  physical fulfillment by{" "}
                  <a
                    href="https://www.hangaframes.art"
                    target="_blank"
                    rel="noreferrer"
                    className="text-ink underline underline-offset-2 hover:text-vermilion"
                  >
                    Hanga
                  </a>
                  .
                </p>
              </div>

              <div className="rounded-2xl border border-hairline bg-surface p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-ink">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Verified Solana Devnet Deployment
                  </div>
                  <button
                    type="button"
                    onClick={() => fetchDevnetState(walletAddress)}
                    className="inline-flex items-center gap-1 text-[11px] font-mono text-stone hover:text-ink"
                  >
                    <RefreshCw
                      className={
                        "h-3 w-3 " + (loadingPools ? "animate-spin" : "")
                      }
                    />
                    Refresh RPC
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-[11px] font-mono">
                  <a
                    href={explorerAddressUrl(HANGA_DBC_CONFIG_KEY)}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-xl border border-hairline bg-canvas px-3 py-2 hover:border-ink/40 transition-colors"
                  >
                    <span className="block text-[10px] text-stone">
                      DBC Config
                    </span>
                    <span className="inline-flex items-center gap-1 text-ink mt-0.5">
                      {shortAddress(HANGA_DBC_CONFIG_KEY)}
                      <ExternalLink className="h-2.5 w-2.5 text-stone" />
                    </span>
                  </a>
                  <a
                    href={explorerAddressUrl(
                      HANGA_DBC_DEPLOYMENT.featuredDrop.poolAddress
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-xl border border-hairline bg-canvas px-3 py-2 hover:border-ink/40 transition-colors"
                  >
                    <span className="block text-[10px] text-stone">
                      $DUSK Pool
                    </span>
                    <span className="inline-flex items-center gap-1 text-ink mt-0.5">
                      {shortAddress(
                        HANGA_DBC_DEPLOYMENT.featuredDrop.poolAddress
                      )}
                      <ExternalLink className="h-2.5 w-2.5 text-stone" />
                    </span>
                  </a>
                  <a
                    href={explorerAddressUrl(
                      HANGA_DBC_DEPLOYMENT.featuredDrop.baseMint
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-xl border border-hairline bg-canvas px-3 py-2 hover:border-ink/40 transition-colors"
                  >
                    <span className="block text-[10px] text-stone">
                      $DUSK Mint
                    </span>
                    <span className="inline-flex items-center gap-1 text-ink mt-0.5">
                      {shortAddress(HANGA_DBC_DEPLOYMENT.featuredDrop.baseMint)}
                      <ExternalLink className="h-2.5 w-2.5 text-stone" />
                    </span>
                  </a>
                  <a
                    href={explorerTxUrl(
                      HANGA_DBC_DEPLOYMENT.featuredDrop.buyTx
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-xl border border-hairline bg-canvas px-3 py-2 hover:border-ink/40 transition-colors"
                  >
                    <span className="block text-[10px] text-stone">
                      Live Buy Tx
                    </span>
                    <span className="inline-flex items-center gap-1 text-ink mt-0.5">
                      {shortAddress(HANGA_DBC_DEPLOYMENT.featuredDrop.buyTx)}
                      <ExternalLink className="h-2.5 w-2.5 text-stone" />
                    </span>
                  </a>
                  <a
                    href={explorerTxUrl(
                      HANGA_DBC_DEPLOYMENT.featuredDrop.burnTx
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-xl border border-hairline bg-canvas px-3 py-2 hover:border-ink/40 transition-colors"
                  >
                    <span className="block text-[10px] text-stone">
                      Live Burn Tx
                    </span>
                    <span className="inline-flex items-center gap-1 text-ink mt-0.5">
                      {shortAddress(HANGA_DBC_DEPLOYMENT.featuredDrop.burnTx)}
                      <ExternalLink className="h-2.5 w-2.5 text-stone" />
                    </span>
                  </a>
                </div>
              </div>
            </section>

            <section className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-emerald-700">
                    On-Chain · Solana Devnet
                  </p>
                  <h2 className="font-serif text-2xl sm:text-3xl text-ink">
                    Active DBC Art Drops ({liveDrops.length})
                  </h2>
                </div>
                <div className="flex items-center gap-4 text-xs font-mono text-stone">
                  <span>Reserve: {totalLiveReserveSol.toFixed(4)} SOL</span>
                  <span>Burned: {totalLiveBurned} frames</span>
                  <button
                    type="button"
                    onClick={() => setActiveTab("launch")}
                    className="inline-flex items-center gap-1 rounded-full bg-ink px-3.5 py-1.5 text-xs font-sans font-medium text-canvas hover:bg-ink/90"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Launch New Drop
                  </button>
                </div>
              </div>

              {poolsError && (
                <div className="rounded-xl border border-vermilion/30 bg-vermilion/5 px-4 py-3 text-xs text-vermilion">
                  {poolsError}
                </div>
              )}

              {loadingPools && liveDrops.length === 0 ? (
                <div className="rounded-2xl border border-hairline bg-surface p-10 text-center text-sm text-stone">
                  Reading live Meteora DBC pools from Solana Devnet…
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {liveDrops.map((drop) => {
                    const spot = getCurrentPrice(drop);
                    const prog = getGraduationProgress(drop);
                    return (
                      <div
                        key={drop.id}
                        className="group rounded-2xl border border-hairline bg-surface p-6 hover:border-ink/40 transition-all flex flex-col justify-between gap-5"
                      >
                        <div className="flex flex-col sm:flex-row gap-5">
                          <div className="w-full sm:w-36 shrink-0 rounded-xl bg-canvas p-3 flex items-center justify-center">
                            <FramedArtwork
                              src={drop.image}
                              alt={drop.title}
                              finish={drop.defaultFinish}
                            />
                          </div>
                          <div className="flex-1 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/10 px-2.5 py-0.5 text-[10px] font-mono uppercase tracking-[0.12em] text-emerald-700">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                                Live · Devnet
                              </span>
                              <span className="font-mono text-xs text-stone">
                                {"$" + drop.symbol}
                              </span>
                            </div>
                            <h3 className="font-serif text-2xl text-ink">
                              {drop.title}
                            </h3>
                            <p className="text-xs text-stone">
                              {drop.artist} · {drop.origin}
                            </p>
                            <div className="pt-2 flex items-baseline gap-2">
                              <span className="font-mono text-lg font-semibold tabular-nums text-ink">
                                {spot.toFixed(4)} SOL
                              </span>
                              <span className="font-mono text-xs text-stone">
                                ({formatUsd(spot)})
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex justify-between text-[11px] font-mono text-stone">
                            <span>
                              Reserve: {drop.reserveSol.toFixed(4)} /{" "}
                              {drop.graduationTargetSol.toFixed(2)} SOL
                            </span>
                            <span>{prog.toFixed(2)}% to DAMM v2</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-canvas overflow-hidden">
                            <div
                              className="h-full rounded-full bg-vermilion transition-all"
                              style={{ width: Math.max(2, prog) + "%" }}
                            />
                          </div>
                          <div className="flex justify-between text-[11px] font-mono text-stone pt-1">
                            <span>
                              Burned for Frames: {drop.redeemedCount} /{" "}
                              {drop.editionCap}
                            </span>
                            <span>
                              Artist Fees: {drop.creatorFeesEarnedSol.toFixed(4)}{" "}
                              SOL
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-2 border-t border-hairline">
                          <button
                            type="button"
                            onClick={() => setSelectedDropId(drop.id)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-ink px-4 py-2.5 text-xs font-medium text-canvas hover:bg-ink/90 transition-colors"
                          >
                            Trade on Devnet Curve
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRedeemTargetDropId(drop.id);
                              setActiveTab("redeem");
                            }}
                            className="inline-flex items-center gap-1 rounded-full border border-hairline px-3.5 py-2.5 text-xs font-medium text-ink hover:border-ink transition-colors"
                          >
                            <Flame className="h-3.5 w-3.5 text-vermilion" />
                            Redeem
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="space-y-5">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-stone">
                  Curated Catalog · Ready to Deploy on Devnet
                </p>
                <h2 className="font-serif text-2xl text-ink">
                  Upcoming Hanga Editions
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                {previewDrops.map((drop) => (
                  <div
                    key={drop.id}
                    className="rounded-2xl border border-hairline bg-surface/70 p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="rounded-xl bg-canvas p-4 flex items-center justify-center">
                      <div className="w-32">
                        <FramedArtwork
                          src={drop.image}
                          alt={drop.title}
                          finish={drop.defaultFinish}
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <span className="inline-block rounded-full border border-hairline px-2 py-0.5 text-[10px] font-mono uppercase text-stone">
                        Preview · Not Yet Deployed
                      </span>
                      <h3 className="font-serif text-xl text-ink">
                        {drop.title}
                      </h3>
                      <p className="text-xs text-stone">
                        {drop.artist} · {drop.origin}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("launch")}
                      className="w-full rounded-full border border-hairline bg-canvas py-2 text-xs font-medium text-ink hover:border-ink transition-colors"
                    >
                      Launch on Devnet →
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>

      <footer className="border-t border-hairline bg-surface/60 py-6 mt-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 text-xs text-stone">
          <div className="flex items-center gap-2">
            <img
              src="/brand/logo-light.jpg"
              alt="Hanga DBC"
              className="h-5 w-5 rounded object-cover border border-hairline"
            />
            <span>
              Hanga DBC · Built for Meteora #Shipmas on Solana Devnet
            </span>
          </div>
          <div className="flex items-center gap-4 font-mono text-[11px]">
            <a
              href={explorerAddressUrl(HANGA_DBC_CONFIG_KEY)}
              target="_blank"
              rel="noreferrer"
              className="hover:text-ink"
            >
              Config {shortAddress(HANGA_DBC_CONFIG_KEY)}
            </a>
            <a
              href="https://www.hangaframes.art"
              target="_blank"
              rel="noreferrer"
              className="hover:text-ink"
            >
              hangaframes.art
            </a>
          </div>
        </div>
      </footer>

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
