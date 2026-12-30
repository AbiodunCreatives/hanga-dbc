# Hanga DBC — Phygital African Art Launchpad (Solana Devnet)

Built for **Meteora Ecosystem #Shipmas Challenge 5 ("Ship It")** by Abiodun Faboyode ([@bioduncrypt_](https://x.com/bioduncrypt_)) for [Hanga Frames](https://www.hangaframes.art).

**Live App (Solana Devnet):** https://hanga-dbc.vercel.app

## What's Live on Solana Devnet

- **Meteora DBC Program:** `dbcij3LWUppWqq96dh6gJWwBifmcGfLSB5D4DuSMaqN`
- **Hanga DBC Config Key:** [`5EjdnaAcKuDWeA2nvx1LSV4SKorvPpTaMJ2zwiuoB3TY`](https://explorer.solana.com/address/5EjdnaAcKuDWeA2nvx1LSV4SKorvPpTaMJ2zwiuoB3TY?cluster=devnet)
  - 50-edition capped supply (6 decimals, SPL Token)
  - Anti-sniper exponential fee decay: **15% → 3%** over 15 minutes
  - **80% artist / 20% Hanga** trading fee split collected in SOL
  - Automatic migration to **Meteora DAMM v2** at ~2.79 SOL quote reserve
- **Genesis Art Drop — Lagos Dusk (`$DUSK`):**
  - **Pool:** [`DR6coResnKza6Jvm7HSuRnRhgUkTpFs3gUouPk71uGmm`](https://explorer.solana.com/address/DR6coResnKza6Jvm7HSuRnRhgUkTpFs3gUouPk71uGmm?cluster=devnet)
  - **Token Mint:** [`HiP4NfAM7aH5tcWuf7DgPKZjbH6U8jBanNdXMEoofHxi`](https://explorer.solana.com/address/HiP4NfAM7aH5tcWuf7DgPKZjbH6U8jBanNdXMEoofHxi?cluster=devnet)
  - **Config Creation Tx:** [`4PN46bgR...R4MD`](https://explorer.solana.com/tx/4PN46bgRvVwX2ZjpyeTB3AriihNd6BsoqJwCvqhReCxi2eSFpr8dk8uzzvArTRzNDARkGbtmjWS1x3ZUWoRPr4MD?cluster=devnet)
  - **Pool Launch Tx:** [`4EYUJzrQ...mnFG`](https://explorer.solana.com/tx/4EYUJzrQ4ErKaqetKexpTrhyULTUvrdR3y94ftCvmxyW1VJGMK59bgBqZ68tVhdYbxBsrvkYE55gXUQERE5omnFG?cluster=devnet)
  - **Verified Devnet Buy Tx (0.045 SOL → 1.24795 $DUSK):** [`FveAqCwi...cYYg`](https://explorer.solana.com/tx/FveAqCwin6Y9c5WLaG5KHQiqHRszcSuNFz4fxVrc4c49QMtbKR6Lx7jpsrBxrskWK94a9jPPbp2SzR6Gs6FcYYg?cluster=devnet)
  - **Verified Devnet Burn-to-Redeem Tx (1.0 $DUSK burned):** [`5EHvq5dt...yiye`](https://explorer.solana.com/tx/5EHvq5dtCDwrVQKm6fygE1RGF7FC85E4z4QmthMXTULa6XzkUYLStEBKgUBADgWo69EEPHHe92zrQPVSVm6zyiye?cluster=devnet)

## Features

1. **Live Devnet Pool State (`/api/devnet/pools`)** — Reads real on-chain DBC pool reserves, spot price, DAMM v2 graduation progress, burned supply, artist fees, and recent transactions from Solana Devnet.
2. **Real Devnet Trading (`/api/devnet/tx`)** — Connect Phantom, Solflare, or Backpack on Devnet to buy or sell `$DUSK` (or any newly launched drop) on the real Meteora Dynamic Bonding Curve.
3. **Real On-Chain Burn-to-Redeem** — Burn `1.0` SPL token on Solana Devnet to permanently reduce supply and issue a Hanga 3-business-day physical frame redemption pass.
4. **Live Devnet Pool Factory** — Artists can deploy new 50-edition art drop pools directly against the Hanga DBC config with dynamic Metaplex JSON metadata (`/api/metadata`).
