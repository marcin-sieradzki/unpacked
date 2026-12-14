// Seam 8 (docs/testing-seams.md): the lookup flow with fake flows in, here the switch between the
// real Wallet and the Demo wallet (ADR 0009).
import { describe, expect, it } from 'vitest'
import { createMode, type DemoFlows, type Flows } from './mode.ts'

function fakeFlows(name: string, log: string[]) {
  return {
    lookup: {
      getState: () => ({ kind: 'start' }) as const,
      subscribe: () => () => {},
      start: async () => void log.push(`${name} lookup start`),
      lookUp: async (input: string) => void log.push(`${name} look up ${input}`),
    },
    connection: {
      getState: () => ({ wallets: [], status: { kind: 'idle' } }) as const,
      subscribe: () => () => {},
      start: async () => void log.push(`${name} connection start`),
      connect: async () => {},
      disconnect: async () => {},
      showMine: async () => {},
      dismiss: () => {},
    },
  }
}

function setup(search: boolean) {
  const log: string[] = []
  const query = { on: search }
  const real = fakeFlows('real', log) as unknown as Flows
  let demos = 0
  const mode = createMode({
    real,
    loadDemo: async () => {
      demos += 1
      return { ...fakeFlows(`demo${demos}`, log), pricesFrom: '2026-12-14' } as unknown as DemoFlows
    },
    query: { read: () => query.on, write: (on) => void (query.on = on) },
  })
  return { mode, log, query, real }
}

describe('Mode', () => {
  it('starts the real Wallet when the page has no ?demo', async () => {
    const { mode, log } = setup(false)
    await mode.start()
    expect(mode.getState()).toMatchObject({ kind: 'real' })
    expect(log).toEqual(['real lookup start', 'real connection start'])
  })

  it('starts straight in the demo with ?demo, and never starts the real Wallet', async () => {
    const { mode, log } = setup(true)
    await mode.start()
    expect(mode.getState()).toMatchObject({ kind: 'demo', pricesFrom: '2026-12-14' })
    expect(log).toEqual(['demo1 connection start'])
  })

  it('enters the demo from a button, writing ?demo, and leaves it through Exit demo', async () => {
    const { mode, log, query } = setup(false)
    await mode.start()
    await mode.enterDemo()
    expect(mode.getState().kind).toBe('demo')
    expect(query.on).toBe(true)

    mode.exitDemo()
    expect(mode.getState().kind).toBe('real')
    expect(query.on).toBe(false)
    // The real Wallet was started once, at the beginning.
    expect(log.filter((line) => line.startsWith('real'))).toHaveLength(2)
  })

  it('starts the real Wallet on leaving a demo the page opened with', async () => {
    const { mode, log } = setup(true)
    await mode.start()
    mode.exitDemo()
    expect(log).toEqual(['demo1 connection start', 'real lookup start', 'real connection start'])
  })

  it('begins every demo from a fresh Demo wallet', async () => {
    const { mode } = setup(false)
    await mode.enterDemo()
    const first = mode.getState().flows
    mode.exitDemo()
    await mode.enterDemo()
    expect(mode.getState().kind).toBe('demo')
    expect(mode.getState().flows).not.toBe(first)
  })

  it('leaves the demo to look up an address typed while in it', async () => {
    const { mode, log } = setup(true)
    await mode.start()
    await mode.lookUp('maria.sol')
    expect(mode.getState().kind).toBe('real')
    expect(log.at(-1)).toBe('real look up maria.sol')
    // A typed lookup wins over the hash the real Wallet would have started from.
    expect(log).not.toContain('real lookup start')
  })
})
