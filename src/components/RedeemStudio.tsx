"use client";

import React, { useEffect, useState } from "react";
import { ArrowUpRight, Flame, Loader2 } from "lucide-react";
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
    if (!walletAddress) {
      onOpenWalletModal();
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    const res = await onLiveBurnRedeem({
      drop: activeDrop,
      finish,
      size,
      city,
      recipient: recipient.trim() || "Collector",
    });
    setSubmitting(false);
    setFeedback({
      ok: res.ok,
      message: res.message,
      signature: res.pass?.burnSignature,
    });
  }

  return (
    <div className="space-y-10 animate-gallery">
      <div className="border-b border-hairline pb-6">
        <p className="text-xs text-stone">Redeem</p>
        <h1 className="font-serif text-3xl sm:text-5xl text-ink mt-1">
          Burn 1 token for a framed print.
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        <div className="lg:col-span-6 bg-plinth px-6 py-12 sm:px-12 flex flex-col items-center justify-center gap-4">
          <div className="w-[220px] sm:w-[270px]">
            <FramedArtwork
              src={activeDrop.image}
              alt={activeDrop.title}
              finish={finish}
              size="lg"
              priority
            />
          </div>
          <p className="text-xs text-stone tabular-nums">
            {FRAME_FINISHES[finish].label} · {FRAME_SIZES[size].label} ·{" "}
            {DELIVERY_CITIES[city].eta}
          </p>
        </div>

        <form onSubmit={handleBurn} className="lg:col-span-6 space-y-6">
          {selectable.length > 1 && (
            <div className="space-y-1.5">
              <label className="text-xs text-stone">Edition</label>
              <select
                value={activeDrop.id}
                onChange={(e) => setSelectedId(e.target.value)}
                className="w-full border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:outline-none"
              >
                {selectable.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} ({"$" + d.symbol})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-baseline justify-between border-b border-hairline pb-4">
            <div>
              <p className="font-serif text-2xl text-ink">{activeDrop.title}</p>
              <p className="text-xs text-stone">{activeDrop.artist}</p>
            </div>
            <div className="text-right text-xs text-stone tabular-nums">
              <p>{remaining}/{activeDrop.editionCap} frames left</p>
              {walletAddress && (
                <p className="text-ink mt-0.5">
                  You hold {balance.toFixed(2)} {activeDrop.symbol}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs text-stone">Frame</p>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(FRAME_FINISHES) as FrameFinish[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFinish(f)}
                  className={
                    "border px-3 py-2 text-xs flex items-center gap-2 transition-colors " +
                    (finish === f
                      ? "border-ink bg-surface text-ink"
                      : "border-hairline text-stone hover:border-ink")
                  }
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-black/15 shrink-0"
                    style={{ backgroundColor: FRAME_FINISHES[f].swatch }}
                  />
                  <span className="truncate">
                    {FRAME_FINISHES[f].shortLabel}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs text-stone">Size</p>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(FRAME_SIZES) as FrameSize[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSize(s)}
                  className={
                    "border px-3 py-2 text-xs tabular-nums transition-colors " +
                    (size === s
                      ? "border-ink bg-surface text-ink"
                      : "border-hairline text-stone hover:border-ink")
                  }
                >
                  {FRAME_SIZES[s].label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs text-stone">Delivery city</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value as DeliveryCity)}
                className="w-full border border-hairline bg-surface px-3 py-2.5 text-sm text-ink focus:border-ink focus:outline-none"
              >
                {(Object.keys(DELIVERY_CITIES) as DeliveryCity[]).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-stone">Recipient</label>
              <input
                type="text"
                placeholder="Full name"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                className="w-full border border-hairline bg-surface px-3 py-2.5 text-sm text-ink focus:border-ink focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-ink py-3.5 text-sm font-medium text-canvas hover:bg-ink/85 disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Flame className="h-4 w-4" />
            )}
            <span>
              {walletAddress
                ? "Burn 1 $" + activeDrop.symbol + " & Redeem"
                : "Connect Devnet Wallet"}
            </span>
          </button>

          {feedback && (
            <div
              className={
                "text-xs " + (feedback.ok ? "text-emerald" : "text-vermilion")
              }
            >
              <p>{feedback.message}</p>
              {feedback.signature && (
                <a
                  href={explorerTxUrl(feedback.signature)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 underline mt-1"
                >
                  Explorer
                  <ArrowUpRight className="h-3 w-3" />
                </a>
              )}
            </div>
          )}
        </form>
      </div>

      {redemptions.length > 0 && (
        <div className="border-t border-hairline pt-6 space-y-3">
          <p className="text-xs text-stone">Issued frame passes</p>
          <div className="divide-y divide-hairline border-y border-hairline">
            {redemptions.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
              >
                <span className="text-ink font-medium">
                  {p.dropTitle} · Edition #{p.editionNumber} ({p.city})
                </span>
                <a
                  href={explorerTxUrl(p.burnSignature)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-vermilion hover:underline"
                >
                  Burn proof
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
