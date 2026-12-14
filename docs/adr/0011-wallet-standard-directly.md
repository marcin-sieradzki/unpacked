# Wallet Standard directly, behind our own Wallet port; Connect asks for the address only

As in Routescope (its ADR 0008): wallets are found through `@wallet-standard/app`'s `getWallets()` and used through `standard:connect`, `standard:events` and `solana:signAndSendTransaction` behind a small Wallet port; the Demo wallet is a second implementation. `@solana/wallet-adapter-react` was rejected: it is a React context that would pull wallet I/O into the View, and it is larger.

Connect asks only for the public key. There is never a prompt on load: a later visit reconnects with `silent: true` only if the person connected in this browser before, and Disconnect forgets it. An account change in the wallet app re-checks whether Revoke is enabled. Connecting while a Looked-up wallet is on screen keeps it and offers "Show my wallet". Every detected wallet with `solana:signAndSendTransaction` is listed, Phantom first; only Phantom is tested.
