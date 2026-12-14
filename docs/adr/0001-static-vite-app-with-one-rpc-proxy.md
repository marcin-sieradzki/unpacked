# A static Vite app with one Vercel Function that proxies Solana RPC

Unpacked follows the live market view's shape (its ADR 0001) and Routescope's (its ADR 0001): Vite, React 19 and TypeScript with the React Compiler, no router, built to static files on Vercel Hobby at unpacked.marcinsieradzki.com. Jupiter's Tokens API answers browsers directly, so it is called from the page. The one thing that needs a server is a Solana RPC with a key: public mainnet RPC rate-limits browsers and refuses `getProgramAccounts`, so `POST /api/rpc` is a Vercel Function that passes JSON-RPC to Helius with `HELIUS_API_KEY` from Vercel's environment (ADR 0008). Next.js was rejected: nothing here is rendered on a server.

The function is a plain `(Request) => Response` handler, so tests call it directly and `npm run dev` mounts it in Vite through a small middleware; nobody needs `vercel dev`.
