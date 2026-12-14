// The Demo wallet behind the Wallet port (ADRs 0009, 0011): always connected, with no prompt, to the
// Demo wallet's address. Asked to sign, it opens its own small prompt (Approve or Reject) and hands
// an approved Revoke to the Demo chain. Nothing it does leaves the browser.
import type { DemoChain } from './demo-chain.ts'
import { DEMO_WALLET } from './demo-snapshot.ts'
import { TOKEN_2022_PROGRAM, TOKEN_PROGRAM } from './solana-reader.ts'
import { WalletError, type WalletPort } from './wallet-port.ts'

const REVOKE = 5

/** The Token accounts a transaction's Revokes take a Permission from. */
async function revokedAccounts(transaction: Uint8Array): Promise<string[]> {
  const { VersionedTransaction } = await import('@solana/web3.js')
  const { message } = VersionedTransaction.deserialize(transaction)
  const keys = message.staticAccountKeys.map((key) => key.toBase58())
  return message.compiledInstructions
    .filter((instruction) => {
      const program = keys[instruction.programIdIndex]
      return (
        (program === TOKEN_PROGRAM || program === TOKEN_2022_PROGRAM) &&
        instruction.data.length === 1 &&
        instruction.data[0] === REVOKE
      )
    })
    .map((instruction) => keys[instruction.accountKeyIndexes[0]!]!)
}

export function createDemoWalletPort(deps: {
  chain: Pick<DemoChain, 'submit'>
  /** Opens the Demo wallet prompt for this many Revokes; true once approved. */
  ask(count: number): Promise<boolean>
}): WalletPort {
  return {
    wallets: () => [],
    onWalletsChange: () => () => {},
    connect: async () => DEMO_WALLET,
    reconnect: async () => DEMO_WALLET,
    disconnect: async () => {},
    onAccountChange: () => () => {},
    async signAndSendTransaction(transaction) {
      let accounts: string[]
      try {
        accounts = await revokedAccounts(transaction)
      } catch (cause) {
        throw new WalletError('failed', { cause })
      }
      // The Demo wallet signs Revokes only, as that is all Unpacked ever asks of it.
      if (accounts.length === 0) throw new WalletError('failed')
      if (!(await deps.ask(accounts.length))) throw new WalletError('rejected')
      return deps.chain.submit(accounts)
    },
  }
}
