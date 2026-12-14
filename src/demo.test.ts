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
  const [lamports, accounts, staking] = await Promise.all([
    reader.readSol(DEMO_WALLET),
    reader.readTokenAccounts(DEMO_WALLET),
    reader.readStaking(DEMO_WALLET),
  ])
  const tokens = new Map<string, TokenInfo>()
  const { failed } = await createDemoTokens(instant).read(mintsToRead(accounts), {
    isFirst: isGuideMint,
    onChunk: (infos) => infos.forEach((info) => tokens.set(info.mint, info)),
  })
  expect(failed).toBe(false)
  return {
    accounts,
    wallet: unpackWallet({ lamports, accounts, tokens, prices: 'ready', staking }),
  }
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
    ])
    // The fake "USDC" has a price on Jupiter but is not verified: its price is never used, so it
    // is Small and unknown.
    expect(wallet.small.map((h) => h.symbol).sort()).toEqual(['GIFT', 'RAY', 'USDC'])
    expect(wallet.collectibles).toBe(1)
    // 7,218.46 + 1,839.82 + 1,558.81 + 1,150.13 + 1,105.50 + 24.995, plus 23.0376828 staked SOL
    // at $156.21 = 3,598.72.
    expect(wallet.total).toBeCloseTo(16_496.44, 1)
    expect(wallet.summary).toBe(
      'This wallet holds about $16,500. Most of it is in SOL. $3,600 of it is staked.',
    )
  })

  it('has one Stake account of about 23 SOL, earning with Helius', async () => {
    const { wallet } = await demoPicture()
    expect(wallet.staked.map((s) => [s.address, s.lamports, s.state, s.validator?.name])).toEqual([
      ['4JMVqSigA1HL1koYa5c8DYmuA2DkN5hu4CSERRLmhFLE', 23_037_682_880n, 'earning', 'Helius'],
    ])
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

  it("shows the Demo wallet's fixed Base balances, without a prompt or a call to Base", async () => {
    const fetch = vi.fn(async () => Response.json({}))
    vi.stubGlobal('fetch', fetch)
    const { connection, base } = createDemoFlows(instant)
    await connection.start()
    await vi.waitFor(() => expect(base.getState().kind).toBe('loaded'))
    // 0.42 ETH in wei and 180.25 USDC with its 6 decimals.
    expect(base.getState()).toMatchObject({
      balances: { eth: 420_000_000_000_000_000n, usdc: 180_250_000n },
    })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('shows the design’s three Permissions, the PYUSD line and their approval dates', async () => {
    const { lookup, connection } = createDemoFlows(instant)
    await connection.start()
    await vi.waitFor(() => {
      const state = lookup.getState()
      expect(state.kind === 'loaded' && state.wallet.permissions && state.wallet.prices).toBe(
        'ready',
      )
    })
    const state = lookup.getState()
    if (state.kind !== 'loaded') throw new Error('not loaded')
    const { wallet } = state
    expect(wallet.permissions?.map((p) => [p.level, p.who, p.token])).toEqual([
      ['red', { kind: 'example', site: 'claim-jup-drop.xyz' }, { kind: 'coin', symbol: 'JUP' }],
      ['amber', { kind: 'unknown' }, { kind: 'coin', symbol: 'USDC' }],
      [
        'green',
        {
          kind: 'known',
          name: 'Tensor (NFT marketplace)',
          marketplace: true,
          why: 'Expected: this is how listing works. It ends when you cancel the listing.',
        },
        { kind: 'collectible', name: 'Mad Lads #4127' },
      ],
    ])
    expect(wallet.holdings.filter((h) => h.creatorCanMove).map((h) => h.symbol)).toEqual(['PYUSD'])
    // PYUSD is a Guide token, so its Permanent delegate is explained, not counted.
    expect(wallet.thingsToCheck).toBe(2)
    expect(wallet.summary).toBe(
      'This wallet holds about $16,500. Most of it is in SOL. $3,600 of it is staked, and 3 apps can still move some of your tokens.',
    )

    const [red, amber] = wallet.permissions!
    await lookup.findApprovalDate(red!.tokenAccount)
    await lookup.findApprovalDate(amber!.tokenAccount)
    const after = lookup.getState()
    if (after.kind !== 'loaded') throw new Error('not loaded')
    expect(after.approvals.get(red!.tokenAccount)).toEqual({
      kind: 'found',
      at: Date.parse('2026-11-28T16:47:00Z'),
    })
    // Given inside another app's instruction.
    expect(after.approvals.get(amber!.tokenAccount)).toEqual({
      kind: 'found',
      at: Date.parse('2026-10-03T18:02:00Z'),
    })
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

  it('resolves maria.sol to the Demo wallet, and says gallery.sol is held as a collectible', async () => {
    const { lookup } = createDemoFlows(instant)
    await lookup.lookUp('maria.sol')
    expect(lookup.getState()).toMatchObject({
      kind: 'loaded',
      address: DEMO_WALLET,
      name: 'maria.sol',
    })
    await lookup.lookUp('gallery.sol')
    expect(lookup.getState()).toEqual({
      kind: 'invalid',
      input: 'gallery.sol',
      because: 'collectible',
    })
  })
})

describe('Demo Revoke', () => {
  afterEach(() => vi.unstubAllGlobals())

  async function loadedDemo() {
    const fetch = vi.fn(async () => Response.json({}))
    vi.stubGlobal('fetch', fetch)
    const sleeps: number[] = []
    const flows = createDemoFlows({ sleep: async (ms) => void sleeps.push(ms) })
    await flows.connection.start()
    await vi.waitFor(() => {
      const state = flows.lookup.getState()
      expect(state.kind === 'loaded' && state.wallet.permissions && state.wallet.prices).toBe(
        'ready',
      )
    })
    const state = flows.lookup.getState()
    if (state.kind !== 'loaded') throw new Error('not loaded')
    return { ...flows, fetch, sleeps, wallet: state.wallet }
  }

  /** Answers the Demo wallet prompt as soon as it opens. */
  function answerPrompt(prompt: ReturnType<typeof createDemoFlows>['prompt'], approve: boolean) {
    const asked: number[] = []
    prompt.subscribe(() => {
      const state = prompt.getState()
      if (state.kind !== 'open') return
      asked.push(state.count)
      if (approve) prompt.approve()
      else prompt.reject()
    })
    return asked
  }

  it('takes the red Permission back through the Demo wallet prompt and lowers Things to check', async () => {
    const demo = await loadedDemo()
    const red = demo.wallet.permissions![0]!
    const asked = answerPrompt(demo.prompt, true)

    await demo.revoke.takeBack(red.tokenAccount)

    expect(asked).toEqual([1])
    expect(demo.revoke.getState().rows.get(red.tokenAccount)?.status).toEqual({ kind: 'done' })
    // The Demo chain removes the Delegate after about 1.5 s.
    expect(demo.sleeps).toContain(1500)
    const after = demo.lookup.getState()
    if (after.kind !== 'loaded') throw new Error('not loaded')
    expect(after.wallet.permissions!.map((p) => p.level)).toEqual(['amber', 'green'])
    expect(after.wallet.thingsToCheck).toBe(1)
    expect(after.wallet.summary).toContain('2 apps can still move some of your tokens')
    expect(demo.fetch).not.toHaveBeenCalled()
  })

  it('leaves the Permission where it was when the person rejects it in the Demo wallet prompt', async () => {
    const demo = await loadedDemo()
    const red = demo.wallet.permissions![0]!
    answerPrompt(demo.prompt, false)

    await demo.revoke.takeBack(red.tokenAccount)

    expect(demo.revoke.getState().rows.get(red.tokenAccount)?.status).toEqual({ kind: 'rejected' })
    const after = demo.lookup.getState()
    expect(after.kind === 'loaded' && after.wallet.thingsToCheck).toBe(2)
  })

  it('takes back both red and amber Permissions in one transaction, approved once', async () => {
    const demo = await loadedDemo()
    const asked = answerPrompt(demo.prompt, true)
    expect(demo.revoke.takeBackAllCount()).toBe(2)

    await demo.revoke.takeBackAll()

    expect(asked).toEqual([2])
    const after = demo.lookup.getState()
    if (after.kind !== 'loaded') throw new Error('not loaded')
    expect(after.wallet.permissions!.map((p) => p.level)).toEqual(['green'])
    expect(after.wallet.thingsToCheck).toBe(0)
  })
})
