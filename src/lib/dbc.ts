export type FrameFinish = "obsidian" | "oak" | "walnut";
export type FrameSize = "12x16" | "16x20" | "18x24";
export type DeliveryCity = "Lagos" | "Abuja" | "Port Harcourt" | "International";

export interface ArtDrop {
  id: string;
  symbol: string;
  title: string;
  artist: string;
  origin: string;
  medium: string;
  year: string;
  description: string;
  image: string;
  editionCap: number;
  circulatingSupply: number; // active tokens held by collectors (not burned)
  redeemedCount: number; // tokens burned for physical frames
  basePriceSol: number;
  peakMultiplier: number; // price multiplier at 100% minted
  graduationTargetSol: number;
  reserveSol: number;
  volumeSol: number;
  creatorFeePct: number; // e.g., 3.5 means 3.5%
  creatorFeesEarnedSol: number;
  antiSniperWindowMin: 5 | 15 | 30;
  graduated: boolean;
  defaultFinish: FrameFinish;
  // Live Solana Devnet DBC fields (present on real on-chain pools)
  isLiveDevnet?: boolean;
  poolAddress?: string;
  baseMint?: string;
  creatorAddress?: string;
  liveSpotPriceSol?: number;
  liveProgressPct?: number;
  recentTxs?: { signature: string; blockTime: number | null; err: boolean }[];
}

export interface TradeRecord {
  id: string;
  dropId: string;
  dropTitle: string;
  symbol: string;
  type: "buy" | "sell" | "burn";
  qty: number;
  priceSol: number;
  totalSol: number;
  creatorFeeSol: number;
  timestamp: string;
  actor: string;
  antiSniper?: boolean;
}

export interface RedemptionPass {
  id: string;
  dropId: string;
  dropTitle: string;
  artist: string;
  symbol: string;
  image: string;
  editionNumber: number;
  editionCap: number;
  finish: FrameFinish;
  size: FrameSize;
  city: DeliveryCity;
  recipient: string;
  burnSignature: string;
  createdAt: string;
  etaText: string;
}

export const SOL_USD = 186.4;
export const PROTOCOL_FEE_PCT = 0.25;
export const INITIAL_WALLET_SOL = 25.0;

export const FRAME_FINISHES: Record<
  FrameFinish,
  { label: string; shortLabel: string; swatch: string; note: string }
> = {
  obsidian: {
    label: "Obsidian Matte Black",
    shortLabel: "Matte Black",
    swatch: "#191918",
    note: "Kiln-dried hardwood, satin-matte gallery lacquer",
  },
  oak: {
    label: "Natural White Oak",
    shortLabel: "Natural Oak",
    swatch: "#C6A47E",
    note: "Hand-rubbed pale oak, fine open architectural grain",
  },
  walnut: {
    label: "Deep Smoked Walnut",
    shortLabel: "Deep Walnut",
    swatch: "#4A3528",
    note: "Warm dark walnut profile with mitered brass splines",
  },
};

export const FRAME_SIZES: Record<
  FrameSize,
  { label: string; cm: string; ngnRef: string; scale: number }
> = {
  "12x16": {
    label: '12 × 16"',
    cm: "30 × 40 cm",
    ngnRef: "₦7,500 value · Included",
    scale: 0.84,
  },
  "16x20": {
    label: '16 × 20"',
    cm: "40 × 50 cm",
    ngnRef: "₦10,500 value · Included",
    scale: 0.94,
  },
  "18x24": {
    label: '18 × 24"',
    cm: "45 × 60 cm",
    ngnRef: "₦13,000 value · Included",
    scale: 1.04,
  },
};

export const DELIVERY_CITIES: Record<
  DeliveryCity,
  { eta: string; carrier: string }
> = {
  Lagos: { eta: "1–2 Business Days", carrier: "Hanga Studio White-Glove Courier" },
  Abuja: { eta: "2–3 Business Days", carrier: "Hanga Express Air Freight" },
  "Port Harcourt": { eta: "2–3 Business Days", carrier: "Hanga Express Air Freight" },
  International: { eta: "4–6 Business Days", carrier: "DHL Express Art Crate" },
};

