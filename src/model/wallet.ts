// The Wallet model for Holdings (ADRs 0003, 0007): a Snapshot's SOL and Token accounts plus token
// info from Jupiter in; Holdings with Steadiness, Small and unknown tokens, the Collectible count,
// the total, the Steady share and the summary sentence out. Pure: no I/O.
import type { TokenInfo } from '../adapters/jupiter-tokens.ts'
import type { AccountKind, TokenAccount } from '../adapters/solana-reader.ts'
import { category, summary as words } from '../copy.ts'
import {
  NATIVE_SOL,
  STABLECOIN_MINTS,
  TOKEN_GUIDE,
  WRAPPED_SOL_MINT,
  type GuideEntry,
  type Steadiness,
} from './token-guide.ts'
import { findPermissions, isCollectible, type AccessFacts, type Permission } from './permissions.ts'

export type { AccountKind, TokenInfo, TokenAccount, Steadiness }
export type { AccountFacts, RpcTransaction, SignatureInfo } from '../adapters/solana-reader.ts'
export type { AccessFacts, KnownDelegate, Permission, PermissionLevel } from './permissions.ts'
export { collectiblesToName, delegatesToRead, permanentMintsToRead } from './permissions.ts'

/** Where token info stands: still arriving, all in, or Jupiter could not be reached. */
export type PriceStatus = 'checking' | 'ready' | 'unavailable'

/** A saved Guide logo, Jupiter's icon (Verified tokens only, ADR 0012), or a plain disc. */
export type Logo =
  { kind: 'guide'; mint: string } | { kind: 'icon'; url: string } | { kind: 'disc'; glyph: string }

export type Holding = {
  /** The mint, or `sol` for the Wallet's own SOL. */
  id: string
  symbol: string
  name: string
  what: string
  more: string
  tips: string[]
  steadiness: Steadiness
  /** Base units (ADR 0007). */
  amount: bigint
  decimals: number
  /** Display only; null without a price, and always null for an Unverified token. */
  usd: number | null
  /** Of the total, 0 to 1; null when not counted. */
  share: number | null
  /** In the Wallet's total: Guide and Verified tokens only. */
  counted: boolean
  logo: Logo
  /** The token's creator set a Permanent delegate that can always move it (ADR 0004). */
  creatorCanMove: boolean
}

export type WalletPicture = {
  holdings: Holding[]
  /** Small and unknown tokens, shown in one collapsed row. */
  small: Holding[]
  collectibles: number
  /** USD over counted Holdings; null when nothing has a price. */
  total: number | null
  /** The share of the total in Steady Holdings, 0 to 1. */
  steadyShare: number | null
  prices: PriceStatus
  summary: string
  /** Most worrying first; null until the Delegates are read. */
  permissions: Permission[] | null
  /** Red and amber Permissions plus Permanent delegates outside the Token guide; null until read. */
  thingsToCheck: number | null
}

export type WalletInput = {
  lamports: bigint
  accounts: TokenAccount[]
  tokens: ReadonlyMap<string, TokenInfo>
  prices: PriceStatus
  /** What was read about Delegates and mints; left out until it is in. */
  access?: AccessFacts
}

const ONE_CENT = 0.01
const BILLION = 1_000_000_000

/** The mints to ask Jupiter about: ones with a balance, Collectibles left out (ADR 0002). */
export function mintsToRead(accounts: TokenAccount[]): string[] {
  const mints = accounts.filter((a) => a.amount > 0n && !isCollectible(a)).map((a) => a.mint)
  return [...new Set(mints)]
}

/** Steadiness outside the Token guide: one rule, by mint and Jupiter's marks (ADR 0003). */
function steadinessOf(mint: string, info: TokenInfo | undefined): Steadiness {
  if (STABLECOIN_MINTS.has(mint)) return 'steady'
  if (!info) return 'cant-check'
  if (!info.verified) return 'not-verified'
  if (info.tags.includes('lst')) return 'moves-with-crypto'
  return info.mcap !== null && info.mcap >= BILLION ? 'jumpy' : 'very-jumpy'
}

function wordsFor(mint: string, symbol: string, info: TokenInfo | undefined) {
  if (STABLECOIN_MINTS.has(mint)) return category.stablecoin(symbol)
  if (!info) return category.unchecked()
  if (!info.verified) return category.unverified()
  if (info.tags.includes('lst')) return category.liquidStaking()
  return category.verified(symbol)
}

const usdOf = (amount: bigint, decimals: number, price: number) =>
  (Number(amount) / 10 ** decimals) * price

function fromGuide(
  id: string,
  logoMint: string,
  guide: GuideEntry,
  amount: bigint,
  decimals: number,
  info: TokenInfo | undefined,
): Holding {
  const price = info?.usdPrice ?? null
  return {
    id,
    symbol: guide.symbol,
    name: guide.name,
    what: guide.what,
    more: guide.more,
    tips: guide.tips,
    steadiness: guide.steadiness,
    amount,
    decimals,
    usd: price === null ? null : usdOf(amount, decimals, price),
    share: null,
    counted: true,
    logo: { kind: 'guide', mint: logoMint },
    creatorCanMove: false,
  }
}

