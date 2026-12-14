import { describe, expect, it } from 'vitest'
import { createLookup, type LookupState } from './lookup.ts'

const WALLET = '7Fq3dGMdXn4LZfh1WnNwmrSQaNt6Fb3JYm1CQKxNpVrB'

function setup(
  hash = '',
  readSol: (address: string) => Promise<bigint> = async () => 46_210_000_000n,
) {
  const reads: string[] = []
  const location = { hash }
  const lookup = createLookup({
    reader: {
      readSol: (address) => {
        reads.push(address)
        return readSol(address)
      },
    },
    hash: { read: () => location.hash, write: (value) => (location.hash = value) },
  })
  const states: LookupState[] = []
  lookup.subscribe(() => states.push(lookup.getState()))
  return { lookup, reads, location, states }
}

describe('Lookup flow', () => {
  it('starts on the start screen', () => {
    expect(setup().lookup.getState()).toEqual({ kind: 'start' })
  })

  it.each([
    ['nonsense', 'hello'],
    ['a 0, which base58 never uses', '0Fq3dGMdXn4LZfh1WnNwmrSQaNt6Fb3JYm1CQKxNpVrB'],
    ['too short', '7Fq3dGMdXn4LZfh1WnNwmrSQaNt6Fb3'],
    ['too long', WALLET + 'B'],
    ['an Ethereum address', '0x52908400098527886E0F7030069857D2E4169EE7'],
  ])('answers %s without a network call', async (_label, input) => {
    const { lookup, reads, location } = setup()
    await lookup.lookUp(input)
    expect(lookup.getState()).toEqual({ kind: 'invalid', input })
    expect(reads).toEqual([])
    expect(location.hash).toBe('')
  })

  it('loads the SOL of a valid address and puts it in the hash', async () => {
    const { lookup, reads, location, states } = setup()
    await lookup.lookUp(`  ${WALLET} `)
    expect(reads).toEqual([WALLET])
    expect(location.hash).toBe(`a=${WALLET}`)
    expect(states).toEqual([
      { kind: 'loading', address: WALLET },
      { kind: 'loaded', address: WALLET, lamports: 46_210_000_000n },
    ])
  })

  it('loads the address in the hash on start', async () => {
    const { lookup, reads } = setup(`#a=${WALLET}`)
    await lookup.start()
    expect(reads).toEqual([WALLET])
    expect(lookup.getState()).toEqual({
      kind: 'loaded',
      address: WALLET,
      lamports: 46_210_000_000n,
    })
  })

  it('stays on the start screen with no address in the hash', async () => {
    const { lookup, reads } = setup('')
    await lookup.start()
    expect(reads).toEqual([])
    expect(lookup.getState()).toEqual({ kind: 'start' })
  })

  it('says the read failed when the proxy does', async () => {
    const { lookup } = setup('', async () => {
      throw new Error('busy')
    })
    await lookup.lookUp(WALLET)
    expect(lookup.getState()).toEqual({ kind: 'failed', address: WALLET })
  })

  it('keeps only the latest lookup when an older answer comes late', async () => {
    const other = 'HdsvbydkSRRsk1cK8gm7tNhYMwhpXyC4Qfzi9KJBerFt'
    let release: (value: bigint) => void = () => {}
    const { lookup } = setup('', (address) =>
      address === WALLET ? new Promise((resolve) => (release = resolve)) : Promise.resolve(5n),
    )
    const first = lookup.lookUp(WALLET)
    await lookup.lookUp(other)
    release(1n)
    await first
    expect(lookup.getState()).toEqual({ kind: 'loaded', address: other, lamports: 5n })
  })
})
