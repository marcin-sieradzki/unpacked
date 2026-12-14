import type { Wallet, WalletAccount } from '@wallet-standard/base'
import type { Wallets } from '@wallet-standard/app'
import { describe, expect, it } from 'vitest'
import { WalletError } from './wallet-port.ts'
import { createWalletStandardPort } from './wallet-standard.ts'

const MINE = '7Fq3dGMdXn4LZfh1WnNwmrSQaNt6Fb3JYm1CQKxNpVrB'
const OTHER = '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin'
const ICON = 'data:image/svg+xml;base64,PHN2Zy8+' as const

const account = (address: string): WalletAccount => ({
  address,
  publicKey: new Uint8Array(32),
  chains: ['solana:mainnet'],
  features: ['solana:signAndSendTransaction'],
})

/** A Wallet Standard wallet the test drives: it approves, rejects, trusts and switches account. */
function fakeWallet(name: string, options: { canSend?: boolean; trusted?: boolean } = {}) {
  const listeners = new Set<(properties: { accounts?: readonly WalletAccount[] }) => void>()
  const calls: string[] = []
  const control = {
    answer: 'approve' as 'approve' | 'reject',
    trusted: options.trusted ?? false,
    address: MINE,
    signature: new Uint8Array(64).fill(1) as Uint8Array,
    sent: [] as Uint8Array[],
  }
  let accounts: readonly WalletAccount[] = []
  const features: Record<string, unknown> = {
    'standard:connect': {
      version: '1.0.0',
      connect: async (input?: { silent?: boolean }) => {
        calls.push(input?.silent ? 'connect silent' : 'connect')
        if (input?.silent && !control.trusted) return { accounts: [] }
        if (!input?.silent && control.answer === 'reject')
          throw Object.assign(new Error('User rejected the request.'), { code: 4001 })
        accounts = [account(control.address)]
        control.trusted = true
        return { accounts }
      },
    },
    'standard:disconnect': {
      version: '1.0.0',
      disconnect: async () => {
        calls.push('disconnect')
        accounts = []
      },
    },
    'standard:events': {
      version: '1.0.0',
      on: (_event: 'change', listener: (p: { accounts?: readonly WalletAccount[] }) => void) => {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
    },
  }
  if (options.canSend ?? true)
    features['solana:signAndSendTransaction'] = {
      version: '1.0.0',
      supportedTransactionVersions: ['legacy', 0],
      signAndSendTransaction: async (
        ...inputs: { account: WalletAccount; transaction: Uint8Array; chain: string }[]
      ) => {
        calls.push(`send ${inputs[0]!.chain} from ${inputs[0]!.account.address}`)
        if (control.answer === 'reject')
          throw Object.assign(new Error('User rejected the request.'), { code: 4001 })
        control.sent.push(...inputs.map((input) => input.transaction))
        return inputs.map(() => ({ signature: control.signature }))
      },
    }
  const wallet: Wallet = {
    version: '1.0.0',
    name,
    icon: ICON,
    chains: ['solana:mainnet'],
    features,
    get accounts() {
      return accounts
    },
  }
  return {
    wallet,
    calls,
    control,
    /** The person switches account (or locks the wallet, with null) in the wallet app. */
    switchTo(address: string | null) {
      accounts = address ? [account(address)] : []
      for (const listener of listeners) listener({ accounts })
    },
  }
}

/** The page's wallet registry, as `getWallets()` returns it. */
function fakeRegistry(...initial: Wallet[]): Wallets {
  const wallets = [...initial]
  const listeners = {
    register: new Set<(...w: Wallet[]) => void>(),
    unregister: new Set<(...w: Wallet[]) => void>(),
  }
  return {
    get: () => wallets,
    on(event, listener) {
      listeners[event].add(listener)
      return () => listeners[event].delete(listener)
    },
    register(...added) {
      wallets.push(...added)
      for (const listener of listeners.register) listener(...added)
      return () => {
        for (const wallet of added) wallets.splice(wallets.indexOf(wallet), 1)
        for (const listener of listeners.unregister) listener(...added)
      }
    },
  }
}

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial))
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  }
}

