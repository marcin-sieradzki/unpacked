# web3.js and ethers load on demand; the Base panel is read-only and last

The start screen and a Looked-up wallet need no Solana library: reads are plain JSON-RPC `fetch` calls and addresses are checked with a small base58 decoder. `@solana/web3.js` 1.x (with its `buffer` polyfill) loads when a wallet connects, the demo starts or a .sol name is resolved; ethers v6 loads with the Base panel. First load targets 150 KB gzipped, as in the live market view; `npm run budget` reports, it does not fail.

The Base panel follows Routescope's ADR 0016: read-only ETH and USDC on Base for the Connected wallet when it is Phantom (found through EIP-6963 `app.phantom`), and in the demo; never for a Looked-up wallet. It is built last and is the first thing to cut.
