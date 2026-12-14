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
import assetBatch from '../../fixtures/rpc/getAssetBatch.json'
import multipleAccounts from '../../fixtures/rpc/getMultipleAccounts.json'
import tokenAccountSignatures from '../../fixtures/rpc/getSignaturesForAddress.token-account.json'
import approveTx from '../../fixtures/rpc/getTransaction.json'
import epochInfo from '../../fixtures/rpc/getEpochInfo.json'
import stakeAccounts from '../../fixtures/rpc/getProgramAccounts.json'
import noStakeAccounts from '../../fixtures/rpc/getProgramAccounts.empty.json'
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
  const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'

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

describe('Solana reader: Delegates, mints and Collectibles for Permissions (ADR 0004)', () => {
  const DELEGATE = 'Cw3pc33CPqmDZV8rLeZ8voh5s7GPoWTJQw4niymqfeo'
  const PYUSD = '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo'

  it('reads each account’s owning program and a mint’s Permanent delegate in one call', async () => {
    const { fetch, requests } = fakeRpc(multipleAccounts)
    const reader = createSolanaReader({ endpoint: '/api/rpc', fetch })
    const facts = await reader.readAccountFacts([DELEGATE, PYUSD])
    expect(facts).toEqual(
      new Map([
        [DELEGATE, { owner: '11111111111111111111111111111111', permanentDelegate: null }],
        [
          PYUSD,
          {
            owner: 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb',
            permanentDelegate: '2apBGMsS6ti9RyF5TwQTDswXBWskiJP2LD4cUEDqYJjk',
          },
        ],
      ]),
    )
    expect(requests.map((r) => r.body)).toEqual([
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'getMultipleAccounts',
        params: [[DELEGATE, PYUSD], { encoding: 'jsonParsed', commitment: 'confirmed' }],
      },
    ])
  })

  it('asks at most 20 accounts a call, the proxy’s cap, and maps an address with no account to null', async () => {
    const asked: string[][] = []
    const fetch = async (_url: string, init?: RequestInit) => {
      const keys = (JSON.parse(String(init?.body)) as { params: [string[]] }).params[0]
      asked.push(keys)
      return Response.json({ jsonrpc: '2.0', id: 1, result: { value: keys.map(() => null) } })
    }
    const reader = createSolanaReader({ endpoint: '/api/rpc', fetch })
    const keys = Array.from({ length: 23 }, (_, n) => `Key${n}`)
    const facts = await reader.readAccountFacts(keys)
    expect(asked.map((k) => k.length)).toEqual([20, 3])
    expect(facts.get('Key22')).toBeNull()
    expect(await reader.readAccountFacts([])).toEqual(new Map())
    expect(asked).toHaveLength(2)
  })

  it('fails when the answer does not match the addresses asked', async () => {
    const reader = createSolanaReader({
      endpoint: '/api/rpc',
      fetch: fakeRpc(multipleAccounts).fetch,
    })
    await expect(reader.readAccountFacts([DELEGATE])).rejects.toThrow()
  })

  it('names Collectibles through DAS getAssetBatch, by id', async () => {
    const { fetch, requests } = fakeRpc(assetBatch)
    const reader = createSolanaReader({ endpoint: '/api/rpc', fetch })
    const MAD = 'BsK9QFAKu5tFQwKE1ktMVMS1QGmXXGiZUfXQ5dBvSKF1'
    const GONE = 'EKcWbPaPfATPXx4GSPZrTS7X2k4yqefr3SQTpU3jqGcD'
    expect(await reader.readCollectibleNames([MAD, GONE])).toEqual(
      new Map([[MAD, 'Mad Lads #4127']]),
    )
    expect(requests[0]?.body).toMatchObject({
      method: 'getAssetBatch',
      params: { ids: [MAD, GONE] },
    })
  })

  it('reads a Token account’s latest signatures and one transaction, to date a Permission', async () => {
    const JUP_ACCOUNT = '5BDL678nQEUdSATkusHwmti7i8u7DPszhjHjXB9qeQoK'
    const sigs = fakeRpc(tokenAccountSignatures)
    const reader = createSolanaReader({ endpoint: '/api/rpc', fetch: sigs.fetch })
    const list = await reader.readSignatures(JUP_ACCOUNT, 10)
    expect(list).toEqual([
      { signature: tokenAccountSignatures.result[0]!.signature, at: 1_794_560_820, failed: false },
    ])
    expect(sigs.requests[0]?.body).toMatchObject({
      method: 'getSignaturesForAddress',
      params: [JUP_ACCOUNT, { limit: 10, commitment: 'confirmed' }],
    })

    // A fresh reader's first call has id 1, as the Capture answers.
    const tx = fakeRpc([approveTx])
    const txReader = createSolanaReader({ endpoint: '/api/rpc', fetch: tx.fetch })
    const [read] = await txReader.readTransactions([list[0]!.signature])
    expect(read?.instructions[0]?.type).toBe('approve')
    expect(tx.requests[0]?.body).toMatchObject([
      {
        method: 'getTransaction',
        params: [
          list[0]!.signature,
          { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' },
        ],
      },
    ])
  })
})

