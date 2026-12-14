// The Wallet port over Wallet Standard (ADR 0011): wallets come from `getWallets()` and are used
// through `standard:connect`, `standard:events` and `solana:signAndSendTransaction` only.
import type { SolanaSignAndSendTransactionFeature } from '@solana/wallet-standard-features'
import type { Wallets } from '@wallet-standard/app'
import type { Wallet, WalletAccount } from '@wallet-standard/base'
import type {
  StandardConnectFeature,
  StandardDisconnectFeature,
  StandardEventsFeature,
} from '@wallet-standard/features'
import { WalletError, type WalletChoice, type WalletPort } from './wallet-port.ts'

const SEND = 'solana:signAndSendTransaction'
const CHAIN = 'solana:mainnet'
const CONNECT = 'standard:connect'
const EVENTS = 'standard:events'
const DISCONNECT = 'standard:disconnect'

/** Where the last connected wallet's name is kept, so only a returning visit reconnects. */
export const WALLET_STORAGE_KEY = 'unpacked-wallet'

/** The part of localStorage the port uses; private windows may refuse it. */
export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const usable = (wallet: Wallet) => SEND in wallet.features && CONNECT in wallet.features
const phantomFirst = (a: Wallet, b: Wallet) =>
  Number(b.name === 'Phantom') - Number(a.name === 'Phantom')

/** Phantom and most wallets reject with EIP-1193's 4001; some only say so in words. */
function asWalletError(error: unknown): WalletError {
  if (error instanceof WalletError) return error
  const { code, name, message } = (error ?? {}) as {
    code?: unknown
    name?: unknown
    message?: unknown
  }
  const rejected =
    code === 4001 || /reject|denied|declined|cancel/i.test(`${String(name)} ${String(message)}`)
  return new WalletError(rejected ? 'rejected' : 'failed', { cause: error })
}

export function createWalletStandardPort(deps: {
  registry: Wallets
  storage: KeyValueStorage
}): WalletPort & {
  /** The connected wallet's name, or null: the Base panel shows only for Phantom (ADR 0013). */
  connectedName(): string | null
} {
  const { registry, storage } = deps
  const accountListeners = new Set<(address: string | null) => void>()

  let connected: { wallet: Wallet; account: WalletAccount; stopEvents: () => void } | null = null

  const remembered = () => attempt(() => storage.getItem(WALLET_STORAGE_KEY))
  const remember = (name: string | null) =>
    attempt(() =>
      name === null
        ? storage.removeItem(WALLET_STORAGE_KEY)
        : storage.setItem(WALLET_STORAGE_KEY, name),
    )

  const find = (name: string) =>
    registry.get().find((wallet) => wallet.name === name && usable(wallet))

  let choices: readonly WalletChoice[] = []
  let shown: readonly Wallet[] = []
  function wallets() {
    const now = registry.get().filter(usable).sort(phantomFirst)
    if (now.length !== shown.length || now.some((wallet, i) => wallet !== shown[i])) {
      shown = now
      choices = now.map((wallet) => ({ name: wallet.name, icon: wallet.icon }))
    }
    return choices
  }

  /** Resolves when the named wallet registers; extensions may register after the app starts. */
  function registered(name: string) {
    return new Promise<Wallet>((resolve) => {
      const off = registry.on('register', () => {
        const wallet = find(name)
        if (!wallet) return
        off()
        resolve(wallet)
      })
    })
  }

  function announce(address: string | null) {
    for (const listener of accountListeners) listener(address)
  }

  function forget() {
    connected?.stopEvents()
    connected = null
  }

  /** Calls the wallet's connect; the first account it shares is the Connected wallet. */
  async function open(wallet: Wallet, silent: boolean): Promise<string | null> {
    const { connect } = (wallet.features as StandardConnectFeature)[CONNECT]
    const { accounts } = await connect(silent ? { silent: true } : undefined)
    const account = accounts[0]
    if (!account) return null
    forget()
    const events = (wallet.features as Partial<StandardEventsFeature>)[EVENTS]
    const stopEvents =
      events?.on('change', ({ accounts: next }) => {
        if (!next || connected?.wallet !== wallet) return
        const switched = next[0]
        if (switched?.address === connected.account.address) return
        if (switched) connected = { ...connected, account: switched }
        else forget()
        announce(switched?.address ?? null)
      }) ?? (() => {})
    connected = { wallet, account, stopEvents }
    return account.address
  }

  return {
    wallets,
    connectedName: () => connected?.wallet.name ?? null,
    onWalletsChange(listener) {
      const offs = [registry.on('register', listener), registry.on('unregister', listener)]
      return () => offs.forEach((off) => off())
    },
    async connect(name) {
      const wallet = find(name)
      if (!wallet) throw new WalletError('failed')
      try {
        const address = await open(wallet, false)
        if (!address) throw new WalletError('failed')
        remember(name)
        return address
      } catch (error) {
        throw asWalletError(error)
      }
    },
    async reconnect() {
      const name = remembered()
      if (!name) return null
      const wallet = find(name) ?? (await registered(name))
      try {
        return await open(wallet, true)
      } catch {
        // A silent connect the wallet refuses is not an error the person needs to see.
        return null
      }
    },
    async disconnect() {
      const wallet = connected?.wallet
      forget()
      remember(null)
      const feature = (wallet?.features as Partial<StandardDisconnectFeature> | undefined)?.[
        DISCONNECT
      ]
      // Forgotten here either way; the wallet's own disconnect is a courtesy.
      await feature?.disconnect().catch(() => {})
    },
    onAccountChange(listener) {
      accountListeners.add(listener)
      return () => accountListeners.delete(listener)
    },
    async signAndSendTransaction(transaction) {
      if (!connected) throw new WalletError('failed')
      const { wallet, account } = connected
      const { signAndSendTransaction } = (wallet.features as SolanaSignAndSendTransactionFeature)[
        SEND
      ]
      try {
        const [output] = await signAndSendTransaction({ account, chain: CHAIN, transaction })
        if (!output) throw new WalletError('failed')
        return encodeBase58(output.signature)
      } catch (error) {
        throw asWalletError(error)
      }
    },
  }
}

function attempt<T>(action: () => T): T | null {
  try {
    return action()
  } catch {
    return null
  }
}

const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'

/** Base58, as Solana writes signatures; the adapter layer imports nothing from the model. */
function encodeBase58(bytes: Uint8Array): string {
  let n = 0n
  for (const byte of bytes) n = (n << 8n) | BigInt(byte)
  let text = ''
  while (n > 0n) {
    text = BASE58[Number(n % 58n)] + text
    n /= 58n
  }
  for (const byte of bytes) {
    if (byte !== 0) break
    text = '1' + text
  }
  return text
}
