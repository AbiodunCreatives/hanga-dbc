"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Flame,
  MapPin,
  PackageCheck,
  Sparkles,
  Truck,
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
  getCurrentPrice,
  getRemainingPhysicalFrames,
} from "@/lib/dbc";
import { FramedArtwork } from "./FramedArtwork";

interface RedeemStudioProps {
  drops: ArtDrop[];
  holdings: Record<string, number>;
  redemptions: RedemptionPass[];
  initialDropId?: string | null;
  onQuickAcquire: (dropId: string) => { ok: boolean; message: string };
  onBurnRedeem: (params: {
    dropId: string;
    finish: FrameFinish;
    size: FrameSize;
    city: DeliveryCity;
    recipient: string;
  }) => { ok: boolean; pass?: RedemptionPass; message: string };
}

export function RedeemStudio({
  drops,
  holdings,
  redemptions,
  initialDropId,
  onQuickAcquire,
  onBurnRedeem,
}: RedeemStudioProps) {
  const heldDrops = drops.filter((d) => (holdings[d.id] || 0) > 0);
  const [selectedDropId, setSelectedDropId] = useState<string>(
    initialDropId || heldDrops[0]?.id || drops[0]?.id || ""
  );
  const [finish, setFinish] = useState<FrameFinish>("obsidian");
  const [size, setSize] = useState<FrameSize>("16x20");
  const [city, setCity] = useState<DeliveryCity>("Lagos");
  const [recipient, setRecipient] = useState<string>("Abiodun Faboyode");
  const [latestPass, setLatestPass] = useState<RedemptionPass | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedSig, setCopiedSig] = useState<string | null>(null);

  useEffect(() => {
    if (initialDropId) {
      setSelectedDropId(initialDropId);
    }
  }, [initialDropId]);

  const selectedDrop = drops.find((d) => d.id === selectedDropId) || drops[0];
  const heldCount = selectedDrop ? holdings[selectedDrop.id] || 0 : 0;
  const sizeSpec = FRAME_SIZES[size];
  const citySpec = DELIVERY_CITIES[city];

  function handleInstantDemoAcquire() {
    if (!selectedDrop) return;
    const res = onQuickAcquire(selectedDrop.id);
    setStatusMsg(res.message);
  }

  function handleBurn() {
    if (!selectedDrop) return;
    const res = onBurnRedeem({
      dropId: selectedDrop.id,
      finish,
      size,
      city,
      recipient: recipient.trim() || "Collector",
    });
    setStatusMsg(res.message);
    if (res.ok && res.pass) {
      setLatestPass(res.pass);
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
      {/* Section Header */}
      <div className="max-w-2xl space-y-2">
        <p className="text-xs font-mono uppercase tracking-[0.16em] text-stone">
          Burn-to-Redeem Physical Studio
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl tracking-[-0.02em] text-ink leading-[1.08]">
          Turn your edition token into a framed print on your wall.
        </h1>
        <p className="text-sm sm:text-base text-stone leading-relaxed">
          Burning 1 token permanently removes it from circulation and triggers custom archival
          printing and hardwood framing at Hanga&apos;s Lagos workshop—delivered in 3 business days.
        </p>
      </div>

      {/* Main Split Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Sunlit Architectural Wall Mockup */}
        <div className="lg:col-span-7 space-y-4">
          <div
            className="relative rounded-2xl border border-hairline overflow-hidden shadow-card-soft min-h-[460px] sm:min-h-[540px] flex flex-col items-center justify-center px-6 py-12"
            style={{
              background:
                "radial-gradient(circle at 25% 18%, #FDFCFA 0%, #EFECE5 56%, #E5E0D6 100%)",
            }}
          >
            {/* Subtle architectural daylight beam */}
            <div
              className="pointer-events-none absolute inset-0 opacity-60"
              style={{
                background:
                  "linear-gradient(115deg, rgba(255,255,255,0.65) 0%, rgba(255,255,255,0) 48%, rgba(17,17,16,0.04) 100%)",
              }}
            />

            {/* Wall specification tag */}
            <div className="absolute top-4 left-4 right-4 flex items-center justify-between text-[11px] font-mono text-stone">
              <span className="rounded-full bg-surface/85 backdrop-blur border border-hairline px-3 py-1">
                Live Wall Scale · {sizeSpec.label} ({sizeSpec.cm})
              </span>
              <span className="rounded-full bg-surface/85 backdrop-blur border border-hairline px-3 py-1">
                {FRAME_FINISHES[finish].shortLabel}
              </span>
            </div>

            {/* Dynamically Scaled Framed Print */}
            <div
              className="relative z-10 transition-transform duration-300 ease-out w-[235px] sm:w-[275px]"
              style={{ transform: `scale(${sizeSpec.scale})` }}
            >
              <FramedArtwork
                src={selectedDrop.image}
                alt={selectedDrop.title}
                finish={finish}
                size="lg"
                className="w-full"
              />
            </div>

            {/* Minimalist architectural gallery baseboard / wainscoting hint */}
            <div className="pointer-events-none absolute bottom-0 inset-x-0 h-14 border-t border-[#DCD6CA] bg-gradient-to-b from-[#EAE5DC] to-[#E2DDD2] flex items-center justify-center">
              <span className="text-[11px] font-mono tracking-wider text-stone/80 uppercase">
                Hanga Archival 310gsm Cotton Rag · Anti-Glare Museum Acrylic
              </span>
            </div>
          </div>

          {/* Selected Drop Selector Strip */}
          <div className="rounded-2xl border border-hairline bg-surface p-4 shadow-card-soft">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-stone mb-3">
              Select Edition to Preview or Redeem
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {drops.map((d) => {
                const count = holdings[d.id] || 0;
                const active = d.id === selectedDrop.id;
                return (
                  <button
                    key={d.id}
                    onClick={() => {
                      setSelectedDropId(d.id);
                      setStatusMsg(null);
                    }}
                    className={
                      "rounded-xl border p-2.5 text-left transition-all flex items-center gap-2.5 " +
                      (active
                        ? "border-ink bg-canvas shadow-sm"
                        : "border-hairline bg-surface hover:border-ink/40")
                    }
                  >
                    <img
                      src={d.image}
                      alt={d.title}
                      className="h-11 w-9 rounded object-cover border border-hairline shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-ink truncate">{d.symbol}</p>
                      <p
                        className={
                          "text-[11px] font-mono tabular-nums " +
                          (count > 0 ? "text-emerald font-medium" : "text-stone")
                        }
                      >
                        {count > 0 ? count + " held" : "0 held"}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Frame Configurator & Burn Action */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-hairline bg-surface p-6 shadow-card-soft space-y-6">
            <div className="flex items-start justify-between gap-3 border-b border-hairline pb-4">
              <div>
                <p className="text-xs font-mono text-stone">{selectedDrop.artist}</p>
                <h2 className="font-serif text-2xl text-ink mt-0.5">{selectedDrop.title}</h2>
              </div>
              <span className="rounded-full bg-canvas border border-hairline px-3 py-1 text-xs font-mono text-ink tabular-nums shrink-0">
                {getRemainingPhysicalFrames(selectedDrop)} left
              </span>
            </div>

            {/* Instant Demo Acquire helper if user holds 0 */}
            {heldCount === 0 && (
              <div className="rounded-xl border border-vermilion/25 bg-vermilion/[0.04] p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <Sparkles className="h-4 w-4 text-vermilion shrink-0 mt-0.5" />
                  <div className="text-xs leading-relaxed text-ink">
                    <p className="font-semibold">Try Instant Demo Redemption</p>
                    <p className="mt-0.5 text-stone">
                      You don&apos;t hold {selectedDrop.symbol} yet. Acquire 1 simulated token at{" "}
                      <span className="font-mono text-ink">
                        {getCurrentPrice(selectedDrop).toFixed(2)} SOL
                      </span>{" "}
                      in one click to test the full physical burn flow.
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleInstantDemoAcquire}
                  className="w-full rounded-lg bg-ink py-2.5 px-4 text-xs font-semibold text-white hover:bg-ink/90 transition-colors"
                >
                  Acquire 1 {selectedDrop.symbol} & Unlock Burn
                </button>
              </div>
            )}

            {/* Frame Finish */}
            <div className="space-y-2.5">
              <label className="text-xs font-mono uppercase tracking-[0.12em] text-stone">
                1. Frame Finish
              </label>
              <div className="grid grid-cols-1 gap-2">
                {(Object.keys(FRAME_FINISHES) as FrameFinish[]).map((key) => {
                  const f = FRAME_FINISHES[key];
                  const active = finish === key;
                  return (
                    <button
                      key={key}
                      onClick={() => setFinish(key)}
                      className={
                        "flex items-center justify-between rounded-xl border px-3.5 py-3 text-left transition-all " +
                        (active
                          ? "border-ink bg-canvas"
                          : "border-hairline bg-surface hover:border-ink/40")
                      }
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="h-6 w-6 rounded-full border border-black/15 shadow-inner shrink-0"
                          style={{ backgroundColor: f.swatch }}
                        />
                        <div>
                          <p className="text-xs font-semibold text-ink">{f.label}</p>
                          <p className="text-[11px] text-stone">{f.note}</p>
                        </div>
                      </div>
                      {active && <Check className="h-4 w-4 text-ink shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Frame Size */}
            <div className="space-y-2.5">
              <label className="text-xs font-mono uppercase tracking-[0.12em] text-stone">
                2. Gallery Size (Hanga Framing Included)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(FRAME_SIZES) as FrameSize[]).map((key) => {
                  const s = FRAME_SIZES[key];
                  const active = size === key;
                  return (
                    <button
                      key={key}
                      onClick={() => setSize(key)}
                      className={
                        "rounded-xl border p-3 text-left transition-all " +
                        (active
                          ? "border-ink bg-ink text-white"
                          : "border-hairline bg-surface text-ink hover:border-ink/40")
                      }
                    >
                      <p className="font-mono text-xs font-semibold">{s.label}</p>
                      <p
                        className={
                          "mt-0.5 text-[10px] font-mono " +
                          (active ? "text-white/75" : "text-stone")
                        }
                      >
                        {s.cm}
                      </p>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] font-mono text-emerald">{sizeSpec.ngnRef}</p>
            </div>

            {/* Delivery City & Recipient */}
            <div className="space-y-3">
              <label className="text-xs font-mono uppercase tracking-[0.12em] text-stone">
                3. Fulfillment Destination
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(DELIVERY_CITIES) as DeliveryCity[]).map((c) => (
                  <button
                    key={c}
                    onClick={() => setCity(c)}
                    className={
                      "rounded-lg border px-3 py-2 text-xs font-medium transition-all flex items-center gap-1.5 " +
                      (city === c
                        ? "border-ink bg-canvas text-ink"
                        : "border-hairline bg-surface text-stone hover:text-ink")
                    }
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    {c}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder="Recipient Name"
                className="w-full rounded-xl border border-hairline bg-canvas/50 px-3.5 py-2.5 text-sm text-ink placeholder:text-stone focus:border-ink focus:bg-surface focus:outline-none transition-colors"
              />
              <p className="text-[11px] text-stone flex items-center gap-1.5">
                <Truck className="h-3.5 w-3.5 text-ink shrink-0" />
                {citySpec.eta} · {citySpec.carrier}
              </p>
            </div>

            {/* Burn CTA */}
            <button
              onClick={handleBurn}
              disabled={heldCount < 1}
              className="w-full rounded-xl bg-vermilion py-3.5 px-5 text-sm font-semibold text-white hover:bg-vermilion/90 disabled:bg-hairline disabled:text-stone transition-all flex items-center justify-center gap-2"
            >
              <Flame className="h-4 w-4" />
              Burn 1 {selectedDrop.symbol} & Claim Framed Print
            </button>

            {statusMsg && (
              <p className="text-xs text-emerald font-medium flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {statusMsg}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Apple-Wallet-Style Hanga Physical Redemption Pass */}
      {(latestPass || redemptions.length > 0) && (
        <div className="space-y-4 pt-4 border-t border-hairline">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-mono uppercase tracking-[0.14em] text-stone">
                Verified Burn Receipts
              </p>
              <h2 className="font-serif text-3xl text-ink mt-0.5">
                Hanga Physical Redemption Passes
              </h2>
            </div>
            <span className="text-xs font-mono text-stone">
              {redemptions.length} {redemptions.length === 1 ? "Pass" : "Passes"} Issued
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {redemptions.map((pass) => (
              <div
                key={pass.id}
                className="rounded-2xl border border-ink/15 bg-ink text-white overflow-hidden shadow-frame-lg"
              >
                {/* Pass Header */}
                <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald" />
                    <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/80">
                      Hanga Physical Pass
                    </span>
                  </div>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[11px] text-white tabular-nums">
                    Edition #{pass.editionNumber} / {pass.editionCap}
                  </span>
                </div>

                {/* Pass Body */}
                <div className="p-6 flex items-start gap-5">
                  <div className="w-20 shrink-0">
                    <FramedArtwork
                      src={pass.image}
                      alt={pass.dropTitle}
                      finish={pass.finish}
                      size="sm"
                      className="w-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="font-serif text-2xl leading-tight text-white">
                      {pass.dropTitle}
                    </p>
                    <p className="text-xs text-white/65">{pass.artist}</p>
                    <div className="pt-2 grid grid-cols-2 gap-2 text-[11px] font-mono">
                      <div>
                        <span className="text-white/45 block">FRAME</span>
                        <span>
                          {FRAME_FINISHES[pass.finish].shortLabel} · {FRAME_SIZES[pass.size].label}
                        </span>
                      </div>
                      <div>
                        <span className="text-white/45 block">DELIVERY</span>
                        <span>
                          {pass.city} ({pass.etaText})
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Fulfillment Timeline */}
                <div className="px-6 py-4 bg-white/[0.04] border-t border-white/10 space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-[10px] font-mono">
                    <div className="flex items-center gap-1.5 text-emerald">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>1. Token Burned</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-white">
                      <PackageCheck className="h-3.5 w-3.5 shrink-0" />
                      <span>2. Hanga Framing</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-white/45">
                      <Truck className="h-3.5 w-3.5 shrink-0" />
                      <span>3. Doorstep Drop</span>
                    </div>
                  </div>

                  {/* Simulated Solana Burn Signature */}
                  <div className="flex items-center justify-between gap-2 rounded-lg bg-black/30 px-3 py-2 text-[11px] font-mono">
                    <span className="text-white/55 truncate">
                      Solana Burn Tx: <span className="text-white/90">{pass.burnSignature}</span>
                    </span>
                    <button
                      onClick={() => copySignature(pass.burnSignature)}
                      className="text-white/70 hover:text-white shrink-0 inline-flex items-center gap-1"
                    >
                      {copiedSig === pass.burnSignature ? (
                        <Check className="h-3.5 w-3.5 text-emerald" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
