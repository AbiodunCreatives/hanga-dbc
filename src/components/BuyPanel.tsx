"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Flame,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import { ArtDrop, SOL_USD, getCurrentPrice } from "@/lib/dbc";
import { explorerTxUrl } from "@/lib/devnet-config";

export interface LiveQuoteData {
  estimatedOut: number;
  minimumOut: number;
  priceImpactPct: number;
  feePct: number;
  isAntiSniperActive: boolean;
  slippagePct: number;
}

interface BuyPanelProps {
  drop: ArtDrop;
  walletAddress: string | null;
  walletSol: number;
  userTokenBalance: number;
  onOpenWalletModal: () => void;
  onRefreshState: () => void;
  onLiveSwap: (params: {
    poolAddress: string;
    side: "buy" | "sell";
    amount: number;
    symbol: string;
  }) => Promise<{ ok: boolean; message: string; signature?: string }>;
  onGoToRedeem: (dropId: string) => void;
  isSheet?: boolean;
  onClose?: () => void;
}

const BUY_PRESETS = [0.05, 0.1, 0.5];

function friendlyErrorMessage(raw: string): string {
  const lower = raw.toLowerCase();
  if (
    lower.includes("reject") ||
    lower.includes("cancel") ||
    lower.includes("denied") ||
    lower.includes("declined") ||
    lower.includes("user closed")
  ) {
    return "Transaction cancelled in your wallet.";
  }
  if (
    lower.includes("insufficient") ||
    lower.includes("0x1") ||
    lower.includes("not enough")
  ) {
    return "Not enough Devnet SOL for this trade and network fee.";
  }
  if (lower.includes("blockhash") || lower.includes("timeout") || lower.includes("429")) {
    return "Solana Devnet is busy right now. Please try again.";
  }
  return raw.length > 120 ? raw.slice(0, 117) + "…" : raw;
}

