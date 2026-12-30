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
        plinth: "#EFECE6",
        surface: "#FFFFFF",
        hairline: "#E4E0D8",
        ink: "#111110",
        stone: "#6E6B64",
        vermilion: "#C84B28",
        emerald: "#1E6F50",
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
          "0 10px 24px -10px rgba(17, 17, 16, 0.16), 0 2px 6px -2px rgba(17, 17, 16, 0.06)",
        "frame-lg":
          "0 28px 56px -16px rgba(17, 17, 16, 0.22), 0 8px 20px -8px rgba(17, 17, 16, 0.08)",
      },
    },
  },
  plugins: [],
};

export default config;
