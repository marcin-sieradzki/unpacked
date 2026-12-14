// The Activity model (ADR 0015): each of the Wallet's recent transactions told as one plain
// sentence, from the Wallet's own balance changes and instructions, with the Network fee only when
// this Wallet paid it. Pure: no I/O.
import type { TokenInfo } from '../adapters/jupiter-tokens.ts'
import type { Signature, TokenAccount, Transaction } from '../adapters/solana-reader.ts'
import { activity as words, amountText, shortAddress } from '../copy.ts'
import { NATIVE_SOL, TOKEN_GUIDE, WRAPPED_SOL_MINT } from './token-guide.ts'

export type { Signature, Transaction }

export type ActivityKind =
  | 'received'
  | 'sent'
  | 'swapped'
  | 'permission-given'
  | 'permission-taken-back'
  | 'staked'
  | 'failed'
  | 'tiny-incoming'
  | 'other'

export type ActivityEntry = {
  signature: string
  /** Unix seconds; null when the RPC does not know. */
  at: number | null
  kind: ActivityKind
  text: string
  /** What it cost this Wallet: the Network fee, or that it was free for it. */
  cost: string
  /** Worth a second look: a Permission given, or a tiny amount sent as bait. */
  flagged: boolean
  /** Solscan, for what Unpacked can't put in words. */
  link: string | null
}

export type ActivityContext = {
  /** The Wallet's address. */
  wallet: string
  /** Token info from Jupiter, for names and prices (wrapped SOL gives SOL's price). */
  tokens: ReadonlyMap<string, TokenInfo>
  /** The Wallet's Token accounts, to name the token behind a Permission. */
  accounts: readonly TokenAccount[]
}

const SOL = 'sol'
const SOL_DECIMALS = 9
const ONE_CENT = 0.01
/** Below this, SOL that moved beside tokens is the rent of a new token box, not a trade. */
const RENT_NOISE = 3_000_000n
/** Without a price, SOL below this is still a tiny amount. */
const TINY_SOL = 100_000n

/** A change to the Wallet: `sol` or a mint, in base units (ADR 0007). */
type Change = { id: string; delta: bigint; decimals: number }

const solPrice = (context: ActivityContext) =>
  context.tokens.get(WRAPPED_SOL_MINT)?.usdPrice ?? null

const usdOf = (amount: bigint, decimals: number, price: number | null) =>
  price === null ? null : (Number(amount) / 10 ** decimals) * price

function costOf(tx: Transaction, context: ActivityContext): string {
  if (tx.accounts[0] !== context.wallet) return words.free
  return words.fee(
    amountText(tx.fee, SOL_DECIMALS, SOL_DECIMALS),
    usdOf(tx.fee, SOL_DECIMALS, solPrice(context)),
  )
}

/** The Wallet's SOL and token changes, the fee left out (ADR 0007). */
function changesOf(tx: Transaction, wallet: string): Change[] {
  const changes = new Map<string, Change>()
  const add = (id: string, delta: bigint, decimals: number) => {
    const seen = changes.get(id)
    changes.set(id, { id, delta: (seen?.delta ?? 0n) + delta, decimals })
  }
  const me = tx.accounts.indexOf(wallet)
  if (me >= 0) {
    const fee = me === 0 ? tx.fee : 0n
    add(SOL, tx.postBalances[me]! - tx.preBalances[me]! + fee, SOL_DECIMALS)
  }
  for (const after of tx.postTokenBalances) {
    if (after.owner !== wallet) continue
    const before = tx.preTokenBalances.find((b) => b.accountIndex === after.accountIndex)
    const id = after.mint === WRAPPED_SOL_MINT ? SOL : after.mint
    add(id, after.amount - (before?.amount ?? 0n), after.decimals)
  }
  for (const before of tx.preTokenBalances) {
    if (before.owner !== wallet) continue
    if (tx.postTokenBalances.some((a) => a.accountIndex === before.accountIndex)) continue
    add(before.mint === WRAPPED_SOL_MINT ? SOL : before.mint, -before.amount, before.decimals)
  }
  const moved = [...changes.values()].filter((c) => c.delta !== 0n)
  const tokens = moved.some((c) => c.id !== SOL)
  return moved.filter(
    (c) => !(tokens && c.id === SOL && c.delta < RENT_NOISE && c.delta > -RENT_NOISE),
  )
}

