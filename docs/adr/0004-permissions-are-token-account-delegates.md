# Permissions are token-account delegates; Permanent delegates are explained, not counted

A Permission is a Token account's `delegate` with its `delegatedAmount`, set by the Token or Token-2022 `Approve` instruction and removed by `Revoke`. Every Token account is checked, including empty ones and Small and unknown tokens, because a Delegate on an empty account can move whatever arrives later. Its Permission level comes from the amount alone: `delegatedAmount` ≥ the balance → red ("Can move all of your JUP"); less → amber ("Can move up to 500 USDC"); a Known delegate → green with its reason. A Known delegate is matched by its exact address or by the program that owns it (marketplace delegates are often per-user addresses), and the list holds only entries with a public source noted beside them. Unknown is the honest default: "An app at 9xQe…P4tR". No production text calls anything a scam.

A Token-2022 Permanent delegate cannot be revoked, so it is a plain line under the Holding ("The token's creator can always move it"), counted in Things to check only for tokens outside the Token guide (PYUSD has one and is Steady).

Out of scope, and the README says so: programmable-NFT delegates, other program-specific authorities, and EVM approvals. For that reason the zero state is "No token permissions found", never "All clear".

"Approved on <date>" is found lazily for visible Permissions only: one `getSignaturesForAddress` on the Token account, then its transactions one at a time (at most 10), stopping at the first `Approve` or `ApproveChecked` for that Delegate, inner instructions included. Not found reads "Approved some time ago".
