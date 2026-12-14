# Captures

Saved Solana RPC and Jupiter responses that tests, the dev server and the demo replay.

The files here are hand-made in the documented response shapes until Marcin records real Captures in his Chrome (Helius and Jupiter are blocked from the cloud). Replace each with a recorded one under the same name.

- `rpc/getBalance.json`: a `getBalance` answer for a Wallet with 46.21 SOL.
- `rpc/getTokenAccountsByOwner.token.json` and `rpc/getTokenAccountsByOwner.token-2022.json`: the same Wallet's Token accounts (`jsonParsed`) under each token program: USDC (and an empty USDC account), mSOL, JitoSOL, JUP (with an unlimited Delegate), BONK, PYUSD (Token-2022), a fake "USDC", an airdropped bait token, a sliver of RAY and a Collectible. Real mints for the real tokens; made-up addresses for everything else.
- `jupiter/tokens-v2-search.json`: Jupiter Tokens v2 entries for those mints and wrapped SOL, with made-up prices of 2026-12-14. The dev server answers `/dev/jupiter/tokens/v2/search` from it; build or run with `VITE_JUPITER_URL=/dev/jupiter` to use it.

The Demo wallet's Snapshot is not here but in `src/adapters/demo-snapshot.ts`, hand-made in the same RPC shapes (ADR 0009); the demo takes its token info and prices from `jupiter/tokens-v2-search.json`.