describe('Solana reader: Stake accounts', () => {
  const STAKE = 'Stake11111111111111111111111111111111111111'

  function stakeRpc() {
    const calls: { method: string; params: unknown[] }[] = []
    const fetch = async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { method: string; params: unknown[] }
      calls.push({ method: body.method, params: body.params })
      return Response.json(body.method === 'getEpochInfo' ? epochInfo : stakeAccounts)
    }
    return { fetch, calls }
  }

  it('asks for the Stake accounts the Wallet can withdraw, as the proxy requires (ADR 0008)', async () => {
    const { fetch, calls } = stakeRpc()
    await createSolanaReader({ endpoint: '/api/rpc', fetch }).readStaking(WALLET)
    expect(calls).toContainEqual({
      method: 'getProgramAccounts',
      params: [
        STAKE,
        {
          encoding: 'jsonParsed',
          commitment: 'confirmed',
          filters: [{ dataSize: 200 }, { memcmp: { offset: 44, bytes: WALLET } }],
        },
      ],
    })
    expect(calls.map((c) => c.method).sort()).toEqual(['getEpochInfo', 'getProgramAccounts'])
  })

  it('reads the epoch and each Stake account’s SOL, validator and epochs as bigint', async () => {
    const staking = await createSolanaReader({
      endpoint: '/api/rpc',
      fetch: stakeRpc().fetch,
    }).readStaking(WALLET)
    expect(staking.epoch).toBe(768n)
    expect(staking.accounts).toHaveLength(5)
    expect(staking.accounts[0]).toEqual({
      address: 'AfsGMFrYmJFMyaSUENRwQ4R6GS9uRujo7GTpMDB92zsB',
      lamports: 25_002_282_880n,
      delegation: {
        voter: 'J1to1yufRnoWn81KYg1XkTWzmKjnYSnmE2VY8DGUJ9Qv',
        activationEpoch: 740n,
        deactivationEpoch: 18_446_744_073_709_551_615n,
      },
    })
    expect(staking.accounts[2]!.delegation?.deactivationEpoch).toBe(768n)
  })

  it('reads a Stake account that was never handed to a validator', async () => {
    const staking = await createSolanaReader({
      endpoint: '/api/rpc',
      fetch: stakeRpc().fetch,
    }).readStaking(WALLET)
    expect(staking.accounts[4]).toEqual({
      address: '7xTRrYKDqNz7PvA2RjGPUrRbUDgfnwC5Q4PbTExGfjaU',
      lamports: 1_002_282_880n,
      delegation: null,
    })
  })

  it('reads no Stake accounts as an empty list', async () => {
    const fetch = async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { method: string }
      return Response.json(body.method === 'getEpochInfo' ? epochInfo : noStakeAccounts)
    }
    const staking = await createSolanaReader({ endpoint: '/api/rpc', fetch }).readStaking(WALLET)
    expect(staking.accounts).toEqual([])
  })

  it('fails when either read fails', async () => {
    const error = { jsonrpc: '2.0', id: 1, error: { code: -32005, message: 'busy' } }
    await expect(
      createSolanaReader({ endpoint: '/api/rpc', fetch: fakeRpc(error).fetch }).readStaking(WALLET),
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

describe('Solana reader: a Revoke’s calls (ADR 0005)', () => {
  const result = (value: unknown) => ({ jsonrpc: '2.0', id: 1, result: value })

  it('simulates the unsigned bytes as base64, without checking signatures or swapping the blockhash', async () => {
    const { fetch, requests } = fakeRpc(
      result({ context: { slot: 1 }, value: { err: null, logs: [] } }),
    )
    const reader = createSolanaReader({ endpoint: '/api/rpc', fetch })
    expect(await reader.simulate(Uint8Array.of(1, 2, 255))).toBeNull()
    expect(requests[0]!.body).toMatchObject({
      method: 'simulateTransaction',
      params: [
        'AQL/',
        expect.objectContaining({
          encoding: 'base64',
          sigVerify: false,
          replaceRecentBlockhash: false,
        }),
      ],
    })
  })

  it('gives back the error of a simulation that would fail', async () => {
    const err = { InstructionError: [0, { Custom: 4 }] }
    const { fetch } = fakeRpc(result({ context: { slot: 1 }, value: { err, logs: [] } }))
    expect(
      await createSolanaReader({ endpoint: '/api/rpc', fetch }).simulate(Uint8Array.of(1)),
    ).toEqual(err)
  })

  it('reads a signature’s status: unknown, processed, confirmed, finalized or failed', async () => {
    const status = async (value: unknown) => {
      const { fetch } = fakeRpc(result({ context: { slot: 1 }, value: [value] }))
      return createSolanaReader({ endpoint: '/api/rpc', fetch }).signatureStatus('sig')
    }
    expect(await status(null)).toBe('unknown')
    expect(await status({ err: null, confirmationStatus: 'processed' })).toBe('processed')
    expect(await status({ err: null, confirmationStatus: 'confirmed' })).toBe('confirmed')
    expect(await status({ err: null, confirmationStatus: 'finalized' })).toBe('confirmed')
    expect(
      await status({ err: { InstructionError: [0, 'X'] }, confirmationStatus: 'confirmed' }),
    ).toBe('failed')
  })

  it('reads the latest blockhash and the block height', async () => {
    const blockhash = {
      blockhash: 'BXZmbD1Z2HfgsXRCoZgG8GndeBwJUdi5WCEbzyzs1BWD',
      lastValidBlockHeight: 300,
    }
    const one = fakeRpc(result({ context: { slot: 1 }, value: blockhash }))
    expect(await createSolanaReader({ endpoint: '/', fetch: one.fetch }).latestBlockhash()).toEqual(
      blockhash,
    )
    const two = fakeRpc(result(299))
    expect(await createSolanaReader({ endpoint: '/', fetch: two.fetch }).blockHeight()).toBe(299)
  })

  it('reads touched Token accounts again, under either program, null for one that is gone', async () => {
    const [usdc] = tokenAccounts.result.value
    const [pyusd] = token2022Accounts.result.value
    const { fetch, requests } = fakeRpc(
      result({ context: { slot: 1 }, value: [usdc!.account, pyusd!.account, null] }),
    )
    const accounts = await createSolanaReader({ endpoint: '/', fetch }).readTokenAccountsAt([
      usdc!.pubkey,
      pyusd!.pubkey,
      'gone',
    ])
    expect(requests[0]!.body).toMatchObject({
      method: 'getMultipleAccounts',
      params: [[usdc!.pubkey, pyusd!.pubkey, 'gone'], { encoding: 'jsonParsed' }],
    })
    expect(accounts.get(usdc!.pubkey)).toMatchObject({ program: 'token', decimals: 6 })
    expect(accounts.get(pyusd!.pubkey)).toMatchObject({ program: 'token-2022' })
    expect(accounts.get('gone')).toBeNull()
  })
})
