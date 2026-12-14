# Four layers, each importing only the one below; no worker and no frame loop

1. **Adapters**: the Solana reader (RPC through the proxy, or the Demo chain), Jupiter tokens with its budget (ADR 0016), the Wallet port (Wallet Standard or the Demo wallet, ADR 0011), the .sol resolver (ADR 0014) and the Base reader (ADR 0013). Each turns an outside API into plain values.
2. **Wallet model**: pure, no I/O. A Snapshot, token info and the Token guide in; Holdings, Steadiness, the summary, Permissions with levels, Stake states and Activity sentences out; Revoke instructions built.
3. **Flow**: plain TypeScript stores, testable without React: the lookup (odd input, loading, errors, Refresh) and the Revoke state machine (idle, simulating, awaiting signature, confirming, done, failed, expired).
4. **View**: React and ui-sdk components. It reads the Flow stores and calls their actions; it never calls an adapter.

The entry point wires real or Demo adapters into the Flow. The same layering as the live market view (its ADR 0009) and Routescope (its ADR 0005). Unlike the live market view there is no Web Worker and no frame loop: a Snapshot is a few RPC answers, so ordinary React state from the stores is enough.
