// The Demo chain (ADR 0009): the stand-in for Solana that answers the Demo wallet's JSON-RPC calls
// from its Snapshot, with realistic delays, so the Solana reader runs on it unchanged. It has the
// shape of `fetch`, and its Snapshot lives in memory only: Revokes change it there, nowhere else.
import { parseRpcJson } from './solana-reader.ts'
import {
  createDemoSnapshot,
  STAKE_PROGRAM,
  type DemoSnapshot,
  type RpcAccount,
} from './demo-snapshot.ts'

type Fetch = (url: string, init?: RequestInit) => Promise<Response>

export type DemoChain = {
  /** Answers a JSON-RPC request (one call or a batch) like the proxy would. */
  fetch: Fetch
  /** Removes the Delegate from a Token account, as a confirmed Revoke would. */
  removeDelegate(tokenAccount: string): void
  /**
   * Takes a signed Revoke transaction for these Token accounts: its signature at once, and the
   * Delegates gone after about 1.5 s, when `getSignatureStatuses` says confirmed.
   */
  submit(tokenAccounts: readonly string[]): string
  /** The Snapshot as it stands now. */
  snapshot: DemoSnapshot
}

export type DemoChainOptions = {
  sleep(ms: number): Promise<void>
  /** How long a call takes, in ms; by default 180 to 520 ms, like a busy public RPC. */
  delay?: (method: string) => number
}

type Call = { jsonrpc: '2.0'; id?: unknown; method: string; params?: unknown[] | object }

class CallError extends Error {
  constructor(
    readonly code: number,
    message: string,
  ) {
    super(message)
  }
}

const SLOW: Readonly<Record<string, number>> = {
  getTokenAccountsByOwner: 340,
  getProgramAccounts: 420,
  getTransaction: 260,
  getSignaturesForAddress: 240,
}

/** A steady wobble, so delays look real but tests stay repeatable. */
function realisticDelay() {
  let seed = 7
  return (method: string) => {
    seed = (seed * 9301 + 49297) % 233280
    return (SLOW[method] ?? 180) + Math.round((seed / 233280) * 160)
  }
}

const context = (snapshot: DemoSnapshot) => ({
  apiVersion: '2.2.7',
  slot: snapshot.epoch.absoluteSlot,
})

/** JSON with u64 values past 2^53 written as plain integers, as the RPC writes them. */
function toJson(value: unknown): string {
  return JSON.stringify(value, (_key, v) => (typeof v === 'bigint' ? `#big:${v}` : v)).replace(
    /"#big:(\d+)"/g,
    '$1',
  )
}

const parsedInfo = (account: RpcAccount) =>
  (account.data as { parsed?: { info?: Record<string, unknown>; type?: string } }).parsed

/** How long the Demo chain takes to confirm a Revoke, in ms (ADR 0009). */
export const DEMO_CONFIRM_MS = 1500

const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'

/** A made-up signature in a real one's shape: 64 bytes in base58. */
function demoSignature(n: number): string {
  let value = 0n
  for (let i = 0; i < 64; i++) value = (value << 8n) | BigInt((n * 131 + i * 37 + 17) & 255)
  let text = ''
  while (value > 0n) {
    text = ALPHABET[Number(value % 58n)] + text
    value /= 58n
  }
  return text
}

type Chain = { snapshot: DemoSnapshot; confirmed: ReadonlySet<string> }

