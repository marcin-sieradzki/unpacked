// The Demo wallet behind the Wallet port (ADRs 0009, 0011): always connected, with no prompt, to the
// Demo wallet's address. Nothing it does leaves the browser.
import { DEMO_WALLET } from './demo-snapshot.ts'
import { WalletError, type WalletPort } from './wallet-port.ts'

export function createDemoWalletPort(): WalletPort {
  return {
    wallets: () => [],
    onWalletsChange: () => () => {},
    connect: async () => DEMO_WALLET,
    reconnect: async () => DEMO_WALLET,
    disconnect: async () => {},
    onAccountChange: () => () => {},
    // The Demo wallet prompt and the Demo chain's Revoke come with the Revoke ticket (ADR 0009).
    signAndSendTransaction: async () => {
      throw new WalletError('failed')
    },
  }
}
