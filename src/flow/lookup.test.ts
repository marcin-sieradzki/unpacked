import { describe, expect, it } from 'vitest'
import {
  createLookup,
  type AccountKind,
  type LookupState,
  type NameReads,
  type SolName,
  type Staking,
  type TokenAccount,
  type TokenInfo,
  type TokenReads,
} from './lookup.ts'

const WALLET = '7Fq3dGMdXn4LZfh1WnNwmrSQaNt6Fb3JYm1CQKxNpVrB'
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const WSOL = 'So11111111111111111111111111111111111111112'
const OTHER = 'HdsvbydkSRRsk1cK8gm7tNhYMwhpXyC4Qfzi9KJBerFt'

const usdcAccount: TokenAccount = {
  address: 'acct1',
  mint: USDC,
  program: 'token',
  amount: 1_840_000_000n,
  decimals: 6,
  delegate: null,
  delegatedAmount: 0n,
}

const priced = (mint: string, usdPrice: number): TokenInfo => ({
  mint,
  name: mint,
  symbol: mint.slice(0, 4),
  icon: null,
  decimals: 6,
  verified: true,
  tags: [],
  usdPrice,
  mcap: null,
})

/** Jupiter answering in one chunk (SOL at $150, USDC at $1), or failing. */
function fakeTokens(failed = false) {
  const asked: { mints: string[]; first: string[] }[] = []
  const tokens: TokenReads = {
    async read(mints, { isFirst, onChunk }) {
      asked.push({ mints, first: mints.filter(isFirst) })
      if (failed) return { failed: true }
      onChunk([priced(WSOL, 150), priced(USDC, 1)])
      return { failed: false }
    },
  }
  return { tokens, asked }
}

const aWallet: AccountKind = { kind: 'wallet', lamports: 46_210_000_000n }

function setup(
  hash = '',
  classify: (address: string) => Promise<AccountKind> = async () => aWallet,
  {
    tokens = fakeTokens().tokens,
    readTokenAccounts = async (): Promise<TokenAccount[]> => [usdcAccount],
    readStaking = async (): Promise<Staking> => ({ epoch: 768n, accounts: [] }),
    clock = { now: 1_000_000 },
    names = { resolve: async (): Promise<SolName> => ({ kind: 'unknown' }) } as NameReads,
  } = {},
) {
  const reads: string[] = []
  const resolved: string[] = []
  const tokenReads: string[] = []
  const stakeReads: string[] = []
  const location = { hash }
  const lookup = createLookup({
    reader: {
      classify: (address) => {
        reads.push(address)
        return classify(address)
      },
      readTokenAccounts: (owner) => {
        tokenReads.push(owner)
        return readTokenAccounts()
      },
      readStaking: (owner) => {
        stakeReads.push(owner)
        return readStaking()
      },
    },
    tokens,
    names: {
      resolve: (name) => {
        resolved.push(name)
        return names.resolve(name)
      },
    },
    hash: { read: () => location.hash, write: (value) => (location.hash = value) },
    now: () => clock.now,
  })
  const states: LookupState[] = []
  lookup.subscribe(() => states.push(lookup.getState()))
  return { lookup, reads, resolved, tokenReads, stakeReads, location, states, clock }
}

/** A state in a few words, for comparing sequences. */
const brief = (state: LookupState) =>
  state.kind === 'loaded'
    ? { kind: state.kind, address: state.address, summary: state.wallet.summary }
    : state

