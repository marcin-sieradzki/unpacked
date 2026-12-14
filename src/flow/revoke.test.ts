// Seam 7 (docs/testing-seams.md): the Revoke flow with a fake Wallet port and a fake RPC behind the
// real Solana reader: simulation failure, rejection, confirmation, expiry, "Take back all" in
// batches of 10, and the re-read (ADR 0005).
import { describe, expect, it } from 'vitest'
import type { Instruction, RevokeReads, SignatureStatus } from '../model/revoke.ts'
import type { ConnectionState } from './connection.ts'
import type { LookupState, Permission, TokenAccount } from './lookup.ts'
import { createRevoke, type RevokeStatus } from './revoke.ts'

const OWNER = '7Fq3dGMdXn4LZfh1WnNwmrSQaNt6Fb3JYm1CQKxNpVrB'
const SOMEONE_ELSE = '9xQez46RfAc3UhBJWtKFppwU8jH2mQZjQ8FJqd81P4tR'
const BLOCKHASH = 'BXZmbD1Z2HfgsXRCoZgG8GndeBwJUdi5WCEbzyzs1BWD'
const LAST_VALID = 1000

const permission = (tokenAccount: string, level: Permission['level'] = 'red'): Permission => ({
  tokenAccount,
  program: 'token',
  mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
  delegate: SOMEONE_ELSE,
  level,
  who: { kind: 'unknown' },
  token: { kind: 'coin', symbol: 'JUP' },
  amount: 5n,
  delegatedAmount: 5n,
  decimals: 6,
  unlimited: false,
})

type Status = SignatureStatus

/**
 * A fake RPC behind the Revoke's reads. Each poll takes the next signature status and block height
 * from its script; the last one repeats.
 */
function fakeRpc(script: { simulationError?: unknown; statuses?: Status[]; heights?: number[] }) {
  const calls: { method: string; params: unknown[] }[] = []
  let polls = 0
  const statuses = script.statuses ?? ['confirmed']
  const heights = script.heights ?? [900]
  const at = <T>(list: T[], n: number) => list[Math.min(n, list.length - 1)]!
  const reader: RevokeReads = {
    async latestBlockhash() {
      calls.push({ method: 'getLatestBlockhash', params: [] })
      return { blockhash: BLOCKHASH, lastValidBlockHeight: LAST_VALID }
    },
    async simulate(transaction) {
      calls.push({ method: 'simulateTransaction', params: [[...transaction]] })
      return script.simulationError ?? null
    },
    async signatureStatus(signature) {
      calls.push({ method: 'getSignatureStatuses', params: [signature] })
      return at(statuses, polls++)
    },
    async blockHeight() {
      calls.push({ method: 'getBlockHeight', params: [] })
      return at(heights, polls - 1)
    },
    async readTokenAccountsAt(addresses) {
      calls.push({ method: 'getMultipleAccounts', params: [addresses] })
      return new Map(
        addresses.map((address) => [
          address,
          {
            address,
            mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
            program: 'token' as const,
            amount: 5n,
            decimals: 6,
            delegate: null,
            delegatedAmount: 0n,
          },
        ]),
      )
    },
  }
  return { reader, calls }
}

/** What a wallet's error looks like through the Wallet port (ADR 0011). */
const walletError = (reason: 'rejected' | 'failed') => Object.assign(new Error(reason), { reason })

