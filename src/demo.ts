// The entry point's demo half (ADRs 0006, 0009): wires the Demo chain, the Jupiter Capture and the
// Demo wallet into a fresh Lookup and Connection. Loaded only when the demo starts, so none of it
// is in the first load. Nothing here reaches the proxy or Jupiter.
import { createDemoChain } from './adapters/demo-chain.ts'
import { createDemoTokens, DEMO_PRICES_FROM } from './adapters/demo-tokens.ts'
import { createDemoWalletPort } from './adapters/demo-wallet.ts'
import { createSolanaReader } from './adapters/solana-reader.ts'
import { createActivity } from './flow/activity.ts'
import { createConnection } from './flow/connection.ts'
import { createLookup } from './flow/lookup.ts'
import type { DemoFlows } from './flow/mode.ts'

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))

/** A new Demo wallet on a new Demo chain: every start of the demo begins from the same Snapshot. */
export function createDemoFlows(
  options: { sleep(ms: number): Promise<void> } = { sleep: wait },
): DemoFlows {
  const chain = createDemoChain(options)
  const reader = createSolanaReader({ endpoint: 'demo:rpc', fetch: chain.fetch })
  const lookup = createLookup({
    reader,
    tokens: createDemoTokens(options),
    // The demo's address is nobody's, so it stays out of the URL; `?demo` says demo (ADR 0010).
    hash: { read: () => '', write: () => {} },
  })
  const connection = createConnection({ port: createDemoWalletPort(), lookup })
  const activity = createActivity({ reader, lookup })
  return { lookup, connection, activity, pricesFrom: DEMO_PRICES_FROM }
}