describe('Lookup flow', () => {
  it('starts on the start screen', () => {
    expect(setup().lookup.getState()).toEqual({ kind: 'start' })
  })

  it.each([
    ['nonsense', 'hello'],
    ['a 0, which base58 never uses', '0Fq3dGMdXn4LZfh1WnNwmrSQaNt6Fb3JYm1CQKxNpVrB'],
    ['too short', '7Fq3dGMdXn4LZfh1WnNwmrSQaNt6Fb3'],
    ['too long', WALLET + 'B'],
    ['an Ethereum address', '0x52908400098527886E0F7030069857D2E4169EE7'],
  ])('answers %s without a network call', async (_label, input) => {
    const { lookup, reads, location } = setup()
    await lookup.lookUp(input)
    expect(lookup.getState()).toEqual({ kind: 'invalid', input })
    expect(reads).toEqual([])
    expect(location.hash).toBe('')
  })

  it('loads a valid address, puts it in the hash and adds it up as prices land', async () => {
    const { lookup, reads, location, states } = setup()
    await lookup.lookUp(`  ${WALLET} `)
    expect(reads).toEqual([WALLET])
    expect(location.hash).toBe(`a=${WALLET}`)
    expect(states.map(brief)).toEqual([
      { kind: 'loading', address: WALLET },
      { kind: 'loaded', address: WALLET, summary: 'Adding up this wallet…' },
      // 46.21 SOL at $150 is $6,931.50, and 1,840 USDC.
      {
        kind: 'loaded',
        address: WALLET,
        summary: 'This wallet holds about $8,770. Most of it is in SOL.',
      },
      {
        kind: 'loaded',
        address: WALLET,
        summary: 'This wallet holds about $8,770. Most of it is in SOL.',
      },
    ])
    const last = lookup.getState()
    expect(last.kind === 'loaded' && last.wallet.prices).toBe('ready')
  })

  it('asks Jupiter about the Wallet’s tokens, Guide tokens first', async () => {
    const { tokens, asked } = fakeTokens()
    const { lookup } = setup('', undefined, { tokens })
    await lookup.lookUp(WALLET)
    expect(asked).toEqual([{ mints: [USDC], first: [USDC] }])
  })

  it('still shows Holdings when Jupiter is down', async () => {
    const { lookup } = setup('', undefined, { tokens: fakeTokens(true).tokens })
    await lookup.lookUp(WALLET)
    const state = lookup.getState()
    expect(state.kind).toBe('loaded')
    if (state.kind !== 'loaded') return
    expect(state.wallet.prices).toBe('unavailable')
    expect(state.wallet.holdings.map((h) => h.symbol)).toEqual(['SOL', 'USDC'])
    expect(state.wallet.summary).toMatch(/^Prices are unavailable right now/)
  })

  it('loads the address in the hash on start', async () => {
    const { lookup, reads } = setup(`#a=${WALLET}`)
    await lookup.start()
    expect(reads).toEqual([WALLET])
    expect(lookup.getState()).toMatchObject({ kind: 'loaded', address: WALLET })
  })

  it('stays on the start screen with no address in the hash', async () => {
    const { lookup, reads } = setup('')
    await lookup.start()
    expect(reads).toEqual([])
    expect(lookup.getState()).toEqual({ kind: 'start' })
  })

  it('says the Solana connection is busy when the proxy fails or limits the rate', async () => {
    const { lookup } = setup('', async () => {
      throw new Error('The proxy answered 429')
    })
    await lookup.lookUp(WALLET)
    expect(lookup.getState()).toEqual({ kind: 'busy', address: WALLET })
  })

  it('says the Solana connection is busy when the Token accounts can’t be read', async () => {
    const { lookup } = setup('', undefined, {
      readTokenAccounts: async () => {
        throw new Error('busy')
      },
    })
    await lookup.lookUp(WALLET)
    expect(lookup.getState()).toEqual({ kind: 'busy', address: WALLET })
  })

  it('keeps only the latest lookup when an older answer comes late', async () => {
    let release: (lamports: bigint) => void = () => {}
    const { lookup } = setup('', (address) =>
      address === WALLET
        ? new Promise((resolve) => (release = (lamports) => resolve({ kind: 'wallet', lamports })))
        : Promise.resolve({ kind: 'wallet', lamports: 5n }),
    )
    const first = lookup.lookUp(WALLET)
    await lookup.lookUp(OTHER)
    release(1n)
    await first
    expect(lookup.getState()).toMatchObject({ kind: 'loaded', address: OTHER })
  })

  it('ignores prices that land for an older lookup', async () => {
    let land: () => void = () => {}
    const tokens: TokenReads = {
      read: (_mints, { onChunk }) =>
        new Promise((resolve) => {
          land = () => {
            onChunk([priced(WSOL, 150)])
            resolve({ failed: false })
          }
        }),
    }
    const { lookup } = setup('', undefined, { tokens })
    const first = lookup.lookUp(WALLET)
    await Promise.resolve()
    await new Promise((resolve) => setTimeout(resolve, 0))
    const firstLand = land
    void lookup.lookUp(OTHER)
    await new Promise((resolve) => setTimeout(resolve, 0))
    firstLand()
    await first
    const state = lookup.getState()
    expect(state).toMatchObject({ kind: 'loaded', address: OTHER })
    expect(state.kind === 'loaded' && state.wallet.summary).toBe('Adding up this wallet…')
  })

  it('remembers when the Wallet was checked', async () => {
    const { lookup } = setup()
    await lookup.lookUp(WALLET)
    expect(lookup.getState()).toMatchObject({ kind: 'loaded', checkedAt: 1_000_000 })
  })
})

