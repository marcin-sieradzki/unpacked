// Dev only: when HELIUS_API_KEY is unset, the proxy's upstream answers from the Captures in
// fixtures/ (Helius is blocked from the cloud), so `npm run dev` and `vite preview` show a loaded
// Wallet. Calls it has no Capture for get a JSON-RPC error.
import { readFileSync } from 'node:fs'

const capture = (name: string) =>
  JSON.parse(readFileSync(new URL(`../fixtures/rpc/${name}.json`, import.meta.url), 'utf8')) as {
    result: unknown
  }

type Call = { id?: unknown; method: string; params?: unknown[] }

const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PE6Ka8sbHw9NA3t'

/** The Capture's name: the method, and for Token accounts the program too. */
function captureName(call: Call): string {
  if (call.method !== 'getTokenAccountsByOwner') return call.method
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
  return Response.json(Array.isArray(body) ? body.map(answer) : answer(body))
}
