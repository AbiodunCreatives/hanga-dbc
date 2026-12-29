"use client";

import React from "react";
import { FrameFinish } from "@/lib/dbc";

interface FramedArtworkProps {
  src: string;
  alt: string;
  finish?: FrameFinish;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const FINISH_STYLES: Record<
  FrameFinish,
  {
    outerBg: string;
    outerBorder: string;
    innerBevel: string;
  }
> = {
  obsidian: {
    outerBg: "linear-gradient(145deg, #272725 0%, #141413 55%, #1D1D1B 100%)",
    outerBorder: "#0C0C0B",
    innerBevel: "rgba(255,255,255,0.08)",
  },
  oak: {
    outerBg: "linear-gradient(145deg, #D8BA96 0%, #BE9970 50%, #CAA882 100%)",
    outerBorder: "#9E7D58",
    innerBevel: "rgba(255,248,238,0.45)",
  },
  walnut: {
    outerBg: "linear-gradient(145deg, #5F4535 0%, #3E2A1E 55%, #4F3829 100%)",
    outerBorder: "#2A1C13",
    innerBevel: "rgba(255,236,216,0.16)",
  },
};

export function FramedArtwork({
  src,
  alt,
  finish = "obsidian",
  size = "md",
  className = "",
}: FramedArtworkProps) {
  const f = FINISH_STYLES[finish];

  const framePadding =
    size === "sm" ? "p-[6px]" : size === "lg" ? "p-[13px] sm:p-[15px]" : "p-[10px]";
  const matPadding =
    size === "sm" ? "p-[7px]" : size === "lg" ? "p-[18px] sm:p-[22px]" : "p-[14px]";
  const shadowClass = size === "lg" ? "shadow-frame-lg" : "shadow-frame-sm";

  return (
    <div
      className={`relative inline-block transition-all duration-300 ease-out ${shadowClass} ${className}`}
      style={{
        background: f.outerBg,
        border: `1px solid ${f.outerBorder}`,
        borderRadius: "2px",
      }}
    >
      {/* Subtle mitered top-left light catch */}
      <div
        className="pointer-events-none absolute inset-[1px]"
        style={{
          borderTop: `1px solid ${f.innerBevel}`,
          borderLeft: `1px solid ${f.innerBevel}`,
        }}
      />

      {/* Outer hardwood molding */}
      <div className={framePadding}>
        {/* Archival 310gsm cotton museum mat */}
        <div
          className={`relative bg-[#FAF9F5] ${matPadding}`}
          style={{
            boxShadow:
              "inset 0 1px 3px rgba(17,17,16,0.18), inset 0 0 0 1px rgba(17,17,16,0.06)",
          }}
        >
          {/* Recessed bevel cut opening */}
          <div
            className="relative aspect-[3/4] w-full overflow-hidden bg-[#ECEAE4]"
            style={{
              boxShadow:
                "inset 0 1px 3px rgba(17,17,16,0.22), 0 0 0 1px rgba(17,17,16,0.08)",
            }}
          >
            <img
              src={src}
              alt={alt}
              className="h-full w-full object-cover block select-none"
              loading="eager"
            />
            {/* Whisper-subtle anti-glare museum glass sheen */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(125deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0) 42%, rgba(0,0,0,0.03) 100%)",
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
