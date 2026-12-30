"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Sparkles,
  Wallet,
} from "lucide-react";
import { ARTWORK_PRESETS, FrameFinish } from "@/lib/dbc";
import {
  HANGA_DBC_CONFIG_KEY,
  HANGA_DBC_DEPLOYMENT,
  explorerAddressUrl,
  explorerTxUrl,
} from "@/lib/devnet-config";
import { shortAddress } from "@/lib/wallet";
import { FramedArtwork } from "./FramedArtwork";

interface LaunchStudioProps {
  walletAddress: string | null;
  onOpenWalletModal: () => void;
  onLiveLaunchDrop: (params: {
    name: string;
    symbol: string;
    artist: string;
    origin: string;
    description: string;
    image: string;
  }) => Promise<{
    ok: boolean;
    message: string;
    signature?: string;
    baseMint?: string;
  }>;
}

export function LaunchStudio({
  walletAddress,
  onOpenWalletModal,
  onLiveLaunchDrop,
}: LaunchStudioProps) {
  const [title, setTitle] = useState("Indigo Study IV");
  const [symbol, setSymbol] = useState("INDIGO");
  const [artist, setArtist] = useState("Amara Okafor");
  const [origin, setOrigin] = useState("Abeokuta, Nigeria");
  const [description, setDescription] = useState(
    "Contemporary Yoruba adire indigo resist-dye geometry on 310gsm Hahnemuhle cotton rag. Burn 1 token anytime for a framed print shipped by Hanga."
  );
  const [presetId, setPresetId] = useState(
    ARTWORK_PRESETS[1]?.id || ARTWORK_PRESETS[0].id
  );
  const [defaultFinish, setDefaultFinish] = useState<FrameFinish>("obsidian");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    ok: boolean;
    message: string;
    signature?: string;
    baseMint?: string;
  } | null>(null);

  const preset =
    ARTWORK_PRESETS.find((p) => p.id === presetId) || ARTWORK_PRESETS[0];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!walletAddress) {
      onOpenWalletModal();
      return;
    }
    setBusy(true);
    setResult(null);
    try {
      const res = await onLiveLaunchDrop({
        name: title.trim() || "Untitled Edition",
        symbol: symbol.trim().toUpperCase() || "ART",
        artist: artist.trim() || "Independent Artist",
        origin: origin.trim() || "Lagos, Nigeria",
        description: description.trim(),
        image: preset.image,
      });
      setResult(res);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="max-w-2xl space-y-2">
        <p className="text-xs font-mono uppercase tracking-[0.16em] text-stone">
          Real Devnet Pool Factory · Meteora DBC
        </p>
        <h2 className="font-serif text-3xl sm:text-4xl tracking-tight text-ink">
          Launch a 50-edition phygital art drop on Solana Devnet.
        </h2>
        <p className="text-sm text-stone leading-relaxed">
          Every drop deploys a real SPL token mint and Meteora Dynamic Bonding
          Curve pool under the verified Hanga DBC config (
          <a
            href={explorerAddressUrl(HANGA_DBC_CONFIG_KEY)}
            target="_blank"
            rel="noreferrer"
            className="font-mono text-ink underline underline-offset-2 hover:text-vermilion"
          >
            {shortAddress(HANGA_DBC_CONFIG_KEY)}
          </a>
          ).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-2xl border border-hairline bg-surface p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-[11px] font-mono uppercase tracking-[0.12em] text-stone">
                Artwork Title
              </label>
              <input
                type="text"
                required
                maxLength={32}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase tracking-[0.12em] text-stone">
                Ticker
              </label>
              <input
                type="text"
                required
                maxLength={10}
                value={symbol}
                onChange={(e) =>
                  setSymbol(
                    e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")
                  )
                }
                className="w-full rounded-xl border border-hairline bg-canvas px-3.5 py-2.5 font-mono text-sm text-ink focus:border-ink focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase tracking-[0.12em] text-stone">
                Artist Name
              </label>
              <input
                type="text"
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                className="w-full rounded-xl border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase tracking-[0.12em] text-stone">
                Studio Origin
              </label>
              <input
                type="text"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                className="w-full rounded-xl border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-mono uppercase tracking-[0.12em] text-stone">
              Select Print Artwork
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {ARTWORK_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPresetId(p.id)}
                  className={
                    "rounded-xl border p-1.5 text-left transition-colors " +
                    (presetId === p.id
                      ? "border-ink bg-ink text-canvas"
                      : "border-hairline bg-canvas text-ink hover:border-ink/40")
                  }
                >
                  <img
                    src={p.image}
                    alt={p.label}
                    className="w-full aspect-square object-cover rounded-lg"
                  />
                  <p className="text-[10px] font-mono truncate mt-1.5 px-1">
                    {p.label}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-mono uppercase tracking-[0.12em] text-stone">
              Curator Note
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:outline-none"
            />
          </div>

          <div className="rounded-xl border border-hairline bg-canvas p-4 space-y-2 text-xs">
            <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-stone">
              Enforced On-Chain by Hanga DBC Config
            </p>
            <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
              <div>Supply: 50 Editions</div>
              <div>Start Price: 0.03 SOL</div>
              <div>Anti-Sniper: 15% → 3% (15m)</div>
              <div>Artist Fee: 80% of Fees</div>
              <div>
                Graduation: ~{HANGA_DBC_DEPLOYMENT.curveParams.migrationQuoteThresholdSol.toFixed(2)} SOL
              </div>
              <div>Migration: Meteora DAMM v2</div>
            </div>
          </div>

          {!walletAddress ? (
            <button
              type="button"
              onClick={onOpenWalletModal}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-3.5 text-sm font-medium text-canvas hover:bg-ink/90 transition-colors"
            >
              <Wallet className="h-4 w-4" />
              Connect Devnet Wallet to Launch Pool
            </button>
          ) : (
            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-vermilion px-5 py-3.5 text-sm font-medium text-white hover:bg-vermilion/90 disabled:opacity-50 transition-colors"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {busy
                ? "Deploying DBC Pool on Solana Devnet…"
                : "Deploy Live DBC Pool on Devnet (~0.02 SOL)"}
              {!busy && <ArrowRight className="h-4 w-4" />}
            </button>
          )}

          {result && (
            <div
              className={
                "rounded-xl border px-4 py-3 text-xs space-y-1.5 " +
                (result.ok
                  ? "border-emerald-600/30 bg-emerald-600/5 text-emerald-900"
                  : "border-vermilion/30 bg-vermilion/5 text-vermilion")
              }
            >
              <div className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{result.message}</span>
              </div>
              {result.signature && (
                <div className="flex flex-wrap gap-3 pt-1 font-mono">
                  <a
                    href={explorerTxUrl(result.signature)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 underline underline-offset-2"
                  >
                    Launch Tx <ExternalLink className="h-3 w-3" />
                  </a>
                  {result.baseMint && (
                    <a
                      href={explorerAddressUrl(result.baseMint)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 underline underline-offset-2"
                    >
                      Mint {shortAddress(result.baseMint)}{" "}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}
            </div>
          )}
        </form>

        <div className="lg:col-span-5 rounded-2xl border border-hairline bg-surface p-6 space-y-5">
          <div className="rounded-xl bg-canvas p-6 flex items-center justify-center">
            <div className="w-full max-w-[230px]">
              <FramedArtwork
                src={preset.image}
                alt={title}
                finish={defaultFinish}
              />
            </div>
          </div>
          <div className="flex justify-center gap-2">
            {(["obsidian", "oak", "walnut"] as FrameFinish[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setDefaultFinish(f)}
                className={
                  "rounded-full border px-3 py-1 text-[11px] capitalize " +
                  (defaultFinish === f
                    ? "border-ink bg-ink text-canvas"
                    : "border-hairline bg-canvas text-stone")
                }
              >
                {f}
              </button>
            ))}
          </div>
          <div className="space-y-1 border-t border-hairline pt-4">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-stone">
              {"$" + (symbol || "ART")} · 50 Editions · Solana Devnet
            </p>
            <h3 className="font-serif text-2xl text-ink">
              {title || "Untitled Edition"}
            </h3>
            <p className="text-xs text-stone">
              {artist} · {origin}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