function setup(options: {
  rpc?: Parameters<typeof fakeRpc>[0]
  permissions?: Permission[]
  connected?: string
  sign?: (transaction: Uint8Array) => Promise<string>
}) {
  const { reader, calls } = fakeRpc(options.rpc ?? {})
  const permissions = options.permissions ?? [permission('jupAcct')]
  const lookupState = {
    kind: 'loaded',
    address: OWNER,
    wallet: { permissions },
  } as unknown as LookupState
  const connectionState: ConnectionState = {
    wallets: [],
    status: { kind: 'connected', address: options.connected ?? OWNER },
  }
  const builds: Instruction[][] = []
  const signed: number[] = []
  const reread: ReadonlyMap<string, TokenAccount | null>[] = []
  const sleeps: number[] = []
  const revoke = createRevoke({
    reader,
    wallet: {
      async signAndSendTransaction(transaction) {
        signed.push(transaction[0]!)
        return options.sign ? options.sign(transaction) : `sig${transaction[0]}`
      },
    },
    async build(request) {
      expect(request.feePayer).toBe(OWNER)
      expect(request.blockhash).toBe(BLOCKHASH)
      builds.push([...request.instructions])
      return Uint8Array.of(builds.length)
    },
    lookup: {
      getState: () => lookupState,
      replaceTokenAccounts: (updated) => void reread.push(updated),
    },
    connection: { getState: () => connectionState },
    sleep: async (ms) => void sleeps.push(ms),
  })
  /** Every status a Token account's row went through, in order. */
  const seen = new Map<string, RevokeStatus['kind'][]>()
  revoke.subscribe(() => {
    for (const [account, row] of revoke.getState().rows) {
      const list = seen.get(account) ?? []
      if (list.at(-1) !== row.status.kind) list.push(row.status.kind)
      seen.set(account, list)
    }
  })
  return { revoke, calls, builds, signed, reread, sleeps, seen }
}

const methods = (calls: { method: string }[]) => calls.map((c) => c.method)

