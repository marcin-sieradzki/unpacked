import { Button } from '@ui-sdk/react/button'
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { revoke as revokeWords, permissions as words, shortAddress } from '../copy.ts'
import type { ApprovalDate, Permission, PermissionLevel } from '../flow/lookup.ts'
import type { RevokeRow, RevokeStatus } from '../flow/revoke.ts'
import { cn } from './cn.ts'
import type { Asking } from './ConfirmSheet.tsx'
import { formatDay, formatUnits } from './format.ts'
import { Icon } from './icons.tsx'

const DOT: Record<PermissionLevel, string> = {
  red: 'bg-neg shadow-[0_0_0_4px_var(--neg-bg)]',
  amber: 'bg-warn shadow-[0_0_0_4px_var(--warn-bg)]',
  green: 'bg-pos shadow-[0_0_0_4px_var(--pos-bg)]',
}

function who(permission: Permission): string {
  const { who } = permission
  if (who.kind === 'known') return who.name
  if (who.kind === 'example') return who.site
  return words.unknownApp(shortAddress(permission.delegate))
}

function what(p: Permission): string {
  if (p.token.kind === 'collectible')
    return p.who.kind === 'known' && p.who.marketplace && p.token.name
      ? words.listed(p.token.name)
      : words.collectible(p.token.name)
  const { symbol } = p.token
  const amount = formatUnits(p.delegatedAmount, p.decimals)
  if (p.amount === 0n) return words.later(p.unlimited ? null : amount, symbol)
  if (p.delegatedAmount >= p.amount) return words.allOf(symbol, p.unlimited)
  return words.upTo(amount, symbol)
}

function why(p: Permission, approval: ApprovalDate | undefined, checkedAt: number): string {
  if (p.who.kind === 'known') return p.who.why
  const when =
    approval?.kind === 'found'
      ? words.approvedOn(formatDay(approval.at, checkedAt))
      : approval?.kind === 'unknown'
        ? words.approvedLongAgo
        : words.approvedLooking
  return p.who.kind === 'example' ? `${when} ${words.reported}` : when
}

// Loaded when first asked for: most visitors never take a Permission back (ADR 0013).
const ConfirmSheet = lazy(() =>
  import('./ConfirmSheet.tsx').then(({ ConfirmSheet }) => ({ default: ConfirmSheet })),
)

const LEVEL_ORDER: Record<PermissionLevel, number> = { red: 0, amber: 1, green: 2 }

/**
 * The Permissions on screen, plus those just taken back, which stay in place saying so until the
 * next Snapshot.
 */
function withTakenBack(
  permissions: readonly Permission[],
  revokes: ReadonlyMap<string, RevokeRow>,
): Permission[] {
  const shown = new Set(permissions.map((p) => p.tokenAccount))
  const taken = [...revokes.values()]
    .filter((row) => row.status.kind === 'done' && !shown.has(row.permission.tokenAccount))
    .map((row) => row.permission)
  return [...permissions, ...taken].sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level])
}

/** A line under the Permission: under way, done, or what went wrong. */
function StatusLine({
  icon,
  tone,
  children,
}: {
  icon: 'busy' | 'check' | 'alert'
  tone: 'pos' | 'neg' | 'muted'
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        'flex items-start gap-2 text-[13.5px] leading-[1.45] font-semibold',
        tone === 'pos' ? 'text-pos' : tone === 'neg' ? 'text-neg' : 'text-text-2',
      )}
    >
      <Icon
        name={icon}
        size={16}
        strokeWidth={icon === 'check' ? 3 : 2.4}
        className={cn('mt-0.5 flex-none', icon === 'busy' && 'animate-spin text-accent-text')}
      />
      <span>{children}</span>
    </span>
  )
}

