// The Solana reader: JSON-RPC through the proxy (ADR 0008), answers turned into plain values.
// Amounts are bigint base units (ADR 0007).

type Fetch = (url: string, init?: RequestInit) => Promise<Response>

export type SolanaReaderOptions = {
  /** The proxy, `/api/rpc`. */
  endpoint: string
  fetch: Fetch
}

export const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
export const TOKEN_2022_PROGRAM = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PE6Ka8sbHw9NA3t'

/** One Token account, empty ones included (they can still carry a Permission, ADR 0004). */
export type TokenAccount = {
  address: string
  mint: string
  program: 'token' | 'token-2022'
  /** Base units (ADR 0007). */
  amount: bigint
  decimals: number
  delegate: string | null
  delegatedAmount: bigint
}

/**
 * What an address is, from one `getAccountInfo` (ADR 0015). Only a Wallet is explained; anything
 * else gets its own message before a Snapshot. An address with no account yet is a Wallet with
 * no SOL.
 */
export type AccountKind =
  | { kind: 'wallet'; lamports: bigint }
  | { kind: 'mint' }
  | { kind: 'program' }
  | { kind: 'token-account'; owner: string }
  | { kind: 'app-account' }

const SYSTEM_PROGRAM = '11111111111111111111111111111111'
export const STAKE_PROGRAM = 'Stake11111111111111111111111111111111111111'

/** One Stake account the Wallet can withdraw from (GLOSSARY: Stake account). */
export type StakeAccount = {
  address: string
  /** Everything in it, base units (ADR 0007): what comes back on withdrawal. */
  lamports: bigint
  /** Null while it was never handed to a validator. */
  delegation: {
    /** The validator's vote address. */
    voter: string
    activationEpoch: bigint
    /** u64 max while it was never told to stop. */
    deactivationEpoch: bigint
  } | null
}

/** The Wallet's Stake accounts and the epoch they are judged against. */
export type Staking = { epoch: bigint; accounts: StakeAccount[] }

/** One instruction of a `jsonParsed` transaction: parsed when the RPC knows its program. */
export type RpcInstruction = {
  programId: string
  parsed?: { type?: string; info?: Record<string, unknown> }
}

/** A transaction as `getTransaction` answers it with `jsonParsed`; the parts the models read. */
export type RpcTransaction = {
  blockTime: number | null
  meta: { err: unknown; innerInstructions?: { index: number; instructions: RpcInstruction[] }[] }
  transaction: { signatures: string[]; message: { instructions: RpcInstruction[] } }
}

/** One entry of `getSignaturesForAddress`, newest first. */
export type SignatureInfo = { signature: string; blockTime: number | null; failed: boolean }

type ParsedAccount = {
  executable?: unknown
  lamports?: unknown
  owner?: unknown
  data?: { parsed?: { type?: unknown; info?: { owner?: unknown } } }
}

function toAccountKind(account: ParsedAccount | null): AccountKind {
  if (account === null) return { kind: 'wallet', lamports: 0n }
  if (account.executable === true) return { kind: 'program' }
  if (account.owner === SYSTEM_PROGRAM)
    return { kind: 'wallet', lamports: toBigint(account.lamports) }
  if (account.owner === TOKEN_PROGRAM || account.owner === TOKEN_2022_PROGRAM) {
    const parsed = account.data?.parsed
    if (parsed?.type === 'mint') return { kind: 'mint' }
    if (parsed?.type === 'account' && typeof parsed.info?.owner === 'string')
      return { kind: 'token-account', owner: parsed.info.owner }
  }
  return { kind: 'app-account' }
}

/** What Permissions need to know of an account: its owning program, and a mint's Permanent delegate. */
export type AccountFacts = { owner: string; permanentDelegate: string | null }

/** The proxy's caps (ADR 0008). */
const MULTIPLE_ACCOUNTS_CAP = 20
const ASSET_BATCH_CAP = 10

const chunks = <T>(items: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, n) =>
    items.slice(n * size, n * size + size),
  )

function toFacts(account: unknown): AccountFacts | null {
  if (account === null) return null
  const { owner, data } = account as {
    owner?: unknown
    data?: { parsed?: { type?: unknown; info?: { extensions?: unknown } } }
  }
  if (typeof owner !== 'string') throw new RpcError('Not an account')
  const extensions = data?.parsed?.type === 'mint' ? data.parsed.info?.extensions : undefined
  const permanent = Array.isArray(extensions)
    ? (extensions as { extension?: unknown; state?: { delegate?: unknown } }[]).find(
        (e) => e.extension === 'permanentDelegate',
      )
    : undefined
  const delegate = permanent?.state?.delegate
  return { owner, permanentDelegate: typeof delegate === 'string' ? delegate : null }
}

