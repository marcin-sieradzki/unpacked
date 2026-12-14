// The mode: the real Wallet, or the Demo wallet on the Demo chain (ADR 0009). Each has its own Lookup
// and Connection, wired by the entry point; the View shows whichever is current. The demo is
// entered from "Try with a demo wallet" or `?demo` and left through Exit demo.
import type { Activity } from './activity.ts'
import type { BasePanel } from './base.ts'
import type { Connection } from './connection.ts'
import type { DemoPrompt } from './demo-prompt.ts'
import type { Lookup } from './lookup.ts'
import type { Revoke } from './revoke.ts'
import { createStore, type Store } from './store.ts'

export type Flows = {
  lookup: Lookup
  connection: Connection
  activity: Activity
  revoke: Revoke
  base: BasePanel
}
export type DemoFlows = Flows & {
  /** The Demo wallet's own prompt, which a Demo Revoke opens. */
  prompt: DemoPrompt
  /** The date of the Jupiter Capture the demo's prices come from, as an ISO date. */
  pricesFrom: string
}

export type ModeState =
  | { kind: 'real'; flows: Flows }
  | { kind: 'demo'; flows: Flows; prompt: DemoPrompt; pricesFrom: string }

/** `?demo` in the URL: a query, not the hash, since it says nothing about anyone (ADR 0010). */
export type DemoQuery = {
  read(): boolean
  write(on: boolean): void
}

export type Mode = Store<ModeState> & {
  /** Starts the demo when the page asks for it, else the real Wallet. */
  start(): Promise<void>
  /** Starts a fresh Demo wallet. */
  enterDemo(): Promise<void>
  exitDemo(): void
  /** Looks up what the person typed, leaving the demo first: only the real Wallet looks things up. */
  lookUp(input: string): Promise<void>
}

export function createMode(deps: {
  real: Flows
  /** Loads the demo's code and makes new Demo flows. */
  loadDemo: () => Promise<DemoFlows>
  query: DemoQuery
}): Mode {
  const { real, query } = deps
  const store = createStore<ModeState>({ kind: 'real', flows: real })
  let realStarted = false
  let entering: Promise<void> | null = null

  // Only once the real Wallet is on screen: its lookup and reconnect call the proxy.
  function startReal({ fromHash }: { fromHash: boolean }) {
    if (realStarted) return
    realStarted = true
    if (fromHash) void real.lookup.start()
    void real.connection.start()
  }

  function leave({ fromHash }: { fromHash: boolean }) {
    if (store.getState().kind === 'demo') {
      query.write(false)
      store.set({ kind: 'real', flows: real })
    }
    startReal({ fromHash })
  }

  async function enterDemo() {
    entering ??= deps.loadDemo().then(async ({ pricesFrom, prompt, ...flows }) => {
      entering = null
      query.write(true)
      store.set({ kind: 'demo', flows, prompt, pricesFrom })
      await flows.connection.start()
    })
    await entering
  }

  return {
    getState: store.getState,
    subscribe: store.subscribe,
    async start() {
      if (query.read()) await enterDemo()
      else startReal({ fromHash: true })
    },
    enterDemo,
    exitDemo: () => leave({ fromHash: true }),
    async lookUp(input) {
      leave({ fromHash: false })
      await real.lookup.lookUp(input)
    },
  }
}
