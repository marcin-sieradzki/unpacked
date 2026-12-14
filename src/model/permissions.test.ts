// Seam 4 (docs/testing-seams.md): Permissions with levels, Known delegates, Permanent delegates and
// Things to check, from Token accounts and what was read about their Delegates (ADR 0004).
import { describe, expect, it } from 'vitest'
import type { TokenInfo } from '../adapters/jupiter-tokens.ts'
import type { TokenAccount } from '../adapters/solana-reader.ts'
import { unpackWallet, type AccessFacts, type KnownDelegate } from './wallet.ts'

const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const JUP = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'
const PYUSD = '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo'
const ODD = 'Gh9ZwEmdLJ8DscKNTkTqPbNwLNNBjuSzaG9Vp2KGtKJr'
const NFT = 'BsK9QFAKu5tFQwKE1ktMVMS1QGmXXGiZUfXQ5dBvSKF1'
const APP = '9xQez46RfAc3UhBJWtKFppwU8jH2mQZjQ8FJqd81P4tR'
const OTHER_APP = '6dKA8RPEi71bnpTAyYfhrTk3hwuNYmk36sTPot1bnpQD'
const LISTING = 'HQXseKRnRjNSY9ndNWU6C5ZzToPzL7ySS1kocphYhwvV'
const MARKET_PROGRAM = 'TCMPhJdwDryooaGtiocG1u3xcYbRpiJzb283XfCZsDp'
const U64_MAX = 18_446_744_073_709_551_615n

let next = 0
function account(
  mint: string,
  amount: bigint,
  decimals: number,
  delegate?: [string, bigint],
  program: TokenAccount['program'] = 'token',
): TokenAccount {
  return {
    address: `acct${next++}`,
    mint,
    program,
    amount,
    decimals,
    delegate: delegate?.[0] ?? null,
    delegatedAmount: delegate?.[1] ?? 0n,
  }
}

const info = (mint: string, symbol: string): TokenInfo => ({
  mint,
  name: symbol,
  symbol,
  icon: null,
  decimals: 6,
  verified: true,
  tags: [],
  usdPrice: 1,
  mcap: 10_000_000,
})

const noFacts: AccessFacts = {
  owners: new Map(),
  names: new Map(),
  permanent: new Map(),
  known: [],
}

function unpack(
  accounts: TokenAccount[],
  access: Partial<AccessFacts> = {},
  infos: TokenInfo[] = [],
) {
  return unpackWallet({
    lamports: 1_000_000_000n,
    accounts,
    tokens: new Map(infos.map((i) => [i.mint, i])),
    prices: 'ready',
    access: { ...noFacts, ...access },
  })
}

describe('Wallet model: Permission levels', () => {
  it('is red when the Delegate can move the whole balance, amber when only part', () => {
    const jup = account(JUP, 1_250_000_000n, 6, [OTHER_APP, U64_MAX])
    const usdc = account(USDC, 1_840_000_000n, 6, [APP, 500_000_000n])
    const exact = account(ODD, 70n, 0, [APP, 70n])
    const wallet = unpack([usdc, jup, exact], {}, [info(ODD, 'ODD')])

    expect(wallet.permissions?.map((p) => [p.tokenAccount, p.level, p.unlimited, p.token])).toEqual(
      [
        [jup.address, 'red', true, { kind: 'coin', symbol: 'JUP' }],
        [exact.address, 'red', false, { kind: 'coin', symbol: 'ODD' }],
        [usdc.address, 'amber', false, { kind: 'coin', symbol: 'USDC' }],
      ],
    )
    const amber = wallet.permissions![2]!
    expect(amber).toMatchObject({
      delegate: APP,
      delegatedAmount: 500_000_000n,
      decimals: 6,
      mint: USDC,
      program: 'token',
      who: { kind: 'unknown' },
    })
  })
})

const marketplace: KnownDelegate = {
  name: 'A marketplace',
  kind: 'marketplace',
  why: 'Expected while it is listed.',
  match: { program: MARKET_PROGRAM },
  source: 'https://example.org/marketplace',
}
const knownApp: KnownDelegate = {
  name: 'A known app',
  kind: 'app',
  why: 'Expected: it pays your bills.',
  match: { address: APP },
  source: 'https://example.org/app',
}

