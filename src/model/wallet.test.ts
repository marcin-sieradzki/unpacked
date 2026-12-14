import { describe, expect, it } from 'vitest'
import type { TokenAccount } from '../adapters/solana-reader.ts'
import type { TokenInfo } from '../adapters/jupiter-tokens.ts'
import { mintsToRead, unpackWallet, type Holding, type PriceStatus } from './wallet.ts'

const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const WSOL = 'So11111111111111111111111111111111111111112'
const FAKE_USDC = 'FzfFp66VRPsQe88NVYH6sW92KyAPhUZBXWr41puLYbfg'
const NFT = 'BsK9QFAKu5tFQwKE1ktMVMS1QGmXXGiZUfXQ5dBvSKF1'

let next = 0
function account(mint: string, amount: bigint, decimals: number): TokenAccount {
  return {
    address: `acct${next++}`,
    mint,
    program: 'token',
    amount,
    decimals,
    delegate: null,
    delegatedAmount: 0n,
  }
}

function info(mint: string, fields: Partial<TokenInfo> = {}): TokenInfo {
  return {
    mint,
    name: fields.symbol ?? mint,
    symbol: mint.slice(0, 4),
    icon: `https://static.datapi.jup.ag/${mint}.png`,
    decimals: 6,
    verified: true,
    tags: [],
    usdPrice: 1,
    mcap: 10_000_000,
    ...fields,
  }
}

function unpack(
  accounts: TokenAccount[],
  infos: TokenInfo[],
  { lamports = 0n, prices = 'ready' as PriceStatus } = {},
) {
  return unpackWallet({
    lamports,
    accounts,
    tokens: new Map(infos.map((i) => [i.mint, i])),
    prices,
  })
}

const byId = (holdings: Holding[], id: string) => holdings.find((h) => h.id === id)

describe('Wallet model: Holdings', () => {
  it('explains a Guide token in its own words, with its value and logo', () => {
    const wallet = unpack(
      [account(USDC, 1_840_000_000n, 6)],
      [info(USDC, { symbol: 'USDC', usdPrice: 0.9999 })],
    )
    expect(wallet.holdings).toEqual([
      expect.objectContaining({
        id: USDC,
        symbol: 'USDC',
        name: 'USDC, a digital dollar',
        what: 'Meant to always be worth $1. Good for saving and paying.',
        steadiness: 'steady',
        amount: 1_840_000_000n,
        decimals: 6,
        logo: { kind: 'guide', mint: USDC },
        counted: true,
      }),
    ])
    expect(wallet.holdings[0]!.usd).toBeCloseTo(1839.816)
  })

  it('recognises tokens by mint only: a fake "USDC" is not Steady and not counted', () => {
    const wallet = unpack(
      [account(USDC, 100_000_000n, 6), account(FAKE_USDC, 2_500_000_000n, 6)],
      [
        info(USDC, { symbol: 'USDC' }),
        info(FAKE_USDC, { symbol: 'USDC', name: 'USD Coin', verified: false, usdPrice: 1 }),
      ],
    )
    const fake = byId(wallet.holdings, FAKE_USDC)!
    expect(fake.steadiness).toBe('not-verified')
    expect(fake.name).toBe('USDC')
    expect(fake.what).not.toContain('worth $1')
    expect(fake.counted).toBe(false)
    expect(fake.usd).toBeNull()
    expect(fake.logo).toEqual({ kind: 'disc', glyph: 'U' })
    expect(wallet.total).toBe(100)
  })

  it('values the SOL itself at wrapped SOL’s price', () => {
    const wallet = unpack([], [info(WSOL, { symbol: 'SOL', decimals: 9, usdPrice: 150 })], {
      lamports: 2_500_000_000n,
    })
    expect(wallet.holdings).toEqual([
      expect.objectContaining({
        id: 'sol',
        symbol: 'SOL',
        steadiness: 'moves-with-crypto',
        amount: 2_500_000_000n,
        decimals: 9,
        usd: 375,
        logo: { kind: 'guide', mint: WSOL },
      }),
    ])
  })

  it('adds up two Token accounts of one mint and skips empty ones', () => {
    const wallet = unpack(
      [account(USDC, 1_000_000n, 6), account(USDC, 2_000_000n, 6), account(BONK, 0n, 5)],
      [info(USDC), info(BONK, { decimals: 5 })],
    )
    expect(wallet.holdings.map((h) => [h.id, h.amount])).toEqual([[USDC, 3_000_000n]])
    expect(wallet.small).toEqual([])
  })

  it('sorts Holdings by value and gives each its share of the total', () => {
    const wallet = unpack(
      [account(USDC, 997_000_000n, 6), account(BONK, 300_000_000n, 5)],
      [info(WSOL, { usdPrice: 100 }), info(USDC), info(BONK, { decimals: 5, usdPrice: 0.001 })],
      { lamports: 30_000_000_000n },
    )
    expect(wallet.holdings.map((h) => [h.id, h.usd, h.share])).toEqual([
      ['sol', 3000, 0.75],
      [USDC, 997, 0.24925],
      [BONK, 3, 0.00075],
    ])
  })
})