/** Small and unknown (GLOSSARY): worth under a cent, or an Unverified token without a price. */
function isTiny(change: Change, context: ActivityContext): boolean {
  if (change.id === SOL) {
    const usd = usdOf(change.delta, SOL_DECIMALS, solPrice(context))
    return usd === null ? change.delta < TINY_SOL : usd < ONE_CENT
  }
  if (TOKEN_GUIDE[change.id] === undefined) {
    const info = context.tokens.get(change.id)
    if (info && !info.verified && info.usdPrice === null) return true
  }
  const usd = usdOf(change.delta, change.decimals, context.tokens.get(change.id)?.usdPrice ?? null)
  return usd !== null && usd < ONE_CENT
}

/** The other side: who got the most of what the Wallet sent, or gave the most of what it got. */
function counterpartOf(tx: Transaction, change: Change, wallet: string): string | null {
  const sign = change.delta < 0n ? 1n : -1n
  let best: { address: string; delta: bigint } | null = null
  const consider = (address: string | null, delta: bigint) => {
    if (address && address !== wallet && delta * sign > 0n && (!best || delta * sign > best.delta))
      best = { address, delta: delta * sign }
  }
  if (change.id === SOL)
    tx.accounts.forEach((a, i) => consider(a, tx.postBalances[i]! - tx.preBalances[i]!))
  else
    for (const after of tx.postTokenBalances.filter((b) => b.mint === change.id)) {
      const before = tx.preTokenBalances.find((b) => b.accountIndex === after.accountIndex)
      consider(after.owner, after.amount - (before?.amount ?? 0n))
    }
  return (best as { address: string } | null)?.address ?? null
}

function nameOf(id: string, context: ActivityContext): string {
  if (id === SOL) return NATIVE_SOL.symbol
  const guide = TOKEN_GUIDE[id]
  if (guide) return guide.symbol
  const info = context.tokens.get(id)
  if (!info) return shortAddress(id)
  const symbol = info.symbol || info.name || shortAddress(id)
  return info.verified ? symbol : words.unverified(symbol)
}

const U64_MAX = 18_446_744_073_709_551_615n
/** What a 200-byte Stake account keeps aside so it is never removed; not part of the stake. */
const STAKE_RENT = 2_282_880n
const TOKEN_PROGRAMS = new Set([
  'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
  'TokenzQdBNbLqP5VEhdkAS6EPFLC1PE6Ka8sbHw9NA3t',
])
const STAKE_PROGRAM = 'Stake11111111111111111111111111111111111111'

const text = (value: unknown) => (typeof value === 'string' ? value : null)

/** The token in one of the Wallet's Token accounts: from the transaction, else the Snapshot. */
function tokenIn(
  tx: Transaction,
  account: string | null,
  context: ActivityContext,
): { mint: string; decimals: number; balance: bigint | null } | null {
  const index = account === null ? -1 : tx.accounts.indexOf(account)
  const seen = [...tx.postTokenBalances, ...tx.preTokenBalances].find(
    (b) => b.accountIndex === index,
  )
  if (seen) return { mint: seen.mint, decimals: seen.decimals, balance: seen.amount }
  const known = context.accounts.find((a) => a.address === account)
  return known ? { mint: known.mint, decimals: known.decimals, balance: known.amount } : null
}

/** A Permission given or taken back by the Wallet, top-level or inside another app's instruction. */
function permissionIn(tx: Transaction, context: ActivityContext) {
  for (const instruction of tx.instructions) {
    const { info, type } = instruction
    if (!info || !TOKEN_PROGRAMS.has(instruction.programId) || text(info.owner) !== context.wallet)
      continue
    if (type === 'revoke')
      return { given: false as const, token: tokenIn(tx, text(info.source), context) }
    if (type !== 'approve' && type !== 'approveChecked') continue
    const token = tokenIn(tx, text(info.source), context)
    const checked = info.tokenAmount as { amount?: unknown; decimals?: unknown } | undefined
    const mint = text(info.mint) ?? token?.mint ?? null
    const decimals = typeof checked?.decimals === 'number' ? checked.decimals : token?.decimals
    const raw = text(checked?.amount) ?? text(info.amount)
    return {
      given: true as const,
      delegate: text(info.delegate),
      mint,
      decimals: decimals ?? null,
      amount: raw !== null && /^\d+$/.test(raw) ? BigInt(raw) : null,
      balance: token?.balance ?? null,
    }
  }
  return null
}

