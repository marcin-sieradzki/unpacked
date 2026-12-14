// Dev only: when HELIUS_API_KEY is unset, the proxy's upstream answers from the Captures in
// fixtures/ (Helius is blocked from the cloud), so `npm run dev` and `vite preview` show a loaded
// Wallet. Calls it has no Capture for get a JSON-RPC error. The addresses in
// fixtures/rpc/odd-input.json answer as a token mint, a program, a Token account, another app's
// account, an empty Wallet, or a busy connection (429), to show each message (ADR 0015).
import { readFileSync } from 'node:fs'

const capture = (name: string) =>
  JSON.parse(readFileSync(new URL(`../fixtures/rpc/${name}.json`, import.meta.url), 'utf8')) as {
    result: unknown
  }

type Call = { id?: unknown; method: string; params?: unknown[] }

const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PE6Ka8sbHw9NA3t'

/** Dev addresses that stand for each odd-input case, by address. */
const oddInput = JSON.parse(
  readFileSync(new URL('../fixtures/rpc/odd-input.json', import.meta.url), 'utf8'),
) as Record<string, string>

/** The address a call is about: the first parameter, or for Stake accounts the withdrawer filter. */
function addressOf(call: Call): unknown {
  if (call.method !== 'getProgramAccounts') return call.params?.[0]
  const config = call.params?.[1] as { filters?: { memcmp?: { bytes?: unknown } }[] } | undefined
  return config?.filters?.find((f) => f.memcmp)?.memcmp?.bytes
}

const caseOf = (call: Call) => {
  const address = addressOf(call)
  return typeof address === 'string' ? oddInput[address] : undefined
}

/** The Capture's name: the method, for Token accounts the program too, or the odd-input case. */
function captureName(call: Call): string {
  const odd = caseOf(call)
  if (call.method === 'getAccountInfo' && odd) return `${call.method}.${odd}`
  if (call.method === 'getProgramAccounts' && odd === 'empty') return `${call.method}.empty`
  if (call.method !== 'getTokenAccountsByOwner') return call.method
  if (odd === 'empty') return `${call.method}.empty`
  const filter = call.params?.[1] as { programId?: string } | undefined
  return `${call.method}.${filter?.programId === TOKEN_2022 ? 'token-2022' : 'token'}`
}

function answer(call: Call) {
  try {
    return { jsonrpc: '2.0', id: call.id, result: capture(captureName(call)).result }
  } catch {
    return {
      jsonrpc: '2.0',
      id: call.id,
      error: { code: -32601, message: 'No Capture for this call' },
    }
  }
}

/**
 * Dev only: Jupiter Tokens v2 search answered from the Capture, for a build made with
 * `VITE_JUPITER_URL=/dev/jupiter` (Jupiter is blocked from the cloud).
 */
export function fixtureJupiterSearch(url: string): Response {
  const asked = new Set(
    (new URL(url, 'http://localhost').searchParams.get('query') ?? '').split(','),
  )
  const tokens = JSON.parse(
    readFileSync(new URL('../fixtures/jupiter/tokens-v2-search.json', import.meta.url), 'utf8'),
  ) as { id: string }[]
  return Response.json(tokens.filter((token) => asked.has(token.id)))
}

export async function fixtureUpstream(_url: string, init?: RequestInit): Promise<Response> {
  const body = JSON.parse(String(init?.body)) as Call | Call[]
  await new Promise((resolve) => setTimeout(resolve, 300))
  const calls = Array.isArray(body) ? body : [body]
  if (calls.some((call) => caseOf(call) === 'busy'))
    return Response.json(
      { jsonrpc: '2.0', id: null, error: { code: -32005, message: 'Too many requests' } },
      { status: 429 },
    )
  return Response.json(Array.isArray(body) ? body.map(answer) : answer(body))
}
