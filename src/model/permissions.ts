// The Wallet model for Permissions (ADR 0004): every Token account's Delegate, empty accounts and
// Small and unknown tokens included, with its Permission level; Known delegates matched by address
// or by the program that owns them; Permanent delegates; and Things to check. Pure: no I/O.
import type { TokenAccount } from '../adapters/solana-reader.ts'

/** A Delegate Unpacked recognises, from a list where every entry notes its public source. */
export type KnownDelegate = {
  name: string
  /** A marketplace holds a Permission while something is listed; its button cancels the listing. */
  kind: 'marketplace' | 'app'
  /** Why the Permission is expected, in plain words. */
  why: string
  match: { address: string } | { program: string }
  /** Where the address or program comes from. */
  source: string
}

/** What was read about Delegates and mints, beside the Token accounts. */
export type AccessFacts = {
  /** The program that owns each Delegate's account; null when it has none (ADR 0004). */
  owners: ReadonlyMap<string, string | null>
  /** Collectible names by mint, from DAS `getAssetBatch`. */
  names: ReadonlyMap<string, string>
  /** A Token-2022 mint's Permanent delegate; null when it has none. */
  permanent: ReadonlyMap<string, string | null>
  known: readonly KnownDelegate[]
  /**
   * The demo's example words for a Delegate (ADR 0009); production passes none, since it never
   * calls anything a scam (ADR 0004).
   */
  examples?: Readonly<Record<string, { site: string; reported: true }>>
}

export type PermissionLevel = 'red' | 'amber' | 'green'

export type Permission = {
  /** The Token account that holds the Permission, for the Revoke. */
  tokenAccount: string
  program: TokenAccount['program']
  mint: string
  delegate: string
  level: PermissionLevel
  who:
    | { kind: 'known'; name: string; marketplace: boolean; why: string }
    | { kind: 'example'; site: string }
    | { kind: 'unknown' }
  token: { kind: 'coin'; symbol: string } | { kind: 'collectible'; name: string | null }
  /** Base units (ADR 0007). */
  amount: bigint
  delegatedAmount: bigint
  decimals: number
  /** The most a Token account can ever hold: no limit at all. */
  unlimited: boolean
}

const U64_MAX = 18_446_744_073_709_551_615n
const LEVEL_ORDER: Record<PermissionLevel, number> = { red: 0, amber: 1, green: 2 }

/**
 * A token that exists once: no decimals and at most one in this Wallet (GLOSSARY: Collectible). An
 * emptied one still reads as a Collectible, so a Delegate left on it is named as one.
 */
export const isCollectible = (account: TokenAccount) =>
  account.decimals === 0 && account.amount <= 1n

function knownFor(delegate: string, facts: AccessFacts): KnownDelegate | undefined {
  const owner = facts.owners.get(delegate) ?? null
  return facts.known.find((entry) =>
    'address' in entry.match ? entry.match.address === delegate : entry.match.program === owner,
  )
}

/** The accounts' Permissions, most worrying first. `symbolOf` names a coin by its mint. */
export function findPermissions(
  accounts: readonly TokenAccount[],
  facts: AccessFacts,
  symbolOf: (mint: string) => string,
): Permission[] {
  const permissions: Permission[] = []
  for (const account of accounts) {
    const { delegate } = account
    if (!delegate) continue
    const known = knownFor(delegate, facts)
    const example = facts.examples?.[delegate]
    permissions.push({
      tokenAccount: account.address,
      program: account.program,
      mint: account.mint,
      delegate,
      level: known ? 'green' : account.delegatedAmount >= account.amount ? 'red' : 'amber',
      who: known
        ? {
            kind: 'known',
            name: known.name,
            marketplace: known.kind === 'marketplace',
            why: known.why,
          }
        : example
          ? { kind: 'example', site: example.site }
          : { kind: 'unknown' },
      token: isCollectible(account)
        ? { kind: 'collectible', name: facts.names.get(account.mint) ?? null }
        : { kind: 'coin', symbol: symbolOf(account.mint) },
      amount: account.amount,
      delegatedAmount: account.delegatedAmount,
      decimals: account.decimals,
      unlimited: account.delegatedAmount === U64_MAX,
    })
  }
  return permissions.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level])
}

/** The Delegates to ask the owning program of: every Delegate, once (one `getMultipleAccounts`). */
export function delegatesToRead(accounts: readonly TokenAccount[]): string[] {
  return [...new Set(accounts.flatMap((a) => (a.delegate ? [a.delegate] : [])))]
}

/** Token-2022 mints the Wallet holds, whose Permanent delegate is read with the Delegates. */
export function permanentMintsToRead(accounts: readonly TokenAccount[]): string[] {
  const mints = accounts.filter((a) => a.program === 'token-2022' && a.amount > 0n)
  return [...new Set(mints.map((a) => a.mint))]
}

/** Collectibles with a Permission, named through DAS `getAssetBatch`. */
export function collectiblesToName(accounts: readonly TokenAccount[]): string[] {
  return [...new Set(accounts.filter((a) => a.delegate && isCollectible(a)).map((a) => a.mint))]
}
