// The transaction builder: plain instructions in, an unsigned legacy transaction's wire bytes out,
// the owner paying. @solana/web3.js 1.x loads here, on demand only, so it stays out of the first
// load (ADR 0013).

/** One instruction in plain values; the Wallet model builds them (ADR 0005). */
export type Instruction = {
  programId: string
  keys: { pubkey: string; isSigner: boolean; isWritable: boolean }[]
  data: Uint8Array
}

export type TransactionRequest = {
  instructions: readonly Instruction[]
  feePayer: string
  /** From `getLatestBlockhash`. */
  blockhash: string
}

export async function buildTransaction(request: TransactionRequest): Promise<Uint8Array> {
  const { PublicKey, Transaction, TransactionInstruction } = await import('@solana/web3.js')
  const { Buffer } = await import('buffer')
  const transaction = new Transaction({
    feePayer: new PublicKey(request.feePayer),
    recentBlockhash: request.blockhash,
  })
  for (const instruction of request.instructions)
    transaction.add(
      new TransactionInstruction({
        programId: new PublicKey(instruction.programId),
        keys: instruction.keys.map((key) => ({ ...key, pubkey: new PublicKey(key.pubkey) })),
        data: Buffer.from(instruction.data),
      }),
    )
  // Unsigned: the wallet signs and sends it (ADR 0005).
  return Uint8Array.from(
    transaction.serialize({ requireAllSignatures: false, verifySignatures: false }),
  )
}
