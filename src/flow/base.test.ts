import { describe, expect, it } from 'vitest'
import { createBasePanel, type BasePort } from './base.ts'
import type { ConnectionState } from './connection.ts'
import { createStore } from './store.ts'

const SOLANA = '7Fq3dGMdXn4LZfh1WnNwmrSQaNt6Fb3JYm1CQKxNpVrB'
const EVM = '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed'
const BALANCES = { eth: 1_500_000_000_000_000_000n, usdc: 1_234_560_000n }

const settle = () => new Promise((done) => setTimeout(done, 0))

/** A Base reader the test answers by hand, logging what the flow asked of it. */
function fakeReader(
  options: {
    available?: boolean
    shared?: string | null
    ask?: 'approve' | 'reject'
    balances?: 'ok' | 'fail'
  } = {},
) {
  const calls: string[] = []
  const reader: BasePort = {
    available: () => options.available ?? true,
    async sharedAddress() {
      calls.push('sharedAddress')
      return options.shared ?? null
    },
    async askAddress() {
      calls.push('askAddress')
      if (options.ask === 'reject')
        throw Object.assign(new Error('said no'), { reason: 'rejected' })
      return EVM
    },
    async balances(address) {
      calls.push(`balances ${address}`)
      if (options.balances === 'fail') throw new Error('Base did not answer')
      return BALANCES
    },
  }
  return { reader, calls }
}

function setup(reader: BasePort, options: { phantom?: boolean } = {}) {
  const connection = createStore<ConnectionState>({ wallets: [], status: { kind: 'idle' } })
  const base = createBasePanel({
    reader,
    connection,
    connectedIsPhantom: () => options.phantom ?? true,
  })
  const connect = () =>
    connection.set({ wallets: [], status: { kind: 'connected', address: SOLANA } })
  const disconnect = () => connection.set({ wallets: [], status: { kind: 'idle' } })
  return { base, connect, disconnect }
}

describe('Base panel', () => {
  it('stays hidden and reads nothing until a wallet is connected', async () => {
    const { reader, calls } = fakeReader({ shared: EVM })
    const { base } = setup(reader)
    await settle()
    expect(base.getState()).toEqual({ kind: 'hidden' })
    expect(calls).toEqual([])
  })

  it('reads ETH and USDC for the address Phantom already shares, without a prompt', async () => {
    const { reader, calls } = fakeReader({ shared: EVM })
    const { base, connect } = setup(reader)
    connect()
    expect(base.getState()).toEqual({ kind: 'loading' })
    await settle()
    expect(base.getState()).toEqual({ kind: 'loaded', address: EVM, balances: BALANCES })
    expect(calls).toEqual(['sharedAddress', `balances ${EVM}`])
  })

  it('offers the button when Phantom shares no address yet, and asks only when pressed', async () => {
    const { reader, calls } = fakeReader({ shared: null })
    const { base, connect } = setup(reader)
    connect()
    await settle()
    expect(base.getState()).toEqual({ kind: 'ask' })
    expect(calls).toEqual(['sharedAddress'])

    const asked = base.ask()
    expect(base.getState()).toEqual({ kind: 'asking' })
    await asked
    expect(base.getState()).toEqual({ kind: 'loaded', address: EVM, balances: BALANCES })
    expect(calls).toEqual(['sharedAddress', 'askAddress', `balances ${EVM}`])
  })

  it('says so when the person tells Phantom no, and keeps the button', async () => {
    const { reader } = fakeReader({ shared: null, ask: 'reject' })
    const { base, connect } = setup(reader)
    connect()
    await settle()
    await base.ask()
    expect(base.getState()).toEqual({ kind: 'ask', said: 'no' })
  })

  it('says Base did not answer, and reads again on Try again', async () => {
    const answers = { balances: 'fail' as 'ok' | 'fail', shared: EVM }
    const { reader, calls } = fakeReader(answers)
    const { base, connect } = setup(reader)
    connect()
    await settle()
    expect(base.getState()).toEqual({ kind: 'failed', address: EVM })

    answers.balances = 'ok'
    await base.retry()
    expect(base.getState()).toEqual({ kind: 'loaded', address: EVM, balances: BALANCES })
    expect(calls.filter((call) => call.startsWith('balances'))).toHaveLength(2)
  })

  it('stays hidden for a wallet that is not Phantom', async () => {
    const { reader, calls } = fakeReader({ shared: EVM })
    const { base, connect } = setup(reader, { phantom: false })
    connect()
    await settle()
    expect(base.getState()).toEqual({ kind: 'hidden' })
    expect(calls).toEqual([])
  })

  it("stays hidden when Phantom's EVM side is missing", async () => {
    const { reader, calls } = fakeReader({ available: false })
    const { base, connect } = setup(reader)
    connect()
    await settle()
    expect(base.getState()).toEqual({ kind: 'hidden' })
    expect(calls).toEqual([])
  })

  it('hides again on disconnect, dropping a read still on its way', async () => {
    const { reader } = fakeReader({ shared: EVM })
    const { base, connect, disconnect } = setup(reader)
    connect()
    disconnect()
    await settle()
    expect(base.getState()).toEqual({ kind: 'hidden' })
  })
})
