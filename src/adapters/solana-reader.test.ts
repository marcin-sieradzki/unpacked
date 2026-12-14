import { describe, expect, it } from 'vitest'
import getBalance from '../../fixtures/rpc/getBalance.json'
import { createSolanaReader } from './solana-reader.ts'

const WALLET = '7Fq3dGMdXn4LZfh1WnNwmrSQaNt6Fb3JYm1CQKxNpVrB'

function fakeRpc(answer: unknown, status = 200) {
  const requests: { url: string; body: unknown }[] = []
  const fetch = async (url: string, init?: RequestInit) => {
    requests.push({ url, body: JSON.parse(String(init?.body)) })
    return Response.json(answer, { status })
  }
  return { fetch, requests }
}

describe('Solana reader', () => {
  it('reads SOL as bigint lamports through the proxy', async () => {
    const { fetch, requests } = fakeRpc(getBalance)
    const reader = createSolanaReader({ endpoint: '/api/rpc', fetch })
    expect(await reader.readSol(WALLET)).toBe(46_210_000_000n)
    expect(requests).toEqual([
      {
        url: '/api/rpc',
        body: {
          jsonrpc: '2.0',
          id: 1,
          method: 'getBalance',
          params: [WALLET, { commitment: 'confirmed' }],
        },
      },
    ])
  })

  it('keeps a balance past 2^53 exact', async () => {
    const big =
      '{"jsonrpc":"2.0","id":1,"result":{"context":{"slot":1},"value":18446744073709551615}}'
    const reader = createSolanaReader({
      endpoint: '/api/rpc',
      fetch: async () => new Response(big, { headers: { 'content-type': 'application/json' } }),
    })
    expect(await reader.readSol(WALLET)).toBe(18_446_744_073_709_551_615n)
  })

  it('fails with an RPC error or a refused request', async () => {
    const error = { jsonrpc: '2.0', id: 1, error: { code: -32005, message: 'busy' } }
    await expect(
      createSolanaReader({ endpoint: '/api/rpc', fetch: fakeRpc(error).fetch }).readSol(WALLET),
    ).rejects.toThrow()
    await expect(
      createSolanaReader({ endpoint: '/api/rpc', fetch: fakeRpc(error, 429).fetch }).readSol(
        WALLET,
      ),
    ).rejects.toThrow()
  })
})
