# Captures

Saved Solana RPC and Jupiter responses that tests, the dev server and the demo replay.

The files here are hand-made in the documented response shapes until Marcin records real Captures in his Chrome (Helius and Jupiter are blocked from the cloud). Replace each with a recorded one under the same name.

- `rpc/getBalance.json`: a `getBalance` answer for a Wallet with 46.21 SOL.
- `rpc/getTokenAccountsByOwner.token.json` and `rpc/getTokenAccountsByOwner.token-2022.json`: the same Wallet's Token accounts (`jsonParsed`) under each token program: USDC (and an empty USDC account), mSOL, JitoSOL, JUP (with an unlimited Delegate), BONK, PYUSD (Token-2022), a fake "USDC", an airdropped bait token, a sliver of RAY and a Collectible. Real mints for the real tokens; made-up addresses for everything else.
- `rpc/getProgramAccounts.json` and `rpc/getEpochInfo.json`: the same Wallet's Stake accounts (`jsonParsed`, as the withdrawer) and the epoch, 768: one in each Stake state (earning with Jito, starting with Helius, stopping, ready to withdraw) and one never handed to a validator. `getProgramAccounts.empty.json` is the empty list for the `empty` case below.
- `rpc/getAccountInfo.json`: a `getAccountInfo` (`jsonParsed`) answer for that Wallet, an ordinary System account with its SOL.
- `rpc/getAccountInfo.<case>.json`: odd input (ADR 0015): `mint` (USDC's mint), `mint-2022` (PYUSD's Token-2022 mint), `program` (Jupiter's swap program), `token-account` (the Wallet's USDC Token account), `app-account` (a Stake account), and `empty` (an address with no account, `value: null`); `getTokenAccountsByOwner.empty.json` is its empty list. `rpc/odd-input.json` maps a dev address to each case, plus one that answers 429 as a busy connection, and the name accounts of maria.sol and gallery.sol; the dev server uses it.
- `rpc/getAccountInfo.sol-name.json` and `rpc/getAccountInfo.sol-name-collectible.json`: `getAccountInfo` (`base64`) answers for .sol name accounts (ADR 0014): maria.sol's, owned by the Wallet above, and gallery.sol's, owned by its NFT record because it is held as a Collectible. The name account addresses are the real derivations; the owners are made up.
- `rpc/getMultipleAccounts.json`: what Permissions read beside the Token accounts (ADR 0004), for that Wallet's JUP Delegate (a plain wallet) and PYUSD's Token-2022 mint (with its Permanent delegate), in that order.
- `rpc/getAssetBatch.json`: a Helius DAS `getAssetBatch` answer naming a Collectible, and `null` for an id it doesn't know.
- `rpc/getSignaturesForAddress.token-account.json` and `rpc/getTransaction.json`: the JUP Token account's latest signature and its transaction, a top-level `approve` to that Delegate, for "Approved on <date>".
- `rpc/getSignaturesForAddress.json` and `rpc/getTransaction.<kind>.json`: the Demo wallet's 10 latest signatures (`limit: 10`) and each transaction (`jsonParsed`, `maxSupportedTransactionVersion: 0`) as the Demo chain answers them, one per Activity sentence kind: `swap`, `received`, `tiny`, `failed`, `bait-token`, `stake`, `approve`, `sent`, `approve-inner` (another app's instruction giving a Permission through an inner `approveChecked`, which also dates that Permission) and `listing`.
- `jupiter/tokens-v2-search.json`: Jupiter Tokens v2 entries for those mints and wrapped SOL, with made-up prices of 2026-12-14. The dev server answers `/dev/jupiter/tokens/v2/search` from it; build or run with `VITE_JUPITER_URL=/dev/jupiter` to use it.

The Demo wallet's Snapshot is not here but in `src/adapters/demo-snapshot.ts`, hand-made in the same RPC shapes (ADR 0009); the demo takes its token info and prices from `jupiter/tokens-v2-search.json`.