function statusLine(status: RevokeStatus): ReactNode {
  switch (status.kind) {
    case 'checking':
    case 'waiting':
    case 'confirming':
      return (
        <StatusLine icon="busy" tone="muted">
          {revokeWords[status.kind]}
        </StatusLine>
      )
    case 'done':
      return (
        <StatusLine icon="check" tone="pos">
          {revokeWords.done}
        </StatusLine>
      )
    case 'rejected':
      return (
        <StatusLine icon="alert" tone="muted">
          {revokeWords.rejected}
        </StatusLine>
      )
    case 'expired':
      return (
        <StatusLine icon="alert" tone="muted">
          {revokeWords.expired}
        </StatusLine>
      )
    case 'failed':
      return (
        <StatusLine icon="alert" tone="neg">
          {revokeWords.failed[status.reason]}
        </StatusLine>
      )
  }
}

function PermissionRow({
  permission,
  approval,
  checkedAt,
  canTakeBack,
  status,
  onVisible,
  onAsk,
  onRetry,
}: {
  permission: Permission
  approval: ApprovalDate | undefined
  checkedAt: number
  canTakeBack: boolean
  /** Where its Revoke is, if one was started. */
  status: RevokeStatus | undefined
  onVisible: (tokenAccount: string) => void
  /** Opens the confirm sheet for this Permission. */
  onAsk: (permission: Permission) => void
  /** Takes it back again straight away, after it failed, was told no or expired. */
  onRetry: (permission: Permission) => void
}) {
  const row = useRef<HTMLLIElement>(null)
  const { level, tokenAccount } = permission
  const dated = permission.who.kind !== 'known'

  // "Approved on <date>" is read only once the Permission is on screen (ADR 0004).
  useEffect(() => {
    const element = row.current
    if (!dated || !element) return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect()
        onVisible(tokenAccount)
      }
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [dated, tokenAccount, onVisible])

  const done = status?.kind === 'done'
  const busy =
    status?.kind === 'checking' || status?.kind === 'waiting' || status?.kind === 'confirming'
  const retry =
    status?.kind === 'failed' || status?.kind === 'rejected' || status?.kind === 'expired'
  const hot = level === 'red' && !done
  const marketplace = permission.who.kind === 'known' && permission.who.marketplace
  return (
    <li
      ref={row}
      className={cn(
        'box-border flex flex-col gap-2.5 rounded-2xl border px-3.5 pt-[13px] pb-3.5',
        'transition-colors',
        hot ? 'border-neg-line bg-neg-bg' : 'border-line bg-well',
      )}
    >
      <div className="flex items-start gap-2.5">
        <span
          aria-hidden="true"
          className={cn(
            'mt-1.5 size-2.5 flex-none rounded-full transition-colors',
            DOT[done ? 'green' : level],
          )}
        />
        <span className="min-w-0 flex-1">
          <span className="sr-only">{words.level[level]} </span>
          <span className="block text-[15.5px] font-semibold [overflow-wrap:anywhere]">
            {who(permission)}
          </span>
          <span className="block text-sm leading-[1.45]">{what(permission)}</span>
          <span className="mt-[3px] block text-[13px] leading-[1.45] text-muted">
            {why(permission, approval, checkedAt)}
          </span>
        </span>
      </div>
      <div role="status" className="ml-5 empty:hidden">
        {status && statusLine(status)}
      </div>
      {done || busy ? null : canTakeBack ? (
        <Button
          onClick={() => (retry ? onRetry(permission) : onAsk(permission))}
          className={cn(
            'ml-5 min-h-11 self-start rounded-[14px] border px-4 text-sm font-semibold',
            hot ? 'border-neg bg-neg text-neg-ink' : 'border-line-2 bg-chip text-text',
          )}
        >
          {retry ? revokeWords.tryAgain : marketplace ? words.cancelListing : words.takeBack}
        </Button>
      ) : (
        <p className="m-0 ml-5 flex items-center gap-2 text-[13.5px] text-muted">
          <Icon name="lock" size={14} strokeWidth={2.2} className="flex-none" />
          {words.connectToTakeBack}
        </p>
      )}
    </li>
  )
}

