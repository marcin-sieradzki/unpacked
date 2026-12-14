// Seam 8 (docs/testing-seams.md): the lookup reads what Permissions need after the Token accounts,
// and dates a visible Permission lazily, bounded (ADRs 0004, 0015).
import { describe, expect, it } from 'vitest'
import {
  createLookup,
  type PermissionReads,
  type RpcTransaction,
  type TokenAccount,
} from './lookup.ts'

const WALLET = '7Fq3dGMdXn4LZfh1WnNwmrSQaNt6Fb3JYm1CQKxNpVrB'
const JUP = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'
const PYUSD = '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo'
const NFT = 'BsK9QFAKu5tFQwKE1ktMVMS1QGmXXGiZUfXQ5dBvSKF1'
const APP = '9xQez46RfAc3UhBJWtKFppwU8jH2mQZjQ8FJqd81P4tR'
const LISTING = 'HQXseKRnRjNSY9ndNWU6C5ZzToPzL7ySS1kocphYhwvV'
const MARKET = 'TCMPhJdwDryooaGtiocG1u3xcYbRpiJzb283XfCZsDp'
const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'

const accounts: TokenAccount[] = [
  {
    address: 'jupAcct',
    mint: JUP,
    program: 'token',
    amount: 5n,
    decimals: 6,
    delegate: APP,
    delegatedAmount: 5n,
  },
  {
    address: 'nftAcct',
    mint: NFT,
    program: 'token',
    amount: 1n,
    decimals: 0,
    delegate: LISTING,
    delegatedAmount: 1n,
  },
  {
    address: 'pyusdAcct',
    mint: PYUSD,
    program: 'token-2022',
    amount: 9n,
    decimals: 6,
    delegate: null,
    delegatedAmount: 0n,
  },
]

/** A transaction that approved `delegate` on `source` at `blockTime`, or did something else. */
const tx = (blockTime: number, approve?: { source: string; delegate: string }): RpcTransaction => ({
  blockTime,
  meta: { err: null, innerInstructions: [] },
  transaction: {
    signatures: [`sig${blockTime}`],
    message: {
      instructions: [
        approve
          ? { programId: TOKEN, parsed: { type: 'approve', info: approve } }
          : { programId: TOKEN, parsed: { type: 'transfer', info: {} } },
      ],
    },
  },
})

function setup(reads: Partial<PermissionReads> = {}, history: RpcTransaction[] = []) {
  const calls: string[] = []
  const reader: PermissionReads = {
    async readAccountFacts(addresses) {
      calls.push(`facts ${addresses.join(',')}`)
      return new Map([
        [APP, null],
        [LISTING, { owner: MARKET, permanentDelegate: null }],
        [PYUSD, { owner: 'Tokenz', permanentDelegate: 'Creator' }],
      ])
    },
    async readCollectibleNames(mints) {
      calls.push(`names ${mints.join(',')}`)
      return new Map([[NFT, 'Mad Lads #4127']])
    },
    async readSignatures(address, limit) {
      calls.push(`signatures ${address} ${limit}`)
      return history.map((t) => ({
        signature: t.transaction.signatures[0]!,
        blockTime: t.blockTime,
        failed: false,
      }))
    },
    async readTransaction(signature) {
      calls.push(`transaction ${signature}`)
      return history.find((t) => t.transaction.signatures[0] === signature) ?? null
    },
    ...reads,
  }
  const lookup = createLookup({
    reader: {
      classify: async () => ({ kind: 'wallet', lamports: 1n }),
      readTokenAccounts: async () => accounts,
      readStaking: async () => ({ epoch: 768n, accounts: [] }),
    },
    tokens: { read: async () => ({ failed: false }) },
    hash: { read: () => '', write: () => {} },
    permissions: {
      reader,
      known: [
        {
          name: 'A marketplace',
          kind: 'marketplace',
          why: 'Expected.',
          match: { program: MARKET },
          source: 'https://example.org',
        },
      ],
    },
  })
  const loaded = () => {
    const state = lookup.getState()
    if (state.kind !== 'loaded') throw new Error(`not loaded: ${state.kind}`)
    return state
  }
  return { lookup, calls, loaded }
}

