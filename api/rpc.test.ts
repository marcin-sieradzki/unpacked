import { describe, expect, it } from 'vitest'
import { createRpcProxy } from './rpc.ts'

const ORIGIN = 'https://unpacked.marcinsieradzki.com'
const WALLET = '7Fq3dGMdXn4LZfh1WnNwmrSQaNt6Fb3JYm1CQKxNpVrB'

const PREVIEW = 'unpacked-abc123-marcin-sieradzkis-projects.vercel.app'
const BRANCH = 'unpacked-git-some-branch-marcin-sieradzkis-projects.vercel.app'

function setup(options: { now?: () => number } = {}) {
  const upstreamCalls: { url: string; body: unknown }[] = []
  const logs: string[] = []
  const proxy = createRpcProxy({
    upstreamUrl: 'https://rpc.example/?api-key=secret',
    upstream: async (url, init) => {
      const body = JSON.parse(String(init?.body))
      upstreamCalls.push({ url: String(url), body })
      const answer = (call: { id: unknown }) => ({ jsonrpc: '2.0', id: call.id, result: 1 })
      return Response.json(Array.isArray(body) ? body.map(answer) : answer(body))
    },
    log: (line) => logs.push(line),
    now: options.now ?? (() => 0),
    deploymentHosts: [PREVIEW, BRANCH],
  })
  return { proxy, upstreamCalls, logs }
}

