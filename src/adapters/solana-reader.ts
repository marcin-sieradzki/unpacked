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

export type SolanaReader = {
  /** The Wallet's SOL in lamports. */
  readSol(address: string): Promise<bigint>
  /** Every Token account the Wallet owns, under both token programs (ADR 0002). */
  readTokenAccounts(owner: string): Promise<TokenAccount[]>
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
  }
}