describe('Wallet model: Steadiness outside the Token guide', () => {
  const STABLE_ONLY_BY_MINT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'
  it.each([
    ['a liquid staking token', { tags: ['lst', 'verified'] }, 'moves-with-crypto'],
    ['a verified token worth $1B or more', { mcap: 1_000_000_000 }, 'jumpy'],
    ['a smaller verified token', { mcap: 999_999_999 }, 'very-jumpy'],
    ['a verified token without a market cap', { mcap: null }, 'very-jumpy'],
    ['an unverified token with a price', { verified: false }, 'not-verified'],
  ] as const)('%s', (_label, fields, expected) => {
    const mint = 'Other1111111111111111111111111111111111111'
    const wallet = unpack(
      [account(mint, 5_000_000n, 6)],
      [info(mint, { ...fields } as Partial<TokenInfo>)],
    )
    expect(wallet.holdings[0]!.steadiness).toBe(expected)
  })

  it('keeps a Guide token’s Steadiness even when Jupiter calls it unverified', () => {
    const wallet = unpack(
      [account(STABLE_ONLY_BY_MINT, 5_000_000n, 6)],
      [info(STABLE_ONLY_BY_MINT, { verified: false })],
    )
    expect(wallet.holdings[0]).toMatchObject({ steadiness: 'steady', counted: true, usd: 5 })
  })

  it('explains a token by its category and shows Jupiter’s logo only when verified', () => {
    const lst = 'Lst11111111111111111111111111111111111111'
    const wallet = unpack(
      [account(lst, 5_000_000n, 6)],
      [info(lst, { symbol: 'xSOL', tags: ['lst'], icon: 'https://example.com/x.png' })],
    )
    expect(wallet.holdings[0]).toMatchObject({
      name: 'xSOL',
      what: 'Staked SOL. It slowly grows by a few percent a year.',
      logo: { kind: 'icon', url: 'https://example.com/x.png' },
    })
  })
})

describe('Wallet model: Small and unknown tokens and Collectibles', () => {
  const BAIT = 'A2mRG6Qq4h9FAqAiwp4a4SR6r2mFXp7eKXevCDD45vVW'
  const NOBODY = 'Nob11111111111111111111111111111111111111'

  it('gathers tokens worth under a cent, unverified ones without a price and unknown ones', () => {
    const wallet = unpack(
      [
        account(USDC, 9_000n, 6),
        account(BAIT, 1_000_000_000_000n, 9),
        account(NOBODY, 42n, 0),
        account(BONK, 100_000_000n, 5),
      ],
      [
        info(USDC),
        info(BAIT, { verified: false, usdPrice: null, symbol: 'GIFT' }),
        info(BONK, { decimals: 5, usdPrice: 0.00002 }),
      ],
    )
    expect(wallet.small.map((h) => h.id).sort()).toEqual([BAIT, NOBODY, USDC].sort())
    expect(wallet.holdings.map((h) => h.id)).toEqual([BONK])
    expect(byId(wallet.small, BAIT)!.logo).toEqual({ kind: 'disc', glyph: 'G' })
  })

  it('counts Collectibles without listing them or asking Jupiter about them', () => {
    const accounts = [account(NFT, 1n, 0), account(USDC, 1_000_000n, 6), account(BONK, 0n, 5)]
    const wallet = unpack(accounts, [info(USDC)])
    expect(wallet.collectibles).toBe(1)
    expect([...wallet.holdings, ...wallet.small].map((h) => h.id)).toEqual([USDC])
    expect(mintsToRead(accounts)).toEqual([USDC])
  })
})

