import { describe, expect, it } from 'vitest'
import { createJupiterTokens, type TokenInfo, WRAPPED_SOL } from './jupiter-tokens.ts'

const BASE = 'https://api.jup.ag'
const mints = (count: number, prefix = 'm') =>
  Array.from({ length: count }, (_, i) => `${prefix}${i}`)

/** A fake clock: `sleep` moves time on at once and remembers how long it was asked to wait. */
function fakeClock(start = 1_700_000_000_000) {
  let now = start
  const sleeps: number[] = []
  return {
    sleeps,
    clock: {
      now: () => now,
      sleep: async (ms: number) => {
        sleeps.push(ms)
        now += ms
      },
    },
  }
}

type Answer = (mints: string[]) => Response

function fakeJupiter(clock: { now: () => number }, answer?: Answer) {
  const calls: { mints: string[]; at: number }[] = []
  const fetch = async (url: string) => {
    const parsed = new URL(url)
    expect(`${parsed.origin}${parsed.pathname}`).toBe(`${BASE}/tokens/v2/search`)
    const asked = parsed.searchParams.get('query')!.split(',')
    calls.push({ mints: asked, at: clock.now() })
    return answer
      ? answer(asked)
      : Response.json(
          asked.map((id) => ({
            id,
            name: `Token ${id}`,
            symbol: id.toUpperCase(),
            icon: `https://static.datapi.jup.ag/${id}.png`,
            decimals: 6,
            tags: ['verified'],
            isVerified: true,
            usdPrice: 2,
            mcap: 5_000_000,
          })),
        )
  }
  return { fetch, calls }
}

function setup(answer?: Answer) {
  const { clock, sleeps } = fakeClock()
  const jupiter = fakeJupiter(clock, answer)
  const tokens = createJupiterTokens({ base: BASE, fetch: jupiter.fetch, clock })
  const chunks: TokenInfo[][] = []
  const read = (list: string[], isFirst: (mint: string) => boolean = () => false) =>
    tokens.read(list, { isFirst, onChunk: (infos) => chunks.push(infos) })
  return { read, calls: jupiter.calls, chunks, sleeps, clock }
}

describe('Jupiter tokens', () => {
  it('asks for the mints and wrapped SOL in one call and hands back token info', async () => {
    const { read, calls, chunks } = setup()
    expect(await read(['a', 'b'])).toEqual({ failed: false })
    expect(calls.map((c) => c.mints)).toEqual([[WRAPPED_SOL, 'a', 'b']])
    expect(chunks).toHaveLength(1)
    expect(chunks[0]!.find((t) => t.mint === 'a')).toEqual({
      mint: 'a',
      name: 'Token a',
      symbol: 'A',
      icon: 'https://static.datapi.jup.ag/a.png',
      decimals: 6,
      verified: true,
      tags: ['verified'],
      usdPrice: 2,
      mcap: 5_000_000,
    })
  })

  it('never asks for wrapped SOL twice', async () => {
    const { read, calls } = setup()
    await read(['a', WRAPPED_SOL])
    expect(calls[0]!.mints).toEqual([WRAPPED_SOL, 'a'])
  })

  it('reads a token without a price or a verified mark as such', async () => {
    const { read, chunks } = setup(() =>
      Response.json([{ id: 'x', name: 'USDC', symbol: 'USDC', decimals: 6, isVerified: false }]),
    )
    await read(['x'])
    expect(chunks[0]).toEqual([
      {
        mint: 'x',
        name: 'USDC',
        symbol: 'USDC',
        icon: null,
        decimals: 6,
        verified: false,
        tags: [],
        usdPrice: null,
        mcap: null,
      },
    ])
  })

  it('asks in chunks of 100, Guide tokens first, at most 5 chunks', async () => {
    const { read, calls, chunks } = setup()
    const guide = mints(3, 'g')
    await read([...mints(700), ...guide], (mint) => mint.startsWith('g'))
    expect(calls).toHaveLength(5)
    expect(calls.every((c) => c.mints.length === 100)).toBe(true)
    expect(calls[0]!.mints.slice(0, 5)).toEqual([WRAPPED_SOL, 'g0', 'g1', 'g2', 'm0'])
    expect(calls[4]!.mints.at(-1)).toBe('m495')
    expect(chunks).toHaveLength(5)
  })

  it('spaces calls at least 2.2 s apart, also across reads', async () => {
    const { read, calls } = setup()
    await read(mints(150))
    await read(['z'])
    const gaps = calls.slice(1).map((c, i) => c.at - calls[i]!.at)
    expect(gaps).toEqual([2200, 2200])
  })

  it('makes one call at a time when two reads overlap', async () => {
    const { read, calls } = setup()
    await Promise.all([read(['a']), read(['b'])])
    expect(calls).toHaveLength(2)
    expect(calls[1]!.at - calls[0]!.at).toBe(2200)
  })

  it.each([
    ['a Unix time in seconds', (nowMs: number) => String(Math.floor(nowMs / 1000) + 10), 10_000],
    ['seconds until the reset', () => '7', 7_000],
  ])(
    'waits for the rate limit reset after a 429, given as %s, and tries again',
    async (_label, reset, gap) => {
      let first = true
      const { read, calls, chunks, clock } = setup((asked) => {
        if (first) {
          first = false
          return new Response('slow down', {
            status: 429,
            headers: { 'x-ratelimit-reset': reset(clock.now()) },
          })
        }
        return Response.json(asked.map((id) => ({ id, name: id, symbol: id, decimals: 6 })))
      })
      expect(await read(['a'])).toEqual({ failed: false })
      expect(calls).toHaveLength(2)
      expect(calls[1]!.at - calls[0]!.at).toBe(gap)
      expect(chunks).toHaveLength(1)
    },
  )

  it('stops without prices when Jupiter fails, keeping what already landed', async () => {
    let count = 0
    const { read, calls, chunks } = setup((asked) =>
      ++count === 1
        ? Response.json(asked.map((id) => ({ id, name: id, symbol: id, decimals: 6 })))
        : new Response('down', { status: 503 }),
    )
    expect(await read(mints(250))).toEqual({ failed: true })
    expect(calls).toHaveLength(2)
    expect(chunks).toHaveLength(1)
  })

  it('fails when Jupiter cannot be reached at all', async () => {
    const { clock } = fakeClock()
    const tokens = createJupiterTokens({
      base: BASE,
      fetch: async () => {
        throw new TypeError('Failed to fetch')
      },
      clock,
    })
    expect(await tokens.read(['a'], { isFirst: () => false, onChunk: () => {} })).toEqual({
      failed: true,
    })
  })
})