describe('Revoke flow', () => {
  it('checks, waits for the wallet, confirms and re-reads the Token account', async () => {
    const t = setup({
      rpc: { statuses: ['unknown', 'processed', 'confirmed'] },
    })
    await t.revoke.takeBack('jupAcct')

    expect(t.seen.get('jupAcct')).toEqual(['checking', 'waiting', 'confirming', 'done'])
    expect(t.builds).toHaveLength(1)
    expect(t.builds[0]![0]!.keys[0]!.pubkey).toBe('jupAcct')
    const simulation = t.calls.find((c) => c.method === 'simulateTransaction')!
    // The very bytes the wallet is then asked to sign.
    expect(simulation.params).toEqual([[1]])
    // Polled every 2 s until confirmed: three polls.
    expect(t.sleeps).toEqual([2000, 2000, 2000])
    expect(methods(t.calls).filter((m) => m === 'getSignatureStatuses')).toHaveLength(3)
    expect(t.calls.find((c) => c.method === 'getSignatureStatuses')!.params[0]).toBe('sig1')
    // Only the touched account is read again, and its Delegate is gone.
    expect(t.calls.at(-1)).toEqual({ method: 'getMultipleAccounts', params: [['jupAcct']] })
    expect(t.reread).toHaveLength(1)
    expect(t.reread[0]!.get('jupAcct')).toMatchObject({ delegate: null, delegatedAmount: 0n })
  })

  it('stops before the wallet when the simulation says it would fail', async () => {
    const t = setup({ rpc: { simulationError: { InstructionError: [0, 'Custom'] } } })
    await t.revoke.takeBack('jupAcct')

    expect(t.seen.get('jupAcct')).toEqual(['checking', 'failed'])
    expect(t.revoke.getState().rows.get('jupAcct')!.status).toEqual({
      kind: 'failed',
      reason: 'would-fail',
    })
    expect(t.signed).toEqual([])
  })

  it('says the person said no when they reject it in the wallet, and polls nothing', async () => {
    const t = setup({
      sign: async () => {
        throw walletError('rejected')
      },
    })
    await t.revoke.takeBack('jupAcct')

    expect(t.seen.get('jupAcct')).toEqual(['checking', 'waiting', 'rejected'])
    expect(methods(t.calls)).not.toContain('getSignatureStatuses')
    expect(t.reread).toEqual([])
  })

  it('fails with the wallet as the reason when the wallet could not send it', async () => {
    const t = setup({
      sign: async () => {
        throw walletError('failed')
      },
    })
    await t.revoke.takeBack('jupAcct')
    expect(t.revoke.getState().rows.get('jupAcct')!.status).toEqual({
      kind: 'failed',
      reason: 'wallet',
    })
  })

  it('calls it expired once the block height passes the last valid one, and re-reads nothing', async () => {
    const t = setup({ rpc: { statuses: ['unknown'], heights: [990, 1000, 1001] } })
    await t.revoke.takeBack('jupAcct')

    expect(t.seen.get('jupAcct')).toEqual(['checking', 'waiting', 'confirming', 'expired'])
    expect(methods(t.calls).filter((m) => m === 'getSignatureStatuses')).toHaveLength(3)
    expect(t.reread).toEqual([])
  })

  it('fails when the transaction landed with an error', async () => {
    const t = setup({
      rpc: { statuses: ['failed'] },
    })
    await t.revoke.takeBack('jupAcct')
    expect(t.revoke.getState().rows.get('jupAcct')!.status).toEqual({
      kind: 'failed',
      reason: 'would-fail',
    })
  })

  it('can try again after it failed', async () => {
    let tries = 0
    const t = setup({
      sign: async () => {
        tries += 1
        if (tries === 1) throw walletError('failed')
        return 'sig'
      },
    })
    await t.revoke.takeBack('jupAcct')
    await t.revoke.takeBack('jupAcct')
    expect(t.seen.get('jupAcct')).toEqual([
      'checking',
      'waiting',
      'failed',
      'checking',
      'waiting',
      'confirming',
      'done',
    ])
  })

  it('takes back all red and amber Permissions, 10 to a transaction, signed one after another', async () => {
    const many = [
      ...Array.from({ length: 11 }, (_, n) => permission(`red${n}`, 'red')),
      permission('amber0', 'amber'),
      permission('listing', 'green'),
    ]
    const t = setup({ permissions: many })
    expect(t.revoke.takeBackAllCount()).toBe(12)
    await t.revoke.takeBackAll()

    expect(t.builds.map((b) => b.length)).toEqual([10, 2])
    expect(t.builds[1]!.map((i) => i.keys[0]!.pubkey)).toEqual(['red10', 'amber0'])
    // The second is signed only after the first was confirmed.
    const order = methods(t.calls)
    expect(order.indexOf('getSignatureStatuses')).toBeLessThan(
      order.lastIndexOf('simulateTransaction'),
    )
    expect(t.signed).toEqual([1, 2])
    expect(t.seen.get('red0')).toEqual(['checking', 'waiting', 'confirming', 'done'])
    expect(t.seen.get('amber0')).toEqual(['checking', 'waiting', 'confirming', 'done'])
    expect(t.seen.has('listing')).toBe(false)
    // Each transaction's accounts are read again.
    expect(t.reread.map((r) => r.size)).toEqual([10, 2])
    expect(t.revoke.takeBackAllCount()).toBe(0)
  })

  it('stops "Take back all" when one transaction is rejected, leaving the rest as they were', async () => {
    const many = Array.from({ length: 12 }, (_, n) => permission(`red${n}`, 'red'))
    const t = setup({
      permissions: many,
      sign: async () => {
        throw walletError('rejected')
      },
    })
    await t.revoke.takeBackAll()
    expect(t.builds).toHaveLength(1)
    expect(t.revoke.getState().rows.get('red0')!.status.kind).toBe('rejected')
    expect(t.revoke.getState().rows.has('red11')).toBe(false)
  })

  it('does nothing unless the Connected wallet is the Wallet on screen', async () => {
    const t = setup({ connected: SOMEONE_ELSE })
    await t.revoke.takeBack('jupAcct')
    await t.revoke.takeBackAll()
    expect(t.calls).toEqual([])
    expect(t.revoke.getState().rows.size).toBe(0)
  })
})
