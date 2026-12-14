// POST /api/rpc: passes Solana JSON-RPC to Helius with the key from Vercel's environment, but only
// the reads and simulation on the allowlist, within their rules and limits (ADR 0008). Never
// sendTransaction: the wallet sends (ADR 0005). Logs method names and status, never an address.
// A plain (Request) => Response handler, so tests call it and Vite's dev server mounts it.

type Fetch = (url: string, init?: RequestInit) => Promise<Response>

export type RpcProxyOptions = {
  /** Helius' URL with the key; it never leaves the server. Null when there is no key: 503. */
  upstreamUrl: string | null
  upstream: Fetch
  log: (line: string) => void
  /** Milliseconds, for the per-IP counter. */
  now: () => number
  /** This deployment's own Vercel hosts (`VERCEL_URL`, `VERCEL_BRANCH_URL`), allowed as Origins. */
  deploymentHosts?: readonly (string | undefined)[]
}

export const MAX_BODY_BYTES = 16 * 1024
export const MAX_BATCH = 5
/** Best effort: each function instance counts on its own; Vercel's WAF rule is the hard limit. */
export const PER_IP_LIMIT = 60
const WINDOW_MS = 60_000

const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'
const STAKE = 'Stake11111111111111111111111111111111111111'

const ORIGINS = ['https://unpacked.marcinsieradzki.com', 'https://unpacked-ashy.vercel.app']
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/

type Call = { jsonrpc: '2.0'; id?: unknown; method: string; params?: unknown }
/** A call's params as the rules see them; returns the params to send, or null to refuse. */
type Rule = (params: unknown) => unknown

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isString = (value: unknown): value is string => typeof value === 'string' && value.length > 0
const list = (params: unknown): unknown[] | null => (Array.isArray(params) ? params : null)
const optionalConfig = (value: unknown) => value === undefined || isObject(value)

/** An address first, then an optional config. */
const addressFirst: Rule = (params) => {
  const p = list(params)
  return p && isString(p[0]) && optionalConfig(p[1]) && p.length <= 2 ? p : null
}
const anything: Rule = (params) => (params === undefined || Array.isArray(params) ? params : null)

const RULES: Record<string, Rule> = {
  getAccountInfo: addressFirst,
  getBalance: addressFirst,
  getMultipleAccounts: (params) => {
    const p = list(params)
    const keys = p?.[0]
    return p && Array.isArray(keys) && keys.length <= 20 && keys.every(isString) ? p : null
  },
  getTokenAccountsByOwner: (params) => {
    const p = list(params)
    if (!p || !isString(p[0]) || !isObject(p[1]) || !isObject(p[2])) return null
    const filter = p[1]
    const byProgram = Object.keys(filter).join() === 'programId'
    const program = filter.programId === TOKEN || filter.programId === TOKEN_2022
    return byProgram && program && p[2].encoding === 'jsonParsed' ? p : null
  },
  getProgramAccounts: (params) => {
    const p = list(params)
    if (!p || p[0] !== STAKE || !isObject(p[1]) || !Array.isArray(p[1].filters)) return null
    const filters = p[1].filters as unknown[]
    const size = filters.some((f) => isObject(f) && f.dataSize === 200)
    const owner = filters.some(
      (f) =>
        isObject(f) && isObject(f.memcmp) && f.memcmp.offset === 44 && isString(f.memcmp.bytes),
    )
    return size && owner ? p : null
  },
  getEpochInfo: anything,
  getSignaturesForAddress: (params) => {
    const p = addressFirst(params) as unknown[] | null
    const limit = isObject(p?.[1]) ? p[1].limit : undefined
    return typeof limit === 'number' && Number.isInteger(limit) && limit > 0 && limit <= 25
      ? p
      : null
  },
  getTransaction: (params) => {
    const p = list(params)
    if (!p || !isString(p[0]) || !optionalConfig(p[1])) return null
    const config = {
      ...(p[1] as object),
      encoding: 'jsonParsed',
      maxSupportedTransactionVersion: 0,
    }
    return [p[0], config]
  },
  getLatestBlockhash: anything,
  simulateTransaction: (params) => (list(params) && isString(list(params)?.[0]) ? params : null),
  getSignatureStatuses: (params) => {
    const p = list(params)
    if (!p || !Array.isArray(p[0]) || p[0].length > 20 || !p[0].every(isString)) return null
    if (!optionalConfig(p[1]) || p.length > 2) return null
    return [p[0], { ...(p[1] as object), searchTransactionHistory: false }]
  },
  getBlockHeight: anything,
  getAssetBatch: (params) =>
    isObject(params) &&
    Array.isArray(params.ids) &&
    params.ids.length <= 10 &&
    params.ids.every(isString)
      ? params
      : null,
}

