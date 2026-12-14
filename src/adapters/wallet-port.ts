// The Wallet port (ADR 0011): what the Flow needs from a browser wallet, whichever one it is. The
// Wallet Standard adapter implements it for Phantom and the other installed wallets; the Demo
// wallet implements it too (ADR 0009).

/** A wallet the person can pick in the connect dialog. Its name is its id. */
export type WalletChoice = { name: string; icon: string }

/** Why a wallet call didn't happen: the person said no in the wallet, or it failed. */
export class WalletError extends Error {
  constructor(
    readonly reason: 'rejected' | 'failed',
    options?: { cause?: unknown },
  ) {
    super(reason === 'rejected' ? 'The wallet was told no' : 'The wallet call failed', options)
    this.name = 'WalletError'
  }
}

export type WalletPort = {
  /** The wallets that can sign and send a transaction, Phantom first. */
  wallets(): readonly WalletChoice[]
  /** Calls back when a wallet appears or goes away. Returns the unsubscribe. */
  onWalletsChange(listener: () => void): () => void
  /** Asks the named wallet for its address only, and remembers it in this browser. Throws a WalletError. */
  connect(name: string): Promise<string>
  /**
   * Reconnects without a prompt, only if a wallet was connected in this browser before; waits for
   * that wallet to appear. The address, or null when there is nothing to reconnect.
   */
  reconnect(): Promise<string | null>
  /** Disconnects and forgets the wallet in this browser. */
  disconnect(): Promise<void>
  /** Calls back with the new address when the person switches account in the wallet, or null. */
  onAccountChange(listener: (address: string | null) => void): () => void
  /**
   * Asks the connected wallet to sign and send one serialized transaction (the wire bytes, as
   * web3.js `serialize()` gives them). The base58 signature. Throws a WalletError.
   */
  signAndSendTransaction(transaction: Uint8Array): Promise<string>
}
