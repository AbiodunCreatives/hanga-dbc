"use client";

import React, { useMemo, useState } from "react";
import { getCurvePoints, priceAtSupply, SOL_USD } from "@/lib/dbc";

interface BondingCurveChartProps {
  basePriceSol: number;
  peakMultiplier: number;
  editionCap: number;
  currentSupply: number;
  previewSupply?: number;
  previewMode?: "buy" | "sell";
  graduationSupplyRatio?: number;
  compact?: boolean;
}

export function BondingCurveChart({
  basePriceSol,
  peakMultiplier,
  editionCap,
  currentSupply,
  previewSupply,
  previewMode = "buy",
  graduationSupplyRatio = 0.85,
  compact = false,
}: BondingCurveChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 560;
  const height = compact ? 200 : 236;
  const pad = { top: 22, right: 20, bottom: 34, left: 52 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const points = useMemo(
    () => getCurvePoints(basePriceSol, peakMultiplier, editionCap, 48),
    [basePriceSol, peakMultiplier, editionCap]
  );

  const maxPrice = useMemo(() => {
    const peak = priceAtSupply(basePriceSol, peakMultiplier, editionCap, editionCap);
    return peak * 1.12;
  }, [basePriceSol, peakMultiplier, editionCap]);

  const xOf = (s: number) => pad.left + (Math.max(0, Math.min(editionCap, s)) / editionCap) * plotW;
  const yOf = (p: number) => pad.top + plotH - (p / maxPrice) * plotH;

  const linePath = useMemo(() => {
    return points
      .map((pt, i) => `${i === 0 ? "M" : "L"} ${xOf(pt.supply).toFixed(2)} ${yOf(pt.price).toFixed(2)}`)
      .join(" ");
  }, [points, editionCap, maxPrice]);

  const areaPath = useMemo(() => {
    if (!points.length) return "";
    const firstX = xOf(points[0].supply).toFixed(2);
    const lastX = xOf(points[points.length - 1].supply).toFixed(2);
    const baseY = (pad.top + plotH).toFixed(2);
    return `${linePath} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
  }, [linePath, points, plotH]);

  const impactAreaPath = useMemo(() => {
    if (previewSupply === undefined || previewSupply === currentSupply) return null;
    const lo = Math.max(0, Math.min(currentSupply, previewSupply));
    const hi = Math.min(editionCap, Math.max(currentSupply, previewSupply));
    if (hi - lo < 0.05) return null;

    const segSteps = 16;
    const segPts: { x: number; y: number }[] = [];
    for (let i = 0; i <= segSteps; i++) {
      const s = lo + ((hi - lo) * i) / segSteps;
      const p = priceAtSupply(basePriceSol, peakMultiplier, editionCap, s);
      segPts.push({ x: xOf(s), y: yOf(p) });
    }
    const baseY = pad.top + plotH;
    const topStr = segPts
      .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`)
      .join(" ");
    return `${topStr} L ${segPts[segPts.length - 1].x.toFixed(2)} ${baseY.toFixed(2)} L ${segPts[0].x.toFixed(2)} ${baseY.toFixed(2)} Z`;
  }, [previewSupply, currentSupply, editionCap, basePriceSol, peakMultiplier, maxPrice]);

  const currentPrice = priceAtSupply(basePriceSol, peakMultiplier, editionCap, currentSupply);
  const currentX = xOf(currentSupply);
  const currentY = yOf(currentPrice);

  const previewPrice =
    previewSupply !== undefined
      ? priceAtSupply(basePriceSol, peakMultiplier, editionCap, previewSupply)
      : null;

  const gradSupply = editionCap * graduationSupplyRatio;
  const gradX = xOf(gradSupply);

  const yTicks = [0, maxPrice * 0.33, maxPrice * 0.66, maxPrice * 0.98];
  const xTicks = [0, Math.round(editionCap / 2), editionCap];

  const hoveredPoint = hoverIdx !== null ? points[hoverIdx] : null;
  const impactColor = previewMode === "buy" ? "#C84B28" : "#1E6F50";

  return (
    <div className="relative w-full select-none">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Meteora Dynamic Bonding Curve Price Chart"
        onMouseLeave={() => setHoverIdx(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = ((e.clientX - rect.left) / rect.width) * width;
          const ratio = Math.max(0, Math.min(1, (relX - pad.left) / plotW));
          const idx = Math.round(ratio * (points.length - 1));
          setHoverIdx(idx);
        }}
      >
        <defs>
          <linearGradient id="dbcFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#111110" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#111110" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {yTicks.map((t, idx) => {
          const y = yOf(t);
          return (
            <g key={idx}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                stroke="#E6E3DC"
                strokeWidth="1"
              />
              <text
                x={pad.left - 10}
                y={y + 3.5}
                textAnchor="end"
                className="fill-[#6E6B64] font-mono text-[10px]"
              >
                {t.toFixed(2)}
              </text>
            </g>
          );
        })}

        <text
          x={pad.left - 10}
          y={pad.top - 8}
          textAnchor="end"
          className="fill-[#6E6B64] font-mono text-[9px] uppercase tracking-wider"
        >
          SOL
        </text>

        {xTicks.map((s) => (
          <text
            key={s}
            x={xOf(s)}
            y={height - 10}
            textAnchor={s === 0 ? "start" : s === editionCap ? "end" : "middle"}
            className="fill-[#6E6B64] font-mono text-[10px]"
          >
            {s === 0 ? "0 minted" : s === editionCap ? `${s} cap` : `${s} ed.`}
          </text>
        ))}

        <line
          x1={gradX}
          y1={pad.top}
          x2={gradX}
          y2={pad.top + plotH}
          stroke="#1E6F50"
          strokeWidth="1"
          strokeDasharray="3 3"
          opacity="0.65"
        />
        <text
          x={gradX - 6}
          y={pad.top + 11}
          textAnchor="end"
          className="fill-[#1E6F50] font-mono text-[9.5px] font-medium"
        >
          DAMM v2 Grad
        </text>

        <path d={areaPath} fill="url(#dbcFill)" />

        {impactAreaPath && (
          <path d={impactAreaPath} fill={impactColor} fillOpacity="0.16" />
        )}

        <path
          d={linePath}
          fill="none"
          stroke="#111110"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {previewSupply !== undefined &&
          previewSupply !== currentSupply &&
          previewPrice !== null && (
            <g>
              <line
                x1={xOf(previewSupply)}
                y1={yOf(previewPrice)}
                x2={xOf(previewSupply)}
                y2={pad.top + plotH}
                stroke={impactColor}
                strokeWidth="1"
                strokeDasharray="2 2"
                opacity="0.7"
              />
              <circle
                cx={xOf(previewSupply)}
                cy={yOf(previewPrice)}
                r="4.5"
                fill="#FFFFFF"
                stroke={impactColor}
                strokeWidth="2"
              />
            </g>
          )}

        <line
          x1={currentX}
          y1={currentY}
          x2={currentX}
          y2={pad.top + plotH}
          stroke="#111110"
          strokeWidth="1"
          strokeDasharray="2 3"
          opacity="0.35"
        />
        <circle
          cx={currentX}
          cy={currentY}
          r="6"
          fill="#FFFFFF"
          stroke="#111110"
          strokeWidth="2"
        />
        <circle cx={currentX} cy={currentY} r="2.5" fill="#C84B28" />

        {hoveredPoint && (
          <g className="pointer-events-none">
            <line
              x1={xOf(hoveredPoint.supply)}
              y1={pad.top}
              x2={xOf(hoveredPoint.supply)}
              y2={pad.top + plotH}
              stroke="#6E6B64"
              strokeWidth="1"
              opacity="0.35"
            />
            <circle
              cx={xOf(hoveredPoint.supply)}
              cy={yOf(hoveredPoint.price)}
              r="3.5"
              fill="#111110"
            />
          </g>
        )}
      </svg>

      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone font-mono tabular-nums">
        {hoveredPoint ? (
          <span>
            Inspect:{" "}
            <strong className="text-ink font-medium">
              {Math.round(hoveredPoint.supply)}/{editionCap} minted
            </strong>{" "}
            →{" "}
            <strong className="text-ink font-medium">
              {hoveredPoint.price.toFixed(3)} SOL
            </strong>{" "}
            {"($" + (hoveredPoint.price * SOL_USD).toFixed(0) + ")"}
          </span>
        ) : (
          <span>
            Spot:{" "}
            <strong className="text-ink font-medium">
              {currentPrice.toFixed(3)} SOL
            </strong>{" "}
            at {Math.round(currentSupply)}/{editionCap} minted
          </span>
        )}
        {previewSupply !== undefined &&
          previewSupply !== currentSupply &&
          previewPrice !== null && (
            <span
              className={
                previewMode === "buy" ? "text-vermilion font-medium" : "text-emerald font-medium"
              }
            >
              After {previewMode}: {previewPrice.toFixed(3)} SOL
            </span>
          )}
      </div>
    </div>
  );
}
