import { describe, expect, it } from 'vitest'
import {
  createLookup,
  type LookupState,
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

function setup(
  hash = '',
  readSol: (address: string) => Promise<bigint> = async () => 46_210_000_000n,
  {
    tokens = fakeTokens().tokens,
    readTokenAccounts = async (): Promise<TokenAccount[]> => [usdcAccount],
  } = {},
) {
  const reads: string[] = []
  const location = { hash }
  const lookup = createLookup({
    reader: {
      readSol: (address) => {
        reads.push(address)
        return readSol(address)
      },
      readTokenAccounts,
    },
    tokens,
    hash: { read: () => location.hash, write: (value) => (location.hash = value) },
  })
  const states: LookupState[] = []
  lookup.subscribe(() => states.push(lookup.getState()))
  return { lookup, reads, location, states }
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

  it('says the read failed when the proxy does', async () => {
    const { lookup } = setup('', async () => {
      throw new Error('busy')
    })
    await lookup.lookUp(WALLET)
    expect(lookup.getState()).toEqual({ kind: 'failed', address: WALLET })
  })

  it('says the read failed when the Token accounts can’t be read', async () => {
    const { lookup } = setup('', undefined, {
      readTokenAccounts: async () => {
        throw new Error('busy')
      },
    })
    await lookup.lookUp(WALLET)
    expect(lookup.getState()).toEqual({ kind: 'failed', address: WALLET })
  })

  it('keeps only the latest lookup when an older answer comes late', async () => {
    let release: (value: bigint) => void = () => {}
    const { lookup } = setup('', (address) =>
      address === WALLET ? new Promise((resolve) => (release = resolve)) : Promise.resolve(5n),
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
})