const isCall = (value: unknown): value is Call =>
  isObject(value) && value.jsonrpc === '2.0' && typeof value.method === 'string'

function refusal(status: number, message: string): Response {
  return Response.json(
    { jsonrpc: '2.0', id: null, error: { code: status === 429 ? -32005 : -32600, message } },
    { status },
  )
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  return forwarded || request.headers.get('x-real-ip') || 'unknown'
}

export function createRpcProxy(options: RpcProxyOptions) {
  const origins = new Set([
    ...ORIGINS,
    ...(options.deploymentHosts ?? []).filter(Boolean).map((host) => `https://${host}`),
  ])
  const counts = new Map<string, { start: number; count: number }>()

  /** True while this IP is within its limit for the current minute. */
  function counted(ip: string): boolean {
    const now = options.now()
    const entry = counts.get(ip)
    if (!entry || now - entry.start >= WINDOW_MS) {
      if (counts.size > 10_000) counts.clear()
      counts.set(ip, { start: now, count: 1 })
      return true
    }
    entry.count += 1
    return entry.count <= PER_IP_LIMIT
  }

  async function handle(request: Request, methods: string[]): Promise<Response> {
    if (request.method !== 'POST') return refusal(405, 'Only POST')
    const origin = request.headers.get('origin') ?? ''
    if (!origins.has(origin) && !LOCAL_ORIGIN.test(origin))
      return refusal(403, 'Origin not allowed')
    if (!counted(clientIp(request))) return refusal(429, 'Too many requests')

    const declared = Number(request.headers.get('content-length') ?? 0)
    if (declared > MAX_BODY_BYTES) return refusal(413, 'Body too large')
    const text = await request.text()
    if (new TextEncoder().encode(text).length > MAX_BODY_BYTES)
      return refusal(413, 'Body too large')

    let body: unknown
    try {
      body = JSON.parse(text)
    } catch {
      return refusal(400, 'Not JSON')
    }
    const calls = Array.isArray(body) ? body : [body]
    if (calls.length === 0 || !calls.every(isCall)) return refusal(400, 'Not JSON-RPC')
    methods.push(...calls.map((c) => c.method))
    if (calls.length > MAX_BATCH) return refusal(413, 'Batch too large')

    const sent: Call[] = []
    for (const c of calls) {
      const rule = Object.hasOwn(RULES, c.method) ? RULES[c.method] : undefined
      const params = rule?.(c.params)
      if (!rule || params === null) return refusal(403, 'Call not allowed')
      sent.push(params === undefined ? { ...c } : { ...c, params })
    }

    if (options.upstreamUrl === null) {
      options.log('rpc HELIUS_API_KEY is not set')
      return refusal(503, 'Solana connection is not set up')
    }
    try {
      const answer = await options.upstream(options.upstreamUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(Array.isArray(body) ? sent : sent[0]),
      })
      return new Response(await answer.text(), {
        status: answer.status,
        headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
      })
    } catch {
      return refusal(502, 'Solana connection is busy')
    }
  }

  return async (request: Request): Promise<Response> => {
    const methods: string[] = []
    const response = await handle(request, methods)
    // Only method-shaped names reach the log: letters, under 32 characters, so never an address.
    const named = methods.map((m) => (/^[a-z][A-Za-z]{0,30}$/.test(m) ? m : '?'))
    options.log(`rpc ${named.join(',') || '-'} ${response.status}`)
    return response
  }
}

/** Vercel's entry: Helius with the key from the environment; 503 without one. */
const key = process.env.HELIUS_API_KEY
const proxy = createRpcProxy({
  upstreamUrl: key ? `https://mainnet.helius-rpc.com/?api-key=${key}` : null,
  upstream: (url, init) => fetch(url, init),
  log: (line) => console.log(line),
  now: () => Date.now(),
  deploymentHosts: [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL],
})

export function POST(request: Request): Promise<Response> {
  return proxy(request)
}
