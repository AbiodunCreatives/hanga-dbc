"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Layers, Sparkles } from "lucide-react";
import {
  ARTWORK_PRESETS,
  ArtDrop,
  FrameFinish,
  formatUsd,
  priceAtSupply,
} from "@/lib/dbc";
import { FramedArtwork } from "./FramedArtwork";
import { BondingCurveChart } from "./BondingCurveChart";

interface LaunchStudioProps {
  onPublishDrop: (drop: ArtDrop) => void;
}

export function LaunchStudio({ onPublishDrop }: LaunchStudioProps) {
  const [title, setTitle] = useState("Ikoyi Courtyard, Morning Study");
  const [artist, setArtist] = useState("Chidi Nwosu");
  const [origin, setOrigin] = useState("Lagos, Nigeria");
  const [presetId, setPresetId] = useState(ARTWORK_PRESETS[0].id);
  const [editionCap, setEditionCap] = useState<25 | 50 | 100>(50);
  const [basePriceSol, setBasePriceSol] = useState(0.5);
  const [graduationTargetSol, setGraduationTargetSol] = useState(42);
  const [creatorFeePct, setCreatorFeePct] = useState(3.5);
  const [antiSniperWindowMin, setAntiSniperWindowMin] = useState<5 | 15 | 30>(15);
  const [defaultFinish, setDefaultFinish] = useState<FrameFinish>("obsidian");

  const preset = ARTWORK_PRESETS.find((p) => p.id === presetId) || ARTWORK_PRESETS[0];

  const peakMultiplier = useMemo(() => {
    // Calibrate curve steepness cleanly from graduation target vs base price * cap
    const raw = graduationTargetSol / Math.max(1, basePriceSol * editionCap * 0.45);
    return Math.max(1.8, Math.min(5.2, Number(raw.toFixed(2))));
  }, [graduationTargetSol, basePriceSol, editionCap]);

  const peakPriceSol = priceAtSupply(basePriceSol, peakMultiplier, editionCap, editionCap);

  // Estimate total primary + 2.5x secondary volume at graduation
  const estTotalVolumeSol = graduationTargetSol * 2.4;
  const estArtistFeesSol = estTotalVolumeSol * (creatorFeePct / 100);

  function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    const cleanTitle = title.trim() || "Untitled Gallery Study";
    const cleanArtist = artist.trim() || "Independent Artist";
    const symbolBase = cleanTitle
      .replace(/[^A-Za-z]/g, "")
      .slice(0, 5)
      .toUpperCase();

    const newDrop: ArtDrop = {
      id: "custom-" + Date.now(),
      symbol: "$" + (symbolBase || "ART"),
      title: cleanTitle,
      artist: cleanArtist,
      origin: origin.trim() || "Lagos, Nigeria",
      medium: preset.medium,
      year: "2026",
      description:
        "Artist-launched Meteora DBC phygital print edition. Capped at " +
        editionCap +
        " archival framed prints with " +
        creatorFeePct.toFixed(1) +
        "% perpetual creator royalties and " +
        antiSniperWindowMin +
        "-minute anti-sniper launch protection.",
      image: preset.image,
      editionCap,
      circulatingSupply: 1,
      redeemedCount: 0,
      basePriceSol,
      peakMultiplier,
      graduationTargetSol,
      reserveSol: basePriceSol,
      volumeSol: basePriceSol,
      creatorFeePct,
      creatorFeesEarnedSol: Number((basePriceSol * (creatorFeePct / 100)).toFixed(4)),
      antiSniperWindowMin,
      graduated: false,
      defaultFinish,
    };

    onPublishDrop(newDrop);
  }

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="max-w-2xl space-y-2">
        <p className="text-xs font-mono uppercase tracking-[0.16em] text-stone">
          Artist Launch Studio
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl tracking-[-0.02em] text-ink leading-[1.08]">
          Configure a Meteora DBC print drop in sixty seconds.
        </h1>
        <p className="text-sm sm:text-base text-stone leading-relaxed">
          Set your edition cap, curve steepness, anti-sniper window, and perpetual royalty split.
          Hanga handles archival printing, framing, and 3-day delivery on every burn.
        </p>
      </div>

      {/* Split Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Form */}
        <form
          onSubmit={handlePublish}
          className="lg:col-span-6 rounded-2xl border border-hairline bg-surface p-6 sm:p-8 shadow-card-soft space-y-6"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-mono uppercase tracking-wider text-stone">
                Drop Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-hairline bg-canvas/50 px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase tracking-wider text-stone">
                Artist Name
              </label>
              <input
                type="text"
                required
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                className="w-full rounded-xl border border-hairline bg-canvas/50 px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase tracking-wider text-stone">
                Studio Origin
              </label>
              <input
                type="text"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                className="w-full rounded-xl border border-hairline bg-canvas/50 px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Artwork Style Preset */}
          <div className="space-y-2.5">
            <label className="text-xs font-mono uppercase tracking-wider text-stone">
              Curated Print Preset
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {ARTWORK_PRESETS.map((p) => {
                const active = p.id === presetId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPresetId(p.id)}
                    className={
                      "rounded-xl border p-2 text-left transition-all " +
                      (active
                        ? "border-ink bg-canvas shadow-sm"
                        : "border-hairline bg-surface hover:border-ink/40")
                    }
                  >
                    <img
                      src={p.image}
                      alt={p.label}
                      className="aspect-[3/4] w-full rounded-md object-cover mb-2"
                    />
                    <p className="text-[11px] font-medium text-ink truncate">{p.label}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Edition Cap */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-mono uppercase tracking-wider text-stone">
                Physical Edition Cap
              </label>
              <span className="font-mono text-xs font-semibold text-ink">
                {editionCap} Framed Prints
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([25, 50, 100] as const).map((cap) => (
                <button
                  key={cap}
                  type="button"
                  onClick={() => setEditionCap(cap)}
                  className={
                    "rounded-xl border py-2.5 font-mono text-xs font-medium transition-all " +
                    (editionCap === cap
                      ? "border-ink bg-ink text-white"
                      : "border-hairline bg-surface text-ink hover:border-ink/40")
                  }
                >
                  {cap} Editions
                </button>
              ))}
            </div>
          </div>

          {/* Sliders */}
          <div className="space-y-5 pt-2 border-t border-hairline">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono uppercase tracking-wider text-stone">
                  Starting Price
                </span>
                <span className="font-mono font-semibold text-ink tabular-nums">
                  {basePriceSol.toFixed(2)} SOL ({formatUsd(basePriceSol)})
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={2.5}
                step={0.05}
                value={basePriceSol}
                onChange={(e) => setBasePriceSol(Number(e.target.value))}
                className="gallery-slider"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono uppercase tracking-wider text-stone">
                  DAMM v2 Graduation Target
                </span>
                <span className="font-mono font-semibold text-ink tabular-nums">
                  {graduationTargetSol} SOL ({formatUsd(graduationTargetSol)})
                </span>
              </div>
              <input
                type="range"
                min={20}
                max={120}
                step={2}
                value={graduationTargetSol}
                onChange={(e) => setGraduationTargetSol(Number(e.target.value))}
                className="gallery-slider"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono uppercase tracking-wider text-stone">
                  Perpetual Creator Fee Split
                </span>
                <span className="font-mono font-semibold text-emerald tabular-nums">
                  {creatorFeePct.toFixed(1)}% of every trade
                </span>
              </div>
              <input
                type="range"
                min={1.0}
                max={5.0}
                step={0.5}
                value={creatorFeePct}
                onChange={(e) => setCreatorFeePct(Number(e.target.value))}
                className="gallery-slider"
              />
            </div>
          </div>

          {/* Anti-Sniper Window & Default Frame */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-hairline">
            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-stone">
                Anti-Sniper Window
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {([5, 15, 30] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setAntiSniperWindowMin(m)}
                    className={
                      "rounded-lg border py-2 font-mono text-xs transition-all " +
                      (antiSniperWindowMin === m
                        ? "border-ink bg-ink text-white"
                        : "border-hairline bg-surface text-stone hover:text-ink")
                    }
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-stone">
                Default Hanga Frame
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(["obsidian", "oak", "walnut"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setDefaultFinish(f)}
                    className={
                      "rounded-lg border py-2 text-xs capitalize transition-all " +
                      (defaultFinish === f
                        ? "border-ink bg-ink text-white"
                        : "border-hairline bg-surface text-stone hover:text-ink")
                    }
                  >
                    {f === "obsidian" ? "Black" : f}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-ink py-3.5 px-5 text-sm font-semibold text-white hover:bg-ink/90 transition-all flex items-center justify-center gap-2"
          >
            <Sparkles className="h-4 w-4" />
            Publish Drop to Live Gallery
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        {/* Right: Live Preview */}
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-6">
          {/* Framed Live Preview Card */}
          <div className="rounded-2xl border border-hairline bg-surface overflow-hidden shadow-card-soft">
            <div className="bg-[#F1EFE9] px-6 py-8 flex items-center justify-center">
              <div className="w-[190px] sm:w-[215px]">
                <FramedArtwork
                  src={preset.image}
                  alt={title}
                  finish={defaultFinish}
                  size="md"
                  className="w-full"
                />
              </div>
            </div>
            <div className="p-6 flex flex-wrap items-center justify-between gap-4 border-t border-hairline">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-stone">
                  {artist || "Artist Name"} · {origin || "Lagos"}
                </p>
                <h3 className="font-serif text-2xl text-ink mt-0.5">
                  {title || "Untitled Drop"}
                </h3>
              </div>
              <div className="text-right font-mono tabular-nums">
                <span className="text-[11px] text-stone block">Launch Floor</span>
                <span className="text-lg font-medium text-ink">
                  {basePriceSol.toFixed(2)} SOL
                </span>
              </div>
            </div>
          </div>

          {/* Live Curve Preview Card */}
          <div className="rounded-2xl border border-hairline bg-surface p-6 shadow-card-soft space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-ink" />
                <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-stone">
                  Live Bonding Curve Projection
                </h3>
              </div>
              <span className="text-[11px] font-mono text-emerald">
                {antiSniperWindowMin}m Anti-Sniper Active
              </span>
            </div>

            <BondingCurveChart
              basePriceSol={basePriceSol}
              peakMultiplier={peakMultiplier}
              editionCap={editionCap}
              currentSupply={1}
              compact
            />

            <div className="grid grid-cols-3 gap-3 pt-4 border-t border-hairline">
              <div className="rounded-xl bg-canvas p-3">
                <p className="text-[10px] font-mono uppercase tracking-wider text-stone">
                  100% Minted Price
                </p>
                <p className="mt-1 font-mono text-sm font-semibold text-ink tabular-nums">
                  {peakPriceSol.toFixed(2)} SOL
                </p>
                <p className="text-[10px] font-mono text-stone tabular-nums">
                  {formatUsd(peakPriceSol)}
                </p>
              </div>
              <div className="rounded-xl bg-canvas p-3">
                <p className="text-[10px] font-mono uppercase tracking-wider text-stone">
                  Est. Royalties
                </p>
                <p className="mt-1 font-mono text-sm font-semibold text-emerald tabular-nums">
                  {estArtistFeesSol.toFixed(2)} SOL
                </p>
                <p className="text-[10px] font-mono text-stone tabular-nums">
                  {formatUsd(estArtistFeesSol)}
                </p>
              </div>
              <div className="rounded-xl bg-canvas p-3">
                <p className="text-[10px] font-mono uppercase tracking-wider text-stone">
                  Hanga Pipeline
                </p>
                <p className="mt-1 text-xs font-semibold text-ink flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald shrink-0" />
                  Ready
                </p>
                <p className="text-[10px] font-mono text-stone">3-day ship</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
