// The lookup: from what the person typed (or the hash, ADR 0010) to a loaded Wallet.
import { isSolanaAddress } from '../model/address.ts'
import { approvalTime } from '../model/approvals.ts'
import { isGuideMint } from '../model/token-guide.ts'
import {
  collectiblesToName,
  delegatesToRead,
  mintsToRead,
  permanentMintsToRead,
  unpackWallet,
  type AccessFacts,
  type AccountFacts,
  type KnownDelegate,
  type Signature,
  type Transaction,
  type AccountKind,
  type PriceStatus,
  type Staking,
  type TokenAccount,
  type TokenInfo,
  type WalletPicture,
} from '../model/wallet.ts'
import { createStore, type Store } from './store.ts'

export type {
  Holding,
  KnownDelegate,
  Logo,
  Permission,
  PermissionLevel,
  Stake,
  StakeState,
  Steadiness,
  WalletPicture,
} from '../model/wallet.ts'
export type { AccountKind, Signature, Staking, TokenAccount, TokenInfo, Transaction }

/** What Permissions need from the Solana reader (ADRs 0004, 0015). */
export type PermissionReads = {
  readAccountFacts(addresses: readonly string[]): Promise<Map<string, AccountFacts | null>>
  readCollectibleNames(mints: readonly string[]): Promise<Map<string, string>>
  readSignatures(address: string, limit: number): Promise<Signature[]>
  readTransactions(signatures: string[]): Promise<Transaction[]>
}

/** When a Permission was given, found lazily: looking, found (ms since 1970) or not found. */
export type ApprovalDate = { kind: 'looking' } | { kind: 'found'; at: number } | { kind: 'unknown' }

/** At most this many of a Token account's transactions are read for its date (ADR 0004). */
const APPROVAL_READS = 10

/** What the lookup needs from the Solana reader. */
export type LookupReads = {
  /** One `getAccountInfo`: what the address is, and a Wallet's SOL (ADR 0015). */
  classify(address: string): Promise<AccountKind>
  readTokenAccounts(owner: string): Promise<TokenAccount[]>
  /** The Wallet's Stake accounts and the current epoch. */
  readStaking(owner: string): Promise<Staking>
}

/** An address that is not a Wallet: a token mint, a program, a Token account or an app's. */
export type NotAWallet = Exclude<AccountKind, { kind: 'wallet' }>

/** What the lookup needs from Jupiter tokens (ADR 0016). */
export type TokenReads = {
  read(
    mints: string[],
    options: { isFirst: (mint: string) => boolean; onChunk: (infos: TokenInfo[]) => void },
  ): Promise<{ failed: boolean }>
}

/** What a .sol name points to (ADR 0014). */
export type SolName =
  { kind: 'found'; address: string } | { kind: 'collectible' } | { kind: 'unknown' }

/** What the lookup needs from the .sol resolver: one read; a failed read throws. */
export type NameReads = { resolve(name: string): Promise<SolName> }

/** True for input meant as a .sol name. */
const isSolName = (text: string) => /\.sol$/i.test(text)

/** The URL hash without its `#`, so the address never reaches a server (ADR 0010). */
export type HashPort = {
  read(): string
  write(value: string): void
}

export type LookupState =
  | { kind: 'start' }
  /** Not an address; or a .sol name held as a Collectible, or one nobody registered. */
  | { kind: 'invalid'; input: string; because?: 'collectible' | 'unknown' }
  | { kind: 'loading'; address: string; name?: string }
  | {
      kind: 'loaded'
      address: string
      /** The .sol name the person typed, shown beside the address (ADR 0014). */
      name?: string
      wallet: WalletPicture
      /** The Snapshot's Token accounts. */
      accounts: TokenAccount[]
      /** Token info from Jupiter so far, by mint; it fills in as chunks land (ADR 0016). */
      tokens: ReadonlyMap<string, TokenInfo>
      /** When the Snapshot was read, in ms since 1970. */
      checkedAt: number
      /** A Refresh is reading; the last Snapshot stays on screen meanwhile. */
      refreshing: boolean
      /** Approval dates by Token account, for the Permissions asked about so far. */
      approvals: ReadonlyMap<string, ApprovalDate>
    }
  /** Odd input: the address is real but not a Wallet, so no Snapshot is read. */
  | { kind: 'not-a-wallet'; address: string; name?: string; account: NotAWallet }
  /** A Wallet with no SOL and no Token accounts: "nothing in it right now". */
  | { kind: 'empty'; address: string; name?: string; checkedAt: number }
  /** The proxy failed or limited the rate: the Solana connection is busy (ADR 0008). */
  /** `address` is the name itself when the name could not be resolved. */
  | { kind: 'busy'; address: string; name?: string }

