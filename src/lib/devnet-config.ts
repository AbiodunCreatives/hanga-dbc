import deployment from "./devnet-deployment.json";

export const DEVNET_CLUSTER = "devnet" as const;
export const DEVNET_RPC_URL =
  process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";

export const HANGA_DBC_DEPLOYMENT = deployment;

export const HANGA_DBC_CONFIG_KEY = deployment.configKey;
export const HANGA_DBC_PROGRAM_ID = deployment.programId;

export function explorerTxUrl(signature: string): string {
  return `https://explorer.solana.com/tx/${signature}?cluster=devnet`;
}

export function explorerAddressUrl(address: string): string {
  return `https://explorer.solana.com/address/${address}?cluster=devnet`;
}

export interface LiveDevnetPool {
  poolAddress: string;
  baseMint: string;
  creator: string;
  name: string;
  symbol: string;
  uri: string;
  image: string;
  artist: string;
  origin: string;
  description: string;
  editionCap: number;
  currentMintSupply: number;
  burnedCount: number;
  baseReserve: number;
  circulatingSupply: number;
  quoteReserveSol: number;
  migrationQuoteThresholdSol: number;
  progressPct: number;
  spotPriceSol: number;
  creatorFeesSol: number;
  partnerFeesSol: number;
  totalTradingFeesSol: number;
  isMigrated: boolean;
  activationTimestamp: number;
  recentTxs: { signature: string; blockTime: number | null; err: boolean }[];
}

export interface DevnetPoolsResponse {
  cluster: "devnet";
  rpcUrl: string;
  programId: string;
  configKey: string;
  configTx: string;
  curveParams: typeof deployment.curveParams;
  pools: LiveDevnetPool[];
  wallet?: {
    address: string;
    solBalance: number;
    tokenBalances: Record<string, number>; // baseMint -> uiAmount
  };
  fetchedAt: string;
}
