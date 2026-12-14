// The Activity model's Approve finder (ADRs 0004, 0015): whether a transaction gave this Delegate
// its Permission on this Token account, through `Approve` or `ApproveChecked` under either token
// program, at the top level or inside another app's instruction. Pure: no I/O.
import {
  TOKEN_2022_PROGRAM,
  TOKEN_PROGRAM,
  type RpcInstruction,
  type RpcTransaction,
} from '../adapters/solana-reader.ts'

export type { RpcTransaction }

const APPROVALS = new Set(['approve', 'approveChecked'])
const TOKEN_PROGRAMS = new Set([TOKEN_PROGRAM, TOKEN_2022_PROGRAM])

/** The transaction's time, in Unix seconds, if it holds that Approve; otherwise null. */
export function approvalTime(
  transaction: RpcTransaction | null,
  target: { tokenAccount: string; delegate: string },
): number | null {
  if (!transaction || transaction.meta.err !== null) return null
  const all: RpcInstruction[] = [
    ...transaction.transaction.message.instructions,
    ...(transaction.meta.innerInstructions ?? []).flatMap((group) => group.instructions),
  ]
  const found = all.some(
    (instruction) =>
      TOKEN_PROGRAMS.has(instruction.programId) &&
      APPROVALS.has(instruction.parsed?.type ?? '') &&
      instruction.parsed?.info?.source === target.tokenAccount &&
      instruction.parsed?.info?.delegate === target.delegate,
  )
  return found ? transaction.blockTime : null
}
