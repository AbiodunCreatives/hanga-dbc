import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#09090B",
        rail: "#0D0D11",
        surface: "#131318",
        surfaceHover: "#191920",
        plinth: "#101014",
        hairline: "#23232B",
        ink: "#F4F4F5",
        stone: "#8E8E9A",
        vermilion: "#E05A33",
        vermilionDeep: "#C84B28",
        emerald: "#22C55E",
      },
      fontFamily: {
        serif: ["var(--font-instrument-serif)", "Georgia", "serif"],
        sans: [
          "var(--font-plus-jakarta-sans)",
          "-apple-system",
          "BlinkMacSystemFont",
          "sans-serif",
        ],
        mono: [
          "var(--font-plus-jakarta-sans)",
          "-apple-system",
          "BlinkMacSystemFont",
          "sans-serif",
        ],
      },
      boxShadow: {
        "frame-sm":
          "0 14px 28px -12px rgba(0, 0, 0, 0.72), 0 2px 8px -2px rgba(0, 0, 0, 0.5)",
        "frame-lg":
          "0 28px 60px -16px rgba(0, 0, 0, 0.85), 0 10px 24px -8px rgba(0, 0, 0, 0.6)",
        "glow-accent":
          "0 0 0 1px rgba(224, 90, 51, 0.35), 0 12px 32px -12px rgba(224, 90, 51, 0.32)",
      },
    },
  },
  plugins: [],
};

export default config;