describe('Lookup flow: odd input (ADR 0015)', () => {
  it.each([
    ['a token mint', { kind: 'mint' }],
    ['a program', { kind: 'program' }],
    ['another app’s account', { kind: 'app-account' }],
    ['a Token account, with the Wallet that owns it', { kind: 'token-account', owner: OTHER }],
  ] as const)('says it is %s, without reading a Snapshot', async (_label, account) => {
    const { lookup, tokenReads, location } = setup('', async () => account)
    await lookup.lookUp(WALLET)
    expect(lookup.getState()).toEqual({ kind: 'not-a-wallet', address: WALLET, account })
    expect(tokenReads).toEqual([])
    expect(location.hash).toBe(`a=${WALLET}`)
  })

  it('says a Wallet with no SOL and no Token accounts has nothing in it right now', async () => {
    const { lookup, tokenReads } = setup('', async () => ({ kind: 'wallet', lamports: 0n }), {
      readTokenAccounts: async () => [],
    })
    await lookup.lookUp(WALLET)
    expect(tokenReads).toEqual([WALLET])
    expect(lookup.getState()).toEqual({ kind: 'empty', address: WALLET, checkedAt: 1_000_000 })
  })

  it('shows a Wallet with no SOL that still has Token accounts', async () => {
    const { lookup } = setup('', async () => ({ kind: 'wallet', lamports: 0n }))
    await lookup.lookUp(WALLET)
    const state = lookup.getState()
    expect(state.kind).toBe('loaded')
    expect(state.kind === 'loaded' && state.wallet.holdings.map((h) => h.symbol)).toEqual(['USDC'])
  })

  it('shows a Wallet with SOL and no Token accounts', async () => {
    const { lookup } = setup('', undefined, { readTokenAccounts: async () => [] })
    await lookup.lookUp(WALLET)
    expect(lookup.getState()).toMatchObject({ kind: 'loaded', address: WALLET })
  })
})

