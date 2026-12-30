"use client";

import React, { useMemo, useState } from "react";
import { ArtDrop, getCurrentPrice, getGraduationProgress } from "@/lib/dbc";

interface CurveChartProps {
  drop: ArtDrop;
}

export function CurveChart({ drop }: CurveChartProps) {
  const [range, setRange] = useState<"curve" | "zoom">("curve");

  const spotPrice = getCurrentPrice(drop);
  const progressPct = getGraduationProgress(drop);
  const basePrice = drop.basePriceSol || 0.03;
  const maxPrice = Math.max(basePrice * (drop.peakMultiplier || 6.67), spotPrice * 1.4);

  const { pathD, areaD, currentPoint, yTicks } = useMemo(() => {
    const w = 640;
    const h = 240;
    const padL = 12;
    const padR = 68;
    const padT = 18;
    const padB = 26;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const maxX = range === "zoom" ? Math.max(25, Math.min(100, progressPct * 4 + 15)) : 100;
    const steps = 40;
    const pts: { x: number; y: number; pct: number; price: number }[] = [];

    for (let i = 0; i <= steps; i++) {
      const pct = (i / steps) * maxX;
      const frac = pct / 100;
      // Exponential-like DBC curve from basePrice to maxPrice
      const price = basePrice * Math.pow(maxPrice / basePrice, frac);
      pts.push({ x: 0, y: 0, pct, price });
    }

    const yMin = basePrice * 0.85;
    const yMax = Math.max(pts[pts.length - 1].price * 1.12, spotPrice * 1.25);

    const mapX = (pct: number) => padL + (pct / maxX) * plotW;
    const mapY = (p: number) =>
      padT + plotH - ((p - yMin) / Math.max(0.0001, yMax - yMin)) * plotH;

    for (const pt of pts) {
      pt.x = mapX(pt.pct);
      pt.y = mapY(pt.price);
    }

    const d = pts
      .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(" ");

    const curPct = Math.min(maxX, Math.max(0, progressPct));
    const cx = mapX(curPct);
    const cy = mapY(spotPrice);

    // Filled area only up to current spot progress
    const filledPts = pts.filter((p) => p.pct <= curPct);
    filledPts.push({ x: cx, y: cy, pct: curPct, price: spotPrice });
    const aD =
      filledPts.length > 1
        ? filledPts
            .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
            .join(" ") +
          ` L ${cx.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${padL} ${(padT + plotH).toFixed(1)} Z`
        : "";

    const ticks = [0, 0.33, 0.66, 1].map((t) => {
      const price = yMin + (yMax - yMin) * t;
      return { price, y: mapY(price) };
    });

    return {
      pathD: d,
      areaD: aD,
      currentPoint: { x: cx, y: cy, price: spotPrice },
      yTicks: ticks,
    };
  }, [basePrice, maxPrice, progressPct, range, spotPrice]);

  return (
    <div className="rounded-xl border border-hairline bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-ink">
            ${drop.symbol} / SOL
          </span>
          <span className="text-xs text-stone">Meteora DBC Curve</span>
          <span className="inline-flex items-center gap-1 rounded bg-emerald/10 px-1.5 py-0.5 text-[11px] font-medium text-emerald tabular-nums">
            {spotPrice.toFixed(4)} SOL
          </span>
        </div>
        <div className="flex items-center gap-1 rounded-lg bg-rail p-0.5 border border-hairline">
          <button
            type="button"
            onClick={() => setRange("curve")}
            className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
              range === "curve"
                ? "bg-surfaceHover text-ink"
                : "text-stone hover:text-ink"
            }`}
          >
            Full Curve
          </button>
          <button
            type="button"
            onClick={() => setRange("zoom")}
            className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
              range === "zoom"
                ? "bg-surfaceHover text-ink"
                : "text-stone hover:text-ink"
            }`}
          >
            Near Spot
          </button>
        </div>
      </div>

      <div className="relative px-2 py-3 bg-[#0D0D11]">
        <svg
          viewBox="0 0 640 240"
          className="w-full h-[210px] sm:h-[240px]"
          role="img"
          aria-label={`${drop.symbol} bonding curve price chart`}
        >
          <defs>
            <linearGradient id="dbcFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22C55E" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#22C55E" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal gridlines + right price axis */}
          {yTicks.map((t, i) => (
            <g key={i}>
              <line
                x1="12"
                y1={t.y}
                x2="572"
                y2={t.y}
                stroke="#1E1E26"
                strokeDasharray="3 3"
              />
              <text
                x="580"
                y={t.y + 3}
                fill="#71717A"
                fontSize="10"
                className="tabular-nums"
              >
                {t.price.toFixed(4)}
              </text>
            </g>
          ))}

          {/* Filled progress area */}
          {areaD && <path d={areaD} fill="url(#dbcFill)" />}

          {/* Full curve trajectory */}
          <path
            d={pathD}
            fill="none"
            stroke="#3F3F4A"
            strokeWidth="2"
            strokeDasharray="4 4"
          />

          {/* Current horizontal price line */}
          <line
            x1="12"
            y1={currentPoint.y}
            x2="572"
            y2={currentPoint.y}
            stroke="#E05A33"
            strokeWidth="1"
            strokeOpacity="0.65"
            strokeDasharray="3 3"
          />

          {/* Right axis active spot pill */}
          <rect
            x="574"
            y={currentPoint.y - 9}
            width="60"
            height="18"
            rx="4"
            fill="#E05A33"
          />
          <text
            x="604"
            y={currentPoint.y + 3}
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="10"
            fontWeight="600"
            className="tabular-nums"
          >
            {spotPrice.toFixed(4)}
          </text>

          {/* Current live spot marker */}
          <circle
            cx={currentPoint.x}
            cy={currentPoint.y}
            r="9"
            fill="#E05A33"
            fillOpacity="0.22"
          />
          <circle
            cx={currentPoint.x}
            cy={currentPoint.y}
            r="4.5"
            fill="#E05A33"
            stroke="#09090B"
            strokeWidth="1.5"
          />

          {/* Bottom axis labels */}
          <text x="14" y="232" fill="#71717A" fontSize="10">
            0% Launch ({basePrice.toFixed(3)} SOL)
          </text>
          <text x="570" y="232" textAnchor="end" fill="#71717A" fontSize="10">
            {range === "zoom" ? "Near-term curve" : `100% DAMM v2 (~${drop.graduationTargetSol.toFixed(2)} SOL)`}
          </text>
        </svg>
      </div>
    </div>
  );
}
