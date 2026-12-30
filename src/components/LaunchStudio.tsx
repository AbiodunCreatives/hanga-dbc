"use client";

import React, { useEffect, useState } from "react";
import { ArrowUpRight, Loader2 } from "lucide-react";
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
  const [artist, setArtist] = useState(prefill?.artist || "Adaeze Nwosu");
  const [origin, setOrigin] = useState(prefill?.origin || "Enugu, Nigeria");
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
      setArtist(prefill.artist);
      setOrigin(prefill.origin);
      setDescription(prefill.description);
      setFinish(prefill.finish);
    }
  }, [prefill]);

  const activePreset =
    ARTWORK_PRESETS.find((p) => p.id === presetId) || ARTWORK_PRESETS[0];

  async function handleLaunch(e: React.FormEvent) {
    e.preventDefault();
    if (!walletAddress) {
      onOpenWalletModal();
      return;
    }
    setSubmitting(true);
    setResult(null);
    const res = await onLiveLaunchDrop({
      name: title.trim(),
      symbol: symbol.trim().toUpperCase().replace(/^\$/, ""),
      artist: artist.trim(),
      origin: origin.trim(),
      description: description.trim(),
      image: activePreset.image,
    });
    setSubmitting(false);
    setResult(res);
  }

  return (
    <div className="space-y-10 animate-gallery">
      <div className="border-b border-hairline pb-6">
        <p className="text-xs text-stone">Launch</p>
        <h1 className="font-serif text-3xl sm:text-5xl text-ink mt-1">
          Deploy a 50-edition art drop.
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-plinth px-6 py-12 sm:px-12 flex flex-col items-center justify-center gap-4">
            <div className="w-[220px] sm:w-[270px]">
              <FramedArtwork
                src={activePreset.image}
                alt={title}
                finish={finish}
                size="lg"
                priority
              />
            </div>
            <p className="text-xs text-stone">
              50 editions · 80% artist fees · DAMM v2 at 2.79 SOL
            </p>
          </div>

          <div className="grid grid-cols-7 gap-2">
            {ARTWORK_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPresetId(p.id);
                  setTitle(p.label);
                }}
                title={p.label}
                className={
                  "aspect-[3/4] overflow-hidden border transition-all " +
                  (presetId === p.id
                    ? "border-ink ring-1 ring-ink"
                    : "border-hairline opacity-70 hover:opacity-100")
                }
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

        <form onSubmit={handleLaunch} className="lg:col-span-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs text-stone">Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-stone">Ticker</label>
              <input
                type="text"
                required
                maxLength={10}
                value={symbol}
                onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                className="w-full border border-hairline bg-surface px-3.5 py-2.5 text-sm uppercase text-ink focus:border-ink focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs text-stone">Artist</label>
              <input
                type="text"
                required
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                className="w-full border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-stone">City</label>
              <input
                type="text"
                required
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                className="w-full border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-stone">Note</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:outline-none resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-ink py-3.5 text-sm font-medium text-canvas hover:bg-ink/85 disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {walletAddress
                ? "Deploy Pool on Solana Devnet"
                : "Connect Devnet Wallet"}
            </span>
          </button>

          {result && (
            <div
              className={
                "text-xs " + (result.ok ? "text-emerald" : "text-vermilion")
              }
            >
              <p>{result.message}</p>
              {result.signature && (
                <a
                  href={explorerTxUrl(result.signature)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 underline mt-1"
                >
                  View on Explorer
                  <ArrowUpRight className="h-3 w-3" />
                </a>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
