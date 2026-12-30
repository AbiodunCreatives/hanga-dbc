"use client";

import React, { useEffect, useState } from "react";
import { ArrowUpRight, Loader2, Sparkles } from "lucide-react";
import { ARTWORK_PRESETS, FrameFinish } from "@/lib/dbc";
import { explorerTxUrl } from "@/lib/devnet-config";
import { FramedArtwork } from "./FramedArtwork";

export interface LaunchPrefill {
  presetId: string;
  title: string;
  symbol: string;
  artist: string;
  origin: string;
  description: string;
  finish: FrameFinish;
}

interface LaunchStudioProps {
  walletAddress: string | null;
  prefill?: LaunchPrefill | null;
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
  prefill,
  onOpenWalletModal,
  onLiveLaunchDrop,
}: LaunchStudioProps) {
  const [presetId, setPresetId] = useState(
    prefill?.presetId || ARTWORK_PRESETS[0].id
  );
  const [title, setTitle] = useState(prefill?.title || "African Roots");
  const [symbol, setSymbol] = useState(prefill?.symbol || "ROOTS");
  const [artist, setArtist] = useState(prefill?.artist || "Hanga Studio");
  const [origin, setOrigin] = useState(prefill?.origin || "Lagos, Nigeria");
  const [description, setDescription] = useState(
    prefill?.description ||
      "50-edition framed print on Meteora DBC. Burn 1 token for 3-day Hanga delivery."
  );
  const [finish, setFinish] = useState<FrameFinish>(
    prefill?.finish || "obsidian"
  );
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    ok: boolean;
    message: string;
    signature?: string;
  } | null>(null);

  useEffect(() => {
    if (prefill) {
      setPresetId(prefill.presetId);
      setTitle(prefill.title);
      setSymbol(prefill.symbol);
      setArtist(prefill.artist || "Hanga Studio");
      setOrigin(prefill.origin);
      setDescription(prefill.description);
      setFinish(prefill.finish);
    }
  }, [prefill]);

  const activePreset =
    ARTWORK_PRESETS.find((p) => p.id === presetId) || ARTWORK_PRESETS[0];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setResult(null);
    if (!walletAddress) {
      onOpenWalletModal();
      return;
    }
    setSubmitting(true);
    try {
      const res = await onLiveLaunchDrop({
        name: title,
        symbol,
        artist: artist.trim() || "Hanga Studio",
        origin,
        description,
        image: activePreset.image,
      });
      setResult(res);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="animate-gallery space-y-6 pb-20 lg:pb-10">
      <div className="space-y-1">
        <h1 className="font-serif text-3xl sm:text-4xl text-ink">
          Launch Art Drop
        </h1>
        <p className="text-xs text-stone">
          Deploy a 50-edition Meteora DBC pool on Solana Devnet with anti-sniper
          fees and 80% artist share.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 rounded-xl border border-hairline bg-surface p-6 flex flex-col items-center space-y-4">
          <FramedArtwork
            src={activePreset.image}
            alt={title}
            finish={finish}
            size="lg"
            className="w-[210px]"
          />
          <div className="text-center">
            <p className="font-serif text-2xl text-ink">{title || "Untitled"}</p>
            <p className="text-xs text-stone">
              ${symbol.toUpperCase() || "ART"} · {artist || "Hanga Studio"} ·
              50 editions
            </p>
          </div>
          <div className="grid grid-cols-4 gap-2 w-full pt-2">
            {ARTWORK_PRESETS.slice(0, 8).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPresetId(p.id);
                  setTitle(p.label);
                }}
                className={`overflow-hidden rounded-md border aspect-square transition-all ${
                  presetId === p.id
                    ? "border-vermilion ring-1 ring-vermilion"
                    : "border-hairline opacity-70 hover:opacity-100"
                }`}
              >
                <img
                  src={p.image}
                  alt={p.label}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-xl border border-hairline bg-surface p-5 sm:p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs text-stone">Edition title</label>
              <input
                type="text"
                required
                maxLength={32}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-hairline bg-rail px-3 py-2.5 text-sm text-ink outline-none focus:border-vermilion"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-stone">Ticker symbol</label>
              <input
                type="text"
                required
                maxLength={10}
                value={symbol}
                onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                className="w-full rounded-lg border border-hairline bg-rail px-3 py-2.5 text-sm font-semibold text-ink outline-none focus:border-vermilion"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs text-stone">Artist / Studio</label>
              <input
                type="text"
                maxLength={48}
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                className="w-full rounded-lg border border-hairline bg-rail px-3 py-2.5 text-sm text-ink outline-none focus:border-vermilion"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-stone">Origin</label>
              <input
                type="text"
                maxLength={48}
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                className="w-full rounded-lg border border-hairline bg-rail px-3 py-2.5 text-sm text-ink outline-none focus:border-vermilion"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-stone">Short note</label>
            <textarea
              rows={2}
              maxLength={180}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-hairline bg-rail px-3 py-2 text-xs text-ink outline-none focus:border-vermilion resize-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-lg border border-hairline bg-rail p-3 text-center text-xs">
            <div>
              <p className="font-semibold text-ink">50</p>
              <p className="text-[11px] text-stone">Edition cap</p>
            </div>
            <div>
              <p className="font-semibold text-ink">15% → 3%</p>
              <p className="text-[11px] text-stone">Anti-sniper</p>
            </div>
            <div>
              <p className="font-semibold text-ink">~2.79 SOL</p>
              <p className="text-[11px] text-stone">DAMM v2</p>
            </div>
          </div>

          {result && (
            <div
              className={`rounded-lg border p-3 text-xs flex items-center justify-between gap-2 ${
                result.ok
                  ? "border-emerald/40 bg-emerald/10 text-ink"
                  : "border-vermilion/40 bg-vermilion/10 text-ink"
              }`}
            >
              <span>{result.message}</span>
              {result.signature && (
                <a
                  href={explorerTxUrl(result.signature)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-vermilion hover:underline shrink-0"
                >
                  Explorer
                  <ArrowUpRight className="h-3 w-3" />
                </a>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-vermilion px-4 py-3.5 text-sm font-semibold text-white hover:bg-vermilionDeep disabled:opacity-45 transition-colors"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Deploying DBC Pool…
              </>
            ) : !walletAddress ? (
              "Connect wallet to launch"
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Create Drop on Devnet
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
