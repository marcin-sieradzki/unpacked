import { describe, expect, it } from 'vitest'
import { createBaseReader, type Eip1193Provider } from './base-reader.ts'
import { WalletError } from './wallet-port.ts'

const MINE = '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed'
const USDC = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913'

/** An EIP-1193 provider the test drives: it already shares an address, or asks, or refuses. */
function fakeProvider(options: { shared?: string[]; answer?: 'approve' | 'reject' } = {}) {
  const calls: string[] = []
  const provider: Eip1193Provider = {
    async request({ method }) {
      calls.push(method)
      if (method === 'eth_accounts') return options.shared ?? []
      if (method === 'eth_requestAccounts') {
        if (options.answer === 'reject')
          throw Object.assign(new Error('User rejected the request.'), { code: 4001 })
        return [MINE]
      }
      throw new Error(`unexpected ${method}`)
    },
  }
  return { provider, calls }
}

/** A page where wallets announce themselves through EIP-6963 when asked. */
function fakePage(announced: { rdns: string; provider: Eip1193Provider }[]) {
  const page = new EventTarget()
  page.addEventListener('eip6963:requestProvider', () => {
    for (const { rdns, provider } of announced)
      page.dispatchEvent(
        new CustomEvent('eip6963:announceProvider', {
          detail: { info: { uuid: rdns, name: rdns, icon: '', rdns }, provider },
        }),
      )
  })
  return page
}

type RpcCall = { method: string; params: unknown[] }

/** Base's RPC answered here: a balance for eth_getBalance, a uint256 for USDC's balanceOf. */
function fakeRpc(answers: { wei: string; usdc: string }) {
  const calls: RpcCall[] = []
  const urls: string[] = []
  const answer = ({ id, method, params }: RpcCall & { id: number }) => {
    calls.push({ method, params })
    if (method === 'eth_getBalance') return { jsonrpc: '2.0', id, result: answers.wei }
    if (method === 'eth_call') return { jsonrpc: '2.0', id, result: answers.usdc }
    return { jsonrpc: '2.0', id, error: { code: -32601, message: 'not here' } }
  }
  const fetch = async (url: string, init?: RequestInit) => {
    urls.push(url)
    const body = JSON.parse(String(init?.body))
    return Response.json(Array.isArray(body) ? body.map(answer) : answer(body))
  }
  return { fetch, calls, urls }
}

const noRpc = fakeRpc({ wei: '0x0', usdc: '0x0' }).fetch

describe('Base reader', () => {
  it("finds Phantom's EVM side through EIP-6963 and reads the address it already shares", async () => {
    const other = fakeProvider({ shared: ['0x0000000000000000000000000000000000000001'] })
    const phantom = fakeProvider({ shared: [MINE] })
    const reader = createBaseReader({
      page: fakePage([
        { rdns: 'io.metamask', provider: other.provider },
        { rdns: 'app.phantom', provider: phantom.provider },
      ]),
      fallback: () => undefined,
      fetch: noRpc,
    })
    expect(reader.available()).toBe(true)
    expect(await reader.sharedAddress()).toBe(MINE)
    expect(other.calls).toEqual([])
  })

  it('falls back to window.phantom.ethereum when nothing announces Phantom', async () => {
    const phantom = fakeProvider({ shared: [MINE] })
    const reader = createBaseReader({
      page: fakePage([]),
      fallback: () => phantom.provider,
      fetch: noRpc,
    })
    expect(reader.available()).toBe(true)
    expect(await reader.sharedAddress()).toBe(MINE)
  })

  it('is not available without Phantom, and never prompts to find out', async () => {
    const reader = createBaseReader({ page: fakePage([]), fallback: () => undefined, fetch: noRpc })
    expect(reader.available()).toBe(false)
    expect(await reader.sharedAddress()).toBeNull()
  })

  it('reads no address while Phantom shares none, without a prompt', async () => {
    const phantom = fakeProvider({ shared: [] })
    const reader = createBaseReader({
      page: fakePage([{ rdns: 'app.phantom', provider: phantom.provider }]),
      fallback: () => undefined,
      fetch: noRpc,
    })
    expect(await reader.sharedAddress()).toBeNull()
    expect(phantom.calls).toEqual(['eth_accounts'])
  })

  it('asks Phantom for the address when the person presses the button', async () => {
    const phantom = fakeProvider({ answer: 'approve' })
    const reader = createBaseReader({
      page: fakePage([{ rdns: 'app.phantom', provider: phantom.provider }]),
      fallback: () => undefined,
      fetch: noRpc,
    })
    expect(await reader.askAddress()).toBe(MINE)
    expect(phantom.calls).toEqual(['eth_requestAccounts'])
  })

  it('says the person told Phantom no', async () => {
    const phantom = fakeProvider({ answer: 'reject' })
    const reader = createBaseReader({
      page: fakePage([{ rdns: 'app.phantom', provider: phantom.provider }]),
      fallback: () => undefined,
      fetch: noRpc,
    })
    await expect(reader.askAddress()).rejects.toEqual(new WalletError('rejected'))
  })

  it('reads ETH and USDC on Base as bigint base units, with no eth_chainId calls', async () => {
    // 1.5 ETH in wei and 1,234.56 USDC (6 decimals) as uint256 words.
    const rpc = fakeRpc({
      wei: '0x14d1120d7b160000',
      usdc: '0x000000000000000000000000000000000000000000000000000000004995e400',
    })
    const reader = createBaseReader({
      page: fakePage([]),
      fallback: () => undefined,
      fetch: rpc.fetch,
    })
    expect(await reader.balances(MINE)).toEqual({
      eth: 1_500_000_000_000_000_000n,
      usdc: 1_234_560_000n,
    })
    expect(rpc.urls.every((url) => url === 'https://mainnet.base.org')).toBe(true)
    expect(rpc.calls.map((call) => call.method).sort()).toEqual(['eth_call', 'eth_getBalance'])
    const call = rpc.calls.find((c) => c.method === 'eth_call')!
    expect(call.params[0]).toMatchObject({
      to: USDC,
      // balanceOf(address): its selector, then the address padded to 32 bytes.
      data: '0x70a082310000000000000000000000005aaeb6053f3e94c9b9a09f33669435e7ef1beaed',
    })
  })
})
