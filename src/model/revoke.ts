// Revoke instructions, built by hand for the Token account's own program (ADR 0005): the SPL Token
// `Revoke` is instruction index 5 with no other data; its accounts are the Token account (writable)
// and its owner (signer). Pure: no I/O, no Solana library.
import { TOKEN_2022_PROGRAM, TOKEN_PROGRAM, type TokenAccount } from '../adapters/solana-reader.ts'
import type { Instruction } from '../adapters/transaction.ts'

export type { RevokeReads, SignatureStatus } from '../adapters/solana-reader.ts'
export type { Instruction }

const REVOKE = 5

/** At most this many Revokes go in one transaction, signed once (ADR 0005). */
export const REVOKES_PER_TRANSACTION = 10

/** Removes the Delegate from one Token account; the owner signs. */
export function revokeInstruction(
  account: Pick<TokenAccount, 'address' | 'program'>,
  owner: string,
): Instruction {
  return {
    programId: account.program === 'token-2022' ? TOKEN_2022_PROGRAM : TOKEN_PROGRAM,
    keys: [
      { pubkey: account.address, isSigner: false, isWritable: true },
      { pubkey: owner, isSigner: true, isWritable: false },
    ],
    data: Uint8Array.of(REVOKE),
  }
}

/** "Take back all": the Token accounts in groups of at most 10, one transaction each. */
export function revokeBatches<T>(items: readonly T[]): T[][] {
  const batches: T[][] = []
  for (let n = 0; n < items.length; n += REVOKES_PER_TRANSACTION)
    batches.push(items.slice(n, n + REVOKES_PER_TRANSACTION))
  return batches
}
