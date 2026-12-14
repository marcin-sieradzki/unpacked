// Seam 5 (docs/testing-seams.md): the Activity model's Approve finder, which dates a Permission from
// the Token account's transactions, inner instructions included (ADRs 0004, 0015).
import { describe, expect, it } from 'vitest'
import capture from '../../fixtures/rpc/getTransaction.approve-inner.json'
import { toTransaction, type Transaction } from '../adapters/solana-reader.ts'
import { approvalTime } from './approvals.ts'

const USDC_ACCOUNT = 'DEdycSZFZrJRxDP4sSpJ8W58hF4uUbRkaDVCdDCVRtXQ'
const APP = '9xQez46RfAc3UhBJWtKFppwU8jH2mQZjQ8FJqd81P4tR'
const JUP_ACCOUNT = 'H3zAaEW4SuqkrBEqvKftdvRsHuTEpHTWLTazXzj7duEE'
const OTHER = '6dKA8RPEi71bnpTAyYfhrTk3hwuNYmk36sTPot1bnpQD'
const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PE6Ka8sbHw9NA3t'

const inner = toTransaction('inner', capture.result as Parameters<typeof toTransaction>[1])

/** A transaction with one top-level instruction, as the Solana reader gives it. */
function outer(instruction: unknown, err: unknown = null): Transaction {
  return toTransaction('sig', {
    blockTime: 1_795_884_420,
    meta: { err, fee: 5000, innerInstructions: [] },
    transaction: { signatures: ['sig'], message: { instructions: [instruction as object] } },
  })
}

const approve = (type: string, info: Record<string, unknown>, programId = TOKEN_2022) => ({
  program: 'spl-token-2022',
  programId,
  parsed: { type, info },
  stackHeight: null,
})

describe('Activity model: the Approve finder', () => {
  it('finds an approveChecked inside another app’s instruction (the Capture)', () => {
    // 2026-10-03 18:02 UTC.
    expect(approvalTime(inner, { tokenAccount: USDC_ACCOUNT, delegate: APP })).toBe(1_791_050_520)
  })

  it('finds a top-level approve under either token program', () => {
    const tx = outer(approve('approve', { source: JUP_ACCOUNT, delegate: OTHER, amount: '1' }))
    expect(approvalTime(tx, { tokenAccount: JUP_ACCOUNT, delegate: OTHER })).toBe(1_795_884_420)
  })

  it('needs both the Token account and the Delegate to match', () => {
    expect(approvalTime(inner, { tokenAccount: USDC_ACCOUNT, delegate: OTHER })).toBeNull()
    expect(approvalTime(inner, { tokenAccount: JUP_ACCOUNT, delegate: APP })).toBeNull()
  })

  it('ignores other instructions, other programs and failed transactions', () => {
    const target = { tokenAccount: JUP_ACCOUNT, delegate: OTHER }
    const info = { source: JUP_ACCOUNT, delegate: OTHER, amount: '1' }
    expect(approvalTime(outer(approve('revoke', { source: JUP_ACCOUNT })), target)).toBeNull()
    expect(
      approvalTime(outer(approve('approve', info, 'Fake1111111111111111111111111111')), target),
    ).toBeNull()
    expect(
      approvalTime(outer(approve('approve', info), { InstructionError: [0, 'x'] }), target),
    ).toBeNull()
    expect(approvalTime(null, target)).toBeNull()
  })
})
