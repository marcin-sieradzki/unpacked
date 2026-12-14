# Unpacked

Explains a Solana wallet in plain words to someone new to crypto: Holdings with each token in one sentence, Stake accounts, recent Activity, and the Permissions apps still hold, with Revoke signed in Phantom. Vite, React 19 and TypeScript, static on Vercel with one Vercel Function that proxies Solana RPC. See `README.md`; the approved design is the "crypto look" Unpacked row of the Phantom demo canvas (home-repo `designs/unpacked`).

- Work is done when `npm run check` passes (types, lint, format, contrast, unit tests).
- Read the ADRs in `docs/adr/` before changing an area; the ones most often broken: the wallet sends and the proxy never does (0005, 0008), four layers each importing only the one below (0006), amounts are bigint base units (0007), tokens are recognised by mint address, never by symbol (0003), the Wallet's address stays in the URL hash (0010).
- Tests cut in at the seams in `docs/testing-seams.md` and replay Captures from `fixtures/`; no test calls Helius, Jupiter, Base or a real wallet. Captures are recorded in Marcin's Chrome (Jupiter and Helius are blocked from the cloud). Playwright journeys run on Marcin's computer.
- `HELIUS_API_KEY` lives only in Vercel's environment and the proxy; never in the browser bundle, a Capture, a commit or a log.
- Copy is plain words for beginners and lives in one module: no "SPL", "delegate", "PDA" or "lamports" on screen. Use the words in `GLOSSARY.md` in code, issues and docs.
- UI: ui-sdk components styled with Tailwind, classes combined with `tailwind-merge`, on the crypto look's tokens in both themes (ADR 0012). Writing or changing React code: follow the `vercel-react-best-practices` skill (in home-repo); its Next.js and server rules don't apply, and an ADR here wins where they differ.
- The build skills (`to-spec`, `to-tickets`, `implement-spec`, `tdd`, `code-review`) live in home-repo; sessions start there with this repo at `repos/unpacked`.
- Never merge a PR without Marcin's go-ahead: main deploys to production.
- Skills and this file: write them with the `writing-for-agents` skill (in home-repo).

## Agent skills

### Issue tracker

GitHub Issues in this repository, with sub-issues and native blocking. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the root. See `docs/agents/domain.md`.