describe('Lookup flow: Permissions', () => {
  it('reads Delegates and Token-2022 mints in one call, names delegated Collectibles, and levels them', async () => {
    const { lookup, calls, loaded } = setup()
    await lookup.lookUp(WALLET)
    expect(calls).toEqual([`facts ${APP},${LISTING},${PYUSD}`, `names ${NFT}`])
    const { wallet } = loaded()
    expect(wallet.permissions?.map((p) => [p.tokenAccount, p.level, p.who.kind, p.token])).toEqual([
      ['jupAcct', 'red', 'unknown', { kind: 'coin', symbol: 'JUP' }],
      ['nftAcct', 'green', 'known', { kind: 'collectible', name: 'Mad Lads #4127' }],
    ])
    expect(wallet.holdings.find((h) => h.id === PYUSD)?.creatorCanMove).toBe(true)
    expect(wallet.thingsToCheck).toBe(1)
  })

  it('still lists every Permission, as unknown apps, when those reads fail', async () => {
    const { lookup, loaded } = setup({
      readAccountFacts: async () => {
        throw new Error('busy')
      },
      readCollectibleNames: async () => {
        throw new Error('busy')
      },
    })
    await lookup.lookUp(WALLET)
    expect(loaded().wallet.permissions?.map((p) => [p.level, p.who.kind, p.token])).toEqual([
      ['red', 'unknown', { kind: 'coin', symbol: 'JUP' }],
      ['red', 'unknown', { kind: 'collectible', name: null }],
    ])
  })
})

describe('Lookup flow: approval dates', () => {
  it('reads 10 signatures and the transactions one at a time, stopping at the Approve', async () => {
    const history = [
      tx(300),
      tx(200, { source: 'jupAcct', delegate: APP }),
      tx(100, { source: 'jupAcct', delegate: APP }),
    ]
    const { lookup, calls, loaded } = setup({}, history)
    await lookup.lookUp(WALLET)
    calls.length = 0
    const finding = lookup.findApprovalDate('jupAcct')
    expect(loaded().approvals.get('jupAcct')).toEqual({ kind: 'looking' })
    await finding
    expect(loaded().approvals.get('jupAcct')).toEqual({ kind: 'found', at: 200_000 })
    expect(calls).toEqual(['signatures jupAcct 10', 'transaction sig300', 'transaction sig200'])

    // Asked again, it reads nothing more.
    await lookup.findApprovalDate('jupAcct')
    expect(calls).toHaveLength(3)
  })

  it('says some time ago when the Approve is not among the latest, or the reads fail', async () => {
    const history = Array.from({ length: 10 }, (_, n) => tx(1000 - n))
    const { lookup, calls, loaded } = setup({}, history)
    await lookup.lookUp(WALLET)
    await lookup.findApprovalDate('jupAcct')
    expect(loaded().approvals.get('jupAcct')).toEqual({ kind: 'unknown' })
    expect(calls.filter((c) => c.startsWith('transaction'))).toHaveLength(10)

    const failing = setup({
      readSignatures: async () => {
        throw new Error('busy')
      },
    })
    await failing.lookup.lookUp(WALLET)
    await failing.lookup.findApprovalDate('jupAcct')
    expect(failing.loaded().approvals.get('jupAcct')).toEqual({ kind: 'unknown' })
  })

  it('reads nothing for a Token account without a Permission', async () => {
    const { lookup, calls } = setup()
    await lookup.lookUp(WALLET)
    calls.length = 0
    await lookup.findApprovalDate('pyusdAcct')
    expect(calls).toEqual([])
  })
})