/** Apps that can move your tokens: every Permission, most worrying first (ADR 0004). */
export function Permissions({
  permissions,
  approvals,
  checkedAt,
  canTakeBack,
  revokes,
  takeBackAllCount,
  demo,
  onVisible,
  onTakeBack,
  onTakeBackAll,
}: {
  /** Null until the Delegates are read. */
  permissions: Permission[] | null
  approvals: ReadonlyMap<string, ApprovalDate>
  /** When the Snapshot was read, in ms: dates in another year show it. */
  checkedAt: number
  /** Only the Connected wallet can take a Permission back. */
  canTakeBack: boolean
  /** The Revokes started, by Token account. */
  revokes: ReadonlyMap<string, RevokeRow>
  /** How many red and amber Permissions "Take back all" would take back. */
  takeBackAllCount: number
  /** The Demo wallet is on screen: its own prompt asks, not Phantom. */
  demo: boolean
  /** A Permission came on screen: time to find its approval date. */
  onVisible: (tokenAccount: string) => void
  /** Takes the Permission on this Token account back, once confirmed. */
  onTakeBack: (tokenAccount: string) => void
  onTakeBackAll: () => void
}) {
  const [asking, setAsking] = useState<
    { kind: 'one'; permission: Permission } | { kind: 'all'; count: number } | null
  >(null)
  const rows = permissions === null ? null : withTakenBack(permissions, revokes)
  const showAll = canTakeBack && takeBackAllCount >= 2
  const sheet: Asking | null =
    asking === null
      ? null
      : asking.kind === 'all'
        ? asking
        : { kind: 'one', who: who(asking.permission), what: what(asking.permission) }

  function confirm() {
    if (asking?.kind === 'one') onTakeBack(asking.permission.tokenAccount)
    if (asking?.kind === 'all') onTakeBackAll()
    setAsking(null)
  }

  return (
    <section
      aria-labelledby="apps"
      aria-busy={permissions === null}
      className="bg-card box-border w-full rounded-[22px] border border-line px-3.5 py-4 shadow-card backdrop-blur-[16px] md:px-5 md:pt-[18px] md:pb-5"
    >
      <h2 id="apps" className="m-0 font-figure text-xl font-semibold tracking-[-0.01em]">
        {words.title}
      </h2>
      <p className="mt-1 mb-3 text-sm leading-normal text-muted">{words.lead}</p>
      {rows === null ? (
        <p className="m-0 text-sm text-muted">{words.checking}</p>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-line bg-well px-4 py-3.5 text-[15px] leading-[1.55]">
          <p className="m-0 flex items-center gap-2 font-semibold">
            <Icon name="shield" size={16} strokeWidth={2.2} className="flex-none text-pos" />
            {words.none}
          </p>
          <p className="mt-1 mb-0 text-[13.5px] text-muted">{words.noneMore}</p>
        </div>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {rows.map((permission) => (
            <PermissionRow
              key={permission.tokenAccount}
              permission={permission}
              approval={approvals.get(permission.tokenAccount)}
              checkedAt={checkedAt}
              canTakeBack={canTakeBack}
              status={revokes.get(permission.tokenAccount)?.status}
              onVisible={onVisible}
              onAsk={(p) => setAsking({ kind: 'one', permission: p })}
              onRetry={(p) => onTakeBack(p.tokenAccount)}
            />
          ))}
        </ul>
      )}
      {showAll && (
        <Button
          onClick={() => setAsking({ kind: 'all', count: takeBackAllCount })}
          className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-[14px] border border-line-2 bg-chip px-4 text-sm font-semibold text-text md:w-auto"
        >
          <Icon name="shield" size={16} strokeWidth={2.2} className="text-accent-text" />
          {words.takeBackAll(takeBackAllCount)}
        </Button>
      )}
      {sheet && (
        <Suspense>
          <ConfirmSheet
            asking={sheet}
            demo={demo}
            onConfirm={confirm}
            onClose={() => setAsking(null)}
          />
        </Suspense>
      )}
    </section>
  )
}
