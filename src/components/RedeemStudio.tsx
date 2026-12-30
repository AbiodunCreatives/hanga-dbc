"use client";

import React, { useEffect, useState } from "react";
import { ArrowUpRight, CheckCircle2, Flame, Loader2 } from "lucide-react";
import {
  ArtDrop,
  DELIVERY_CITIES,
  DeliveryCity,
  FRAME_FINISHES,
  FRAME_SIZES,
  FrameFinish,
  FrameSize,
  RedemptionPass,
  getRemainingPhysicalFrames,
} from "@/lib/dbc";
import { explorerTxUrl } from "@/lib/devnet-config";
import { FramedArtwork } from "./FramedArtwork";

interface RedeemStudioProps {
  drops: ArtDrop[];
  walletAddress: string | null;
  holdings: Record<string, number>;
  redemptions: RedemptionPass[];
  initialDropId?: string | null;
  onOpenWalletModal: () => void;
  onLiveBurnRedeem: (params: {
    drop: ArtDrop;
    finish: FrameFinish;
    size: FrameSize;
    city: DeliveryCity;
    recipient: string;
  }) => Promise<{ ok: boolean; pass?: RedemptionPass; message: string }>;
}

export function RedeemStudio({
  drops,
  walletAddress,
  holdings,
  redemptions,
  initialDropId,
  onOpenWalletModal,
  onLiveBurnRedeem,
}: RedeemStudioProps) {
  const liveDrops = drops.filter((d) => d.isLiveDevnet);
  const selectable = liveDrops.length > 0 ? liveDrops : drops;

  const [selectedId, setSelectedId] = useState<string>(
    initialDropId || selectable[0]?.id || ""
  );
  const [finish, setFinish] = useState<FrameFinish>("obsidian");
  const [size, setSize] = useState<FrameSize>("16x20");
  const [city, setCity] = useState<DeliveryCity>("Lagos");
  const [recipient, setRecipient] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
    signature?: string;
  } | null>(null);

  useEffect(() => {
    if (initialDropId && selectable.some((d) => d.id === initialDropId)) {
      setSelectedId(initialDropId);
    }
  }, [initialDropId, selectable]);

  const activeDrop =
    selectable.find((d) => d.id === selectedId) || selectable[0];

  if (!activeDrop) {
    return <p className="text-sm text-stone">Loading live drops…</p>;
  }

  const balance = activeDrop.baseMint ? holdings[activeDrop.baseMint] || 0 : 0;
  const remaining = getRemainingPhysicalFrames(activeDrop);

  async function handleBurn(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!walletAddress) {
      onOpenWalletModal();
      return;
    }
    if (balance < 1) {
      setFeedback({
        ok: false,
        message: `Hold at least 1 $${activeDrop.symbol} to burn for a framed print.`,
      });
      return;
    }
    setSubmitting(true);
    try {
      const res = await onLiveBurnRedeem({
        drop: activeDrop,
        finish,
        size,
        city,
        recipient: recipient.trim() || "Collector",
      });
      setFeedback({
        ok: res.ok,
        message: res.message,
        signature: res.pass?.burnSignature,
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="animate-gallery space-y-6 pb-20 lg:pb-10">
      <div className="space-y-1">
        <h1 className="font-serif text-3xl sm:text-4xl text-ink">
          Redeem Framed Print
        </h1>
        <p className="text-xs text-stone">
          Burn 1 edition token on Devnet · Fulfilled by Hanga within 3 business days.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Preview */}
        <div className="lg:col-span-5 rounded-xl border border-hairline bg-surface p-6 flex flex-col items-center justify-center space-y-4">
          <FramedArtwork
            src={activeDrop.image}
            alt={activeDrop.title}
            finish={finish}
            size="lg"
            className="w-[220px]"
          />
          <div className="text-center">
            <p className="font-serif text-2xl text-ink">{activeDrop.title}</p>
            <p className="text-xs text-stone">
              {activeDrop.artist} · {FRAME_FINISHES[finish].shortLabel} ·{" "}
              {FRAME_SIZES[size].label}
            </p>
          </div>
        </div>

        {/* Form */}
        <form
          onSubmit={handleBurn}
          className="lg:col-span-7 rounded-xl border border-hairline bg-surface p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-hairline pb-3 text-xs">
            <span className="text-stone">Edition balance</span>
            <span className="font-semibold text-ink tabular-nums">
              {walletAddress
                ? `${balance.toFixed(2)} $${activeDrop.symbol}`
                : "Wallet not connected"}{" "}
              · {remaining}/{activeDrop.editionCap} left
            </span>
          </div>

          {selectable.length > 1 && (
            <div className="space-y-1.5">
              <label className="text-xs text-stone">Drop</label>
              <select
                value={activeDrop.id}
                onChange={(e) => setSelectedId(e.target.value)}
                className="w-full rounded-lg border border-hairline bg-rail px-3 py-2.5 text-sm text-ink outline-none focus:border-vermilion"
              >
                {selectable.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} (${d.symbol})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Finish */}
          <div className="space-y-2">
            <label className="text-xs text-stone">Frame finish</label>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(FRAME_FINISHES) as FrameFinish[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFinish(f)}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors ${
                    finish === f
                      ? "border-vermilion bg-vermilion/15 text-ink"
                      : "border-hairline bg-rail text-stone hover:text-ink"
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded-full border border-white/20 shrink-0"
                    style={{ backgroundColor: FRAME_FINISHES[f].swatch }}
                  />
                  <span className="truncate">
                    {FRAME_FINISHES[f].shortLabel}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Size */}
          <div className="space-y-2">
            <label className="text-xs text-stone">Print size (included)</label>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(FRAME_SIZES) as FrameSize[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSize(s)}
                  className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                    size === s
                      ? "border-vermilion bg-vermilion/15 text-ink"
                      : "border-hairline bg-rail text-stone hover:text-ink"
                  }`}
                >
                  <p className="text-xs font-semibold">{FRAME_SIZES[s].label}</p>
                  <p className="text-[11px] opacity-75">{FRAME_SIZES[s].cm}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Delivery City + Recipient */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs text-stone">Delivery city</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value as DeliveryCity)}
                className="w-full rounded-lg border border-hairline bg-rail px-3 py-2.5 text-xs text-ink outline-none focus:border-vermilion"
              >
                {(Object.keys(DELIVERY_CITIES) as DeliveryCity[]).map((c) => (
                  <option key={c} value={c}>
                    {c} ({DELIVERY_CITIES[c].eta})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-stone">Recipient name</label>
              <input
                type="text"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-lg border border-hairline bg-rail px-3 py-2.5 text-xs text-ink outline-none focus:border-vermilion placeholder:text-stone/50"
              />
            </div>
          </div>

          {feedback && (
            <div
              className={`rounded-lg border p-3 text-xs flex items-center justify-between gap-2 ${
                feedback.ok
                  ? "border-emerald/40 bg-emerald/10 text-ink"
                  : "border-vermilion/40 bg-vermilion/10 text-ink"
              }`}
            >
              <span className="flex items-center gap-2">
                {feedback.ok && <CheckCircle2 className="h-4 w-4 text-emerald" />}
                {feedback.message}
              </span>
              {feedback.signature && (
                <a
                  href={explorerTxUrl(feedback.signature)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-vermilion hover:underline shrink-0"
                >
                  Explorer
                  <ArrowUpRight className="h-3 w-3" />
                </a>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || (Boolean(walletAddress) && balance < 1)}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-vermilion px-4 py-3.5 text-sm font-semibold text-white hover:bg-vermilionDeep disabled:opacity-45 transition-colors"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Confirm burn in wallet…
              </>
            ) : !walletAddress ? (
              "Connect wallet to redeem"
            ) : (
              <>
                <Flame className="h-4 w-4" />
                Burn 1 ${activeDrop.symbol} &amp; Redeem
              </>
            )}
          </button>
        </form>
      </div>

      {redemptions.length > 0 && (
        <div className="rounded-xl border border-hairline bg-surface p-5 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-stone">
            Your Redemption Passes
          </h2>
          <div className="divide-y divide-hairline">
            {redemptions.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-ink">
                    {r.dropTitle} · #{r.editionNumber}/{r.editionCap}
                  </p>
                  <p className="text-stone">
                    {FRAME_FINISHES[r.finish].shortLabel} ·{" "}
                    {FRAME_SIZES[r.size].label} · {r.city} ({r.etaText})
                  </p>
                </div>
                <a
                  href={explorerTxUrl(r.burnSignature)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-vermilion hover:underline"
                >
                  Burn Tx
                  <ArrowUpRight className="h-3 w-3" />
                </a>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
