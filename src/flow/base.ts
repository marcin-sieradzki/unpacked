// The Base panel (ADR 0013, Routescope ADR 0016): when the Connected wallet is Phantom, its ETH and
// USDC on Base, read-only. The address comes from what Phantom already shares, or from the "Show
// Base balances" button that asks; nothing is signed or sent on Base. Whether a Looked-up wallet
// is on screen is the View's question: this store follows the connection only.
import type { ConnectionState } from './connection.ts'
import { createStore, type Store } from './store.ts'

/** ETH and USDC on Base, in base units (ADR 0007): wei and USDC's 6 decimals. */
export type BaseBalances = { eth: bigint; usdc: bigint }

/**
 * What the panel needs from the Base reader; the real one and the demo's provide it. A refused ask
 * throws an error whose `reason` is 'rejected' when the person said no in Phantom.
 */
export type BasePort = {
  available(): boolean
  sharedAddress(): Promise<string | null>
  askAddress(): Promise<string>
  balances(address: string): Promise<BaseBalances>
}

export type BaseState =
  | { kind: 'hidden' }
  | { kind: 'loading' }
  /** Phantom shares no Base address yet: the button asks. `said: 'no'` after a refusal. */
  | { kind: 'ask'; said?: 'no' }
  | { kind: 'asking' }
  | { kind: 'loaded'; address: string; balances: BaseBalances }
  | { kind: 'failed'; address: string }

export type BasePanel = Store<BaseState> & {
  /** Asks Phantom for its Base address, then reads the balances. */
  ask(): Promise<void>
  /** Reads the balances again after Base did not answer. */
  retry(): Promise<void>
}

export function createBasePanel(deps: {
  reader: BasePort
  connection: Store<ConnectionState>
  /** Whether the Connected wallet is Phantom (the demo's always counts). */
  connectedIsPhantom: () => boolean
}): BasePanel {
  const { reader, connection } = deps
  const store = createStore<BaseState>({ kind: 'hidden' })
  // Each new connection starts a new round; answers from an older one are dropped.
  let round = 0
  let following: string | null = null

  async function read(address: string, mine: number) {
    store.set({ kind: 'loading' })
    try {
      const balances = await reader.balances(address)
      if (mine === round) store.set({ kind: 'loaded', address, balances })
    } catch {
      if (mine === round) store.set({ kind: 'failed', address })
    }
  }

  async function follow() {
    const { status } = connection.getState()
    const solana = status.kind === 'connected' ? status.address : null
    if (solana === following) return
    following = solana
    const mine = ++round
    if (!solana || !deps.connectedIsPhantom() || !reader.available()) {
      store.set({ kind: 'hidden' })
      return
    }
    store.set({ kind: 'loading' })
    const address = await reader.sharedAddress()
    if (mine !== round) return
    if (address) await read(address, mine)
    else store.set({ kind: 'ask' })
  }

  connection.subscribe(() => void follow())
  void follow()

  return {
    getState: store.getState,
    subscribe: store.subscribe,
    async ask() {
      const mine = round
      store.set({ kind: 'asking' })
      let address: string
      try {
        address = await reader.askAddress()
      } catch (error) {
        const no = (error as { reason?: unknown } | null)?.reason === 'rejected'
        if (mine === round) store.set(no ? { kind: 'ask', said: 'no' } : { kind: 'ask' })
        return
      }
      if (mine === round) await read(address, mine)
    },
    async retry() {
      const state = store.getState()
      if (state.kind === 'failed') await read(state.address, round)
    },
  }
}