describe('Lookup flow: Stake accounts', () => {
  const earning: Staking = {
    epoch: 768n,
    accounts: [
      {
        address: 'AfsGMFrYmJFMyaSUENRwQ4R6GS9uRujo7GTpMDB92zsB',
        lamports: 20_000_000_000n,
        delegation: {
          voter: 'J1to1yufRnoWn81KYg1XkTWzmKjnYSnmE2VY8DGUJ9Qv',
          activationEpoch: 740n,
          deactivationEpoch: 18_446_744_073_709_551_615n,
        },
      },
    ],
  }

  it('reads the Stake accounts with the Snapshot and counts them in the total', async () => {
    const { lookup, stakeReads } = setup('', undefined, { readStaking: async () => earning })
    await lookup.lookUp(WALLET)
    expect(stakeReads).toEqual([WALLET])
    const state = lookup.getState()
    expect(state.kind === 'loaded' && state.wallet.staked.map((s) => s.state)).toEqual(['earning'])
    // $6,931.50 of SOL, 1,840 USDC and 20 staked SOL at $150.
    expect(state.kind === 'loaded' && state.wallet.summary).toBe(
      'This wallet holds about $11,770. Most of it is in SOL. $3,000 of it is staked.',
    )
  })

  it('shows a Wallet that holds nothing but Stake accounts', async () => {
    const { lookup } = setup('', async () => ({ kind: 'wallet', lamports: 0n }), {
      readTokenAccounts: async () => [],
      readStaking: async () => earning,
    })
    await lookup.lookUp(WALLET)
    expect(lookup.getState()).toMatchObject({ kind: 'loaded', address: WALLET })
  })

  it('says the Solana connection is busy when the Stake accounts can’t be read', async () => {
    const { lookup } = setup('', undefined, {
      readStaking: () => Promise.reject(new Error('429')),
    })
    await lookup.lookUp(WALLET)
    expect(lookup.getState()).toEqual({ kind: 'busy', address: WALLET })
  })
})

describe('Lookup flow: Refresh', () => {
  it('re-reads the loaded Wallet, keeping it on screen meanwhile', async () => {
    let lamports = 46_210_000_000n
    const { lookup, reads, states, clock } = setup('', async () => ({ kind: 'wallet', lamports }))
    await lookup.lookUp(WALLET)
    lamports = 1_000_000_000n
    clock.now = 1_060_000
    states.length = 0
    await lookup.refresh()
    expect(reads).toEqual([WALLET, WALLET])
    expect(states[0]).toMatchObject({ kind: 'loaded', address: WALLET, refreshing: true })
    expect(states.some((state) => state.kind === 'loading')).toBe(false)
    const last = lookup.getState()
    expect(last).toMatchObject({ kind: 'loaded', refreshing: false, checkedAt: 1_060_000 })
    expect(
      last.kind === 'loaded' && last.wallet.holdings.find((h) => h.symbol === 'SOL')?.amount,
    ).toBe(1_000_000_000n)
  })

  it('says the connection is busy when a Refresh fails', async () => {
    let fail = false
    const { lookup } = setup('', async () => {
      if (fail) throw new Error('The proxy answered 429')
      return aWallet
    })
    await lookup.lookUp(WALLET)
    fail = true
    await lookup.refresh()
    expect(lookup.getState()).toEqual({ kind: 'busy', address: WALLET })
  })

  it('tries again from busy and loads the Wallet once the connection answers', async () => {
    let fail = true
    const { lookup, states } = setup('', async () => {
      if (fail) throw new Error('busy')
      return aWallet
    })
    await lookup.lookUp(WALLET)
    fail = false
    states.length = 0
    await lookup.refresh()
    expect(states[0]).toEqual({ kind: 'loading', address: WALLET })
    expect(lookup.getState()).toMatchObject({ kind: 'loaded', address: WALLET })
  })

  it('re-reads an empty Wallet, which may have just been sent something', async () => {
    let accounts: TokenAccount[] = []
    const { lookup } = setup('', async () => ({ kind: 'wallet', lamports: 0n }), {
      readTokenAccounts: async () => accounts,
    })
    await lookup.lookUp(WALLET)
    expect(lookup.getState().kind).toBe('empty')
    accounts = [usdcAccount]
    await lookup.refresh()
    expect(lookup.getState()).toMatchObject({ kind: 'loaded', address: WALLET })
  })

  it('does nothing on the start screen or after odd input', async () => {
    const { lookup, reads } = setup()
    await lookup.refresh()
    await lookup.lookUp('hello')
    await lookup.refresh()
    expect(reads).toEqual([])
    expect(lookup.getState()).toEqual({ kind: 'invalid', input: 'hello' })
  })

  it('lets a newer lookup win over a Refresh still reading', async () => {
    let release: () => void = () => {}
    let slow = false
    const { lookup } = setup('', (address) =>
      slow && address === WALLET
        ? new Promise((resolve) => (release = () => resolve(aWallet)))
        : Promise.resolve(aWallet),
    )
    await lookup.lookUp(WALLET)
    slow = true
    const refreshing = lookup.refresh()
    await lookup.lookUp(OTHER)
    release()
    await refreshing
    expect(lookup.getState()).toMatchObject({ kind: 'loaded', address: OTHER })
  })
})

