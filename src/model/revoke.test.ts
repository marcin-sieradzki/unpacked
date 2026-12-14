// Seam 6 (docs/testing-seams.md): Revoke instructions. Token accounts in, instructions, batches and
// transactions out; the bytes on the wire checked against Captures of an unsigned Revoke for each
// token program (ADR 0005).
import { describe, expect, it } from 'vitest'
import token2022 from '../../fixtures/rpc/revoke.token-2022.json'
import token from '../../fixtures/rpc/revoke.token.json'
import { buildTransaction } from '../adapters/transaction.ts'
import { revokeBatches, revokeInstruction } from './revoke.ts'

const OWNER = '7Fq3dGMdXn4LZfh1WnNwmrSQaNt6Fb3JYm1CQKxNpVrB'

describe('Revoke instructions', () => {
  it('builds a Revoke for a Token account under the Token program: index 5, account writable, owner signer', () => {
    expect(
      revokeInstruction(
        { address: '74R6HMiKxnPH1kDtKEjzEufgBJiAW11cNVVwydFvdkmS', program: 'token' },
        OWNER,
      ),
    ).toEqual({
      programId: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
      keys: [
        {
          pubkey: '74R6HMiKxnPH1kDtKEjzEufgBJiAW11cNVVwydFvdkmS',
          isSigner: false,
          isWritable: true,
        },
        { pubkey: OWNER, isSigner: true, isWritable: false },
      ],
      data: Uint8Array.of(5),
    })
  })

  it('sends a Token-2022 account’s Revoke to the Token-2022 program', () => {
    const instruction = revokeInstruction(
      { address: 'AStPpaUuYKZysYsnPWYtDEXGLt6qZedFt2dvtjKXT97j', program: 'token-2022' },
      OWNER,
    )
    expect(instruction.programId).toBe('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb')
    expect(instruction.data).toEqual(Uint8Array.of(5))
  })

  it('puts at most 10 Revokes in one transaction', () => {
    const accounts = Array.from({ length: 23 }, (_, n) => `account-${n}`)
    const batches = revokeBatches(accounts)
    expect(batches.map((b) => b.length)).toEqual([10, 10, 3])
    expect(batches.flat()).toEqual(accounts)
    expect(revokeBatches([])).toEqual([])
  })
})

const base64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))

describe('Revoke transactions', () => {
  for (const [program, capture] of [
    ['token', token],
    ['token-2022', token2022],
  ] as const) {
    it(`serializes a ${program} Revoke unsigned, the owner paying, as the Capture has it`, async () => {
      const bytes = await buildTransaction({
        instructions: [
          revokeInstruction({ address: capture.tokenAccount, program }, capture.owner),
        ],
        feePayer: capture.owner,
        blockhash: capture.blockhash,
      })
      expect(base64(bytes)).toBe(capture.transaction)
    })
  }

  it('puts several Revokes in one transaction with one signature', async () => {
    const bytes = await buildTransaction({
      instructions: [
        revokeInstruction({ address: token.tokenAccount, program: 'token' }, token.owner),
        revokeInstruction({ address: token2022.tokenAccount, program: 'token-2022' }, token.owner),
      ],
      feePayer: token.owner,
      blockhash: token.blockhash,
    })
    // One signature slot, then a header of one signer and two read-only programs.
    expect([...bytes.slice(0, 1)]).toEqual([1])
    expect([...bytes.slice(65, 68)]).toEqual([1, 0, 2])
    // Five keys: owner, two Token accounts, two programs; then the blockhash and two instructions.
    expect(bytes[68]).toBe(5)
    expect(bytes[69 + 5 * 32 + 32]).toBe(2)
  })
})
