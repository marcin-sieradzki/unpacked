// Token info for the Demo wallet (ADR 0009): Jupiter Tokens answered from the Jupiter Capture in
// fixtures/, through the same adapter and budget as the real thing, and never from Jupiter.
import capture from '../../fixtures/jupiter/tokens-v2-search.json'
import { createJupiterTokens, type JupiterTokens } from './jupiter-tokens.ts'

/** When the Capture's prices were recorded, as an ISO date: the demo says "Prices from <date>". */
export const DEMO_PRICES_FROM: string = capture
  .map((entry) => entry.updatedAt)
  .reduce((latest, at) => (at > latest ? at : latest))
  .slice(0, 10)

const JUPITER_DELAY_MS = 450

export function createDemoTokens(options: { sleep(ms: number): Promise<void> }): JupiterTokens {
  return createJupiterTokens({
    base: 'demo:jupiter',
    clock: { now: () => Date.now(), sleep: options.sleep },
    async fetch(url) {
      await options.sleep(JUPITER_DELAY_MS)
      const asked = new Set(new URL(url).searchParams.get('query')?.split(',') ?? [])
      // Icons point at Jupiter's servers; the demo shows saved Guide logos or a plain disc instead.
      const answer = capture
        .filter((entry) => asked.has(entry.id))
        .map((entry) => ({ ...entry, icon: '' }))
      return Response.json(answer)
    },
  })
}
