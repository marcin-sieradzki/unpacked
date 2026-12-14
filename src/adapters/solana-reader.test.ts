import { readFileSync } from 'node:fs'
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

describe('Solana reader: Token accounts', () => {
  const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
  const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PE6Ka8sbHw9NA3t'

  function byProgram() {
    const programs: string[] = []
    const fetch = async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { method: string; params: unknown[] }
      expect(body.method).toBe('getTokenAccountsByOwner')
      expect(body.params[0]).toBe(WALLET)
      expect(body.params[2]).toEqual({ encoding: 'jsonParsed', commitment: 'confirmed' })
      const program = (body.params[1] as { programId: string }).programId
      programs.push(program)
      const text = readFileSync(
        new URL(
          `../../fixtures/rpc/getTokenAccountsByOwner.${program === TOKEN ? 'token' : 'token-2022'}.json`,
          import.meta.url,
        ),
        'utf8',
      )
      return new Response(text, { headers: { 'content-type': 'application/json' } })
    }
    return { fetch, programs }
  }

  it('reads both token programs, with bigint amounts', async () => {
    const { fetch, programs } = byProgram()
    const accounts = await createSolanaReader({ endpoint: '/api/rpc', fetch }).readTokenAccounts(
      WALLET,
    )
    expect(programs.sort()).toEqual([TOKEN, TOKEN_2022])
    expect(accounts).toHaveLength(11)
    expect(
      accounts.find((a) => a.address === '74R6HMiKxnPH1kDtKEjzEufgBJiAW11cNVVwydFvdkmS'),
    ).toEqual({
      address: '74R6HMiKxnPH1kDtKEjzEufgBJiAW11cNVVwydFvdkmS',
      mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      program: 'token',
      amount: 1_840_000_000n,
      decimals: 6,
      delegate: null,
      delegatedAmount: 0n,
    })
    expect(
      accounts.find((a) => a.address === 'AStPpaUuYKZysYsnPWYtDEXGLt6qZedFt2dvtjKXT97j'),
    ).toEqual({
      address: 'AStPpaUuYKZysYsnPWYtDEXGLt6qZedFt2dvtjKXT97j',
      mint: '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo',
      program: 'token-2022',
      amount: 120_500_000n,
      decimals: 6,
      delegate: null,
      delegatedAmount: 0n,
    })
  })

  it('keeps empty Token accounts', async () => {
    const accounts = await createSolanaReader({
      endpoint: '/api/rpc',
      fetch: byProgram().fetch,
    }).readTokenAccounts(WALLET)
    expect(
      accounts.find((a) => a.address === 'A9w4iEpVeoGChNF5QYQZmWnfjjsmAzQXk3bGZ5KiVfkn'),
    ).toMatchObject({ amount: 0n })
  })

  it('reads a Delegate and an unlimited delegated amount exactly', async () => {
    const accounts = await createSolanaReader({
      endpoint: '/api/rpc',
      fetch: byProgram().fetch,
    }).readTokenAccounts(WALLET)
    expect(
      accounts.find((a) => a.address === '5BDL678nQEUdSATkusHwmti7i8u7DPszhjHjXB9qeQoK'),
    ).toMatchObject({
      mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
      amount: 1_250_000_000n,
      delegate: 'Cw3pc33CPqmDZV8rLeZ8voh5s7GPoWTJQw4niymqfeo',
      delegatedAmount: 18_446_744_073_709_551_615n,
    })
  })

  it('fails when either program fails', async () => {
    const error = { jsonrpc: '2.0', id: 1, error: { code: -32005, message: 'busy' } }
    await expect(
      createSolanaReader({ endpoint: '/api/rpc', fetch: fakeRpc(error).fetch }).readTokenAccounts(
        WALLET,
      ),
    ).rejects.toThrow()
  })
})
