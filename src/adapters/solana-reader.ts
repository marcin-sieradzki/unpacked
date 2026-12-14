// The Solana reader: JSON-RPC through the proxy (ADR 0008), answers turned into plain values.
// Amounts are bigint base units (ADR 0007).

type Fetch = (url: string, init?: RequestInit) => Promise<Response>

export type SolanaReaderOptions = {
  /** The proxy, `/api/rpc`. */
  endpoint: string
  fetch: Fetch
}

export const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
export const TOKEN_2022_PROGRAM = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'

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

/** One of the Wallet's latest transactions, as `getSignaturesForAddress` lists it. */
export type Signature = {
  signature: string
  /** Unix seconds; null when the RPC does not know. */
  at: number | null
  failed: boolean
}

/** A token balance before or after a transaction. */
export type TokenBalance = {
  /** Into `accounts`. */
  accountIndex: number
  mint: string
  owner: string | null
  /** Base units (ADR 0007). */
  amount: bigint
  decimals: number
}

/** One instruction, top-level or inner; `type` and `info` only when the RPC could parse it. */
export type Instruction = {
  programId: string
  program: string | null
  type: string | null
  info: Readonly<Record<string, unknown>> | null
}

/** A transaction in plain values, from `getTransaction` with `jsonParsed` (ADR 0015). */
export type Transaction = {
  signature: string
  /** Unix seconds; null when the RPC does not know. */
  at: number | null
  failed: boolean
  /** The Network fee in lamports, paid by `accounts[0]`. */
  fee: bigint
  /** Every account the transaction names, the fee payer first. */
  accounts: string[]
  /** Lamports, by account index. */
  preBalances: bigint[]
  postBalances: bigint[]
  preTokenBalances: TokenBalance[]
  postTokenBalances: TokenBalance[]
  /** Each top-level instruction followed by its inner ones. */
  instructions: Instruction[]
}

/** The latest signatures to read: Activity shows 10 at most (ADR 0015). */
export const SIGNATURES = 10
/** The proxy refuses batches over 5 calls (ADR 0008). */
const BATCH = 5

export type SolanaReader = {
  /** What the address is, before anything else is read. */
  classify(address: string): Promise<AccountKind>
  /** An account's raw bytes, or null when there is none (`getAccountInfo`, base64). */
  readAccountData(address: string): Promise<Uint8Array | null>
  /** The Wallet's SOL in lamports. */
  readSol(address: string): Promise<bigint>
  /** Every Token account the Wallet owns, under both token programs (ADR 0002). */
  readTokenAccounts(owner: string): Promise<TokenAccount[]>
  /** Each address's owning program and Permanent delegate, null with no account (`getMultipleAccounts`). */
  readAccountFacts(addresses: readonly string[]): Promise<Map<string, AccountFacts | null>>
  /** Collectible names by mint, from DAS `getAssetBatch`; unknown ones left out. */
  readCollectibleNames(mints: readonly string[]): Promise<Map<string, string>>
  /** The Stake accounts the Wallet is the withdrawer of, and the current epoch. */
  readStaking(owner: string): Promise<Staking>
  /**
   * An address's latest signatures, newest first: the Wallet's for Activity, or a Token account's
   * to date a Permission. 10 unless asked for fewer.
   */
  readSignatures(address: string, limit?: number): Promise<Signature[]>
  /** Those transactions only, in the order asked, at most 5 to a request. */
  readTransactions(signatures: string[]): Promise<Transaction[]>
} & RevokeReads

/** A transaction's fate so far, from `getSignatureStatuses`. */
export type SignatureStatus = 'unknown' | 'processed' | 'confirmed' | 'failed'

/** What a Revoke needs from Solana (ADR 0005); the proxy allows each of these (ADR 0008). */
export type RevokeReads = {
  /** The blockhash a new transaction is built on, and the block height after which it expires. */
  latestBlockhash(): Promise<{ blockhash: string; lastValidBlockHeight: number }>
  /** Simulates an unsigned transaction: null when it would succeed, else Solana's error. */
  simulate(transaction: Uint8Array): Promise<unknown>
  signatureStatus(signature: string): Promise<SignatureStatus>
  blockHeight(): Promise<number>
  /** Those Token accounts as they are now, null for one that is gone, at most 20 to a call. */
  readTokenAccountsAt(addresses: readonly string[]): Promise<Map<string, TokenAccount | null>>
}

