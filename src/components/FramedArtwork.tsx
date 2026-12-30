"use client";

import React from "react";
import { FrameFinish } from "@/lib/dbc";

interface FramedArtworkProps {
  src: string;
  alt: string;
  finish?: FrameFinish;
  size?: "sm" | "md" | "lg";
  priority?: boolean;
  className?: string;
}

const FINISH_STYLES: Record<
  FrameFinish,
  { outerBg: string; outerBorder: string; innerBevel: string }
> = {
  obsidian: {
    outerBg: "linear-gradient(145deg, #252523 0%, #141413 60%, #1C1C1A 100%)",
    outerBorder: "#0C0C0B",
    innerBevel: "rgba(255,255,255,0.08)",
  },
  oak: {
    outerBg: "linear-gradient(145deg, #D6B792 0%, #BC976E 55%, #C8A57E 100%)",
    outerBorder: "#9A7A56",
    innerBevel: "rgba(255,248,238,0.4)",
  },
  walnut: {
    outerBg: "linear-gradient(145deg, #5B4232 0%, #3C281C 60%, #4C3527 100%)",
    outerBorder: "#291B12",
    innerBevel: "rgba(255,236,216,0.14)",
  },
};

export function FramedArtwork({
  src,
  alt,
  finish = "obsidian",
  size = "md",
  priority = false,
  className = "",
}: FramedArtworkProps) {
  const f = FINISH_STYLES[finish];
  const framePadding =
    size === "sm" ? "p-[5px]" : size === "lg" ? "p-[10px] sm:p-[12px]" : "p-[8px]";
  const matPadding =
    size === "sm" ? "p-[6px]" : size === "lg" ? "p-[14px] sm:p-[18px]" : "p-[10px]";
  const shadowClass = size === "lg" ? "shadow-frame-lg" : "shadow-frame-sm";

  return (
    <div
      className={`relative inline-block transition-transform duration-500 ease-out ${shadowClass} ${className}`}
      style={{
        background: f.outerBg,
        border: `1px solid ${f.outerBorder}`,
        borderRadius: "1px",
      }}
    >
      <div
        className="pointer-events-none absolute inset-[1px]"
        style={{
          borderTop: `1px solid ${f.innerBevel}`,
          borderLeft: `1px solid ${f.innerBevel}`,
        }}
      />
      <div className={framePadding}>
        <div
          className={`relative bg-[#FAF9F5] ${matPadding}`}
          style={{
            boxShadow:
              "inset 0 1px 2px rgba(17,17,16,0.14), inset 0 0 0 1px rgba(17,17,16,0.05)",
          }}
        >
          <div
            className="relative aspect-[3/4] w-full overflow-hidden bg-[#E9E6DF]"
            style={{
              boxShadow: "inset 0 1px 2px rgba(17,17,16,0.18)",
            }}
          >
            <img
              src={src}
              alt={alt}
              loading={priority ? "eager" : "lazy"}
              decoding={priority ? "sync" : "async"}
              className="block h-full w-full object-cover select-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
