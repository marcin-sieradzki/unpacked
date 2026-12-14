// Jupiter tokens: names, symbols, logos, the verified mark, tags and USD prices from Tokens v2,
// keyless from the browser (ADR 0002), through one budget (ADR 0016): one call at a time, at least
// 2.2 s apart, waiting for `x-ratelimit-reset` after a 429.

type Fetch = (url: string, init?: RequestInit) => Promise<Response>

export type Clock = {
  /** Milliseconds since the epoch. */
  now(): number
  sleep(ms: number): Promise<void>
}

export type TokenInfo = {
  mint: string
  name: string
  symbol: string
  /** Jupiter's icon URL; only ever shown for a Verified token (ADR 0012). */
  icon: string | null
  decimals: number
  verified: boolean
  tags: string[]
  usdPrice: number | null
  mcap: number | null
}

export type ReadOptions = {
  /** Mints asked for in the first chunk (the Guide tokens, ADR 0016). */
  isFirst: (mint: string) => boolean
  /** Called as each chunk lands, so Holdings render as prices arrive. */
  onChunk: (infos: TokenInfo[]) => void
}

export type JupiterTokens = {
  /** Token info for the mints, wrapped SOL always (for SOL's price). `failed` when Jupiter is down. */
  read(mints: string[], options: ReadOptions): Promise<{ failed: boolean }>
}

export const WRAPPED_SOL = 'So11111111111111111111111111111111111111112'
export const CHUNK = 100
export const MAX_CHUNKS = 5
export const SPACING_MS = 2200
const RETRIES_AFTER_429 = 2
const WAIT_WITHOUT_RESET_MS = 10_000
const UNIX_SECONDS_FLOOR = 1e9

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null
const finite = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? value : null

function toTokenInfo(entry: unknown): TokenInfo | null {
  if (!isRecord(entry) || typeof entry.id !== 'string' || typeof entry.decimals !== 'number')
    return null
  return {
    mint: entry.id,
    name: typeof entry.name === 'string' ? entry.name : '',
    symbol: typeof entry.symbol === 'string' ? entry.symbol : '',
    icon: typeof entry.icon === 'string' && entry.icon ? entry.icon : null,
    decimals: entry.decimals,
    verified: entry.isVerified === true,
    tags: Array.isArray(entry.tags) ? entry.tags.filter((t) => typeof t === 'string') : [],
    usdPrice: finite(entry.usdPrice),
    mcap: finite(entry.mcap),
  }
}

/** The order to ask in: wrapped SOL, then the first mints, then the rest; at most 5 chunks. */
function chunksFor(mints: string[], isFirst: (mint: string) => boolean): string[][] {
  const unique = [...new Set(mints)].filter((mint) => mint !== WRAPPED_SOL)
  const ordered = [WRAPPED_SOL, ...unique.filter(isFirst), ...unique.filter((m) => !isFirst(m))]
  const chunks: string[][] = []
  for (let i = 0; i < ordered.length && chunks.length < MAX_CHUNKS; i += CHUNK)
    chunks.push(ordered.slice(i, i + CHUNK))
  return chunks
}

export function createJupiterTokens(deps: {
  /** `https://api.jup.ag`. */
  base: string
  fetch: Fetch
  clock: Clock
}): JupiterTokens {
  let queue: Promise<unknown> = Promise.resolve()
  let lastCall = -Infinity
  let notBefore = -Infinity

  /** One call through the budget; null when Jupiter fails. */
  async function call(mints: string[]): Promise<TokenInfo[] | null> {
    for (let attempt = 0; attempt <= RETRIES_AFTER_429; attempt++) {
      const wait = Math.max(lastCall + SPACING_MS, notBefore) - deps.clock.now()
      if (wait > 0) await deps.clock.sleep(wait)
      lastCall = deps.clock.now()
      let response: Response
      try {
        response = await deps.fetch(`${deps.base}/tokens/v2/search?query=${mints.join(',')}`)
      } catch {
        return null
      }
      if (response.status === 429) {
        const reset = Number(response.headers.get('x-ratelimit-reset'))
        // Unix seconds, or seconds until the reset: a value below 1e9 cannot be a Unix time.
        notBefore = !(Number.isFinite(reset) && reset > 0)
          ? lastCall + WAIT_WITHOUT_RESET_MS
          : reset < UNIX_SECONDS_FLOOR
            ? lastCall + reset * 1000
            : reset * 1000
        continue
      }
      if (!response.ok) return null
      try {
        const body: unknown = await response.json()
        if (!Array.isArray(body)) return null
        return body.map(toTokenInfo).filter((info) => info !== null)
      } catch {
        return null
      }
    }
    return null
  }

  /** Runs calls one at a time, in the order they were asked for. */
  function scheduled(mints: string[]): Promise<TokenInfo[] | null> {
    const result = queue.then(() => call(mints))
    queue = result
    return result
  }

  return {
    async read(mints, options) {
      for (const chunk of chunksFor(mints, options.isFirst)) {
        const infos = await scheduled(chunk)
        if (!infos) return { failed: true }
        options.onChunk(infos)
      }
      return { failed: false }
    },
  }
}
