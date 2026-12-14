import { decodeBase58 } from '../adapters/base58.ts'

/** True for text that is a Solana address: base58 that decodes to 32 bytes (ADR 0015). */
export function isSolanaAddress(text: string): boolean {
  if (text.length < 32 || text.length > 44) return false
  return decodeBase58(text)?.length === 32
}
