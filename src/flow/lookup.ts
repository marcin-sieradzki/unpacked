// The lookup: from what the person typed (or the hash, ADR 0010) to a loaded Wallet.
import { isSolanaAddress } from '../model/address.ts'
import { isGuideMint } from '../model/token-guide.ts'
import {
  mintsToRead,
  unpackWallet,
  type PriceStatus,
  type TokenAccount,
  type TokenInfo,
  type WalletPicture,
} from '../model/wallet.ts'
import { createStore, type Store } from './store.ts'

export type { Holding, Logo, Steadiness, WalletPicture } from '../model/wallet.ts'
export type { TokenAccount, TokenInfo }

/** What the lookup needs from the Solana reader. */
export type LookupReads = {
  readSol(address: string): Promise<bigint>
  readTokenAccounts(owner: string): Promise<TokenAccount[]>
}

/** What the lookup needs from Jupiter tokens (ADR 0016). */
export type TokenReads = {
  read(
    mints: string[],
    options: { isFirst: (mint: string) => boolean; onChunk: (infos: TokenInfo[]) => void },
  ): Promise<{ failed: boolean }>
}

/** The URL hash without its `#`, so the address never reaches a server (ADR 0010). */
export type HashPort = {
  read(): string
  write(value: string): void
}

export type LookupState =
  | { kind: 'start' }
  | { kind: 'invalid'; input: string }
  | { kind: 'loading'; address: string }
  | { kind: 'loaded'; address: string; wallet: WalletPicture }
  | { kind: 'failed'; address: string }

export type Lookup = Store<LookupState> & {
  /** Looks up what the person typed; odd input never reaches the network. */
  lookUp(input: string): Promise<void>
  /** Loads the Wallet named in the hash, if any. */
  start(): Promise<void>
}

export function createLookup(deps: {
  reader: LookupReads
  tokens: TokenReads
  hash: HashPort
}): Lookup {
  const store = createStore<LookupState>({ kind: 'start' })
  let latest = 0

  async function load(address: string) {
    const ticket = ++latest
    store.set({ kind: 'loading', address })
    let lamports: bigint
    let accounts: TokenAccount[]
    try {
      ;[lamports, accounts] = await Promise.all([
        deps.reader.readSol(address),
        deps.reader.readTokenAccounts(address),
      ])
    } catch {
      if (ticket === latest) store.set({ kind: 'failed', address })
      return
    }
    if (ticket !== latest) return

    // Holdings show at once and fill in as each chunk of token info lands (ADR 0016).
    const tokens = new Map<string, TokenInfo>()
    const show = (prices: PriceStatus) => {
      if (ticket !== latest) return
      const wallet = unpackWallet({ lamports, accounts, tokens, prices })
      store.set({ kind: 'loaded', address, wallet })
    }
    show('checking')
    const { failed } = await deps.tokens.read(mintsToRead(accounts), {
      isFirst: isGuideMint,
      onChunk(infos) {
        for (const info of infos) tokens.set(info.mint, info)
        show('checking')
      },
    })
    show(failed ? 'unavailable' : 'ready')
  }

  return {
    getState: store.getState,
    subscribe: store.subscribe,
    async lookUp(input) {
      const address = input.trim()
      if (!isSolanaAddress(address)) {
        latest += 1
        store.set({ kind: 'invalid', input })
        return
      }
      deps.hash.write(`a=${address}`)
      await load(address)
    },
    async start() {
      const address = new URLSearchParams(deps.hash.read().replace(/^#/, '')).get('a')?.trim()
      if (address && isSolanaAddress(address)) await load(address)
    },
  }
}