function post(body: unknown, headers: Record<string, string> = {}) {
  return new Request('https://unpacked.marcinsieradzki.com/api/rpc', {
    method: 'POST',
    headers: { origin: ORIGIN, 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

const call = (method: string, params?: unknown, id = 1) => ({ jsonrpc: '2.0', id, method, params })

describe('RPC proxy', () => {
  it('passes an allowed call to the upstream and returns its answer', async () => {
    const { proxy, upstreamCalls } = setup()
    const response = await proxy(post(call('getBalance', [WALLET])))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ jsonrpc: '2.0', id: 1, result: 1 })
    expect(upstreamCalls).toEqual([
      { url: 'https://rpc.example/?api-key=secret', body: call('getBalance', [WALLET]) },
    ])
  })

  async function refused(body: unknown, headers?: Record<string, string>) {
    const { proxy, upstreamCalls } = setup()
    const response = await proxy(post(body, headers))
    expect(upstreamCalls).toEqual([])
    return response
  }

  it.each([
    'sendTransaction',
    'requestAirdrop',
    'getProgramAccountsV2',
    'getLargestAccounts',
    '__proto__',
  ])('refuses %s, which is not on the list', async (method) => {
    const response = await refused(call(method, [WALLET]))
    expect(response.status).toBe(403)
  })

  it('refuses a whole batch when one call in it is not allowed', async () => {
    const response = await refused([
      call('getBalance', [WALLET]),
      call('sendTransaction', ['AQ'], 2),
    ])
    expect(response.status).toBe(403)
  })

  const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
  const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'
  const STAKE = 'Stake11111111111111111111111111111111111111'
  const keys = (n: number) => Array.from({ length: n }, () => WALLET)
  const stakeFilters = [{ dataSize: 200 }, { memcmp: { offset: 44, bytes: WALLET } }]

  it.each([
    ['getAccountInfo', [WALLET, { encoding: 'jsonParsed' }]],
    ['getMultipleAccounts', [keys(20), { encoding: 'jsonParsed' }]],
    ['getBalance', [WALLET]],
    ['getTokenAccountsByOwner', [WALLET, { programId: TOKEN }, { encoding: 'jsonParsed' }]],
    ['getTokenAccountsByOwner', [WALLET, { programId: TOKEN_2022 }, { encoding: 'jsonParsed' }]],
    ['getProgramAccounts', [STAKE, { encoding: 'jsonParsed', filters: stakeFilters }]],
    ['getEpochInfo', []],
    ['getSignaturesForAddress', [WALLET, { limit: 25 }]],
    ['getLatestBlockhash', [{ commitment: 'confirmed' }]],
    ['simulateTransaction', ['AQID', { encoding: 'base64' }]],
    ['getSignatureStatuses', [['5h6x']]],
    ['getBlockHeight', []],
    ['getAssetBatch', { ids: keys(10) }],
  ])('allows %s within its rules', async (method, params) => {
    const { proxy, upstreamCalls } = setup()
    const response = await proxy(post(call(method, params)))
    expect(response.status).toBe(200)
    expect(upstreamCalls).toHaveLength(1)
  })

  it.each([
    ['getMultipleAccounts with 21 keys', 'getMultipleAccounts', [keys(21)]],
    [
      'getTokenAccountsByOwner by mint',
      'getTokenAccountsByOwner',
      [WALLET, { mint: WALLET }, { encoding: 'jsonParsed' }],
    ],
    [
      'getTokenAccountsByOwner on another program',
      'getTokenAccountsByOwner',
      [WALLET, { programId: STAKE }, { encoding: 'jsonParsed' }],
    ],
    [
      'getTokenAccountsByOwner not jsonParsed',
      'getTokenAccountsByOwner',
      [WALLET, { programId: TOKEN }, { encoding: 'base64' }],
    ],
    [
      'getProgramAccounts on the Token program',
      'getProgramAccounts',
      [TOKEN, { filters: stakeFilters }],
    ],
    [
      'getProgramAccounts without dataSize 200',
      'getProgramAccounts',
      [STAKE, { filters: [stakeFilters[1]] }],
    ],
    [
      'getProgramAccounts without the memcmp at 44',
      'getProgramAccounts',
      [STAKE, { filters: [{ dataSize: 200 }, { memcmp: { offset: 12, bytes: WALLET } }] }],
    ],
    ['getProgramAccounts without filters', 'getProgramAccounts', [STAKE]],
    ['getSignaturesForAddress over 25', 'getSignaturesForAddress', [WALLET, { limit: 26 }]],
    ['getSignaturesForAddress without a limit', 'getSignaturesForAddress', [WALLET]],
    ['getAssetBatch with 11 ids', 'getAssetBatch', { ids: keys(11) }],
    ['getBalance without an address', 'getBalance', []],
  ])('refuses %s', async (_label, method, params) => {
    const response = await refused(call(method as string, params))
    expect(response.status).toBe(403)
  })

  it('caps getSignatureStatuses at 20 and never searches the whole history', async () => {
    const { proxy, upstreamCalls } = setup()
    const sigs = (n: number) => Array.from({ length: n }, (_, i) => `sig${i}`)
    expect((await proxy(post(call('getSignatureStatuses', [sigs(21)])))).status).toBe(403)
    const response = await proxy(
      post(call('getSignatureStatuses', [sigs(20), { searchTransactionHistory: true }])),
    )
    expect(response.status).toBe(200)
    expect(upstreamCalls.map((c) => (c.body as { params: unknown }).params)).toEqual([
      [sigs(20), { searchTransactionHistory: false }],
    ])
  })

  it('answers 503 and says why, without calling anyone, when it has no Helius key', async () => {
    const logs: string[] = []
    let called = false
    const proxy = createRpcProxy({
      upstreamUrl: null,
      upstream: async () => {
        called = true
        return Response.json({})
      },
      log: (line) => logs.push(line),
      now: () => 0,
    })
    expect((await proxy(post(call('getBalance', [WALLET])))).status).toBe(503)
    expect(called).toBe(false)
    expect(logs).toContain('rpc HELIUS_API_KEY is not set')
  })

  it('forces getTransaction to jsonParsed and version 0', async () => {
    const { proxy, upstreamCalls } = setup()
    await proxy(
      post(call('getTransaction', ['5h6x', { encoding: 'base64', commitment: 'confirmed' }])),
    )
    expect(upstreamCalls[0]?.body).toEqual(
      call('getTransaction', [
        '5h6x',
        { commitment: 'confirmed', encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 },
      ]),
    )
  })

  it('allows a batch of 5 calls and refuses 6', async () => {
    const five = Array.from({ length: 5 }, (_, i) => call('getBalance', [WALLET], i))
    const { proxy } = setup()
    const response = await proxy(post(five))
    expect(response.status).toBe(200)
    expect(await response.json()).toHaveLength(5)
    const six = [...five, call('getBalance', [WALLET], 5)]
    expect((await refused(six)).status).toBe(413)
  })

  it('refuses an empty batch and a body that is not JSON-RPC', async () => {
    expect((await refused([])).status).toBe(400)
    expect((await refused('not json')).status).toBe(400)
    expect((await refused({ id: 1 })).status).toBe(400)
  })

  it('refuses a body over 16 KB', async () => {
    const big = call('simulateTransaction', ['A'.repeat(16 * 1024), { encoding: 'base64' }])
    expect((await refused(big)).status).toBe(413)
  })

  it('refuses anything but POST', async () => {
    const { proxy, upstreamCalls } = setup()
    const response = await proxy(
      new Request('https://unpacked.marcinsieradzki.com/api/rpc', { headers: { origin: ORIGIN } }),
    )
    expect(response.status).toBe(405)
    expect(upstreamCalls).toEqual([])
  })

  it.each([
    'https://unpacked.marcinsieradzki.com',
    'https://unpacked-ashy.vercel.app',
    `https://${PREVIEW}`,
    `https://${BRANCH}`,
    'http://localhost:5173',
    'http://localhost',
    'http://127.0.0.1:4173',
  ])('answers the Origin %s', async (origin) => {
    const { proxy } = setup()
    const response = await proxy(post(call('getBalance', [WALLET]), { origin }))
    expect(response.status).toBe(200)
  })

  it.each([
    'https://evil.example',
    'https://unpacked.marcinsieradzki.com.evil.example',
    'https://someone-else.vercel.app',
    'https://unpacked-attacker.vercel.app',
    'https://unpacked-git-other-branch-marcin-sieradzkis-projects.vercel.app',
    'http://unpacked.marcinsieradzki.com',
  ])('refuses the Origin %s', async (origin) => {
    expect((await refused(call('getBalance', [WALLET]), { origin })).status).toBe(403)
  })

  it('refuses a request without an Origin', async () => {
    const { proxy, upstreamCalls } = setup()
    const request = new Request('https://unpacked.marcinsieradzki.com/api/rpc', {
      method: 'POST',
      body: JSON.stringify(call('getBalance', [WALLET])),
    })
    expect((await proxy(request)).status).toBe(403)
    expect(upstreamCalls).toEqual([])
  })

  it('counts requests per IP and refuses past the limit until the minute is over', async () => {
    let now = 0
    const { proxy } = setup({ now: () => now })
    const from = (ip: string) =>
      post(call('getBalance', [WALLET]), { 'x-forwarded-for': `${ip}, 10.0.0.1` })
    for (let i = 0; i < 60; i += 1) expect((await proxy(from('1.1.1.1'))).status).toBe(200)
    expect((await proxy(from('1.1.1.1'))).status).toBe(429)
    expect((await proxy(from('2.2.2.2'))).status).toBe(200)
    now = 60_000
    expect((await proxy(from('1.1.1.1'))).status).toBe(200)
  })

  it('logs method names and status, never an address', async () => {
    const { proxy, logs } = setup()
    await proxy(post([call('getBalance', [WALLET]), call('getAccountInfo', [WALLET], 2)]))
    await proxy(post(call('sendTransaction', [WALLET])))
    await proxy(post(call('getBalance', [WALLET]), { origin: 'https://evil.example' }))
    expect(logs).toEqual([
      'rpc getBalance,getAccountInfo 200',
      'rpc sendTransaction 403',
      'rpc - 403',
    ])
    expect(logs.join('\n')).not.toContain(WALLET)
  })

  it('says the connection is busy when the upstream fails', async () => {
    const proxy = createRpcProxy({
      upstreamUrl: 'https://rpc.example/',
      upstream: async () => {
        throw new Error('down')
      },
      log: () => {},
      now: () => 0,
    })
    expect((await proxy(post(call('getBalance', [WALLET])))).status).toBe(502)
  })
})