describe('Wallet port over Wallet Standard', () => {
  it('lists every wallet that can sign and send, Phantom first, as they register', () => {
    const backpack = fakeWallet('Backpack')
    const registry = fakeRegistry(
      backpack.wallet,
      fakeWallet('Ethereum only', { canSend: false }).wallet,
    )
    const port = createWalletStandardPort({ registry, storage: memoryStorage() })
    let changes = 0
    port.onWalletsChange(() => (changes += 1))
    expect(port.wallets()).toEqual([{ name: 'Backpack', icon: ICON }])

    registry.register(fakeWallet('Phantom').wallet)
    expect(changes).toBe(1)
    expect(port.wallets().map((w) => w.name)).toEqual(['Phantom', 'Backpack'])
  })

  it('connects with a prompt, gets the address and remembers the wallet in this browser', async () => {
    const phantom = fakeWallet('Phantom')
    const storage = memoryStorage()
    const port = createWalletStandardPort({ registry: fakeRegistry(phantom.wallet), storage })
    await expect(port.connect('Phantom')).resolves.toBe(MINE)
    expect(phantom.calls).toEqual(['connect'])
    expect([...storage.values.values()]).toEqual(['Phantom'])
  })

  it('reports a rejection in the wallet and remembers nothing', async () => {
    const phantom = fakeWallet('Phantom')
    phantom.control.answer = 'reject'
    const storage = memoryStorage()
    const port = createWalletStandardPort({ registry: fakeRegistry(phantom.wallet), storage })
    const error = await port.connect('Phantom').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(WalletError)
    expect((error as WalletError).reason).toBe('rejected')
    expect(storage.values.size).toBe(0)
  })

  it('reports a wallet that went away as failed', async () => {
    const port = createWalletStandardPort({ registry: fakeRegistry(), storage: memoryStorage() })
    await expect(port.connect('Phantom')).rejects.toMatchObject({ reason: 'failed' })
  })

  it('never prompts on load when no wallet was connected in this browser', async () => {
    const phantom = fakeWallet('Phantom', { trusted: true })
    const port = createWalletStandardPort({
      registry: fakeRegistry(phantom.wallet),
      storage: memoryStorage(),
    })
    await expect(port.reconnect()).resolves.toBeNull()
    expect(phantom.calls).toEqual([])
  })

  it('reconnects silently a wallet connected here before, once it registers', async () => {
    const phantom = fakeWallet('Phantom', { trusted: true })
    const registry = fakeRegistry()
    const port = createWalletStandardPort({
      registry,
      storage: memoryStorage({ 'unpacked-wallet': 'Phantom' }),
    })
    const reconnected = port.reconnect()
    registry.register(phantom.wallet)
    await expect(reconnected).resolves.toBe(MINE)
    expect(phantom.calls).toEqual(['connect silent'])
  })

  it('stays disconnected, without a prompt, when the wallet no longer trusts this site', async () => {
    const phantom = fakeWallet('Phantom', { trusted: false })
    const port = createWalletStandardPort({
      registry: fakeRegistry(phantom.wallet),
      storage: memoryStorage({ 'unpacked-wallet': 'Phantom' }),
    })
    await expect(port.reconnect()).resolves.toBeNull()
    expect(phantom.calls).toEqual(['connect silent'])
  })

  it('follows an account change in the wallet app', async () => {
    const phantom = fakeWallet('Phantom')
    const port = createWalletStandardPort({
      registry: fakeRegistry(phantom.wallet),
      storage: memoryStorage(),
    })
    const seen: (string | null)[] = []
    port.onAccountChange((address) => seen.push(address))
    await port.connect('Phantom')
    phantom.switchTo(MINE)
    phantom.switchTo(OTHER)
    phantom.switchTo(null)
    expect(seen).toEqual([OTHER, null])
  })

  it('disconnects, forgets the wallet and stops following it', async () => {
    const phantom = fakeWallet('Phantom')
    const storage = memoryStorage()
    const port = createWalletStandardPort({ registry: fakeRegistry(phantom.wallet), storage })
    const seen: (string | null)[] = []
    port.onAccountChange((address) => seen.push(address))
    await port.connect('Phantom')
    await port.disconnect()
    phantom.switchTo(OTHER)
    expect(phantom.calls).toEqual(['connect', 'disconnect'])
    expect(storage.values.size).toBe(0)
    expect(seen).toEqual([])
    await expect(port.reconnect()).resolves.toBeNull()
  })

  it('has the connected wallet sign and send transaction bytes, and gives the base58 signature', async () => {
    // A real mainnet signature from Solana's docs, so the encoding is checked against the chain's own.
    const SIGNATURE =
      '5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW'
    const phantom = fakeWallet('Phantom')
    // The same 64 bytes in hex, decoded outside this repo.
    phantom.control.signature = Uint8Array.from(
      'e069ef2fbe487298f22ffecbed57a45de555160d7152f1f9c3269cde05e428fcaa5e622f727c45cbd5446af507ae6394cab8e3a4e0787289698822583b479c0f'.match(
        /../g,
      )!,
      (hex) => parseInt(hex, 16),
    )
    const port = createWalletStandardPort({
      registry: fakeRegistry(phantom.wallet),
      storage: memoryStorage(),
    })
    await port.connect('Phantom')
    phantom.switchTo(OTHER)
    const transaction = Uint8Array.from([1, 2, 3])
    await expect(port.signAndSendTransaction(transaction)).resolves.toBe(SIGNATURE)
    expect(phantom.control.sent).toEqual([transaction])
    expect(phantom.calls.at(-1)).toBe(`send solana:mainnet from ${OTHER}`)
  })

  it('reports a signature rejected in the wallet, and a send with no wallet connected', async () => {
    const phantom = fakeWallet('Phantom')
    const port = createWalletStandardPort({
      registry: fakeRegistry(phantom.wallet),
      storage: memoryStorage(),
    })
    await expect(port.signAndSendTransaction(new Uint8Array(1))).rejects.toMatchObject({
      reason: 'failed',
    })
    await port.connect('Phantom')
    phantom.control.answer = 'reject'
    await expect(port.signAndSendTransaction(new Uint8Array(1))).rejects.toMatchObject({
      reason: 'rejected',
    })
  })

  it('names the connected wallet, so the Base panel shows only for Phantom', async () => {
    const registry = fakeRegistry(fakeWallet('Backpack').wallet, fakeWallet('Phantom').wallet)
    const port = createWalletStandardPort({ registry, storage: memoryStorage() })
    expect(port.connectedName()).toBeNull()
    await port.connect('Phantom')
    expect(port.connectedName()).toBe('Phantom')
    await port.disconnect()
    expect(port.connectedName()).toBeNull()
  })
})
