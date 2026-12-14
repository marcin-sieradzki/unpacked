// Base58, as Solana writes addresses and signatures.
const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'

/** The bytes of a base58 string, or null when it has a character base58 never uses. */
export function decodeBase58(text: string): Uint8Array | null {
  let n = 0n
  for (const char of text) {
    const digit = ALPHABET.indexOf(char)
    if (digit < 0) return null
    n = n * 58n + BigInt(digit)
  }
  const bytes: number[] = []
  while (n > 0n) {
    bytes.unshift(Number(n & 255n))
    n >>= 8n
  }
  for (const char of text) {
    if (char !== '1') break
    bytes.unshift(0)
  }
  return Uint8Array.from(bytes)
}

/** The base58 text of some bytes. */
export function encodeBase58(bytes: Uint8Array): string {
  let n = 0n
  for (const byte of bytes) n = (n << 8n) + BigInt(byte)
  let text = ''
  while (n > 0n) {
    text = ALPHABET[Number(n % 58n)] + text
    n /= 58n
  }
  for (const byte of bytes) {
    if (byte !== 0) break
    text = '1' + text
  }
  return text
}