export function BuyPanel({
  drop,
  walletAddress,
  walletSol,
  userTokenBalance,
  onOpenWalletModal,
  onRefreshState,
  onLiveSwap,
  onGoToRedeem,
  isSheet = false,
  onClose,
}: BuyPanelProps) {
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [amountStr, setAmountStr] = useState<string>("0.1");
  const [quote, setQuote] = useState<LiveQuoteData | null>(null);
  const [quoteLoading, setQuoteLoading] = useState<boolean>(false);
  const [pending, setPending] = useState<boolean>(false);
  const [success, setSuccess] = useState<{
    message: string;
    signature?: string;
    side: "buy" | "sell";
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const amount = Math.max(0, Number(amountStr) || 0);
  const spotPrice = getCurrentPrice(drop);

  // Fetch real live quote from Meteora DBC devnet pool
  useEffect(() => {
    if (!drop.isLiveDevnet || !drop.poolAddress || amount <= 0) {
      setQuote(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setQuoteLoading(true);
      try {
        const res = await fetch(
          `/api/devnet/quote?pool=${encodeURIComponent(
            drop.poolAddress!
          )}&side=${side}&amount=${encodeURIComponent(String(amount))}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!cancelled && res.ok && typeof data.estimatedOut === "number") {
          setQuote({
            estimatedOut: data.estimatedOut,
            minimumOut: data.minimumOut,
            priceImpactPct: data.priceImpactPct ?? 0,
            feePct: data.feePct ?? 3,
            isAntiSniperActive: Boolean(data.isAntiSniperActive),
            slippagePct: data.slippagePct ?? 3,
          });
        }
      } catch {
        // Keep fallback calculation if RPC hiccups
      } finally {
        if (!cancelled) setQuoteLoading(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [drop.isLiveDevnet, drop.poolAddress, side, amount]);

  const fallbackOut =
    amount > 0
      ? side === "buy"
        ? (amount * 0.97) / Math.max(0.0001, spotPrice)
        : amount * spotPrice * 0.97
      : 0;

  const estimatedOut = quote ? quote.estimatedOut : fallbackOut;
  const priceImpactPct = quote ? quote.priceImpactPct : 0;
  const feePct = quote ? quote.feePct : 3.0;
  const isAntiSniper = quote?.isAntiSniperActive ?? false;

  const insufficientSol =
    Boolean(walletAddress) && side === "buy" && walletSol < amount + 0.002;
  const insufficientTokens =
    Boolean(walletAddress) && side === "sell" && userTokenBalance < amount;

  function switchSide(next: "buy" | "sell") {
    setSide(next);
    setSuccess(null);
    setErrorMsg(null);
    if (next === "buy") {
      setAmountStr("0.1");
    } else {
      setAmountStr(userTokenBalance >= 1 ? "1" : userTokenBalance > 0 ? userTokenBalance.toFixed(2) : "1");
    }
  }

  async function handleConfirm() {
    setErrorMsg(null);
    setSuccess(null);

    if (!walletAddress) {
      onOpenWalletModal();
      return;
    }
    if (!drop.poolAddress || amount <= 0) return;
    if (insufficientSol || insufficientTokens) return;

    setPending(true);
    try {
      const res = await onLiveSwap({
        poolAddress: drop.poolAddress,
        side,
        amount,
        symbol: drop.symbol,
      });
      if (res.ok) {
        setSuccess({ message: res.message, signature: res.signature, side });
      } else {
        setErrorMsg(friendlyErrorMessage(res.message));
      }
    } catch (err) {
      setErrorMsg(
        friendlyErrorMessage(
          err instanceof Error ? err.message : "Transaction failed."
        )
      );
    } finally {
      setPending(false);
    }
  }

  // Success state view
  if (success) {
    return (
      <div className="rounded-xl border border-hairline bg-surface p-5 space-y-4">
        {isSheet && onClose && (
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone uppercase tracking-wider">
              Confirmed on Devnet
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-lg p-1.5 text-stone hover:bg-surfaceHover hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        <div className="flex flex-col items-center text-center py-2 space-y-2.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald/15 text-emerald">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h3 className="text-base font-semibold text-ink">{success.message}</h3>
          <p className="text-xs text-stone">
            Confirmed on Solana Devnet via Meteora DBC.
          </p>
          {success.signature && (
            <a
              href={explorerTxUrl(success.signature)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-vermilion hover:underline"
            >
              View on Solana Explorer
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        <div className="space-y-2 pt-1">
          {success.side === "buy" && (
            <button
              type="button"
              onClick={() => {
                onClose?.();
                onGoToRedeem(drop.id);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-vermilion px-4 py-3 text-sm font-semibold text-white hover:bg-vermilionDeep transition-colors"
            >
              <Flame className="h-4 w-4" />
              Redeem a framed print
            </button>
          )}
          <button
            type="button"
            onClick={() => setSuccess(null)}
            className="w-full rounded-lg border border-hairline bg-rail px-4 py-2.5 text-xs font-medium text-ink hover:bg-surfaceHover transition-colors"
          >
            {success.side === "buy" ? "Buy more" : "Trade again"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-hairline bg-surface overflow-hidden">
      {/* Top BUY / SELL tabs */}
      <div className="grid grid-cols-2 border-b border-hairline bg-rail">
        <button
          type="button"
          onClick={() => switchSide("buy")}
          className={`py-3 text-xs font-semibold tracking-wide uppercase transition-colors ${
            side === "buy"
              ? "bg-surface text-ink border-b-2 border-vermilion"
              : "text-stone hover:text-ink"
          }`}
        >
          Buy
        </button>
        <button
          type="button"
          onClick={() => switchSide("sell")}
          className={`py-3 text-xs font-semibold tracking-wide uppercase transition-colors ${
            side === "sell"
              ? "bg-surface text-ink border-b-2 border-vermilion"
              : "text-stone hover:text-ink"
          }`}
        >
          Sell
        </button>
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        {isSheet && onClose && (
          <div className="flex items-center justify-between -mt-1">
            <div>
              <p className="text-sm font-semibold text-ink">
                {side === "buy" ? "Buy" : "Sell"} ${drop.symbol}
              </p>
              <p className="text-[11px] text-stone tabular-nums">
                1 ${drop.symbol} ≈ {spotPrice.toFixed(4)} SOL
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close trade sheet"
              className="rounded-lg p-1.5 text-stone hover:bg-surfaceHover hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Balance + Label */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-stone">
              {side === "buy" ? "Pay (SOL)" : `Sell (${drop.symbol})`}
            </span>
            <span className="text-stone tabular-nums">
              {walletAddress
                ? side === "buy"
                  ? `Bal: ${walletSol.toFixed(3)} SOL`
                  : `Hold: ${userTokenBalance.toFixed(2)} ${drop.symbol}`
                : "Not connected"}
            </span>
          </div>

          <div className="relative flex items-center rounded-lg border border-hairline bg-rail px-3.5 py-2.5 focus-within:border-vermilion transition-colors">
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={amountStr}
              onChange={(e) => {
                setAmountStr(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="0.00"
              aria-label={side === "buy" ? "SOL amount" : "Token amount"}
              className="w-full bg-transparent text-lg font-semibold text-ink tabular-nums outline-none placeholder:text-stone/50"
            />
            <span className="ml-2 shrink-0 rounded-md bg-surface px-2 py-1 text-xs font-semibold text-ink border border-hairline">
              {side === "buy" ? "SOL" : drop.symbol}
            </span>
          </div>

          {/* Preset amount pills */}
          {side === "buy" ? (
            <div className="grid grid-cols-4 gap-1.5">
              {BUY_PRESETS.map((preset) => {
                const active = Math.abs(amount - preset) < 0.0001;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setAmountStr(String(preset));
                      setErrorMsg(null);
                    }}
                    className={`rounded-md border py-1.5 text-xs font-medium tabular-nums transition-colors ${
                      active
                        ? "border-vermilion bg-vermilion/15 text-ink"
                        : "border-hairline bg-rail text-stone hover:text-ink hover:border-stone/50"
                    }`}
                  >
                    {preset} SOL
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  const input = document.querySelector<HTMLInputElement>(
                    'input[aria-label="SOL amount"]'
                  );
                  input?.focus();
                  input?.select();
                }}
                className={`rounded-md border py-1.5 text-xs font-medium transition-colors ${
                  !BUY_PRESETS.some((p) => Math.abs(amount - p) < 0.0001)
                    ? "border-vermilion bg-vermilion/15 text-ink"
                    : "border-hairline bg-rail text-stone hover:text-ink hover:border-stone/50"
                }`}
              >
                Custom
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-1.5">
              {[25, 50, 75, 100].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  disabled={userTokenBalance <= 0}
                  onClick={() => {
                    const val = (userTokenBalance * pct) / 100;
                    setAmountStr(val > 0 ? val.toFixed(3) : "0");
                    setErrorMsg(null);
                  }}
                  className="rounded-md border border-hairline bg-rail py-1.5 text-xs font-medium text-stone hover:text-ink hover:border-stone/50 disabled:opacity-40 transition-colors tabular-nums"
                >
                  {pct}%
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Live Quote Card */}
        <div className="rounded-lg border border-hairline bg-rail/80 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone">You get</span>
            <span className="text-sm font-semibold text-ink tabular-nums flex items-center gap-1.5">
              {quoteLoading && (
                <Loader2 className="h-3 w-3 animate-spin text-stone" />
              )}
              ≈ {estimatedOut.toFixed(side === "buy" ? 2 : 4)}{" "}
              {side === "buy" ? `$${drop.symbol}` : "SOL"}
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] text-stone border-t border-hairline/70 pt-2">
            <span>Price impact</span>
            <span
              className={`tabular-nums font-medium ${
                priceImpactPct > 5 ? "text-vermilion" : "text-ink/80"
              }`}
            >
              {priceImpactPct < 0.01 ? "< 0.01%" : `${priceImpactPct.toFixed(2)}%`}
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] text-stone">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3 w-3 text-emerald" />
              {isAntiSniper ? "Anti-sniper fee" : "Curve fee (80% artist)"}
            </span>
            <span className="tabular-nums font-medium text-ink/80">
              {feePct.toFixed(1)}%
            </span>
          </div>

          {side === "buy" && amount > 0 && (
            <div className="flex items-center justify-between text-[11px] text-stone">
              <span>Est. value</span>
              <span className="tabular-nums">
                ~${(amount * SOL_USD).toFixed(2)} USD
              </span>
            </div>
          )}
        </div>

        {/* Inline Wrong Network / Insufficient Devnet SOL Helper */}
        {insufficientSol && (
          <div className="rounded-lg border border-vermilion/40 bg-vermilion/10 p-3 space-y-2">
            <div className="flex items-start gap-2 text-xs text-ink">
              <AlertCircle className="h-4 w-4 shrink-0 text-vermilion mt-0.5" />
              <p>
                {walletSol === 0
                  ? "No Devnet SOL detected. Switch your wallet to Devnet and grab free test SOL."
                  : `Need ~${(amount + 0.002).toFixed(3)} SOL on Devnet (you have ${walletSol.toFixed(3)} SOL).`}
              </p>
            </div>
            <div className="flex items-center justify-between pl-6">
              <a
                href="https://faucet.solana.com"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-vermilion hover:underline"
              >
                Get free devnet SOL
                <ArrowUpRight className="h-3 w-3" />
              </a>
              <button
                type="button"
                onClick={onRefreshState}
                className="inline-flex items-center gap-1 text-xs text-stone hover:text-ink"
              >
                <RefreshCw className="h-3 w-3" />
                Refresh
              </button>
            </div>
          </div>
        )}

        {insufficientTokens && (
          <div className="flex items-center gap-2 rounded-lg border border-vermilion/40 bg-vermilion/10 p-3 text-xs text-ink">
            <AlertCircle className="h-4 w-4 shrink-0 text-vermilion" />
            <span>
              You hold {userTokenBalance.toFixed(3)} ${drop.symbol}.
            </span>
          </div>
        )}

        {/* Plain-language Error Banner */}
        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-vermilion/50 bg-vermilion/15 p-3 text-xs text-ink"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-vermilion mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Primary Confirm CTA — handles Not Connected, Pending, and Ready states */}
        <button
          type="button"
          onClick={handleConfirm}
          disabled={
            pending ||
            (Boolean(walletAddress) &&
              (amount <= 0 || insufficientSol || insufficientTokens))
          }
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-vermilion px-4 py-3.5 text-sm font-semibold text-white shadow-glow-accent hover:bg-vermilionDeep disabled:opacity-45 disabled:shadow-none transition-all"
        >
          {pending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Confirm in your wallet…
            </>
          ) : !walletAddress ? (
            <>
              <Wallet className="h-4 w-4" />
              Connect wallet
            </>
          ) : side === "buy" ? (
            `Buy ≈ ${estimatedOut.toFixed(2)} $${drop.symbol}`
          ) : (
            `Sell ${amount} $${drop.symbol}`
          )}
        </button>
      </div>
    </div>
  );
}
