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

Words used here: [GLOSSARY.md](GLOSSARY.md). All decisions: [docs/adr](docs/adr). Test seams: [docs/testing-seams.md](docs/testing-seams.md).
