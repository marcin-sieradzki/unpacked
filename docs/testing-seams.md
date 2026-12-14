# Testing seams

Tests cut in at these seams only. Each is fed from Captures in `fixtures/` or from fakes passed in, so no test calls Helius, Jupiter, Base or a real wallet.

1. **RPC proxy handler**: a Request and a fake upstream `fetch` in, a Response out (ADR 0008). Catches the method allowlist and its parameter rules, batch and body limits, the Origin check, the per-IP counter and that no address is logged.
2. **Solana reader**: Captures of RPC responses in, plain values out: SOL, Token accounts with Delegates and Permanent delegates, Stake accounts, signatures, transactions, account kinds for odd input. Catches bigint parsing (ADR 0007) and both token programs.
3. **Jupiter tokens and budget**: a fake `fetch` and a fake clock in; token info and the calls actually made out (ADR 0016). Catches chunking, Guide tokens first, spacing, waiting after a 429 and failure without prices.
4. **Wallet model**: pure. A Snapshot, token info and the Token guide in; Holdings, Steadiness, Small and unknown tokens, the summary, Things to check, Permissions with levels, Stake states out (ADRs 0003, 0004). Catches matching by mint only and unverified tokens left out of the total.
5. **Activity model**: pure. Parsed transactions and the Wallet's address in, plain sentences and fees out (ADR 0015), and the Approve finder for approval dates.
6. **Revoke instructions**: pure. Token accounts in, instructions and transactions out; bytes checked against a Capture of a real Revoke for both token programs (ADR 0005).
7. **Revoke flow**: a fake Wallet port and a fake RPC (or the Demo chain) in, Revoke states out: simulation failure, rejection in the wallet, confirmation, expiry, "Take back all" in batches of 10, the re-read.
8. **Lookup flow**: fake adapters in, lookup states out: odd input, .sol names, errors, Refresh, Connected versus Looked-up wallet.
9. **.sol resolver**: Captures of real names in, addresses or reasons out (ADR 0014).
10. **Wallet port**: a fake Wallet Standard wallet in (registers, connects silently or not, changes account, rejects); the port's wallets, account and results out (ADR 0011).
11. **Demo**: the Demo wallet's Snapshot through the whole pipeline (reader, Wallet model, Activity model, Revoke flow) on the Demo chain (ADR 0009).

React components are checked by Playwright journeys on Marcin's computer and by screenshots for proof, with the proxy and Jupiter answered from Captures, not by unit tests.
