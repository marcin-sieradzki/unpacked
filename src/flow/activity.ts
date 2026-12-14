// The Activity flow (ADR 0015): once a Wallet is loaded, its 10 latest signatures and only the 3
// transactions shown; "Show more" reads the other 7. Sentences come from the Activity model and are
// told again as token info lands, so names and fees in dollars fill in.
import {
  describeActivity,
  type ActivityEntry,
  type Signature,
  type Transaction,
} from '../model/activity.ts'
import type { LookupState } from './lookup.ts'
import { createStore, type Store } from './store.ts'

export type { ActivityEntry, ActivityKind } from '../model/activity.ts'

/** What the Activity flow needs from the Solana reader. */
export type ActivityReads = {
  readSignatures(address: string): Promise<Signature[]>
  readTransactions(signatures: string[]): Promise<Transaction[]>
}

/** Transactions shown before "Show more" (ADR 0015). */
export const SHOWN_FIRST = 3

export type ActivityState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'failed' }
  | {
      kind: 'ready'
      entries: ActivityEntry[]
      /** Whether "Show more" has more to read, is reading, or failed to. */
      more: 'available' | 'loading' | 'failed' | 'none'
    }

export type Activity = Store<ActivityState> & {
  /** Reads the other 7 transactions. */
  showMore(): Promise<void>
}

type Loaded = Extract<LookupState, { kind: 'loaded' }>

export function createActivity(deps: {
  reader: ActivityReads
  lookup: Store<LookupState>
  /** Runs the reads later, so the summary renders first; setTimeout unless a test passes its own. */
  defer?: (run: () => void) => void
}): Activity {
  const defer = deps.defer ?? ((run) => setTimeout(run, 0))
  const store = createStore<ActivityState>({ kind: 'idle' })
  /** The Snapshot being read, as address and time; a new one restarts the reads. */
  let snapshot: string | null = null
  let signatures: Signature[] = []
  let transactions: Transaction[] = []
  let more: Extract<ActivityState, { kind: 'ready' }>['more'] = 'none'
  let loaded: Loaded | null = null

  function tell() {
    if (!loaded) return
    const context = { wallet: loaded.address, tokens: loaded.tokens, accounts: loaded.accounts }
    store.set({
      kind: 'ready',
      entries: transactions.map((tx) => describeActivity(tx, context)),
      more,
    })
  }

  async function read(key: string, address: string) {
    try {
      const latest = await deps.reader.readSignatures(address)
      if (key !== snapshot) return
      const shown = await deps.reader.readTransactions(
        latest.slice(0, SHOWN_FIRST).map((s) => s.signature),
      )
      if (key !== snapshot) return
      signatures = latest
      transactions = shown
      more = latest.length > SHOWN_FIRST ? 'available' : 'none'
      tell()
    } catch {
      if (key === snapshot) store.set({ kind: 'failed' })
    }
  }

  function follow(state: LookupState) {
    if (state.kind !== 'loaded') {
      snapshot = null
      loaded = null
      if (store.getState().kind !== 'idle') store.set({ kind: 'idle' })
      return
    }
    loaded = state
    const key = `${state.address}@${state.checkedAt}`
    if (state.refreshing || key === snapshot) {
      // Token info landed, or a Refresh is reading: tell the same transactions again.
      if (store.getState().kind === 'ready') tell()
      return
    }
    const first = snapshot === null || !snapshot.startsWith(`${state.address}@`)
    snapshot = key
    // A Refresh keeps the last Activity on screen while it reads.
    if (first || store.getState().kind !== 'ready') store.set({ kind: 'loading' })
    defer(() => void read(key, state.address))
  }

  follow(deps.lookup.getState())
  deps.lookup.subscribe(() => follow(deps.lookup.getState()))

  return {
    getState: store.getState,
    subscribe: store.subscribe,
    async showMore() {
      const key = snapshot
      if (store.getState().kind !== 'ready' || (more !== 'available' && more !== 'failed')) return
      more = 'loading'
      tell()
      try {
        const rest = await deps.reader.readTransactions(
          signatures.slice(SHOWN_FIRST).map((s) => s.signature),
        )
        if (key !== snapshot) return
        transactions = [...transactions, ...rest]
        more = 'none'
      } catch {
        if (key !== snapshot) return
        more = 'failed'
      }
      tell()
    },
  }
}
