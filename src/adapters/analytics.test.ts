import { describe, expect, it } from 'vitest'
import { pageViewUrl } from './analytics.ts'

const address = '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU'

describe('the page view sent to Vercel Web Analytics (ADR 0010)', () => {
  it('drops the hash, which carries the address', () => {
    expect(pageViewUrl(`https://unpacked.marcinsieradzki.com/#a=${address}`)).toBe(
      'https://unpacked.marcinsieradzki.com/',
    )
  })

  it('drops a query that might carry an address', () => {
    expect(pageViewUrl(`https://unpacked.marcinsieradzki.com/?a=${address}&x=1#a=name.sol`)).toBe(
      'https://unpacked.marcinsieradzki.com/',
    )
  })

  it('keeps ?demo, which says nothing about anyone', () => {
    expect(
      pageViewUrl(`https://unpacked.marcinsieradzki.com/?demo&a=${address}#a=${address}`),
    ).toBe('https://unpacked.marcinsieradzki.com/?demo')
  })

  it('drops anything in the path, too', () => {
    expect(pageViewUrl(`https://unpacked.marcinsieradzki.com/${address}`)).toBe(
      'https://unpacked.marcinsieradzki.com/',
    )
  })
})