export const ARTWORK_PRESETS = [
  {
    id: "african-roots",
    label: "African Roots",
    image: "/art/african-roots.jpg",
    medium: "Portrait · Archival Print",
  },
  {
    id: "morning-brew",
    label: "Morning Brew",
    image: "/art/morning-brew.jpg",
    medium: "Illustration · Archival Print",
  },
  {
    id: "the-orange-door",
    label: "The Orange Door",
    image: "/art/the-orange-door.jpg",
    medium: "Architecture · Archival Print",
  },
  {
    id: "yellow-wall",
    label: "Yellow Wall",
    image: "/art/yellow-wall.jpg",
    medium: "Minimalist · Archival Print",
  },
  {
    id: "red-parasol",
    label: "Red Parasol",
    image: "/art/red-parasol.jpg",
    medium: "Photography · Archival Print",
  },
  {
    id: "palm-climbers-at-dawn",
    label: "Palm Climbers at Dawn",
    image: "/art/palm-climbers-at-dawn.jpg",
    medium: "Landscape · Archival Print",
  },
  {
    id: "paper-face",
    label: "Paper Face",
    image: "/art/paper-face.jpg",
    medium: "Sculptural · Archival Print",
  },
];

/**
 * Total editions minted on the curve (circulating + burned/redeemed).
 * Burning a token permanently removes physical supply while keeping historical scarcity on the curve.
 */
export function getTotalMinted(drop: ArtDrop): number {
  return Math.min(drop.editionCap, drop.circulatingSupply + drop.redeemedCount);
}

export function getRemainingPhysicalFrames(drop: ArtDrop): number {
  return Math.max(0, drop.editionCap - drop.redeemedCount);
}

export function getAvailableToMint(drop: ArtDrop): number {
  return Math.max(0, drop.editionCap - getTotalMinted(drop));
}

/**
 * Meteora Dynamic Bonding Curve spot price at a given minted supply count.
 */
export function priceAtSupply(
  basePriceSol: number,
  peakMultiplier: number,
  editionCap: number,
  supply: number
): number {
  const ratio = Math.max(0, Math.min(1, supply / Math.max(1, editionCap)));
  const curveFactor = 1 + (peakMultiplier - 1) * Math.pow(ratio, 1.6);
  return Number((basePriceSol * curveFactor).toFixed(4));
}

export function getCurrentPrice(drop: ArtDrop): number {
  if (drop.isLiveDevnet && typeof drop.liveSpotPriceSol === "number") {
    return drop.liveSpotPriceSol;
  }
  return priceAtSupply(
    drop.basePriceSol,
    drop.peakMultiplier,
    drop.editionCap,
    getTotalMinted(drop)
  );
}

export function getGraduationProgress(drop: ArtDrop): number {
  if (drop.isLiveDevnet && typeof drop.liveProgressPct === "number") {
    return Math.min(100, Math.max(0, drop.liveProgressPct));
  }
  if (drop.graduated) return 100;
  return Math.min(
    100,
    Math.round((drop.reserveSol / Math.max(1, drop.graduationTargetSol)) * 1000) / 10
  );
}

export function getAntiSniperFeePct(drop: ArtDrop): number {
  // Simulates launch minute 2 of antiSniperWindowMin where Meteora's dynamic fee decays smoothly
  if (drop.antiSniperWindowMin === 5) return 18.0;
  if (drop.antiSniperWindowMin === 15) return 14.5;
  return 11.5;
}

export interface TradeQuote {
  qty: number;
  subtotalSol: number;
  avgPriceSol: number;
  spotBeforeSol: number;
  spotAfterSol: number;
  priceImpactPct: number;
  creatorFeePct: number;
  creatorFeeSol: number;
  protocolFeeSol: number;
  totalSol: number; // cost for buy, net proceeds for sell
}

export function quoteBuy(
  drop: ArtDrop,
  qty: number,
  antiSniperActive: boolean
): TradeQuote {
  const minted = getTotalMinted(drop);
  const clampedQty = Math.max(1, Math.min(qty, Math.max(1, drop.editionCap - minted)));
  const spotBeforeSol = priceAtSupply(
    drop.basePriceSol,
    drop.peakMultiplier,
    drop.editionCap,
    minted
  );

  let subtotal = 0;
  for (let i = 0; i < clampedQty; i++) {
    subtotal += priceAtSupply(
      drop.basePriceSol,
      drop.peakMultiplier,
      drop.editionCap,
      minted + i + 0.5
    );
  }

  const spotAfterSol = priceAtSupply(
    drop.basePriceSol,
    drop.peakMultiplier,
    drop.editionCap,
    minted + clampedQty
  );

  const effectiveCreatorPct = antiSniperActive
    ? getAntiSniperFeePct(drop)
    : drop.creatorFeePct;

  const creatorFeeSol = subtotal * (effectiveCreatorPct / 100);
  const protocolFeeSol = subtotal * (PROTOCOL_FEE_PCT / 100);
  const totalSol = subtotal + creatorFeeSol + protocolFeeSol;
  const avgPriceSol = subtotal / clampedQty;
  const priceImpactPct =
    spotBeforeSol > 0 ? ((spotAfterSol - spotBeforeSol) / spotBeforeSol) * 100 : 0;

  return {
    qty: clampedQty,
    subtotalSol: subtotal,
    avgPriceSol,
    spotBeforeSol,
    spotAfterSol,
    priceImpactPct,
    creatorFeePct: effectiveCreatorPct,
    creatorFeeSol,
    protocolFeeSol,
    totalSol,
  };
}