export type Lookup = Store<LookupState> & {
  /** Looks up what the person typed; odd input never reaches the network. */
  lookUp(input: string): Promise<void>
  /** Loads the Wallet named in the hash, if any. */
  start(): Promise<void>
  /** Reads the shown address again; a loaded Wallet stays on screen while it does. */
  refresh(): Promise<void>
  /** Dates the Permission on this Token account, once; call it when the Permission is on screen. */
  findApprovalDate(tokenAccount: string): Promise<void>
  /**
   * Puts Token accounts read again after a Revoke into the Snapshot, without a full reload; null
   * for one that is gone (ADR 0005).
   */
  replaceTokenAccounts(updated: ReadonlyMap<string, TokenAccount | null>): void
}

export function createLookup(deps: {
  reader: LookupReads
  tokens: TokenReads
  /** The .sol resolver; without it a name is odd input. */
  names?: NameReads
  hash: HashPort
  /** The clock for "checked just now"; Date.now unless a test passes its own. */
  now?: () => number
  /** Reads for Permissions, the Known delegate list and, in the demo only, its example words. */
  permissions?: {
    reader: PermissionReads
    known: readonly KnownDelegate[]
    examples?: AccessFacts['examples']
  }
}): Lookup {
  const now = deps.now ?? Date.now
  const store = createStore<LookupState>({ kind: 'start' })
  let latest = 0
  let approvals = new Map<string, ApprovalDate>()
  /** Swaps Token accounts in the loaded Snapshot and shows it again; set once a Wallet is loaded. */
  let replaceAccounts: ((updated: ReadonlyMap<string, TokenAccount | null>) => void) | null = null

  /** The rest of a Permission's story beside the Token accounts; a failed read leaves it unknown. */
  async function readAccess(accounts: TokenAccount[]): Promise<AccessFacts | undefined> {
    const options = deps.permissions
    if (!options) return undefined
    const addresses = [...delegatesToRead(accounts), ...permanentMintsToRead(accounts)]
    const collectibles = collectiblesToName(accounts)
    const [facts, names] = await Promise.allSettled([
      addresses.length ? options.reader.readAccountFacts(addresses) : new Map(),
      collectibles.length ? options.reader.readCollectibleNames(collectibles) : new Map(),
    ])
    const owners = new Map<string, string | null>()
    const permanent = new Map<string, string | null>()
    if (facts.status === 'fulfilled')
      for (const [address, fact] of facts.value) {
        owners.set(address, fact?.owner ?? null)
        permanent.set(address, fact?.permanentDelegate ?? null)
      }
    return {
      owners,
      permanent,
      names: names.status === 'fulfilled' ? names.value : new Map(),
      known: options.known,
      examples: options.examples,
    }
  }

  async function load(address: string, name?: string, quietly = false, ticket = ++latest) {
    replaceAccounts = null
    const named = name === undefined ? {} : { name }
    if (!quietly) store.set({ kind: 'loading', address, ...named })
    let lamports: bigint
    let accounts: TokenAccount[]
    let staking: Staking
    try {
      // One getAccountInfo first, so odd input costs one read (ADR 0015).
      const account = await deps.reader.classify(address)
      if (ticket !== latest) return
      if (account.kind !== 'wallet') {
        store.set({ kind: 'not-a-wallet', address, ...named, account })
        return
      }
      lamports = account.lamports
      // What the summary needs, side by side (ADR 0015).
      ;[accounts, staking] = await Promise.all([
        deps.reader.readTokenAccounts(address),
        deps.reader.readStaking(address),
      ])
    } catch {
      if (ticket === latest) store.set({ kind: 'busy', address, ...named })
      return
    }
    if (ticket !== latest) return
    const checkedAt = now()
    if (lamports === 0n && accounts.length === 0 && staking.accounts.length === 0) {
      store.set({ kind: 'empty', address, ...named, checkedAt })
      return
    }

    // Holdings show at once and fill in as each chunk of token info lands (ADR 0016); Permissions
    // join them once their Delegates are read.
    const tokens = new Map<string, TokenInfo>()
    let prices: PriceStatus = 'checking'
    let access: AccessFacts | undefined
    approvals = new Map()
    const show = () => {
      if (ticket !== latest) return
      const wallet = unpackWallet({ lamports, accounts, tokens, prices, access, staking })
      store.set({
        kind: 'loaded',
        address,
        ...named,
        wallet,
        accounts,
        tokens: new Map(tokens),
        checkedAt,
        refreshing: false,
        approvals,
      })
    }
    show()
    replaceAccounts = (updated) => {
      accounts = accounts.flatMap((account) => {
        const next = updated.has(account.address) ? updated.get(account.address) : account
        return next ? [next] : []
      })
      show()
    }
    await Promise.all([
      deps.tokens
        .read(mintsToRead(accounts), {
          isFirst: isGuideMint,
          onChunk(infos) {
            for (const info of infos) tokens.set(info.mint, info)
            show()
          },
        })
        .then(({ failed }) => {
          prices = failed ? 'unavailable' : 'ready'
          show()
        }),
      readAccess(accounts).then((facts) => {
        if (!facts) return
        access = facts
        show()
      }),
    ])
  }

  function setApproval(ticket: number, tokenAccount: string, date: ApprovalDate) {
    if (ticket !== latest) return
    approvals = new Map(approvals).set(tokenAccount, date)
    const state = store.getState()
    if (state.kind === 'loaded') store.set({ ...state, approvals })
  }

  async function findApprovalDate(tokenAccount: string) {
    const state = store.getState()
    const reader = deps.permissions?.reader
    if (state.kind !== 'loaded' || !reader || approvals.has(tokenAccount)) return
    const permission = state.wallet.permissions?.find((p) => p.tokenAccount === tokenAccount)
    if (!permission) return
    const ticket = latest
    setApproval(ticket, tokenAccount, { kind: 'looking' })
    let at: number | null = null
    try {
      const signatures = await reader.readSignatures(tokenAccount, APPROVAL_READS)
      // One at a time, newest first: the latest Approve for this Delegate is the one that holds.
      for (const { signature, failed } of signatures.slice(0, APPROVAL_READS)) {
        if (failed) continue
        const [transaction] = await reader.readTransactions([signature])
        at = approvalTime(transaction, permission)
        if (at !== null || ticket !== latest) break
      }
    } catch {
      at = null
    }
    setApproval(
      ticket,
      tokenAccount,
      at === null ? { kind: 'unknown' } : { kind: 'found', at: at * 1000 },
    )
  }

  /** A .sol name to its Wallet (ADR 0014); the hash keeps the name, never the address. */
  async function lookUpName(names: NameReads, name: string) {
    const ticket = ++latest
    let answer: SolName
    try {
      answer = await names.resolve(name)
    } catch {
      if (ticket === latest) store.set({ kind: 'busy', address: name, name })
      return
    }
    if (ticket !== latest) return
    if (answer.kind !== 'found') {
      store.set({ kind: 'invalid', input: name, because: answer.kind })
      return
    }
    deps.hash.write(`a=${name}`)
    await load(answer.address, name, false, ticket)
  }

  return {
    getState: store.getState,
    subscribe: store.subscribe,
    async lookUp(input) {
      const address = input.trim()
      if (isSolName(address) && deps.names) return lookUpName(deps.names, address.toLowerCase())
      if (!isSolanaAddress(address)) {
        latest += 1
        store.set({ kind: 'invalid', input })
        return
      }
      deps.hash.write(`a=${address}`)
      await load(address)
    },
    async start() {
      const address = new URLSearchParams(deps.hash.read().replace(/^#/, '')).get('a')?.trim()
      if (address && isSolName(address) && deps.names)
        await lookUpName(deps.names, address.toLowerCase())
      else if (address && isSolanaAddress(address)) await load(address)
    },
    async refresh() {
      const state = store.getState()
      if (state.kind === 'start' || state.kind === 'invalid') return
      if (state.kind === 'loaded') {
        store.set({ ...state, refreshing: true })
        await load(state.address, state.name, true)
      } else if (state.kind === 'busy' && state.name === state.address && deps.names)
        await lookUpName(deps.names, state.name)
      else await load(state.address, state.name)
    },
    findApprovalDate,
    replaceTokenAccounts(updated) {
      replaceAccounts?.(updated)
    },
  }
}
