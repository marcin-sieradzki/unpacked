// The Demo wallet's Base side (ADRs 0009, 0013): fixed ETH and USDC, as if Phantom already shared
// its Base address. Nothing reaches Base, and ethers never loads.
import type { BaseReader } from './base-reader.ts'

/** A placeholder Base address: nobody's. */
export const DEMO_BASE_ADDRESS = '0xDe30000000000000000000000000000000000001'

const BASE_DELAY_MS = 500

export function createDemoBaseReader(options: { sleep(ms: number): Promise<void> }): BaseReader {
  return {
    available: () => true,
    sharedAddress: async () => DEMO_BASE_ADDRESS,
    askAddress: async () => DEMO_BASE_ADDRESS,
    async balances() {
      await options.sleep(BASE_DELAY_MS)
      // 0.42 ETH in wei and 180.25 USDC (6 decimals).
      return { eth: 420_000_000_000_000_000n, usdc: 180_250_000n }
    },
  }
}