/** SOL the Wallet staked: a Stake account it made and handed to a validator. */
function stakeIn(tx: Transaction, wallet: string): { lamports: bigint | null } | null {
  const delegated = tx.instructions.find(
    (i) =>
      i.programId === STAKE_PROGRAM &&
      i.type === 'delegate' &&
      text(i.info?.stakeAuthority) === wallet,
  )
  if (!delegated) return null
  const stakeAccount = text(delegated.info?.stakeAccount)
  const made = tx.instructions.find(
    (i) =>
      (i.type === 'createAccount' || i.type === 'createAccountWithSeed') &&
      text(i.info?.newAccount) === stakeAccount,
  )
  const lamports = made?.info?.lamports
  if (typeof lamports !== 'number' && typeof lamports !== 'bigint') return { lamports: null }
  const all = BigInt(lamports)
  return { lamports: all > STAKE_RENT ? all - STAKE_RENT : all }
}

const sized = (change: Change, context: ActivityContext, sign = 1n) =>
  `${amountText(change.delta * sign, change.decimals)} ${nameOf(change.id, context)}`

export function describeActivity(tx: Transaction, context: ActivityContext): ActivityEntry {
  const { wallet } = context
  const entry = (
    kind: ActivityKind,
    text: string,
    extra: Partial<Pick<ActivityEntry, 'flagged' | 'link'>> = {},
  ): ActivityEntry => ({
    signature: tx.signature,
    at: tx.at,
    kind,
    text,
    cost: costOf(tx, context),
    flagged: extra.flagged ?? false,
    link: extra.link ?? null,
  })

  if (tx.failed) return entry('failed', words.failed)

  const permission = permissionIn(tx, context)
  if (permission && !permission.given)
    return entry(
      'permission-taken-back',
      words.tookBack(permission.token ? nameOf(permission.token.mint, context) : null),
    )
  if (permission?.given) {
    const app = permission.delegate && shortAddress(permission.delegate)
    const token = permission.mint && nameOf(permission.mint, context)
    const { amount, balance, decimals } = permission
    const all = amount !== null && (amount === U64_MAX || (balance !== null && amount >= balance))
    const what =
      !token || amount === null || decimals === null
        ? words.someTokens
        : decimals === 0 && amount === 1n
          ? words.aCollectible
          : all
            ? words.allOf(token)
            : words.upTo(`${amountText(amount, decimals)} ${token}`)
    return entry('permission-given', words.gave(app, what), { flagged: true })
  }

  const stake = stakeIn(tx, wallet)
  if (stake)
    return entry(
      'staked',
      words.staked(stake.lamports === null ? null : amountText(stake.lamports, SOL_DECIMALS)),
    )

  const changes = changesOf(tx, wallet)
  const out = changes.filter((c) => c.delta < 0n)
  const into = changes.filter((c) => c.delta > 0n)
  const other = (change: Change) => {
    const address = counterpartOf(tx, change, wallet)
    return address && shortAddress(address)
  }
  if (out.length === 1 && into.length === 1)
    return entry('swapped', words.swapped(sized(out[0]!, context, -1n), sized(into[0]!, context)))
  if (out.length === 1 && into.length === 0)
    return entry('sent', words.sent(sized(out[0]!, context, -1n), other(out[0]!)))
  if (into.length > 0 && out.length === 0 && tx.accounts[0] !== wallet)
    if (into.every((c) => isTiny(c, context)))
      return entry('tiny-incoming', words.tiny, { flagged: true })
  if (into.length === 1 && out.length === 0)
    return entry('received', words.received(sized(into[0]!, context), other(into[0]!)))
  return entry('other', words.other, { link: words.solscan(tx.signature) })
}
