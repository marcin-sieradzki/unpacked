# Amounts are bigint base units

Every token amount, from RPC strings to Revoke amounts, is a `bigint` of the token's base units and becomes a decimal string only for display, with the token's decimals. BONK supplies near 10^17 and an unlimited Permission is u64 max (about 1.8 × 10^19), which JavaScript numbers cannot hold exactly, and "can move all" compares `delegatedAmount` with the balance exactly. USD values are the only floats: price times amount, display only. The same rule as Routescope's ADR 0006.