function fromInfo(mint: string, amount: bigint, decimals: number, info?: TokenInfo): Holding {
  const symbol = info?.symbol || info?.name || `${mint.slice(0, 4)}…`
  const verified = info?.verified === true
  const price = verified ? info.usdPrice : null
  return {
    id: mint,
    symbol,
    name: symbol,
    ...wordsFor(mint, symbol, info),
    steadiness: steadinessOf(mint, info),
    amount,
    decimals,
    usd: price === null ? null : usdOf(amount, decimals, price),
    share: null,
    counted: verified,
    logo:
      verified && info.icon
        ? { kind: 'icon', url: info.icon }
        : { kind: 'disc', glyph: symbol.slice(0, 1).toUpperCase() },
    creatorCanMove: false,
  }
}

/** Small and unknown (GLOSSARY): worth under a cent, or an Unverified or unknown token without a price. */
function isSmall(holding: Holding, info: TokenInfo | undefined, prices: PriceStatus): boolean {
  if (holding.usd !== null) return holding.usd < ONE_CENT
  if (holding.logo.kind === 'guide') return false
  if (!info) return prices !== 'unavailable'
  return !info.verified && info.usdPrice === null
}

export function unpackWallet(input: WalletInput): WalletPicture {
  const totals = new Map<string, { amount: bigint; decimals: number }>()
  let collectibles = 0
  for (const account of input.accounts) {
    if (account.amount === 0n) continue
    if (isCollectible(account)) {
      collectibles += 1
      continue
    }
    const seen = totals.get(account.mint)
    totals.set(account.mint, {
      amount: (seen?.amount ?? 0n) + account.amount,
      decimals: account.decimals,
    })
  }

  const all: { holding: Holding; info: TokenInfo | undefined }[] = []
  if (input.lamports > 0n) {
    const info = input.tokens.get(WRAPPED_SOL_MINT)
    all.push({
      holding: fromGuide('sol', WRAPPED_SOL_MINT, NATIVE_SOL, input.lamports, 9, info),
      info,
    })
  }
  for (const [mint, { amount, decimals }] of totals) {
    const info = input.tokens.get(mint)
    const guide = TOKEN_GUIDE[mint]
    all.push({
      holding: guide
        ? fromGuide(mint, mint, guide, amount, decimals, info)
        : fromInfo(mint, amount, decimals, info),
      info,
    })
  }

  const holdings: Holding[] = []
  const small: Holding[] = []
  for (const { holding, info } of all)
    (isSmall(holding, info, input.prices) ? small : holdings).push(holding)

  const priced = holdings.filter((h) => h.counted && h.usd !== null)
  const total =
    input.prices === 'unavailable' || priced.length === 0
      ? null
      : priced.reduce((sum, h) => sum + h.usd!, 0)
  for (const holding of holdings)
    if (total && holding.counted && holding.usd !== null) holding.share = holding.usd / total
  holdings.sort((a, b) => (b.usd ?? -1) - (a.usd ?? -1))

  const steady = priced.filter((h) => h.steadiness === 'steady')
  const steadyShare = total ? steady.reduce((sum, h) => sum + h.usd!, 0) / total : null

  const access = input.access
  let permissions: Permission[] | null = null
  let thingsToCheck: number | null = null
  if (access) {
    for (const { holding } of all)
      holding.creatorCanMove = (access.permanent.get(holding.id) ?? null) !== null
    const symbolOf = (mint: string) =>
      TOKEN_GUIDE[mint]?.symbol ||
      input.tokens.get(mint)?.symbol ||
      input.tokens.get(mint)?.name ||
      `${mint.slice(0, 4)}…`
    permissions = findPermissions(input.accounts, access, symbolOf)
    // Permanent delegates count only outside the Token guide: PYUSD has one and is Steady.
    const permanent = all.filter((h) => h.holding.creatorCanMove && !TOKEN_GUIDE[h.holding.id])
    thingsToCheck = permissions.filter((p) => p.level !== 'green').length + permanent.length
  }

  return {
    holdings,
    small,
    collectibles,
    total,
    steadyShare,
    prices: input.prices,
    summary: words.withApps(
      sentence(holdings, small, collectibles, total, input.prices),
      new Set(permissions?.map((p) => p.delegate)).size,
    ),
    permissions,
    thingsToCheck,
  }
}

function sentence(
  holdings: Holding[],
  small: Holding[],
  collectibles: number,
  total: number | null,
  prices: PriceStatus,
): string {
  if (holdings.length + small.length + collectibles === 0) return words.empty
  if (prices === 'unavailable') return words.unavailable(holdings.length + small.length)
  if (total === null) return words.adding
  if (total < 1) return words.lessThanADollar
  const largest = holdings[0]!
  return words.total(total, largest.symbol, (largest.share ?? 0) >= 0.5)
}
