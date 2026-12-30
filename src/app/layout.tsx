import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hanga DBC — Framed Art Launchpad on Solana Devnet",
  description:
    "50-edition African framed art drops priced on Meteora's Dynamic Bonding Curve and fulfilled by Hanga.",
  icons: {
    icon: "/brand/logo-dark.jpg",
    apple: "/brand/logo-dark.jpg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#09090B",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="bg-canvas text-ink font-sans antialiased selection:bg-vermilion/25 selection:text-ink">
        {children}
      </body>
    </html>
  );
}
