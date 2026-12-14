// The Activity model's Approve finder (ADRs 0004, 0015): whether a transaction gave this Delegate
// its Permission on this Token account, through `Approve` or `ApproveChecked` under either token
// program, at the top level or inside another app's instruction. Pure: no I/O.
import { TOKEN_2022_PROGRAM, TOKEN_PROGRAM, type Transaction } from '../adapters/solana-reader.ts'

const APPROVALS = new Set(['approve', 'approveChecked'])
const TOKEN_PROGRAMS = new Set([TOKEN_PROGRAM, TOKEN_2022_PROGRAM])

/** The transaction's time, in Unix seconds, if it holds that Approve; otherwise null. */
export function approvalTime(
  transaction: Transaction | null | undefined,
  target: { tokenAccount: string; delegate: string },
): number | null {
  if (!transaction || transaction.failed) return null
  // `instructions` holds each top-level instruction followed by its inner ones.
  const found = transaction.instructions.some(
    (instruction) =>
      TOKEN_PROGRAMS.has(instruction.programId) &&
      APPROVALS.has(instruction.type ?? '') &&
      instruction.info?.source === target.tokenAccount &&
      instruction.info?.delegate === target.delegate,
  )
  return found ? transaction.at : null
}