describe('Wallet model: Known delegates', () => {
  it('matches by exact address or by the program that owns the Delegate, and is green', () => {
    const listed = account(NFT, 1n, 0, [LISTING, 1n])
    const usdc = account(USDC, 1_840_000_000n, 6, [APP, U64_MAX])
    const wallet = unpack([listed, usdc], {
      known: [marketplace, knownApp],
      owners: new Map([
        [LISTING, MARKET_PROGRAM],
        [APP, 'BPFLoaderUpgradeab1e11111111111111111111111'],
      ]),
      names: new Map([[NFT, 'Mad Lads #4127']]),
    })
    expect(wallet.permissions?.map((p) => [p.level, p.who, p.token])).toEqual([
      [
        'green',
        {
          kind: 'known',
          name: 'A marketplace',
          marketplace: true,
          why: 'Expected while it is listed.',
        },
        { kind: 'collectible', name: 'Mad Lads #4127' },
      ],
      [
        'green',
        {
          kind: 'known',
          name: 'A known app',
          marketplace: false,
          why: 'Expected: it pays your bills.',
        },
        { kind: 'coin', symbol: 'USDC' },
      ],
    ])
  })

  it('stays unknown when only the address of a program-matched entry or an unread owner fits', () => {
    // The Delegate is the marketplace program itself, not an account it owns; and an unread owner.
    const odd = account(JUP, 10n, 6, [MARKET_PROGRAM, 5n])
    const nft = account(NFT, 1n, 0, [LISTING, 1n])
    const wallet = unpack([odd, nft], { known: [marketplace] })
    expect(wallet.permissions?.map((p) => [p.level, p.who.kind, p.token])).toEqual([
      ['red', 'unknown', { kind: 'collectible', name: null }],
      ['amber', 'unknown', { kind: 'coin', symbol: 'JUP' }],
    ])
  })

  it('checks empty accounts and Small and unknown tokens too', () => {
    const empty = account(USDC, 0n, 6, [APP, 500_000_000n])
    const bait = account(ODD, 3n, 6, [OTHER_APP, 1n])
    const wallet = unpack([empty, bait])
    expect(wallet.small.map((h) => h.id)).toEqual([ODD])
    expect(wallet.permissions?.map((p) => [p.tokenAccount, p.level, p.token])).toEqual([
      [empty.address, 'red', { kind: 'coin', symbol: 'USDC' }],
      [bait.address, 'amber', { kind: 'coin', symbol: 'Gh9Z…' }],
    ])
  })

  it('still reads an emptied Collectible with a Delegate as a Collectible', () => {
    const emptied = account(NFT, 0n, 0, [LISTING, 1n])
    const wallet = unpack([emptied], { names: new Map([[NFT, 'Mad Lads #4127']]) })
    expect(wallet.permissions?.map((p) => p.token)).toEqual([
      { kind: 'collectible', name: 'Mad Lads #4127' },
    ])
    expect(wallet.collectibles).toBe(0)
  })

  it('carries the demo’s example words only when they are passed in', () => {
    const jup = account(JUP, 1_250_000_000n, 6, [OTHER_APP, U64_MAX])
    const demo = unpack([jup], {
      examples: { [OTHER_APP]: { site: 'claim-jup-drop.xyz', reported: true } },
    })
    expect(demo.permissions?.[0]?.who).toEqual({ kind: 'example', site: 'claim-jup-drop.xyz' })
    expect(unpack([jup]).permissions?.[0]?.who).toEqual({ kind: 'unknown' })
  })
})

describe('Wallet model: Permanent delegates and Things to check', () => {
  const T22_TOKEN = 'T22cNpzR1QWRWdSCUZodmeq1wNhn8RE4xTGkXnSKtQf'
  const t22 = [
    account(PYUSD, 25_000_000n, 6, undefined, 'token-2022'),
    account(T22_TOKEN, 9_000_000n, 6, undefined, 'token-2022'),
  ]
  const permanent = new Map([
    [PYUSD, 'BpQMXDEEQpbgoMJ32jn2NU3DB5BWr4fYmUx4WfLyfi7a'],
    [T22_TOKEN, 'C1reatorDe1egate1111111111111111111111111111'],
  ])

  it('marks the Holding and counts it only for tokens outside the Token guide', () => {
    const wallet = unpack(t22, { permanent }, [info(PYUSD, 'PYUSD'), info(T22_TOKEN, 'T22')])
    expect(wallet.holdings.map((h) => [h.symbol, h.creatorCanMove])).toEqual([
      ['PYUSD', true],
      ['T22', true],
      ['SOL', false],
    ])
    expect(wallet.permissions).toEqual([])
    // PYUSD is a Guide token and Steady: explained, not counted.
    expect(wallet.thingsToCheck).toBe(1)
  })

  it('adds red and amber Permissions, never green ones', () => {
    const wallet = unpack(
      [
        account(JUP, 1_250_000_000n, 6, [OTHER_APP, U64_MAX]),
        account(USDC, 1_840_000_000n, 6, [APP, 500_000_000n]),
        account(NFT, 1n, 0, [LISTING, 1n]),
        ...t22,
      ],
      { permanent, known: [marketplace], owners: new Map([[LISTING, MARKET_PROGRAM]]) },
      [info(T22_TOKEN, 'T22')],
    )
    expect(wallet.permissions?.map((p) => p.level)).toEqual(['red', 'amber', 'green'])
    expect(wallet.thingsToCheck).toBe(3)
  })

  it('has nothing to count until the Delegates are read', () => {
    const wallet = unpackWallet({
      lamports: 1n,
      accounts: [account(JUP, 1n, 6, [OTHER_APP, 1n])],
      tokens: new Map(),
      prices: 'checking',
    })
    expect(wallet.permissions).toBeNull()
    expect(wallet.thingsToCheck).toBeNull()
  })
})

describe('Wallet model: the summary counts apps', () => {
  const big = [info(USDC, 'USDC')].map((i) => ({ ...i, usdPrice: 1 }))

  it('counts each app once, however many tokens it can move', () => {
    const wallet = unpack(
      [
        account(USDC, 9_000_000_000n, 6, [APP, 1n]),
        account(JUP, 5n, 6, [APP, 5n]),
        account(NFT, 1n, 0, [LISTING, 1n]),
      ],
      {},
      big,
    )
    expect(wallet.summary).toBe(
      'This wallet holds about $9,000. Most of it is in USDC, and 2 apps can still move some of your tokens.',
    )
  })

  it('says one app, and says nothing of apps when there are none', () => {
    const one = unpack([account(USDC, 9_000_000_000n, 6, [APP, 1n])], {}, big)
    expect(one.summary).toBe(
      'This wallet holds about $9,000. Most of it is in USDC, and 1 app can still move some of your tokens.',
    )
    const none = unpack([account(USDC, 9_000_000_000n, 6)], {}, big)
    expect(none.summary).toBe('This wallet holds about $9,000. Most of it is in USDC.')
  })
})
