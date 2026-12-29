import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#F7F6F3",
        surface: "#FFFFFF",
        hairline: "#E6E3DC",
        ink: "#111110",
        stone: "#6E6B64",
        vermilion: "#C84B28",
        emerald: "#1E6F50",
      },
      fontFamily: {
        serif: ["var(--font-instrument-serif)", "Georgia", "serif"],
        sans: ["var(--font-plus-jakarta-sans)", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        "frame-sm": "0 8px 20px -6px rgba(17, 17, 16, 0.14), 0 2px 6px -2px rgba(17, 17, 16, 0.08)",
        "frame-lg": "0 24px 48px -12px rgba(17, 17, 16, 0.22), 0 8px 20px -6px rgba(17, 17, 16, 0.10)",
        "card-soft": "0 1px 2px rgba(17, 17, 16, 0.04), 0 8px 24px -12px rgba(17, 17, 16, 0.06)",
      },
    },
  },
  plugins: [],
};

export default config;
