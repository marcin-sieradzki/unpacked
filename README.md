# Unpacked

What is in this Solana wallet, in plain words. Paste an address or a .sol name, or connect Phantom, and Unpacked tells you what each token is, how steady it is, what is staked, what happened lately, and which apps can still move your tokens, with a button to take that permission back. "Try with a demo wallet" shows every part, revoking included, and sends nothing.

Built for Marcin Sieradzki's portfolio. Unaudited. Read-only except taking a permission back, which you sign in your own wallet. Unpacked never asks for a seed phrase.

## What it does not detect

Unpacked reads token-account permissions (the Token and Token-2022 programs' delegates) and Token-2022 permanent delegates. It does not see programmable-NFT delegates, permissions that other programs keep in their own accounts, or anything on other chains. "No token permissions found" means only that.

## How it is built

- Vite, React 19 and TypeScript, static on Vercel, plus one Vercel Function that proxies Solana RPC so the Helius key stays on the server ([ADR 0001](docs/adr/0001-static-vite-app-with-one-rpc-proxy.md), [0008](docs/adr/0008-the-rpc-proxy.md)).
- Holdings from standard RPC, names, logos and prices from Jupiter Tokens v2 ([ADR 0002](docs/adr/0002-standard-rpc-and-jupiter-tokens.md)); a hand-written Token guide matched by mint ([ADR 0003](docs/adr/0003-token-guide-by-mint.md)).
- Revoke built here with `@solana/web3.js` 1.x, simulated, then signed and sent by Phantom through Wallet Standard ([ADRs 0005](docs/adr/0005-revoke-built-here-sent-by-the-wallet.md), [0011](docs/adr/0011-wallet-standard-directly.md)).
- Four layers: adapters, a pure Wallet model, Flow stores, and the View ([ADR 0006](docs/adr/0006-four-layers-no-worker.md)).
- Amounts are bigint base units ([ADR 0007](docs/adr/0007-amounts-are-bigint-base-units.md)); Permissions are token-account delegates ([ADR 0004](docs/adr/0004-permissions-are-token-account-delegates.md)); reads are bounded to save credits ([ADR 0015](docs/adr/0015-reads-are-bounded-to-save-credits.md)) and Jupiter has one budget ([ADR 0016](docs/adr/0016-one-jupiter-budget.md)); .sol names are resolved here ([ADR 0014](docs/adr/0014-sol-names-resolved-here.md)).
- The demo runs the same pipeline on a Demo chain in the browser and never calls the proxy or Jupiter ([ADR 0009](docs/adr/0009-demo-wallet-and-demo-chain.md)).
- The Wallet's address lives only in the URL hash; Vercel Web Analytics records page views only, cut to the site and `?demo` ([ADR 0010](docs/adr/0010-the-wallet-address-lives-in-the-hash.md)).
- ui-sdk components and Tailwind on the crypto look, in both themes ([ADR 0012](docs/adr/0012-ui-sdk-and-tailwind-on-the-crypto-look.md)). The first load is the start screen only, inside 150 KB gzipped; a loaded Wallet, the dialogs, the demo, web3.js and ethers load on demand ([ADR 0013](docs/adr/0013-web3-and-ethers-load-lazily-base-last.md)).

## Run it

Node 22 (`.nvmrc`).

```sh
npm install
npm run dev      # http://localhost:5173; /api/rpc answers from fixtures/ without a key
npm run check    # types, lint, format, contrast, unit tests: work is done when this passes
npm run budget   # after `npm run build`: the first load against 150 KB gzipped (reports, never fails)
npm run a11y     # builds, then axe and a 44 px target check in both themes, desktop and phone (needs Playwright's Chromium)
```

Without `HELIUS_API_KEY`, `npm run dev` (and `vite preview`) mount `/api/rpc` on the Captures in `fixtures/`: look up any address to see the fixture Wallet, or one of the addresses in `fixtures/rpc/odd-input.json` for each odd-input case (a coin, an app, a token account, a busy connection, maria.sol). Set `HELIUS_API_KEY` in your shell to read mainnet instead. Jupiter is called keyless from the browser; `VITE_JUPITER_URL=/dev/jupiter npm run dev` replays its Capture. `?demo` (or "Try with a demo wallet") shows the Demo wallet, which needs neither.

## Vercel setup

Done once, by Marcin:

- Project `unpacked`, framework Vite, from this repo's `main` (main deploys to production, so nothing is merged without his go-ahead).
- `HELIUS_API_KEY` as a secret environment variable (Production and Preview). It lives only there and in the proxy, never in the browser bundle, a Capture, a commit or a log.
- Domain `unpacked.marcinsieradzki.com`.
- A WAF rate-limit rule on `/api/rpc`: 120 requests per 60 s per IP, in front of the proxy's own per-IP counter ([ADR 0008](docs/adr/0008-the-rpc-proxy.md)).

Web Analytics must also be turned on in the project's Analytics tab for page views to be recorded; until then the script's request answers 404 and nothing else changes.

## Captures still to record

Every file in `fixtures/` is hand-made in the documented response shapes, because Helius and Jupiter are blocked from the cloud where Unpacked was built. Record real ones in Marcin's Chrome on the deployed site and replace each under the same name ([fixtures/README.md](fixtures/README.md) says what each holds):

- `rpc/*.json`: open DevTools, Network, filter `/api/rpc`, look up a Wallet that has the case in it, and copy the response of the call with that method (Copy, Copy response). For the odd-input files look up a coin's mint, an app, a token account and a Stake account; for the .sol files look up a name and one held as a collectible. Keep the dev addresses in `rpc/odd-input.json` in step with what you recorded.
- `rpc/getSignaturesForAddress*.json` and `rpc/getTransaction.<kind>.json`: from a Wallet with a swap, a payment received and sent, a failed transaction, a stake, an approve (top level and inside another app's instruction) and a Tensor listing; open What happened lately and copy each answer.
- `rpc/revoke.token.json` and `rpc/revoke.token-2022.json`: connect Phantom, take back a small test Permission under each token program, and copy the base64 transaction from the `simulateTransaction` request before approving.
- `jupiter/tokens-v2-search.json`: the response of the `api.jup.ag/tokens/v2/search` request made while a Wallet loads.

The proxy's responses never carry the key, but check that no saved file holds `api-key` before committing. Then run `npm run check`, since the tests replay these files.

Words used here: [GLOSSARY.md](GLOSSARY.md). All decisions: [docs/adr](docs/adr). Test seams: [docs/testing-seams.md](docs/testing-seams.md).
