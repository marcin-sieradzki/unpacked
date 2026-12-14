import { describe, expect, it } from 'vitest'
import { createConnection, onScreen, type ConnectionPort, type WalletChoice } from './connection.ts'
import { createLookup } from './lookup.ts'

const MINE = '7Fq3dGMdXn4LZfh1WnNwmrSQaNt6Fb3JYm1CQKxNpVrB'
const OTHER = '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin'
const SWITCHED = 'HdsvbydkSRRsk1cK8gm7tNhYMwhpXyC4Qfzi9KJBerFt'
const PHANTOM: WalletChoice = { name: 'Phantom', icon: 'data:image/svg+xml;base64,PHN2Zy8+' }

/** A Wallet port the test answers by hand. */
function fakePort(options: { remembered?: string | null; answer?: 'approve' | 'rejected' } = {}) {
  const accountListeners = new Set<(address: string | null) => void>()
  const walletListeners = new Set<() => void>()
  const calls: string[] = []
  let wallets: readonly WalletChoice[] = [PHANTOM]
  const port: ConnectionPort = {
    wallets: () => wallets,
    onWalletsChange(listener) {
      walletListeners.add(listener)
      return () => walletListeners.delete(listener)
    },
    async connect(name) {
      calls.push(`connect ${name}`)
      if (options.answer === 'rejected')
        throw Object.assign(new Error('said no'), { reason: 'rejected' })
      return MINE
    },
    async reconnect() {
      calls.push('reconnect')
      return options.remembered ?? null
    },
    async disconnect() {
      calls.push('disconnect')
    },
    onAccountChange(listener) {
      accountListeners.add(listener)
      return () => accountListeners.delete(listener)
    },
  }
  return {
    port,
    calls,
    switchTo(address: string | null) {
      for (const listener of accountListeners) listener(address)
    },
    install(next: readonly WalletChoice[]) {
      wallets = next
      for (const listener of walletListeners) listener()
    },
  }
}

function setup(options: Parameters<typeof fakePort>[0] & { hash?: string } = {}) {
  const wallet = fakePort(options)
  const location = { hash: options.hash ?? '' }
  const lookup = createLookup({
    reader: {
      classify: async () => ({ kind: 'wallet', lamports: 1n }),
      readTokenAccounts: async () => [],
      readStaking: async () => ({ epoch: 1n, accounts: [] }),
    },
    tokens: { read: async () => ({ failed: false }) },
    hash: { read: () => location.hash, write: (value) => (location.hash = value) },
  })
  const connection = createConnection({ port: wallet.port, lookup })
  const shown = () => {
    const state = lookup.getState()
    return 'address' in state ? state.address : null
  }
  return { wallet, lookup, connection, shown, location }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('Connection flow', () => {
  it('starts disconnected, listing the wallets, and never connects without a wallet remembered', async () => {
    const { connection, wallet } = setup()
    await connection.start()
    expect(connection.getState()).toEqual({ wallets: [PHANTOM], status: { kind: 'idle' } })
    expect(wallet.calls).toEqual(['reconnect'])
  })

  it('updates the list when a wallet installs itself late', () => {
    const { connection, wallet } = setup()
    wallet.install([])
    expect(connection.getState().wallets).toEqual([])
  })

  it('connects from the start screen and shows the Connected wallet', async () => {
    const { connection, shown, location, lookup } = setup()
    const states: string[] = []
    connection.subscribe(() => states.push(connection.getState().status.kind))
    await connection.connect('Phantom')
    await settle()
    expect(states).toEqual(['connecting', 'connected'])
    expect(connection.getState().status).toEqual({ kind: 'connected', address: MINE })
    expect(shown()).toBe(MINE)
    expect(location.hash).toBe(`a=${MINE}`)
    expect(onScreen(lookup.getState(), connection.getState())).toBe('connected')
  })

  it('says so when the person says no in the wallet', async () => {
    const { connection, shown } = setup({ answer: 'rejected' })
    await connection.connect('Phantom')
    expect(connection.getState().status).toEqual({ kind: 'rejected', wallet: 'Phantom' })
    expect(shown()).toBeNull()
    connection.dismiss()
    expect(connection.getState().status).toEqual({ kind: 'idle' })
  })

  it('reconnects silently a wallet remembered in this browser', async () => {
    const { connection, shown } = setup({ remembered: MINE })
    await connection.start()
    await settle()
    expect(connection.getState().status).toEqual({ kind: 'connected', address: MINE })
    expect(shown()).toBe(MINE)
  })

  it('keeps a Looked-up wallet on screen when connecting, and offers Show my wallet', async () => {
    const { connection, lookup, shown } = setup()
    await lookup.lookUp(OTHER)
    await connection.connect('Phantom')
    await settle()
    expect(shown()).toBe(OTHER)
    expect(onScreen(lookup.getState(), connection.getState())).toBe('looked-up')

    await connection.showMine()
    expect(shown()).toBe(MINE)
    expect(onScreen(lookup.getState(), connection.getState())).toBe('connected')
  })

  it('re-reads after an account change when the Connected wallet is on screen', async () => {
    const { connection, wallet, shown } = setup()
    await connection.connect('Phantom')
    await settle()
    wallet.switchTo(SWITCHED)
    await settle()
    expect(connection.getState().status).toEqual({ kind: 'connected', address: SWITCHED })
    expect(shown()).toBe(SWITCHED)
  })

  it('leaves a Looked-up wallet alone after an account change', async () => {
    const { connection, wallet, lookup, shown } = setup()
    await lookup.lookUp(OTHER)
    await connection.connect('Phantom')
    wallet.switchTo(SWITCHED)
    await settle()
    expect(connection.getState().status).toEqual({ kind: 'connected', address: SWITCHED })
    expect(shown()).toBe(OTHER)
  })

  it('disconnects, keeping the wallet on screen as a Looked-up wallet', async () => {
    const { connection, wallet, lookup, shown } = setup()
    await connection.connect('Phantom')
    await settle()
    await connection.disconnect()
    expect(wallet.calls.at(-1)).toBe('disconnect')
    expect(connection.getState().status).toEqual({ kind: 'idle' })
    expect(shown()).toBe(MINE)
    expect(onScreen(lookup.getState(), connection.getState())).toBe('looked-up')
  })

  it('goes back to disconnected when the wallet app locks', async () => {
    const { connection, wallet } = setup()
    await connection.connect('Phantom')
    wallet.switchTo(null)
    expect(connection.getState().status).toEqual({ kind: 'idle' })
  })
})
