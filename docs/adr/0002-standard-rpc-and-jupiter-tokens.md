# Holdings come from standard RPC and Jupiter Tokens v2; Helius DAS only names Collectibles

A Snapshot is read with standard Solana JSON-RPC through the proxy: `getBalance`, and `getTokenAccountsByOwner` with `jsonParsed` once for the Token program and once for Token-2022. Each parsed Token account already carries its `delegate` and `delegatedAmount`, which is where Permissions come from (ADR 0004). Names, symbols, logos, the verified flag, tags and USD prices come from Jupiter Tokens v2 (`/tokens/v2/search?query=<mints>`, up to 100 mints a call, keyless from the browser, ADR 0016).

Rejected: Helius DAS `getAssetsByOwner`, which returns fungibles with metadata and some prices in one call. It is Helius-only, its prices cover fewer tokens, and the role's stack is web3.js and plain RPC. DAS is used for one thing, `getAssetBatch` (at most 10 ids), to name Collectibles that have a Delegate.

Only Token accounts with a balance (and not Collectibles) are sent to Jupiter, Guide tokens first and wrapped SOL always (for SOL's price), at most 5 chunks; anything past that joins Small and unknown tokens. When Jupiter fails, Holdings still show: Guide tokens with their saved names and logos, others with a fallback disc, Steadiness "Can't check right now", and the summary says prices are unavailable.
