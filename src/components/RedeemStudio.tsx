"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Flame,
  Loader2,
  MapPin,
  PackageCheck,
  Truck,
  Wallet,
} from "lucide-react";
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
import { explorerTxUrl, HANGA_DBC_DEPLOYMENT } from "@/lib/devnet-config";
import { shortAddress } from "@/lib/wallet";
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
  const selectableDrops = liveDrops.length > 0 ? liveDrops : drops;

  const [selectedDropId, setSelectedDropId] = useState<string>(
    initialDropId || selectableDrops[0]?.id || ""
  );
  const [finish, setFinish] = useState<FrameFinish>("obsidian");
  const [size, setSize] = useState<FrameSize>("16x20");
  const [city, setCity] = useState<DeliveryCity>("Lagos");
  const [recipient, setRecipient] = useState<string>("Abiodun Faboyode");
  const [busy, setBusy] = useState(false);
  const [latestPass, setLatestPass] = useState<RedemptionPass | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedSig, setCopiedSig] = useState<string | null>(null);

  useEffect(() => {
    if (initialDropId) {
      setSelectedDropId(initialDropId);
    }
  }, [initialDropId]);

  const selectedDrop =
    selectableDrops.find((d) => d.id === selectedDropId) || selectableDrops[0];
  const heldCount =
    selectedDrop && selectedDrop.baseMint
      ? holdings[selectedDrop.baseMint] || 0
      : 0;
  const sizeSpec = FRAME_SIZES[size];
  const citySpec = DELIVERY_CITIES[city];

  async function handleBurn() {
    if (!selectedDrop) return;
    if (!walletAddress) {
      onOpenWalletModal();
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await onLiveBurnRedeem({
        drop: selectedDrop,
        finish,
        size,
        city,
        recipient: recipient.trim() || "Collector",
      });
      setStatusMsg(res.message);
      if (res.ok && res.pass) {
        setLatestPass(res.pass);
      }
    } finally {
      setBusy(false);
    }
  }

  function copySignature(sig: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(sig).catch(() => {});
    }
    setCopiedSig(sig);
    setTimeout(() => setCopiedSig(null), 2000);
  }

  if (!selectedDrop) return null;

  return (
    <div className="space-y-10">
      <div className="max-w-2xl space-y-2">
        <p className="text-xs font-mono uppercase tracking-[0.16em] text-stone">
          On-Chain Burn-to-Redeem · Solana Devnet
        </p>
        <h2 className="font-serif text-3xl sm:text-4xl tracking-tight text-ink">
          Burn 1 token. Receive a real Hanga framed print.
        </h2>
        <p className="text-sm text-stone leading-relaxed">
          Burning executes a real SPL Token{" "}
          <code className="font-mono text-xs">Burn</code> instruction on Solana
          Devnet, permanently reducing the edition supply and issuing a Hanga
          fulfillment pass.
        </p>
      </div>

      {HANGA_DBC_DEPLOYMENT.featuredDrop.burnTx && (
        <div className="rounded-2xl border border-emerald-600/25 bg-emerald-600/5 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-emerald-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
            <span>
              <strong>Verified Genesis Devnet Burn:</strong> 1.0 $DUSK permanently
              burned on Solana Devnet (supply reduced from 50 → 49).
            </span>
          </div>
          <a
            href={explorerTxUrl(HANGA_DBC_DEPLOYMENT.featuredDrop.burnTx)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-mono text-xs text-emerald-800 underline underline-offset-2"
          >
            Tx {shortAddress(HANGA_DBC_DEPLOYMENT.featuredDrop.burnTx)}
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 rounded-2xl border border-hairline bg-surface p-6 space-y-5">
          <div className="rounded-xl bg-canvas p-6 flex items-center justify-center">
            <div className="w-full max-w-[240px]">
              <FramedArtwork
                src={selectedDrop.image}
                alt={selectedDrop.title}
                finish={finish}
              />
            </div>
          </div>
          <div className="space-y-1">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-stone">
              {"$" + selectedDrop.symbol} · {selectedDrop.artist}
            </p>
            <h3 className="font-serif text-2xl text-ink">{selectedDrop.title}</h3>
            <p className="text-xs text-stone">
              {FRAME_FINISHES[finish].label} · {sizeSpec.label} ({sizeSpec.cm})
            </p>
          </div>
          <div className="rounded-xl bg-canvas px-4 py-3 flex items-center justify-between text-xs">
            <span className="text-stone">Physical Frames Remaining</span>
            <span className="font-mono font-semibold text-ink">
              {getRemainingPhysicalFrames(selectedDrop)} / {selectedDrop.editionCap}
            </span>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-hairline bg-surface p-6 space-y-6">
          <div className="space-y-2">
            <label className="text-[11px] font-mono uppercase tracking-[0.12em] text-stone">
              1. Select Live Devnet Edition
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {selectableDrops.map((d) => {
                const bal = d.baseMint ? holdings[d.baseMint] || 0 : 0;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedDropId(d.id)}
                    className={
                      "rounded-xl border px-3.5 py-3 text-left transition-colors " +
                      (selectedDrop.id === d.id
                        ? "border-ink bg-ink text-canvas"
                        : "border-hairline bg-canvas text-ink hover:border-ink/40")
                    }
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium truncate">
                        {d.title}
                      </span>
                      <span className="font-mono text-[11px] opacity-80">
                        {"$" + d.symbol}
                      </span>
                    </div>
                    <p className="font-mono text-[11px] opacity-70 mt-1">
                      You hold: {bal.toFixed(4)} {d.symbol}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[11px] font-mono uppercase tracking-[0.12em] text-stone">
                2. Hardwood Frame Finish
              </label>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(FRAME_FINISHES) as FrameFinish[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFinish(f)}
                    className={
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs " +
                      (finish === f
                        ? "border-ink bg-ink text-canvas"
                        : "border-hairline bg-canvas text-ink")
                    }
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-black/15"
                      style={{ backgroundColor: FRAME_FINISHES[f].swatch }}
                    />
                    {FRAME_FINISHES[f].shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-mono uppercase tracking-[0.12em] text-stone">
                3. Gallery Print Size
              </label>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(FRAME_SIZES) as FrameSize[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSize(s)}
                    className={
                      "rounded-full border px-3 py-1.5 text-xs font-mono " +
                      (size === s
                        ? "border-ink bg-ink text-canvas"
                        : "border-hairline bg-canvas text-ink")
                    }
                  >
                    {FRAME_SIZES[s].label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[11px] font-mono uppercase tracking-[0.12em] text-stone">
                4. Delivery City
              </label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value as DeliveryCity)}
                className="w-full rounded-xl border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:outline-none"
              >
                {(Object.keys(DELIVERY_CITIES) as DeliveryCity[]).map((c) => (
                  <option key={c} value={c}>
                    {c} ({DELIVERY_CITIES[c].eta})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[11px] font-mono uppercase tracking-[0.12em] text-stone">
                5. Recipient Name
              </label>
              <input
                type="text"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                className="w-full rounded-xl border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-xl bg-canvas px-4 py-3 flex items-center justify-between text-xs text-stone">
            <span className="inline-flex items-center gap-1.5">
              <Truck className="h-3.5 w-3.5 text-ink" />
              {citySpec.carrier}
            </span>
            <span className="font-mono text-ink">{citySpec.eta}</span>
          </div>

          {!walletAddress ? (
            <button
              type="button"
              onClick={onOpenWalletModal}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-3.5 text-sm font-medium text-canvas hover:bg-ink/90 transition-colors"
            >
              <Wallet className="h-4 w-4" />
              Connect Devnet Wallet to Burn & Redeem
            </button>
          ) : (
            <button
              type="button"
              disabled={busy || heldCount < 1}
              onClick={handleBurn}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-vermilion px-5 py-3.5 text-sm font-medium text-white hover:bg-vermilion/90 disabled:opacity-50 transition-colors"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Flame className="h-4 w-4" />
              )}
              {busy
                ? "Burning 1.0 Token on Solana Devnet…"
                : heldCount < 1
                  ? "Need >= 1.0 $" + selectedDrop.symbol + " (You hold " + heldCount.toFixed(4) + ")"
                  : "Burn 1.0 $" + selectedDrop.symbol + " & Issue Hanga Pass"}
            </button>
          )}

          {statusMsg && (
            <p className="text-xs text-stone bg-canvas rounded-xl px-4 py-3 border border-hairline">
              {statusMsg}
            </p>
          )}

          {latestPass && (
            <div className="rounded-xl border border-emerald-600/30 bg-emerald-600/5 p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-900">
                  <PackageCheck className="h-4 w-4 text-emerald-700" />
                  Hanga Redemption Pass #{latestPass.editionNumber} Issued
                </span>
                <button
                  type="button"
                  onClick={() => copySignature(latestPass.burnSignature)}
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-800"
                >
                  {copiedSig === latestPass.burnSignature ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  Copy Tx
                </button>
              </div>
              <p className="text-emerald-900/80">
                <MapPin className="h-3 w-3 inline mr-1" />
                {latestPass.recipient} · {latestPass.city} · {latestPass.etaText}
              </p>
              <a
                href={explorerTxUrl(latestPass.burnSignature)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-mono text-emerald-800 underline underline-offset-2"
              >
                Verified Devnet Burn Tx {shortAddress(latestPass.burnSignature)}
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}
        </div>
      </div>

      {redemptions.length > 0 && (
        <div className="rounded-2xl border border-hairline bg-surface p-6 space-y-3">
          <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-stone">
            Your Session Redemption Passes ({redemptions.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {redemptions.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-hairline bg-canvas p-4 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-medium text-ink">
                    {p.dropTitle} · Edition #{p.editionNumber}
                  </p>
                  <p className="text-stone">
                    {FRAME_FINISHES[p.finish].shortLabel} · {FRAME_SIZES[p.size].label} · {p.city}
                  </p>
                </div>
                <a
                  href={explorerTxUrl(p.burnSignature)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-vermilion inline-flex items-center gap-1"
                >
                  Explorer
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