describe('Wallet model: when prices are not in yet or unavailable', () => {
  const OTHER = 'Other1111111111111111111111111111111111111'

  it('keeps tokens without info in Small and unknown while Jupiter is still answering', () => {
    const wallet = unpack([account(USDC, 1_000_000n, 6), account(OTHER, 1_000_000n, 6)], [], {
      prices: 'checking',
    })
    expect(wallet.holdings.map((h) => [h.id, h.usd])).toEqual([[USDC, null]])
    expect(wallet.small.map((h) => h.id)).toEqual([OTHER])
    expect(wallet.summary).toBe('Adding up this wallet…')
  })

  it('still lists every Holding when Jupiter is down, with the Guide’s words', () => {
    const wallet = unpack([account(USDC, 1_000_000n, 6), account(OTHER, 1_000_000n, 6)], [], {
      lamports: 1_000_000_000n,
      prices: 'unavailable',
    })
    expect(wallet.holdings.map((h) => [h.id, h.steadiness, h.usd])).toEqual([
      ['sol', 'moves-with-crypto', null],
      [USDC, 'steady', null],
      [OTHER, 'cant-check', null],
    ])
    expect(byId(wallet.holdings, OTHER)!.logo).toEqual({ kind: 'disc', glyph: 'O' })
    expect(wallet.total).toBeNull()
    expect(wallet.steadyShare).toBeNull()
    expect(wallet.summary).toBe(
      "Prices are unavailable right now, so this wallet can't be added up. It holds 3 coins.",
    )
  })
})

describe('Wallet model: summary', () => {
  it('gives the total over verified and Guide tokens, the Steady share and the largest Holding', () => {
    const wallet = unpack(
      [account(USDC, 2_330_000_000n, 6)],
      [info(WSOL, { decimals: 9, usdPrice: 156 })],
      { lamports: 90_700_000_000n },
    )
    // 90.7 SOL at $156 = $14,149.20; 2,330 USDC (no info yet, counted at nothing).
    expect(wallet.total).toBeCloseTo(14_149.2)
    expect(wallet.summary).toBe('This wallet holds about $14,150. Most of it is in SOL.')
  })

  it('names the largest part when no Holding is most of it', () => {
    const wallet = unpack(
      [account(USDC, 1_840_000_000n, 6), account(BONK, 5_000_000_000_000n, 5)],
      [info(WSOL, { usdPrice: 156 }), info(USDC), info(BONK, { decimals: 5, usdPrice: 0.000022 })],
      { lamports: 10_000_000_000n },
    )
    // SOL $1,560, USDC $1,840, BONK $1,100: total $4,500, USDC 41%.
    expect(wallet.summary).toBe('This wallet holds about $4,500. USDC is its largest part.')
    expect(wallet.steadyShare).toBeCloseTo(1840 / 4500)
  })

  it('says when a wallet holds less than a dollar, or nothing', () => {
    expect(unpack([], [info(WSOL, { usdPrice: 100 })], { lamports: 5_000_000n }).summary).toBe(
      'This wallet holds less than $1.',
    )
    expect(unpack([], [info(WSOL)]).summary).toBe('There is nothing in this wallet right now.')
  })
})
