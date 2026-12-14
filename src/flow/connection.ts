// The connection: which browser wallet is connected, and how that meets the lookup (ADR 0011).
// Connecting never takes a Looked-up wallet off the screen; it offers "Show my wallet" instead.
import type { Lookup, LookupState } from './lookup.ts'
import { createStore, type Store } from './store.ts'

/** A wallet the person can pick in the connect dialog. Its name is its id. */
export type WalletChoice = { name: string; icon: string }

/**
 * What the connection needs from the Wallet port (ADR 0011); the Wallet Standard adapter and the
 * Demo wallet provide it. A failed connect throws an error whose `reason` is 'rejected' when the
 * person said no in the wallet.
 */
export type ConnectionPort = {
  wallets(): readonly WalletChoice[]
  onWalletsChange(listener: () => void): () => void
  connect(name: string): Promise<string>
  reconnect(): Promise<string | null>
  disconnect(): Promise<void>
  onAccountChange(listener: (address: string | null) => void): () => void
}

export type ConnectionStatus =
  | { kind: 'idle' }
  | { kind: 'connecting'; wallet: string }
  | { kind: 'connected'; address: string }
  | { kind: 'rejected'; wallet: string }
  | { kind: 'failed'; wallet: string }

export type ConnectionState = {
  /** The wallets the connect dialog lists, Phantom first. */
  wallets: readonly WalletChoice[]
  status: ConnectionStatus
}

export type Connection = Store<ConnectionState> & {
  /** Reconnects silently, only if a wallet was connected in this browser before. */
  start(): Promise<void>
  /** Connects the named wallet, asking for its address only. */
  connect(name: string): Promise<void>
  /** Disconnects and forgets the wallet; whatever is on screen stays. */
  disconnect(): Promise<void>
  /** Shows the Connected wallet in place of a Looked-up wallet. */
  showMine(): Promise<void>
  /** Clears a "said no" or "failed" message once the dialog closes. */
  dismiss(): void
}

const shownAddress = (state: LookupState) => ('address' in state ? state.address : null)

/** Whether the Wallet on screen is the Connected wallet or a Looked-up wallet, if one is shown. */
export function onScreen(
  lookup: LookupState,
  connection: ConnectionState,
): 'connected' | 'looked-up' | null {
  const shown = shownAddress(lookup)
  if (!shown) return null
  const { status } = connection
  return status.kind === 'connected' && status.address === shown ? 'connected' : 'looked-up'
}

export function createConnection(deps: {
  port: ConnectionPort
  lookup: Pick<Lookup, 'getState' | 'lookUp'>
}): Connection {
  const { port, lookup } = deps
  const store = createStore<ConnectionState>({ wallets: port.wallets(), status: { kind: 'idle' } })
  const setStatus = (status: ConnectionStatus) => store.set({ ...store.getState(), status })
  const connectedAddress = () => {
    const { status } = store.getState()
    return status.kind === 'connected' ? status.address : null
  }

  port.onWalletsChange(() => store.set({ ...store.getState(), wallets: port.wallets() }))

  port.onAccountChange((address) => {
    const previous = connectedAddress()
    if (previous === null) return
    setStatus(address ? { kind: 'connected', address } : { kind: 'idle' })
    // The person switched account in the wallet app: follow it if their own Wallet was on screen.
    if (address && shownAddress(lookup.getState()) === previous) void lookup.lookUp(address)
  })

  function connected(address: string) {
    setStatus({ kind: 'connected', address })
    if (shownAddress(lookup.getState()) === null) void lookup.lookUp(address)
  }

  return {
    getState: store.getState,
    subscribe: store.subscribe,
    async start() {
      const address = await port.reconnect()
      if (address && store.getState().status.kind === 'idle') connected(address)
    },
    async connect(name) {
      setStatus({ kind: 'connecting', wallet: name })
      try {
        connected(await port.connect(name))
      } catch (error) {
        const rejected = (error as { reason?: unknown } | null)?.reason === 'rejected'
        setStatus({ kind: rejected ? 'rejected' : 'failed', wallet: name })
      }
    },
    async disconnect() {
      setStatus({ kind: 'idle' })
      await port.disconnect()
    },
    async showMine() {
      const address = connectedAddress()
      if (address) await lookup.lookUp(address)
    },
    dismiss() {
      const { kind } = store.getState().status
      if (kind === 'rejected' || kind === 'failed') setStatus({ kind: 'idle' })
    },
  }
}