export function quoteSell(
  drop: ArtDrop,
  qty: number,
  antiSniperActive: boolean
): TradeQuote {
  const minted = getTotalMinted(drop);
  const clampedQty = Math.max(1, Math.min(qty, Math.max(1, drop.circulatingSupply)));
  const spotBeforeSol = priceAtSupply(
    drop.basePriceSol,
    drop.peakMultiplier,
    drop.editionCap,
    minted
  );

  let subtotal = 0;
  for (let i = 0; i < clampedQty; i++) {
    subtotal += priceAtSupply(
      drop.basePriceSol,
      drop.peakMultiplier,
      drop.editionCap,
      Math.max(0, minted - i - 0.5)
    );
  }

  const spotAfterSol = priceAtSupply(
    drop.basePriceSol,
    drop.peakMultiplier,
    drop.editionCap,
    Math.max(drop.redeemedCount, minted - clampedQty)
  );

  const effectiveCreatorPct = antiSniperActive
    ? getAntiSniperFeePct(drop)
    : drop.creatorFeePct;

  const creatorFeeSol = subtotal * (effectiveCreatorPct / 100);
  const protocolFeeSol = subtotal * (PROTOCOL_FEE_PCT / 100);
  const totalSol = Math.max(0, subtotal - creatorFeeSol - protocolFeeSol);
  const avgPriceSol = subtotal / clampedQty;
  const priceImpactPct =
    spotBeforeSol > 0 ? ((spotAfterSol - spotBeforeSol) / spotBeforeSol) * 100 : 0;

  return {
    qty: clampedQty,
    subtotalSol: subtotal,
    avgPriceSol,
    spotBeforeSol,
    spotAfterSol,
    priceImpactPct,
    creatorFeePct: effectiveCreatorPct,
    creatorFeeSol,
    protocolFeeSol,
    totalSol,
  };
}

export function getCurvePoints(
  basePriceSol: number,
  peakMultiplier: number,
  editionCap: number,
  steps = 40
): { supply: number; price: number }[] {
  const pts: { supply: number; price: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const supply = (editionCap * i) / steps;
    pts.push({
      supply,
      price: priceAtSupply(basePriceSol, peakMultiplier, editionCap, supply),
    });
  }
  return pts;
}

export function formatSol(val: number, decimals = 2): string {
  return `${val.toFixed(decimals)} SOL`;
}

