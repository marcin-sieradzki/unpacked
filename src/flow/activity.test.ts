// The Activity flow, at the lookup flow's seam (docs/testing-seams.md, 8): a fake lookup store and
// a fake reader in, Activity states and the reads actually made out. Reads are bounded (ADR 0015).
import { describe, expect, it } from 'vitest'
import type { Signature, Transaction } from '../model/activity.ts'
import { createActivity, type ActivityReads } from './activity.ts'
import type { LookupState } from './lookup.ts'
import { createStore } from './store.ts'

const ME = '7Fq3dGMdXn4LZfh1WnNwmrSQaNt6Fb3JYm1CQKxNpVrB'
const FRIEND = '9zgzjTUk44cV7jRERwAFA4xpjFEt1oP8hwDnq1hYo2dF'

const signatures: Signature[] = Array.from({ length: 10 }, (_, n) => ({
  signature: `sig${n}`,
  at: 1_797_255_720 - n * 3_600,
  failed: false,
}))

/** Each transaction: the Wallet sent n + 1 SOL to a friend. */
const sentSol = (signature: string): Transaction => {
  const n = BigInt(Number(signature.slice(3)) + 1)
  return {
    signature,
    at: 1_797_255_720,
    failed: false,
    fee: 5_000n,
    accounts: [ME, FRIEND],
    preBalances: [100_000_000_000n, 0n],
    postBalances: [100_000_000_000n - n * 1_000_000_000n - 5_000n, n * 1_000_000_000n],
    preTokenBalances: [],
    postTokenBalances: [],
    instructions: [],
  }
}

function fakeReader({ failing = false } = {}) {
  const reads: string[][] = []
  const reader: ActivityReads = {
    async readSignatures(address) {
      reads.push([`signatures of ${address}`])
      if (failing) throw new Error('busy')
      return signatures
    },
    async readTransactions(list) {
      reads.push(list)
      return list.map(sentSol)
    },
  }
  return { reader, reads }
}

const loaded = (checkedAt: number, refreshing = false): LookupState =>
  ({
    kind: 'loaded',
    address: ME,
    wallet: {} as never,
    accounts: [],
    tokens: new Map(),
    checkedAt,
    refreshing,
    approvals: new Map(),
  }) as LookupState

/** Runs deferred work at once, so tests need not wait. */
const now = (run: () => void) => run()
const settle = () => new Promise((done) => setTimeout(done, 0))

describe('Activity flow', () => {
  it('waits for a loaded Wallet, then reads 10 signatures and only the 3 shown transactions', async () => {
    const lookup = createStore<LookupState>({ kind: 'loading', address: ME })
    const { reader, reads } = fakeReader()
    const activity = createActivity({ reader, lookup, defer: now })
    expect(activity.getState()).toEqual({ kind: 'idle' })
    expect(reads).toEqual([])

    lookup.set(loaded(1))
    expect(activity.getState()).toEqual({ kind: 'loading' })
    await settle()

    expect(reads).toEqual([[`signatures of ${ME}`], ['sig0', 'sig1', 'sig2']])
    const state = activity.getState()
    expect(state.kind === 'ready' && state.entries.map((e) => e.text)).toEqual([
      'You sent 1 SOL to 9zgz…o2dF.',
      'You sent 2 SOL to 9zgz…o2dF.',
      'You sent 3 SOL to 9zgz…o2dF.',
    ])
    expect(state).toMatchObject({ more: 'available' })
  })

  it('reads the other 7 only on Show more', async () => {
    const lookup = createStore<LookupState>(loaded(1))
    const { reader, reads } = fakeReader()
    const activity = createActivity({ reader, lookup, defer: now })
    await settle()

    await activity.showMore()
    expect(reads.slice(2)).toEqual([['sig3', 'sig4', 'sig5', 'sig6', 'sig7', 'sig8', 'sig9']])
    const state = activity.getState()
    expect(state.kind === 'ready' && state.entries).toHaveLength(10)
    expect(state).toMatchObject({ more: 'none' })
  })

  it('reads again after a Refresh, not while it reads, and not when token info arrives', async () => {
    const lookup = createStore<LookupState>(loaded(1))
    const { reader, reads } = fakeReader()
    createActivity({ reader, lookup, defer: now })
    await settle()
    lookup.set(loaded(1, true))
    lookup.set(loaded(1))
    await settle()
    expect(reads).toHaveLength(2)

    lookup.set(loaded(2))
    await settle()
    expect(reads).toHaveLength(4)
  })

  it('says it failed when the connection is busy', async () => {
    const lookup = createStore<LookupState>(loaded(1))
    const activity = createActivity({
      reader: fakeReader({ failing: true }).reader,
      lookup,
      defer: now,
    })
    await settle()
    expect(activity.getState()).toEqual({ kind: 'failed' })
  })

  it('goes back to idle when another Wallet is being looked up', async () => {
    const lookup = createStore<LookupState>(loaded(1))
    const activity = createActivity({ reader: fakeReader().reader, lookup, defer: now })
    await settle()
    lookup.set({ kind: 'loading', address: FRIEND })
    expect(activity.getState()).toEqual({ kind: 'idle' })
  })
})
