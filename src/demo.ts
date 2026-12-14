// The entry point's demo half (ADRs 0006, 0009): wires the Demo chain, the Jupiter Capture and the
// Demo wallet into a fresh Lookup and Connection. Loaded only when the demo starts, so none of it
// is in the first load. Nothing here reaches the proxy or Jupiter.
import { createDemoBaseReader } from './adapters/demo-base.ts'
import { createDemoChain } from './adapters/demo-chain.ts'
import { DEMO_EXAMPLE_DELEGATES, DEMO_KNOWN_DELEGATES } from './adapters/demo-snapshot.ts'
import { createDemoTokens, DEMO_PRICES_FROM } from './adapters/demo-tokens.ts'
import { createDemoWalletPort } from './adapters/demo-wallet.ts'
import { createSolNames } from './adapters/sol-names.ts'
import { createSolanaReader } from './adapters/solana-reader.ts'
import { buildTransaction } from './adapters/transaction.ts'
import { createActivity } from './flow/activity.ts'
import { createBasePanel } from './flow/base.ts'
import { createConnection } from './flow/connection.ts'
import { createDemoPrompt } from './flow/demo-prompt.ts'
import { createLookup } from './flow/lookup.ts'
import { createRevoke } from './flow/revoke.ts'
import type { DemoFlows } from './flow/mode.ts'
import { KNOWN_DELEGATES } from './model/known-delegates.ts'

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
    // maria.sol is the Demo wallet's name, on the Demo chain (ADR 0014).
    names: createSolNames({ reader }),
    // The demo's address is nobody's, so it stays out of the URL; `?demo` says demo (ADR 0010).
    hash: { read: () => '', write: () => {} },
    permissions: {
      reader,
      known: [...KNOWN_DELEGATES, ...DEMO_KNOWN_DELEGATES],
      // Only the demo may say a site was reported as a scam, as an example (ADR 0009).
      examples: DEMO_EXAMPLE_DELEGATES,
    },
  })
  // A Demo Revoke asks in the Demo wallet's own prompt, and the Demo chain applies it (ADR 0009).
  const prompt = createDemoPrompt()
  const port = createDemoWalletPort({ chain, ask: prompt.ask })
  const connection = createConnection({ port, lookup })
  const activity = createActivity({ reader, lookup })
  const revoke = createRevoke({
    reader,
    wallet: port,
    build: buildTransaction,
    lookup,
    connection,
    sleep: options.sleep,
  })
  // The Demo wallet counts as Phantom, so the demo shows the Base panel too (ADR 0013).
  const base = createBasePanel({
    reader: createDemoBaseReader(options),
    connection,
    connectedIsPhantom: () => true,
  })
  return { lookup, connection, activity, revoke, base, prompt, pricesFrom: DEMO_PRICES_FROM }
}