export function formatUsd(sol: number): string {
  const usd = sol * SOL_USD;
  if (usd >= 1000) {
    return `$${usd.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  }
  return `$${usd.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

export function makeSimulatedSignature(): string {
  const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  let out = "5hNg";
  for (let i = 0; i < 40; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

export const INITIAL_DROPS: ArtDrop[] = [
  {
    id: "african-roots",
    symbol: "ROOTS",
    title: "African Roots",
    artist: "Hanga Studio",
    origin: "Enugu",
    medium: "Portrait · 310gsm Cotton Rag",
    year: "2026",
    description: "Warm ochre portrait edition from the Hanga print catalog.",
    image: "/art/african-roots.jpg",
    editionCap: 50,
    circulatingSupply: 0,
    redeemedCount: 0,
    basePriceSol: 0.03,
    peakMultiplier: 6.67,
    graduationTargetSol: 2.79,
    reserveSol: 0,
    volumeSol: 0,
    creatorFeePct: 3.0,
    creatorFeesEarnedSol: 0,
    antiSniperWindowMin: 15,
    graduated: false,
    defaultFinish: "obsidian",
  },
  {
    id: "morning-brew",
    symbol: "BREW",
    title: "Morning Brew",
    artist: "Hanga Studio",
    origin: "Lagos",
    medium: "Illustration · 310gsm Cotton Rag",
    year: "2026",
    description: "Bold crimson geometric illustration from the Hanga catalog.",
    image: "/art/morning-brew.jpg",
    editionCap: 50,
    circulatingSupply: 0,
    redeemedCount: 0,
    basePriceSol: 0.03,
    peakMultiplier: 6.67,
    graduationTargetSol: 2.79,
    reserveSol: 0,
    volumeSol: 0,
    creatorFeePct: 3.0,
    creatorFeesEarnedSol: 0,
    antiSniperWindowMin: 15,
    graduated: false,
    defaultFinish: "walnut",
  },
  {
    id: "yellow-wall",
    symbol: "WALL",
    title: "Yellow Wall",
    artist: "Hanga Studio",
    origin: "Abuja",
    medium: "Minimalist · 310gsm Cotton Rag",
    year: "2026",
    description: "Architectural shadow study in cadmium yellow.",
    image: "/art/yellow-wall.jpg",
    editionCap: 50,
    circulatingSupply: 0,
    redeemedCount: 0,
    basePriceSol: 0.03,
    peakMultiplier: 6.67,
    graduationTargetSol: 2.79,
    reserveSol: 0,
    volumeSol: 0,
    creatorFeePct: 3.0,
    creatorFeesEarnedSol: 0,
    antiSniperWindowMin: 15,
    graduated: false,
    defaultFinish: "obsidian",
  },
  {
    id: "red-parasol",
    symbol: "PARASOL",
    title: "Red Parasol",
    artist: "Hanga Studio",
    origin: "Ibadan",
    medium: "Photography · 310gsm Cotton Rag",
    year: "2026",
    description: "Sunlit colonnade study with a single vermilion accent.",
    image: "/art/red-parasol.jpg",
    editionCap: 50,
    circulatingSupply: 0,
    redeemedCount: 0,
    basePriceSol: 0.03,
    peakMultiplier: 6.67,
    graduationTargetSol: 2.79,
    reserveSol: 0,
    volumeSol: 0,
    creatorFeePct: 3.0,
    creatorFeesEarnedSol: 0,
    antiSniperWindowMin: 15,
    graduated: false,
    defaultFinish: "oak",
  },
  {
    id: "palm-climbers-at-dawn",
    symbol: "DAWN",
    title: "Palm Climbers at Dawn",
    artist: "Hanga Studio",
    origin: "Calabar",
    medium: "Landscape · 310gsm Cotton Rag",
    year: "2026",
    description: "Golden mist silhouettes through tall palm trunks at sunrise.",
    image: "/art/palm-climbers-at-dawn.jpg",
    editionCap: 50,
    circulatingSupply: 0,
    redeemedCount: 0,
    basePriceSol: 0.03,
    peakMultiplier: 6.67,
    graduationTargetSol: 2.79,
    reserveSol: 0,
    volumeSol: 0,
    creatorFeePct: 3.0,
    creatorFeesEarnedSol: 0,
    antiSniperWindowMin: 15,
    graduated: false,
    defaultFinish: "oak",
  },
  {
    id: "paper-face",
    symbol: "PAPER",
    title: "Paper Face",
    artist: "Hanga Studio",
    origin: "Kano",
    medium: "Sculptural · 310gsm Cotton Rag",
    year: "2026",
    description: "Monochrome relief study in alabaster light and shadow.",
    image: "/art/paper-face.jpg",
    editionCap: 50,
    circulatingSupply: 0,
    redeemedCount: 0,
    basePriceSol: 0.03,
    peakMultiplier: 6.67,
    graduationTargetSol: 2.79,
    reserveSol: 0,
    volumeSol: 0,
    creatorFeePct: 3.0,
    creatorFeesEarnedSol: 0,
    antiSniperWindowMin: 15,
    graduated: false,
    defaultFinish: "obsidian",
  },
];

export const INITIAL_ACTIVITY: TradeRecord[] = [
  {
    id: "act-1",
    dropId: "indigo-study",
    dropTitle: "Adire Continuum No. 09",
    symbol: "$ADIRE",
    type: "burn",
    qty: 1,
    priceSol: 1.56,
    totalSol: 1.56,
    creatorFeeSol: 0,
    timestamp: "12m ago",
    actor: "8xK2...9mPq",
  },
  {
    id: "act-2",
    dropId: "lagos-dusk",
    dropTitle: "Victoria Island, Dusk Study IV",
    symbol: "$DUSK",
    type: "buy",
    qty: 2,
    priceSol: 0.94,
    totalSol: 1.95,
    creatorFeeSol: 0.066,
    timestamp: "28m ago",
    actor: "3vN9...4tLr",
  },
  {
    id: "act-3",
    dropId: "bronze-silhouette",
    dropTitle: "Edo Bronze Study II",
    symbol: "$EDO",
    type: "buy",
    qty: 1,
    priceSol: 0.81,
    totalSol: 0.84,
    creatorFeeSol: 0.024,
    timestamp: "1h ago",
    actor: "7pQ1...2cVx",
  },
  {
    id: "act-4",
    dropId: "harmattan-horizon",
    dropTitle: "Harmattan Over Kano",
    symbol: "$KANO",
    type: "buy",
    qty: 3,
    priceSol: 0.52,
    totalSol: 1.62,
    creatorFeeSol: 0.055,
    timestamp: "2h ago",
    actor: "9mW4...6hJd",
  },
];
