// Seam 11 (docs/testing-seams.md): the Demo wallet's Snapshot through the whole pipeline on the
// Demo chain (ADR 0009).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSolanaReader } from './adapters/solana-reader.ts'
import { DEMO_WALLET } from './adapters/demo-snapshot.ts'
import { createDemoChain } from './adapters/demo-chain.ts'
import { createDemoTokens } from './adapters/demo-tokens.ts'
import { createDemoFlows } from './demo.ts'
import { isGuideMint } from './model/token-guide.ts'
import { mintsToRead, unpackWallet, type TokenInfo } from './model/wallet.ts'

const instant = { sleep: async () => {} }

async function demoPicture() {
  const chain = createDemoChain(instant)
  const reader = createSolanaReader({ endpoint: 'demo', fetch: chain.fetch })
  const [lamports, accounts] = await Promise.all([
    reader.readSol(DEMO_WALLET),
    reader.readTokenAccounts(DEMO_WALLET),
  ])
  const tokens = new Map<string, TokenInfo>()
  const { failed } = await createDemoTokens(instant).read(mintsToRead(accounts), {
    isFirst: isGuideMint,
    onChunk: (infos) => infos.forEach((info) => tokens.set(info.mint, info)),
  })
  expect(failed).toBe(false)
  return { accounts, wallet: unpackWallet({ lamports, accounts, tokens, prices: 'ready' }) }
}

describe('Demo wallet on the Demo chain', () => {
  it('gives the design wallet’s Holdings and total through the reader and the Wallet model', async () => {
    const { wallet } = await demoPicture()
    expect(
      wallet.holdings.map((h) => [h.symbol, h.usd === null ? null : Math.round(h.usd)]),
    ).toEqual([
      ['SOL', 7218],
      ['USDC', 1840],
      ['mSOL', 1559],
      ['JUP', 1150],
      ['BONK', 1106],
      ['PYUSD', 25],
      // The fake "USDC" has a price on Jupiter but is not verified: shown, never counted.
      ['USDC', null],
    ])
    expect(wallet.small.map((h) => h.symbol)).toEqual(['RAY', 'GIFT'])
    expect(wallet.collectibles).toBe(1)
    // 7,218.46 + 1,839.82 + 1,558.81 + 1,150.13 + 1,105.50 + 24.995
    expect(wallet.total).toBeCloseTo(12_897.72, 1)
    expect(wallet.summary).toBe('This wallet holds about $12,900. Most of it is in SOL.')
  })

  it('carries Permissions of every level and both token programs in its Token accounts', async () => {
    const { accounts } = await demoPicture()
    const delegated = accounts
      .filter((a) => a.delegate)
      .map((a) => [a.mint.slice(0, 4), a.delegate!.slice(0, 4), a.delegatedAmount])
    expect(delegated).toEqual([
      ['EPjF', '9xQe', 500_000_000n],
      ['JUPy', '6dKA', 18_446_744_073_709_551_615n],
      ['EKcW', 'HQXs', 1n],
    ])
    expect(accounts.filter((a) => a.program === 'token-2022').map((a) => a.mint)).toEqual([
      '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo',
    ])
  })
})

describe('Demo flows', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('connect the Demo wallet and show it without one fetch to the proxy or Jupiter', async () => {
    const fetch = vi.fn(async () => Response.json({}))
    vi.stubGlobal('fetch', fetch)
    const { lookup, connection, pricesFrom } = createDemoFlows(instant)

    await connection.start()
    await vi.waitFor(() => {
      const state = lookup.getState()
      expect(state.kind === 'loaded' && state.wallet.prices).toBe('ready')
    })

    expect(fetch).not.toHaveBeenCalled()
    expect(connection.getState().status).toEqual({ kind: 'connected', address: DEMO_WALLET })
    expect(lookup.getState()).toMatchObject({ kind: 'loaded', address: DEMO_WALLET })
    expect(pricesFrom).toBe('2026-12-14')
  })
})

describe('Demo Activity', () => {
  it('tells the Demo wallet’s 10 latest transactions in plain sentences, 3 first, 7 on Show more', async () => {
    const { lookup, connection, activity } = createDemoFlows(instant)
    await connection.start()
    await vi.waitFor(() => {
      const state = lookup.getState()
      expect(state.kind === 'loaded' && state.wallet.prices).toBe('ready')
      expect(activity.getState()).toMatchObject({ kind: 'ready', more: 'available' })
    })
    const first = activity.getState()
    expect(first.kind === 'ready' && first.entries.map((e) => [e.text, e.cost])).toEqual([
      ['You swapped 2.5 SOL for 391 USDC.', 'Network fee 0.000085 SOL, about 1¢'],
      ['You received 1,200 USDC from 9zgz…o2dF.', 'Free for you'],
      [
        'Someone sent you a tiny amount, often bait. Don’t open links that come with it.',
        'Free for you',
      ],
    ])

    await activity.showMore()
    const all = activity.getState()
    expect(all).toMatchObject({ kind: 'ready', more: 'none' })
    expect(all.kind === 'ready' && all.entries.slice(3).map((e) => [e.kind, e.text])).toEqual([
      ['failed', 'Something you tried didn’t go through, so nothing moved.'],
      [
        'tiny-incoming',
        'Someone sent you a tiny amount, often bait. Don’t open links that come with it.',
      ],
      ['staked', 'You staked 23 SOL with a validator.'],
      ['permission-given', 'You gave an app (6dKA…npQD) permission to move all of your JUP.'],
      ['sent', 'You sent 0.5 SOL to c2Zp…FfEt.'],
      ['permission-given', 'You gave an app (9xQe…P4tR) permission to move up to 500 USDC.'],
      [
        'permission-given',
        'You gave an app (HQXs…hwvV) permission to move one of your collectibles.',
      ],
    ])
  })
})
