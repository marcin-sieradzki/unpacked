// The Revoke flow (ADRs 0005, 0006): takes a Permission back, or all red and amber ones in
// transactions of up to 10 Revokes. Each is built on a fresh blockhash, simulated through the
// proxy, signed and sent by the wallet, polled every 2 s until confirmed or expired, and then only
// the touched Token accounts are read again. Only the Connected wallet, on screen, can do it.
import {
  revokeBatches,
  revokeInstruction,
  type Instruction,
  type RevokeReads,
} from '../model/revoke.ts'
import { onScreen, type ConnectionState } from './connection.ts'
import type { LookupState, Permission, TokenAccount } from './lookup.ts'
import { createStore, type Store } from './store.ts'

export type RevokeStatus =
  /** Building and simulating it. */
  | { kind: 'checking' }
  /** The wallet is asking the person to approve it. */
  | { kind: 'waiting' }
  /** Sent; waiting for Solana to confirm it. */
  | { kind: 'confirming' }
  | { kind: 'done' }
  | { kind: 'rejected' }
  /** It would fail on Solana, the wallet could not send it, or the connection is busy. */
  | { kind: 'failed'; reason: 'would-fail' | 'wallet' | 'connection' }
  /** Not confirmed before its blockhash ran out; nothing changed. */
  | { kind: 'expired' }

/** A Permission being or having been taken back, kept so a done row stays where it was. */
export type RevokeRow = { permission: Permission; status: RevokeStatus }

export type RevokeState = { rows: ReadonlyMap<string, RevokeRow> }

export type Revoke = Store<RevokeState> & {
  /** Takes back the Permission on this Token account; again after it failed, was told no or expired. */
  takeBack(tokenAccount: string): Promise<void>
  /** How many red and amber Permissions "Take back all" would take back now. */
  takeBackAllCount(): number
  /** Takes back every red and amber Permission, one transaction per 10, signed one after another. */
  takeBackAll(): Promise<void>
}

const POLL_MS = 2000

const BUSY = new Set<RevokeStatus['kind']>(['checking', 'waiting', 'confirming', 'done'])

class Stop extends Error {
  constructor(readonly status: RevokeStatus) {
    super(status.kind)
  }
}

export function createRevoke(deps: {
  reader: RevokeReads
  /**
   * The Wallet port's sign and send (ADR 0011): the base58 signature, or an error whose `reason`
   * is 'rejected' when the person said no in the wallet.
   */
  wallet: { signAndSendTransaction(transaction: Uint8Array): Promise<string> }
  /** Turns instructions into an unsigned transaction's bytes (web3.js, loaded on demand). */
  build(request: {
    instructions: Instruction[]
    feePayer: string
    blockhash: string
  }): Promise<Uint8Array>
  lookup: {
    getState(): LookupState
    /** Puts Token accounts read again into the Snapshot; null for one that is gone. */
    replaceTokenAccounts(updated: ReadonlyMap<string, TokenAccount | null>): void
  }
  connection: { getState(): ConnectionState }
  sleep(ms: number): Promise<void>
}): Revoke {
  const { reader } = deps
  const store = createStore<RevokeState>({ rows: new Map() })

  function setRows(permissions: readonly Permission[], status: RevokeStatus) {
    const rows = new Map(store.getState().rows)
    for (const permission of permissions) rows.set(permission.tokenAccount, { permission, status })
    store.set({ rows })
  }

  /** The owner, when the Connected wallet is the Wallet on screen; else null (ADR 0005). */
  function owner(): string | null {
    const lookup = deps.lookup.getState()
    if (lookup.kind !== 'loaded') return null
    return onScreen(lookup, deps.connection.getState()) === 'connected' ? lookup.address : null
  }

  function onScreenPermissions(): Permission[] {
    const lookup = deps.lookup.getState()
    return lookup.kind === 'loaded' ? (lookup.wallet.permissions ?? []) : []
  }

  /** Waits until the transaction is confirmed, fails or expires. */
  async function settle(signature: string, lastValidBlockHeight: number): Promise<RevokeStatus> {
    for (;;) {
      await deps.sleep(POLL_MS)
      const status = await reader.signatureStatus(signature)
      if (status === 'confirmed') return { kind: 'done' }
      if (status === 'failed') return { kind: 'failed', reason: 'would-fail' }
      if ((await reader.blockHeight()) > lastValidBlockHeight) return { kind: 'expired' }
    }
  }

  /** One transaction: the Revokes for these Permissions, signed once. */
  async function run(address: string, permissions: Permission[]): Promise<RevokeStatus> {
    setRows(permissions, { kind: 'checking' })
    let status: RevokeStatus
    try {
      const { blockhash, lastValidBlockHeight } = await reader.latestBlockhash()
      const transaction = await deps.build({
        instructions: permissions.map((p) =>
          revokeInstruction({ address: p.tokenAccount, program: p.program }, address),
        ),
        feePayer: address,
        blockhash,
      })
      if ((await reader.simulate(transaction)) !== null)
        throw new Stop({ kind: 'failed', reason: 'would-fail' })

      setRows(permissions, { kind: 'waiting' })
      let signature: string
      try {
        signature = await deps.wallet.signAndSendTransaction(transaction)
      } catch (error) {
        const rejected = (error as { reason?: unknown } | null)?.reason === 'rejected'
        throw new Stop(rejected ? { kind: 'rejected' } : { kind: 'failed', reason: 'wallet' })
      }

      setRows(permissions, { kind: 'confirming' })
      status = await settle(signature, lastValidBlockHeight)
    } catch (error) {
      status = error instanceof Stop ? error.status : { kind: 'failed', reason: 'connection' }
    }

    if (status.kind === 'done') {
      // Only the touched accounts are read again; a failed re-read leaves the Snapshot as it was.
      try {
        deps.lookup.replaceTokenAccounts(
          await reader.readTokenAccountsAt(permissions.map((p) => p.tokenAccount)),
        )
      } catch {
        // The row still says done: Solana confirmed it.
      }
    }
    setRows(permissions, status)
    return status
  }

  const allToTakeBack = () =>
    onScreenPermissions().filter(
      (p) =>
        p.level !== 'green' &&
        !BUSY.has(store.getState().rows.get(p.tokenAccount)?.status.kind ?? 'expired'),
    )

  return {
    getState: store.getState,
    subscribe: store.subscribe,
    async takeBack(tokenAccount) {
      const address = owner()
      const row = store.getState().rows.get(tokenAccount)
      const permission = onScreenPermissions().find((p) => p.tokenAccount === tokenAccount)
      if (!address || !permission || (row && BUSY.has(row.status.kind))) return
      await run(address, [permission])
    },
    takeBackAllCount: () => (owner() ? allToTakeBack().length : 0),
    async takeBackAll() {
      const address = owner()
      if (!address) return
      for (const batch of revokeBatches(allToTakeBack())) {
        // Signed one after another; one told no or gone wrong stops the rest.
        if ((await run(address, batch)).kind !== 'done') return
        if (owner() !== address) return
      }
    },
  }
}
