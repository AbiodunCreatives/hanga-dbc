import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const name = (searchParams.get("name") || "Hanga Art Edition").slice(0, 64);
  const symbol = (searchParams.get("symbol") || "HANGA")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 10);
  const artist = (searchParams.get("artist") || "Independent African Artist").slice(0, 64);
  const origin = (searchParams.get("origin") || "Lagos, Nigeria").slice(0, 64);
  const description = (
    searchParams.get("description") ||
    "Capped 50-edition phygital African art & framed print drop on Meteora Dynamic Bonding Curve via Hanga DBC."
  ).slice(0, 400);
  const rawImage = searchParams.get("image") || "/art/lagos-dusk.jpg";
  const image = rawImage.startsWith("http")
    ? rawImage
    : `https://hanga-dbc.vercel.app${rawImage.startsWith("/") ? rawImage : "/" + rawImage}`;

  return NextResponse.json(
    {
      name,
      symbol,
      description,
      image,
      external_url: "https://hanga-dbc.vercel.app",
      attributes: [
        { trait_type: "Artist", value: artist },
        { trait_type: "Origin", value: origin },
        { trait_type: "Edition Cap", value: "50" },
        { trait_type: "Fulfillment", value: "Hanga Frames (3 Business Days)" },
      ],
    },
    {
      headers: {
        "Cache-Control": "public, max-age=3600",
        "Access-Control-Allow-Origin": "*",
      },
    }
  );
}
