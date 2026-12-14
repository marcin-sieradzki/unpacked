// The .sol resolver (ADR 0014): a .sol name to the Wallet that owns it, forward only, without the
// Bonfida SDK and without @solana/web3.js. Hashing is Web Crypto's SHA-256; the program address
// (PDA) search and its ed25519 curve check are below, so the first load stays small (ADR 0013).
//
// Followed from the SNS SDK (github.com/Bonfida/sns-sdk, branch main):
// - https://raw.githubusercontent.com/Bonfida/sns-sdk/main/js/src/constants.ts
//   (HASH_PREFIX "SPL Name Service", NAME_PROGRAM_ID, ROOT_DOMAIN_ACCOUNT, the .sol parent)
// - https://raw.githubusercontent.com/Bonfida/sns-sdk/main/js/src/utils/getHashedNameSync.ts
//   (sha256 of the UTF-8 of prefix + name)
// - https://raw.githubusercontent.com/Bonfida/sns-sdk/main/js/src/utils/getNameAccountKeySync.ts
//   (seeds: hashed name, class or 32 zero bytes, parent)
// - https://raw.githubusercontent.com/Bonfida/sns-sdk/main/js/src/state.ts
//   (the name account: parent, owner, class, 32 bytes each, so the owner is bytes 32 to 64)
// - https://raw.githubusercontent.com/Bonfida/sns-sdk/main/js/src/nft/state.ts and nft/const.ts
//   (a tokenized name's account is owned by its NFT record: the tokenizer program's address
//   from seeds "nft_record" and the name account)
// - https://raw.githubusercontent.com/Bonfida/sns-sdk/main/js/tests/derivation.test.ts
//   (the published vector: bonfida.sol is Crf8hzfthWGbGbLTVCiqRqV5MVnbpHB1L9KQMd6gsinb)
// The SDK's own `resolve` also honours SOL records pointing elsewhere; ADR 0014 takes the owner.
import { decodeBase58, encodeBase58 } from './base58.ts'
import type { SolanaReader } from './solana-reader.ts'

const HASH_PREFIX = 'SPL Name Service'
const NAME_PROGRAM = 'namesLPneVptA9Z5rqUDD9tMTWEJwofgaYwp8cawRkX'
/** The `.sol` parent name account. */
const SOL_PARENT = '58PwtjSDuFHuUkYjH9BYnnQKHfwo9reZhC2zMJv9JPkx'
const NAME_TOKENIZER = 'nftD3vbNkNqfj2Sd3HZwbpw4BxxKWr4AjGb9X38JeZk'

/** What a .sol name points to: a Wallet, a name held as a Collectible, or nothing. */
export type SolName =
  { kind: 'found'; address: string } | { kind: 'collectible' } | { kind: 'unknown' }

const utf8 = (text: string) => new TextEncoder().encode(text)
const key = (address: string) => decodeBase58(address)!

async function sha256(...parts: Uint8Array[]): Promise<Uint8Array> {
  const joined = new Uint8Array(parts.reduce((n, part) => n + part.length, 0))
  let at = 0
  for (const part of parts) {
    joined.set(part, at)
    at += part.length
  }
  return new Uint8Array(await crypto.subtle.digest('SHA-256', joined))
}

// ed25519: an address is a program address only when it is not a point on the curve.
const P = 2n ** 255n - 19n
const mod = (n: bigint) => ((n % P) + P) % P
function pow(base: bigint, exponent: bigint): bigint {
  let result = 1n
  base = mod(base)
  for (; exponent > 0n; exponent >>= 1n, base = mod(base * base))
    if (exponent & 1n) result = mod(result * base)
  return result
}
const D = mod(-121665n * pow(121666n, P - 2n))

/** True when 32 bytes decode to an ed25519 point, as @solana/web3.js `PublicKey.isOnCurve` says. */
function isOnCurve(bytes: Uint8Array): boolean {
  let y = 0n
  for (let i = 31; i >= 0; i--) y = (y << 8n) + BigInt(bytes[i]!)
  const odd = (y >> 255n) & 1n
  y &= (1n << 255n) - 1n
  if (y >= P) return false
  const yy = mod(y * y)
  // x² = (y² - 1) / (d·y² + 1); a point exists when that has a square root.
  const xx = mod((yy - 1n) * pow(D * yy + 1n, P - 2n))
  if (xx === 0n) return odd === 0n
  return pow(xx, (P - 1n) / 2n) === 1n
}

/** The program address for these seeds: the first bump from 255 down that is off the curve. */
async function findProgramAddress(seeds: Uint8Array[], program: string): Promise<string> {
  for (let bump = 255; bump >= 0; bump--) {
    const hash = await sha256(
      ...seeds,
      Uint8Array.of(bump),
      key(program),
      utf8('ProgramDerivedAddress'),
    )
    if (!isOnCurve(hash)) return encodeBase58(hash)
  }
  throw new Error('No program address for these seeds')
}

/** The name without `.sol`, lowercased; null for a subdomain, a blank or a space. */
function label(name: string): string | null {
  const bare = name
    .trim()
    .toLowerCase()
    .replace(/\.sol$/, '')
  return bare && !/[.\s]/.test(bare) ? bare : null
}

/** The address of a .sol name's account, under the .sol parent (ADR 0014). */
export async function nameAccountAddress(name: string): Promise<string | null> {
  const bare = label(name)
  if (bare === null) return null
  const hashed = await sha256(utf8(HASH_PREFIX + bare))
  return findProgramAddress([hashed, new Uint8Array(32), key(SOL_PARENT)], NAME_PROGRAM)
}

export type SolNames = {
  /** One `getAccountInfo`; a failed read throws, so the lookup can say the connection is busy. */
  resolve(name: string): Promise<SolName>
}

export function createSolNames(deps: { reader: Pick<SolanaReader, 'readAccountData'> }): SolNames {
  return {
    async resolve(name) {
      const account = await nameAccountAddress(name)
      if (account === null) return { kind: 'unknown' }
      const data = await deps.reader.readAccountData(account)
      if (data === null || data.length < 64) return { kind: 'unknown' }
      const owner = encodeBase58(data.slice(32, 64))
      const record = await findProgramAddress([utf8('nft_record'), key(account)], NAME_TOKENIZER)
      return owner === record ? { kind: 'collectible' } : { kind: 'found', address: owner }
    },
  }
}