function answer({ snapshot, confirmed }: Chain, method: string, params: unknown[]): unknown {
  const [first, second] = params
  const config = (params.at(-1) ?? {}) as Record<string, unknown>
  switch (method) {
    case 'getBalance': {
      const account = snapshot.accounts.get(String(first))
      return { context: context(snapshot), value: account ? account.lamports : 0 }
    }
    case 'getAccountInfo': {
      return { context: context(snapshot), value: snapshot.accounts.get(String(first)) ?? null }
    }
    case 'getMultipleAccounts': {
      const value = (first as string[]).map((a) => snapshot.accounts.get(a) ?? null)
      return { context: context(snapshot), value }
    }
    case 'getTokenAccountsByOwner': {
      const programId = (second as { programId?: string }).programId
      const value = [...snapshot.accounts]
        .filter(
          ([, a]) =>
            a.owner === programId &&
            parsedInfo(a)?.type === 'account' &&
            parsedInfo(a)?.info?.owner === first,
        )
        .map(([pubkey, account]) => ({ pubkey, account }))
      return { context: context(snapshot), value }
    }
    case 'getProgramAccounts': {
      if (first !== STAKE_PROGRAM) throw new CallError(-32602, 'Only the Stake program')
      const filters = (config.filters ?? []) as { memcmp?: { offset: number; bytes: string } }[]
      // Offset 44 is the withdrawer, 12 the staker, in a Stake account's data.
      const authority = (offset: number) => (offset === 44 ? 'withdrawer' : 'staker')
      const value = [...snapshot.accounts]
        .filter(([, a]) => a.owner === STAKE_PROGRAM)
        .filter(([, a]) =>
          filters.every((f) => {
            if (!f.memcmp) return true
            const meta = parsedInfo(a)?.info?.meta as { authorized: Record<string, string> }
            return meta.authorized[authority(f.memcmp.offset)] === f.memcmp.bytes
          }),
        )
        .map(([pubkey, account]) => ({ pubkey, account }))
      return value
    }
    case 'getEpochInfo':
      return snapshot.epoch
    case 'getSignaturesForAddress': {
      const limit = typeof config.limit === 'number' ? config.limit : 1000
      const before = typeof config.before === 'string' ? config.before : null
      let list = snapshot.transactions.filter((t) =>
        t.transaction.message.accountKeys.some((k) => k.pubkey === first),
      )
      if (before) {
        const at = list.findIndex((t) => t.transaction.signatures[0] === before)
        list = at < 0 ? [] : list.slice(at + 1)
      }
      return list.slice(0, limit).map((t) => ({
        signature: t.transaction.signatures[0],
        slot: t.slot,
        err: t.meta.err,
        memo: null,
        blockTime: t.blockTime,
        confirmationStatus: 'finalized',
      }))
    }
    case 'getTransaction':
      return snapshot.transactions.find((t) => t.transaction.signatures[0] === first) ?? null
    case 'getLatestBlockhash':
      return {
        context: context(snapshot),
        value: {
          blockhash: snapshot.transactions[0]!.transaction.message.recentBlockhash,
          lastValidBlockHeight: snapshot.epoch.blockHeight + 150,
        },
      }
    case 'simulateTransaction':
      return { context: context(snapshot), value: { err: null, logs: [], unitsConsumed: 2_900 } }
    case 'getSignatureStatuses': {
      const value = (first as string[]).map((signature) =>
        confirmed.has(signature)
          ? {
              slot: snapshot.epoch.absoluteSlot,
              confirmations: 0,
              err: null,
              confirmationStatus: 'confirmed',
            }
          : null,
      )
      return { context: context(snapshot), value }
    }
    case 'getBlockHeight':
      return snapshot.epoch.blockHeight
    case 'getAssetBatch': {
      const ids = (first as { ids?: string[] } | undefined)?.ids ?? []
      return ids.map((id) => snapshot.assets.get(id) ?? null)
    }
    default:
      throw new CallError(-32601, 'Method not found')
  }
}

export function createDemoChain(options: DemoChainOptions): DemoChain {
  const snapshot = createDemoSnapshot()
  const delay = options.delay ?? realisticDelay()
  const confirmed = new Set<string>()
  let sent = 0

  function respond(call: Call) {
    try {
      // DAS methods take one object of named params; JSON-RPC ones a list.
      const params = Array.isArray(call.params)
        ? call.params
        : call.params && typeof call.params === 'object'
          ? [call.params]
          : []
      return {
        jsonrpc: '2.0',
        id: call.id ?? null,
        result: answer({ snapshot, confirmed }, call.method, params),
      }
    } catch (error) {
      const { code, message } =
        error instanceof CallError ? error : { code: -32603, message: 'Internal error' }
      return { jsonrpc: '2.0', id: call.id ?? null, error: { code, message } }
    }
  }

  function removeDelegate(tokenAccount: string) {
    const account = snapshot.accounts.get(tokenAccount)
    const info = account && parsedInfo(account)?.info
    if (!info) return
    delete info.delegate
    delete info.delegatedAmount
  }

  return {
    snapshot,
    async fetch(_url, init) {
      const body = parseRpcJson(String(init?.body ?? '')) as Call | Call[]
      const calls = Array.isArray(body) ? body : [body]
      await options.sleep(Math.max(...calls.map((c) => delay(c.method))))
      const answers = calls.map(respond)
      return new Response(toJson(Array.isArray(body) ? answers : answers[0]), {
        headers: { 'content-type': 'application/json' },
      })
    },
    removeDelegate,
    submit(tokenAccounts) {
      const signature = demoSignature(++sent)
      void options.sleep(DEMO_CONFIRM_MS).then(() => {
        for (const tokenAccount of tokenAccounts) removeDelegate(tokenAccount)
        confirmed.add(signature)
      })
      return signature
    },
  }
}