describe('Lookup flow: .sol names (ADR 0014)', () => {
  const maria = { resolve: async (): Promise<SolName> => ({ kind: 'found', address: WALLET }) }

  it('resolves a name, keeps the name in the hash and shows it beside the address', async () => {
    const { lookup, reads, resolved, location, states } = setup('', undefined, { names: maria })
    await lookup.lookUp(' Maria.sol ')
    expect(resolved).toEqual(['maria.sol'])
    expect(reads).toEqual([WALLET])
    expect(location.hash).toBe('a=maria.sol')
    expect(states[0]).toEqual({ kind: 'loading', address: WALLET, name: 'maria.sol' })
    expect(lookup.getState()).toMatchObject({ kind: 'loaded', address: WALLET, name: 'maria.sol' })
  })

  it('loads the name in the hash on start', async () => {
    const { lookup, resolved } = setup('#a=maria.sol', undefined, { names: maria })
    await lookup.start()
    expect(resolved).toEqual(['maria.sol'])
    expect(lookup.getState()).toMatchObject({ kind: 'loaded', address: WALLET, name: 'maria.sol' })
  })

  it.each([
    ['held as a collectible', 'collectible'],
    ['nobody registered', 'unknown'],
  ] as const)('answers a name %s without reading a Wallet', async (_label, kind) => {
    const names = { resolve: async (): Promise<SolName> => ({ kind }) }
    const { lookup, reads, location } = setup('', undefined, { names })
    await lookup.lookUp('gallery.sol')
    expect(lookup.getState()).toEqual({ kind: 'invalid', input: 'gallery.sol', because: kind })
    expect(reads).toEqual([])
    expect(location.hash).toBe('')
  })

  it('says the connection is busy when the name can’t be read, and resolves it again on Refresh', async () => {
    let up = false
    const names = {
      resolve: async (): Promise<SolName> => {
        if (!up) throw new Error('429')
        return { kind: 'found', address: WALLET }
      },
    }
    const { lookup, resolved } = setup('', undefined, { names })
    await lookup.lookUp('maria.sol')
    expect(lookup.getState()).toEqual({ kind: 'busy', address: 'maria.sol', name: 'maria.sol' })
    up = true
    await lookup.refresh()
    expect(resolved).toEqual(['maria.sol', 'maria.sol'])
    expect(lookup.getState()).toMatchObject({ kind: 'loaded', address: WALLET, name: 'maria.sol' })
  })

  it('keeps the name through a Refresh of the loaded Wallet, without resolving again', async () => {
    const { lookup, resolved } = setup('', undefined, { names: maria })
    await lookup.lookUp('maria.sol')
    await lookup.refresh()
    expect(resolved).toEqual(['maria.sol'])
    expect(lookup.getState()).toMatchObject({ kind: 'loaded', address: WALLET, name: 'maria.sol' })
  })

  it('lets a newer lookup win over a name still resolving', async () => {
    let answer: (name: SolName) => void = () => {}
    const names = { resolve: () => new Promise<SolName>((done) => (answer = done)) }
    const { lookup } = setup('', undefined, { names })
    const slow = lookup.lookUp('maria.sol')
    await lookup.lookUp(OTHER)
    answer({ kind: 'found', address: WALLET })
    await slow
    expect(lookup.getState()).toMatchObject({ kind: 'loaded', address: OTHER })
  })
})
