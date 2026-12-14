import { describe, expect, it } from 'vitest'
import collectible from '../../fixtures/rpc/getAccountInfo.sol-name-collectible.json'
import maria from '../../fixtures/rpc/getAccountInfo.sol-name.json'
import nothing from '../../fixtures/rpc/getAccountInfo.empty.json'
import { createSolNames, nameAccountAddress } from './sol-names.ts'
import { createSolanaReader } from './solana-reader.ts'

const WALLET = '7Fq3dGMdXn4LZfh1WnNwmrSQaNt6Fb3JYm1CQKxNpVrB'
// Name accounts, as @solana/web3.js `findProgramAddressSync` derives them with the SNS seeds.
const MARIA_ACCOUNT = 'FQm1cCuZiNrtKpJZ5KpgCcK5kgLF6wgDCMuzH5XAEoTM'
const GALLERY_ACCOUNT = 'GhtYXZJbMeY4Jz7JkhVXwBPfg1xpaNMLqfyzuxkDQ6sX'

/** The proxy answering `getAccountInfo` from a Capture per address, and nothing for the rest. */
function fakeRpc(captures: Record<string, unknown>) {
  const asked: unknown[] = []
  const fetch = async (_url: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as { method: string; params: unknown[] }
    asked.push(body)
    return Response.json(captures[String(body.params[0])] ?? nothing)
  }
  const reader = createSolanaReader({ endpoint: '/api/rpc', fetch })
  return { names: createSolNames({ reader }), asked }
}

describe('.sol resolver', () => {
  it.each(['bonfida', 'bonfida.sol', 'Bonfida.SOL '])(
    'derives the name account of %s as the SNS SDK publishes it',
    async (name) => {
      // js/tests/derivation.test.ts in github.com/Bonfida/sns-sdk.
      expect(await nameAccountAddress(name)).toBe('Crf8hzfthWGbGbLTVCiqRqV5MVnbpHB1L9KQMd6gsinb')
    },
  )

  it('resolves a name to the Wallet that owns its name account, in one read', async () => {
    const { names, asked } = fakeRpc({ [MARIA_ACCOUNT]: maria })
    expect(await names.resolve('maria.sol')).toEqual({ kind: 'found', address: WALLET })
    expect(asked).toEqual([
      expect.objectContaining({
        method: 'getAccountInfo',
        params: [MARIA_ACCOUNT, { encoding: 'base64', commitment: 'confirmed' }],
      }),
    ])
  })

  it('says a name held as a collectible is not a Wallet', async () => {
    const { names } = fakeRpc({ [GALLERY_ACCOUNT]: collectible })
    expect(await names.resolve('gallery.sol')).toEqual({ kind: 'collectible' })
  })

  it('says a name nobody registered is unknown', async () => {
    const { names } = fakeRpc({})
    expect(await names.resolve('nobody-has-this-name.sol')).toEqual({ kind: 'unknown' })
  })

  it('never reads for a subdomain or a name with odd characters', async () => {
    const { names, asked } = fakeRpc({})
    expect(await names.resolve('dex.bonfida.sol')).toEqual({ kind: 'unknown' })
    expect(await names.resolve('.sol')).toEqual({ kind: 'unknown' })
    expect(await names.resolve('ma ria.sol')).toEqual({ kind: 'unknown' })
    expect(asked).toEqual([])
  })

  it('lets a failed read through, so the lookup can say the connection is busy', async () => {
    const reader = createSolanaReader({
      endpoint: '/api/rpc',
      fetch: async () => new Response('', { status: 429 }),
    })
    await expect(createSolNames({ reader }).resolve('maria.sol')).rejects.toThrow()
  })
})
