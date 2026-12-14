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

export type SolanaReader = {
  /** What the address is, before anything else is read. */
  classify(address: string): Promise<AccountKind>
  /** The Wallet's SOL in lamports. */
  readSol(address: string): Promise<bigint>
  /** Every Token account the Wallet owns, under both token programs (ADR 0002). */
  readTokenAccounts(owner: string): Promise<TokenAccount[]>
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

  async function call(method: string, params: unknown[]): Promise<unknown> {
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
