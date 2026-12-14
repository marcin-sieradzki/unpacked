# A hand-written Token guide, matched by mint address; no LLM

"Each token in one sentence" comes from the Token guide: about 30 well-known Solana tokens (SOL, USDC, USDT, PYUSD, JUP, BONK, WIF, JTO, PYTH, RAY, mSOL, JitoSOL, bSOL, JupSOL, INF, …), each with a one-line "what", a short paragraph, tips and a Steadiness, and its logo saved in the repo. Everything else gets a sentence built from its category: Stablecoin, Liquid staking token (Jupiter tag `lst`), Verified token or Unverified token.

Guide tokens and Stablecoins are recognised by mint address only. A fake "USDC" minted by anyone must never get USDC's sentence or the Steady pill. Steadiness outside the guide is one pure function, checked in this order: Stablecoin → Steady; no answer from Jupiter for the mint (Jupiter down or still answering) → Can't check right now; unverified → Not verified; `lst` → Moves with crypto; verified with market cap ≥ $1B → Jumpy; other verified → Very jumpy. Unverified comes before `lst`, so an unverified token tagged `lst` is Not verified.

Rejected: asking an LLM per token. It would cost money per visit, give different answers each time, could not be tested, and would send the Wallet's contents to another service.