export type SolanaReader = {
  /** What the address is, before anything else is read. */
  classify(address: string): Promise<AccountKind>
  /** The Wallet's SOL in lamports. */
  readSol(address: string): Promise<bigint>
  /** Every Token account the Wallet owns, under both token programs (ADR 0002). */
  readTokenAccounts(owner: string): Promise<TokenAccount[]>
  /** Each address's owning program and Permanent delegate, null with no account (`getMultipleAccounts`). */
  readAccountFacts(addresses: readonly string[]): Promise<Map<string, AccountFacts | null>>
  /** Collectible names by mint, from DAS `getAssetBatch`; unknown ones left out. */
  readCollectibleNames(mints: readonly string[]): Promise<Map<string, string>>
  /** An address's latest signatures, newest first. */
  readSignatures(address: string, limit: number): Promise<SignatureInfo[]>
  /** One transaction in `jsonParsed`, or null when the RPC no longer has it. */
  readTransaction(signature: string): Promise<RpcTransaction | null>
  /** The Stake accounts the Wallet is the withdrawer of, and the current epoch. */
  readStaking(owner: string): Promise<Staking>
}

export class RpcError extends Error {}

/** JSON.parse that keeps integers past 2^53 exact, as bigint, where the browser can. */
export function parseRpcJson(text: string): unknown {
  return JSON.parse(text, (_key, value, context?: { source?: string }) =>
    typeof value === 'number' && !Number.isSafeInteger(value) && context?.source
      ? /^-?\d+$/.test(context.source)
        ? BigInt(context.source)
        : value
      : value,
  )
}

const toBigint = (value: unknown): bigint => {
  if (typeof value === 'bigint') return value
  if (typeof value === 'number' && Number.isInteger(value)) return BigInt(value)
  if (typeof value === 'string' && /^\d+$/.test(value)) return BigInt(value)
  throw new RpcError('Not an integer')
}

type ParsedTokenAccount = {
  pubkey?: unknown
  account?: {
    data?: {
      parsed?: {
        info?: {
          mint?: unknown
          tokenAmount?: { amount?: unknown; decimals?: unknown }
          delegate?: unknown
          delegatedAmount?: { amount?: unknown }
        }
      }
    }
  }
}

function toTokenAccount(entry: ParsedTokenAccount, program: TokenAccount['program']): TokenAccount {
  const info = entry.account?.data?.parsed?.info
  const decimals = info?.tokenAmount?.decimals
  if (
    typeof entry.pubkey !== 'string' ||
    typeof info?.mint !== 'string' ||
    typeof decimals !== 'number'
  )
    throw new RpcError('Not a parsed Token account')
  const delegate = typeof info.delegate === 'string' ? info.delegate : null
  return {
    address: entry.pubkey,
    mint: info.mint,
    program,
    amount: toBigint(info.tokenAmount?.amount),
    decimals,
    delegate,
    delegatedAmount: delegate ? toBigint(info.delegatedAmount?.amount ?? '0') : 0n,
  }
}

type ParsedStakeAccount = {
  pubkey?: unknown
  account?: {
    lamports?: unknown
    data?: {
      parsed?: {
        info?: {
          stake?: {
            delegation?: { voter?: unknown; activationEpoch?: unknown; deactivationEpoch?: unknown }
          } | null
        }
      }
    }
  }
}

function toStakeAccount(entry: ParsedStakeAccount): StakeAccount {
  if (typeof entry.pubkey !== 'string' || !entry.account?.data?.parsed)
    throw new RpcError('Not a parsed Stake account')
  const delegation = entry.account.data.parsed.info?.stake?.delegation
  return {
    address: entry.pubkey,
    lamports: toBigint(entry.account.lamports),
    delegation:
      delegation && typeof delegation.voter === 'string'
        ? {
            voter: delegation.voter,
            activationEpoch: toBigint(delegation.activationEpoch),
            deactivationEpoch: toBigint(delegation.deactivationEpoch),
          }
        : null,
  }
}

