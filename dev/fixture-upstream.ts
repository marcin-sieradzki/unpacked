// Dev only: when HELIUS_API_KEY is unset, the proxy's upstream answers from the Captures in
// fixtures/ (Helius is blocked from the cloud), so `npm run dev` and `vite preview` show a loaded
// Wallet. Calls it has no Capture for get a JSON-RPC error.
import { readFileSync } from 'node:fs'

const capture = (name: string) =>
  JSON.parse(readFileSync(new URL(`../fixtures/rpc/${name}.json`, import.meta.url), 'utf8')) as {
    result: unknown
  }

type Call = { id?: unknown; method: string }

function answer(call: Call) {
  try {
    return { jsonrpc: '2.0', id: call.id, result: capture(call.method).result }
  } catch {
    return {
      jsonrpc: '2.0',
      id: call.id,
      error: { code: -32601, message: 'No Capture for this call' },
    }
  }
}

export async function fixtureUpstream(_url: string, init?: RequestInit): Promise<Response> {
  const body = JSON.parse(String(init?.body)) as Call | Call[]
  await new Promise((resolve) => setTimeout(resolve, 300))
  return Response.json(Array.isArray(body) ? body.map(answer) : answer(body))
}