const toBase64 = (bytes: Uint8Array) => {
  let text = ''
  for (const byte of bytes) text += String.fromCharCode(byte)
  return btoa(text)
}

const TOKEN_PROGRAMS: Readonly<Record<string, TokenAccount['program']>> = {
  [TOKEN_PROGRAM]: 'token',
  [TOKEN_2022_PROGRAM]: 'token-2022',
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

type RawInstruction = {
  programId?: unknown
  program?: unknown
  parsed?: { type?: unknown; info?: unknown } | string
}

type RawTokenBalance = {
  accountIndex?: unknown
  mint?: unknown
  owner?: unknown
  uiTokenAmount?: { amount?: unknown; decimals?: unknown }
}

type RawTransaction = {
  blockTime?: unknown
  meta?: {
    err?: unknown
    fee?: unknown
    preBalances?: unknown[]
    postBalances?: unknown[]
    preTokenBalances?: RawTokenBalance[]
    postTokenBalances?: RawTokenBalance[]
    innerInstructions?: { index?: unknown; instructions?: RawInstruction[] }[]
  } | null
  transaction?: {
    signatures?: unknown[]
    message?: { accountKeys?: ({ pubkey?: unknown } | string)[]; instructions?: RawInstruction[] }
  }
}

function toInstruction(raw: RawInstruction): Instruction {
  const parsed = typeof raw.parsed === 'object' && raw.parsed !== null ? raw.parsed : null
  return {
    programId: String(raw.programId ?? ''),
    program: typeof raw.program === 'string' ? raw.program : null,
    type: typeof parsed?.type === 'string' ? parsed.type : null,
    info:
      typeof parsed?.info === 'object' && parsed.info !== null
        ? (parsed.info as Record<string, unknown>)
        : null,
  }
}

function toTokenBalance(raw: RawTokenBalance): TokenBalance {
  if (typeof raw.accountIndex !== 'number' || typeof raw.mint !== 'string')
    throw new RpcError('Not a token balance')
  return {
    accountIndex: raw.accountIndex,
    mint: raw.mint,
    owner: typeof raw.owner === 'string' ? raw.owner : null,
    amount: toBigint(raw.uiTokenAmount?.amount),
    decimals: Number(raw.uiTokenAmount?.decimals ?? 0),
  }
}

/** A `getTransaction` answer (`jsonParsed`) in plain values; also how tests read a Capture. */
export function toTransaction(signature: string, raw: RawTransaction | null): Transaction {
  const meta = raw?.meta
  const message = raw?.transaction?.message
  if (!meta || !message) throw new RpcError('No transaction answer')
  const inner = new Map<number, RawInstruction[]>()
  for (const group of meta.innerInstructions ?? [])
    if (typeof group.index === 'number') inner.set(group.index, group.instructions ?? [])
  return {
    signature,
    at: typeof raw.blockTime === 'number' ? raw.blockTime : null,
    failed: meta.err !== null && meta.err !== undefined,
    fee: toBigint(meta.fee),
    accounts: (message.accountKeys ?? []).map((key) =>
      String(typeof key === 'string' ? key : key.pubkey),
    ),
    preBalances: (meta.preBalances ?? []).map(toBigint),
    postBalances: (meta.postBalances ?? []).map(toBigint),
    preTokenBalances: (meta.preTokenBalances ?? []).map(toTokenBalance),
    postTokenBalances: (meta.postTokenBalances ?? []).map(toTokenBalance),
    instructions: (message.instructions ?? []).flatMap((top, index) => [
      toInstruction(top),
      ...(inner.get(index) ?? []).map(toInstruction),
    ]),
  }
}

export function createSolanaReader(options: SolanaReaderOptions): SolanaReader {
  let nextId = 1

  type Answer = { id?: unknown; result?: unknown; error?: unknown }

  async function send(body: unknown): Promise<unknown> {
    const response = await options.fetch(options.endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!response.ok) throw new RpcError(`The proxy answered ${response.status}`)
    return parseRpcJson(await response.text())
  }

  const resultOf = (method: string, answer: Answer | undefined) => {
    if (!answer || answer.error !== undefined || answer.result === undefined)
      throw new RpcError(`${method} failed`)
    return answer.result
  }

  async function call(method: string, params: unknown[] | object): Promise<unknown> {
    return resultOf(
      method,
      (await send({ jsonrpc: '2.0', id: nextId++, method, params })) as Answer,
    )
  }

  /** Calls in one JSON-RPC batch; results in the order of the calls. */
  async function batch(method: string, paramsList: unknown[][]): Promise<unknown[]> {
    const calls = paramsList.map((params) => ({ jsonrpc: '2.0', id: nextId++, method, params }))
    const answers = await send(calls)
    if (!Array.isArray(answers)) throw new RpcError(`${method} failed`)
    const byId = new Map((answers as Answer[]).map((a) => [a.id, a]))
    return calls.map((c) => resultOf(method, byId.get(c.id)))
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
    async readAccountData(address) {
      const result = (await call('getAccountInfo', [
        address,
        { encoding: 'base64', commitment: 'confirmed' },
      ])) as { value?: { data?: unknown } | null }
      if (result.value === null) return null
      const data = result.value?.data
      if (!Array.isArray(data) || typeof data[0] !== 'string' || data[1] !== 'base64')
        throw new RpcError('No account answer')
      return Uint8Array.from(atob(data[0]), (char) => char.charCodeAt(0))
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
    async latestBlockhash() {
      const result = (await call('getLatestBlockhash', [{ commitment: 'confirmed' }])) as {
        value?: { blockhash?: unknown; lastValidBlockHeight?: unknown }
      }
      const { blockhash, lastValidBlockHeight } = result.value ?? {}
      if (typeof blockhash !== 'string' || typeof lastValidBlockHeight !== 'number')
        throw new RpcError('No blockhash')
      return { blockhash, lastValidBlockHeight }
    },
    async simulate(transaction) {
      const result = (await call('simulateTransaction', [
        toBase64(transaction),
        {
          encoding: 'base64',
          // Unsigned, and on the blockhash it will be signed with (ADR 0005).
          sigVerify: false,
          replaceRecentBlockhash: false,
          commitment: 'confirmed',
        },
      ])) as { value?: { err?: unknown } }
      if (!result.value) throw new RpcError('No simulation')
      return result.value.err ?? null
    },
    async signatureStatus(signature) {
      const result = (await call('getSignatureStatuses', [[signature]])) as {
        value?: ({ err?: unknown; confirmationStatus?: unknown } | null)[]
      }
      if (!Array.isArray(result.value)) throw new RpcError('No statuses')
      const status = result.value[0]
      if (!status) return 'unknown'
      if (status.err) return 'failed'
      return status.confirmationStatus === 'processed' ? 'processed' : 'confirmed'
    },
    async blockHeight() {
      const result = await call('getBlockHeight', [{ commitment: 'confirmed' }])
      if (typeof result !== 'number') throw new RpcError('No block height')
      return result
    },
    async readTokenAccountsAt(addresses) {
      const accounts = new Map<string, TokenAccount | null>()
      for (const keys of chunks(addresses, MULTIPLE_ACCOUNTS_CAP)) {
        const result = (await call('getMultipleAccounts', [
          keys,
          { encoding: 'jsonParsed', commitment: 'confirmed' },
        ])) as { value?: unknown }
        if (!Array.isArray(result.value) || result.value.length !== keys.length)
          throw new RpcError('No accounts list')
        const values = result.value as ({ owner?: unknown } | null)[]
        keys.forEach((pubkey, n) => {
          const account = values[n] ?? null
          const program = account && TOKEN_PROGRAMS[String(account.owner)]
          accounts.set(
            pubkey,
            program ? toTokenAccount({ pubkey, account } as ParsedTokenAccount, program) : null,
          )
        })
      }
      return accounts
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
    async readSignatures(address, limit = SIGNATURES) {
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
            at: typeof entry.blockTime === 'number' ? entry.blockTime : null,
            failed: entry.err !== null && entry.err !== undefined,
          }
        },
      )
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
    async readTransactions(signatures) {
      const config = {
        encoding: 'jsonParsed',
        maxSupportedTransactionVersion: 0,
        commitment: 'confirmed',
      }
      const read = await Promise.all(
        chunks(signatures, BATCH).map((chunk) =>
          batch(
            'getTransaction',
            chunk.map((s) => [s, config]),
          ),
        ),
      )
      return read
        .flat()
        .map((raw, i) => toTransaction(signatures[i]!, raw as RawTransaction | null))
    },
  }
}
