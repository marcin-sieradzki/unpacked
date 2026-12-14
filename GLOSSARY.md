# Unpacked

Explains a Solana wallet in plain words to someone new to crypto: what it holds, what each token is, what is staked, what happened lately, and which apps can still move its tokens.

## Wallets

**Wallet**:
The Solana address being explained. It is either a Looked-up wallet or the Connected wallet.
_Avoid_: Account (an account is one of many records a wallet owns), address (when the whole wallet is meant)

**Looked-up wallet**:
A Wallet the person pasted as an address or a .sol name. It can be read but never changed from here.

**Connected wallet**:
The Wallet of the browser wallet app (such as Phantom) the person connected. Only it can take a Permission back.

**.sol name**:
A human-readable name, such as maria.sol, that points to a Wallet's address.

**Snapshot**:
Everything read about a Wallet at one moment: its SOL, Token accounts, Stake accounts and Activity. It changes only on Refresh or after a Revoke.
_Avoid_: State, data, portfolio

## What a wallet holds

**Token account**:
The record that holds one token for one Wallet. A Wallet has one per token, and may keep empty ones.

**Holding**:
One token the Wallet has a balance of, with its amount, its USD value and its share of the Wallet.
_Avoid_: Position, asset, coin (in code; "coin" is fine in copy)

**Token guide**:
Unpacked's own hand-written explanations of well-known tokens, recognised by their mint address, never by name or symbol.

**Guide token**:
A token in the Token guide.

**Verified token**:
A token Jupiter marks as verified. Verified means it is the real token of that name, not that it is safe.

**Unverified token**:
A token Jupiter does not mark as verified. Its price is never counted in the Wallet's total.

**Steadiness**:
How much a Holding's value tends to move, in one of five words: Steady, Moves with crypto, Jumpy, Very jumpy, or Not verified. A token outside the Token guide that Jupiter could not tell us about (Jupiter is down) reads Can't check right now.
_Avoid_: Volatility, risk (in copy)

**Stablecoin**:
A token built to keep the value of a normal currency, usually one US dollar. Recognised by mint address.

**Small and unknown tokens**:
Holdings worth under one cent, or Unverified tokens without a price, gathered in one collapsed row because they are often bait.
_Avoid_: Spam (in copy), dust

**Collectible**:
A token that exists once (an NFT). Counted, not listed.
_Avoid_: NFT (in copy)

## Staking

**Stake account**:
SOL the Wallet has handed to a validator to help run Solana, in return for rewards. It stays the Wallet's and can be withdrawn after it is deactivated.

**Stake state**:
Where a Stake account is in its life: starting (activating), earning (active), stopping (deactivating) or ready to withdraw (inactive).

**Liquid staking token**:
A token received in exchange for staked SOL, such as mSOL or JitoSOL, that grows in SOL value and can be swapped back.
_Avoid_: LST (in copy)

## Permissions

**Permission**:
The right a Wallet has given an app to move up to some amount of one token from one Token account, without asking again. In code this is a token account's delegate and delegated amount.
_Avoid_: Allowance, approval (in code), delegation

**Delegate**:
The address that holds a Permission.

**Known delegate**:
A Delegate Unpacked recognises from a sourced list, with the app's name and why its Permission is expected.

**Permission level**:
How worrying a Permission is: red when it can move the whole balance, amber when it can move part of it, green when it belongs to a Known delegate and is expected.

**Permanent delegate**:
An address a token's creator set that can always move that token from every holder. It cannot be taken back; Unpacked only explains it.

**Revoke**:
Taking a Permission back: one transaction, signed by the Connected wallet, that removes the Delegate from a Token account. "Take permission back" in copy.
_Avoid_: Cancel, remove approval

**Things to check**:
The number of red and amber Permissions, plus Permanent delegates on tokens outside the Token guide.

## Activity

**Activity**:
The Wallet's recent transactions, each told as one plain sentence with what it cost.
_Avoid_: History, transactions (in copy)

**Network fee**:
What a transaction cost the Wallet that paid for it, in SOL.

## Demo

**Demo wallet**:
A pretend Wallet with pretend Holdings, Permissions, Stake accounts and Activity that lets anyone try every part of Unpacked. Nothing it does is sent.

**Demo chain**:
The stand-in for Solana that answers the Demo wallet's reads and applies its Revokes, with realistic delays.

## Building

**Capture**:
Saved responses from the Solana RPC or Jupiter, recorded in a real browser, that tests and the demo replay.
_Avoid_: Fixture (in conversation), mock, snapshot