export function createSolanaReader(options: SolanaReaderOptions): SolanaReader {
  let nextId = 1

  async function call(method: string, params: unknown[] | object): Promise<unknown> {
    const response = await options.fetch(options.endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: nextId++, method, params }),
    })
    if (!response.ok) throw new RpcError(`The proxy answered ${response.status}`)
    const answer = parseRpcJson(await response.text()) as { result?: unknown; error?: unknown }
    if (answer.error !== undefined || answer.result === undefined)
      throw new RpcError(`${method} failed`)
    return answer.result
  }

  return {
    async classify(address) {
      const result = (await call('getAccountInfo', [
        address,
        { encoding: 'jsonParsed', commitment: 'confirmed' },
      ])) as { value?: unknown }
      if (result.value === undefined || typeof result.value !== 'object')
        throw new RpcError('No account answer')
      return toAccountKind(result.value as ParsedAccount | null)
    },
    async readSol(address) {
      const result = (await call('getBalance', [address, { commitment: 'confirmed' }])) as {
        value?: unknown
      }
      return toBigint(result.value)
    },
    async readTokenAccounts(owner) {
      const read = async (programId: string, program: TokenAccount['program']) => {
        const result = (await call('getTokenAccountsByOwner', [
          owner,
          { programId },
          { encoding: 'jsonParsed', commitment: 'confirmed' },
        ])) as { value?: unknown }
        if (!Array.isArray(result.value)) throw new RpcError('No Token accounts list')
        return (result.value as ParsedTokenAccount[]).map((entry) => toTokenAccount(entry, program))
      }
      const [token, token2022] = await Promise.all([
        read(TOKEN_PROGRAM, 'token'),
        read(TOKEN_2022_PROGRAM, 'token-2022'),
      ])
      return [...token, ...token2022]
    },
    async readAccountFacts(addresses) {
      const facts = new Map<string, AccountFacts | null>()
      for (const keys of chunks(addresses, MULTIPLE_ACCOUNTS_CAP)) {
        const result = (await call('getMultipleAccounts', [
          keys,
          { encoding: 'jsonParsed', commitment: 'confirmed' },
        ])) as { value?: unknown }
        if (!Array.isArray(result.value) || result.value.length !== keys.length)
          throw new RpcError('No accounts list')
        const values = result.value as unknown[]
        keys.forEach((key, n) => facts.set(key, toFacts(values[n] ?? null)))
      }
      return facts
    },
    async readCollectibleNames(mints) {
      const names = new Map<string, string>()
      for (const ids of chunks(mints, ASSET_BATCH_CAP)) {
        const result = await call('getAssetBatch', { ids })
        if (!Array.isArray(result)) throw new RpcError('No assets list')
        for (const asset of result as {
          id?: unknown
          content?: { metadata?: { name?: unknown } }
        }[]) {
          const name = asset?.content?.metadata?.name
          if (typeof asset?.id === 'string' && typeof name === 'string' && name.trim())
            names.set(asset.id, name.trim())
        }
      }
      return names
    },
    async readSignatures(address, limit) {
      const result = await call('getSignaturesForAddress', [
        address,
        { limit, commitment: 'confirmed' },
      ])
      if (!Array.isArray(result)) throw new RpcError('No signatures list')
      return (result as { signature?: unknown; blockTime?: unknown; err?: unknown }[]).map(
        (entry) => {
          if (typeof entry.signature !== 'string') throw new RpcError('Not a signature')
          return {
            signature: entry.signature,
            blockTime: typeof entry.blockTime === 'number' ? entry.blockTime : null,
            failed: entry.err !== null && entry.err !== undefined,
          }
        },
      )
    },
    async readTransaction(signature) {
      const result = await call('getTransaction', [
        signature,
        { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' },
      ])
      return (result ?? null) as RpcTransaction | null
    },
    async readStaking(owner) {
      // The proxy allows getProgramAccounts on the Stake program only with exactly these filters:
      // a Stake account's size, and its withdrawer (offset 44) as the Wallet (ADR 0008).
      const [accounts, epochInfo] = await Promise.all([
        call('getProgramAccounts', [
          STAKE_PROGRAM,
          {
            encoding: 'jsonParsed',
            commitment: 'confirmed',
            filters: [{ dataSize: 200 }, { memcmp: { offset: 44, bytes: owner } }],
          },
        ]),
        call('getEpochInfo', [{ commitment: 'confirmed' }]),
      ])
      if (!Array.isArray(accounts)) throw new RpcError('No Stake accounts list')
      return {
        epoch: toBigint((epochInfo as { epoch?: unknown }).epoch),
        accounts: (accounts as ParsedStakeAccount[]).map(toStakeAccount),
      }
    },
  }
}
