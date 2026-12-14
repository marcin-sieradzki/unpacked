import { describe, expect, it } from 'vitest'
import getBalance from '../../fixtures/rpc/getBalance.json'
import token2022Accounts from '../../fixtures/rpc/getTokenAccountsByOwner.token-2022.json'
import tokenAccounts from '../../fixtures/rpc/getTokenAccountsByOwner.token.json'
import appAccount from '../../fixtures/rpc/getAccountInfo.app-account.json'
import nothing from '../../fixtures/rpc/getAccountInfo.empty.json'
import wallet from '../../fixtures/rpc/getAccountInfo.json'
import mint2022 from '../../fixtures/rpc/getAccountInfo.mint-2022.json'
import mint from '../../fixtures/rpc/getAccountInfo.mint.json'
import program from '../../fixtures/rpc/getAccountInfo.program.json'
import tokenAccount from '../../fixtures/rpc/getAccountInfo.token-account.json'
import signatures from '../../fixtures/rpc/getSignaturesForAddress.json'
import approve from '../../fixtures/rpc/getTransaction.approve.json'
import failed from '../../fixtures/rpc/getTransaction.failed.json'
import sent from '../../fixtures/rpc/getTransaction.sent.json'
import stake from '../../fixtures/rpc/getTransaction.stake.json'
import swap from '../../fixtures/rpc/getTransaction.swap.json'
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
      return Response.json(program === TOKEN ? tokenAccounts : token2022Accounts)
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

describe('Solana reader: what an address is (ADR 0015)', () => {
  it('asks once, with getAccountInfo in jsonParsed', async () => {
    const { fetch, requests } = fakeRpc(wallet)
    await createSolanaReader({ endpoint: '/api/rpc', fetch }).classify(WALLET)
    expect(requests).toEqual([
      {
        url: '/api/rpc',
        body: {
          jsonrpc: '2.0',
          id: 1,
          method: 'getAccountInfo',
          params: [WALLET, { encoding: 'jsonParsed', commitment: 'confirmed' }],
        },
      },
    ])
  })

  it.each([
    ['a Wallet with its SOL', wallet, { kind: 'wallet', lamports: 46_210_000_000n }],
    [
      'an address nothing was ever sent to as a Wallet with no SOL',
      nothing,
      { kind: 'wallet', lamports: 0n },
    ],
    ['a token mint', mint, { kind: 'mint' }],
    ['a Token-2022 mint', mint2022, { kind: 'mint' }],
    ['a program', program, { kind: 'program' }],
    [
      'a Token account, with the Wallet that owns it',
      tokenAccount,
      { kind: 'token-account', owner: WALLET },
    ],
    ['another app’s account', appAccount, { kind: 'app-account' }],
  ])('tells %s', async (_label, answer, kind) => {
    const reader = createSolanaReader({ endpoint: '/api/rpc', fetch: fakeRpc(answer).fetch })
    expect(await reader.classify(WALLET)).toEqual(kind)
  })

  it('fails when the proxy is busy', async () => {
    const error = {
      jsonrpc: '2.0',
      id: null,
      error: { code: -32005, message: 'Too many requests' },
    }
    await expect(
      createSolanaReader({ endpoint: '/api/rpc', fetch: fakeRpc(error, 429).fetch }).classify(
        WALLET,
      ),
    ).rejects.toThrow()
  })
})

describe('Solana reader: Activity, bounded (ADR 0015)', () => {
  /** Answers each call in a request (one call or a batch) from the Captures, by method. */
  function activityRpc() {
    const requests: { method: string; params: unknown[] }[][] = []
    const transactions = new Map(
      [swap, approve, failed, stake, sent].map((t) => [
        (t.result as { transaction: { signatures: string[] } }).transaction.signatures[0]!,
        t.result,
      ]),
    )
    const fetch = async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as
        | { id: number; method: string; params: unknown[] }
        | { id: number; method: string; params: unknown[] }[]
      const calls = Array.isArray(body) ? body : [body]
      requests.push(calls.map(({ method, params }) => ({ method, params })))
      const answers = calls.map((call) => ({
        jsonrpc: '2.0',
        id: call.id,
        result:
          call.method === 'getSignaturesForAddress'
            ? signatures.result
            : (transactions.get(call.params[0] as string) ?? null),
      }))
      return Response.json(Array.isArray(body) ? answers : answers[0])
    }
    return { fetch, requests }
  }

  it('reads the 10 latest signatures, with when and whether each failed', async () => {
    const { fetch, requests } = activityRpc()
    const list = await createSolanaReader({ endpoint: '/api/rpc', fetch }).readSignatures(WALLET)
    expect(requests).toEqual([
      [
        {
          method: 'getSignaturesForAddress',
          params: [WALLET, { limit: 10, commitment: 'confirmed' }],
        },
      ],
    ])
    expect(list).toHaveLength(10)
    expect(list[0]).toEqual({
      signature:
        '41DkV2NpJL8Leo1QA7MEYbAqx1f6G2DBbAA1JY33LRbW5TaAWztH3akh5gdxQuCA8sgvtmpoYF9AZ79pPnRbQLFG',
      at: Date.UTC(2026, 11, 14, 13, 42) / 1000,
      failed: false,
    })
    expect(list.filter((s) => s.failed)).toHaveLength(1)
  })

  it('reads only the transactions asked for, jsonParsed, at most 5 to a request', async () => {
    const { fetch, requests } = activityRpc()
    const reader = createSolanaReader({ endpoint: '/api/rpc', fetch })
    const asked = [swap, approve, failed, stake, sent, swap].map(
      (t) => (t.result as { transaction: { signatures: string[] } }).transaction.signatures[0]!,
    )
    const read = await reader.readTransactions(asked)
    expect(requests.map((r) => r.length)).toEqual([5, 1])
    expect(requests.flat()[0]).toEqual({
      method: 'getTransaction',
      params: [
        asked[0],
        { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' },
      ],
    })
    expect(read.map((t) => t.signature)).toEqual(asked)
  })

  it('turns a transaction into plain values: fee, balances in bigint, every instruction', async () => {
    const { fetch } = activityRpc()
    const [tx] = await createSolanaReader({ endpoint: '/api/rpc', fetch }).readTransactions([
      (swap.result as { transaction: { signatures: string[] } }).transaction.signatures[0]!,
    ])
    expect(tx).toMatchObject({
      at: Date.UTC(2026, 11, 14, 13, 42) / 1000,
      failed: false,
      fee: 85_000n,
    })
    expect(tx!.accounts[0]).toBe(WALLET)
    expect(tx!.preBalances[0]! - tx!.postBalances[0]!).toBe(2_500_085_000n)
    expect(tx!.postTokenBalances[0]).toEqual({
      accountIndex: 1,
      mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      owner: WALLET,
      amount: 1_840_000_000n,
      decimals: 6,
    })
    // Three top-level instructions, then the two inner ones of the swap.
    expect(tx!.instructions.map((i) => i.type)).toEqual([null, null, null, 'transfer', 'transfer'])
    expect(tx!.instructions[4]).toMatchObject({
      program: 'spl-token',
      info: { amount: '391000000' },
    })
  })

  it('reads a failed transaction as failed', async () => {
    const { fetch } = activityRpc()
    const [tx] = await createSolanaReader({ endpoint: '/api/rpc', fetch }).readTransactions([
      (failed.result as { transaction: { signatures: string[] } }).transaction.signatures[0]!,
    ])
    expect(tx).toMatchObject({ failed: true, fee: 45_000n })
  })
})
