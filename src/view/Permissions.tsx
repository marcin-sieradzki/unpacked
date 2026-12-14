import { Button } from '@ui-sdk/react/button'
import { useEffect, useRef } from 'react'
import { permissions as words, shortAddress } from '../copy.ts'
import type { ApprovalDate, Permission, PermissionLevel } from '../flow/lookup.ts'
import { cn } from './cn.ts'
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

function PermissionRow({
  permission,
  approval,
  checkedAt,
  canTakeBack,
  onVisible,
  onTakeBack,
}: {
  permission: Permission
  approval: ApprovalDate | undefined
  checkedAt: number
  canTakeBack: boolean
  onVisible: (tokenAccount: string) => void
  onTakeBack?: (permission: Permission) => void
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

  const hot = level === 'red'
  const marketplace = permission.who.kind === 'known' && permission.who.marketplace
  return (
    <li
      ref={row}
      className={cn(
        'box-border flex flex-col gap-2.5 rounded-2xl border px-3.5 pt-[13px] pb-3.5',
        hot ? 'border-neg-line bg-neg-bg' : 'border-line bg-well',
      )}
    >
      <div className="flex items-start gap-2.5">
        <span
          aria-hidden="true"
          className={cn('mt-1.5 size-2.5 flex-none rounded-full', DOT[level])}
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
      {canTakeBack ? (
        <Button
          // Inert until the Revoke ticket wires it (ADR 0005).
          onClick={() => onTakeBack?.(permission)}
          className={cn(
            'ml-5 min-h-11 self-start rounded-[14px] border px-4 text-sm font-semibold',
            hot ? 'border-neg bg-neg text-neg-ink' : 'border-line-2 bg-chip text-text',
          )}
        >
          {marketplace ? words.cancelListing : words.takeBack}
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
  onVisible,
  onTakeBack,
}: {
  /** Null until the Delegates are read. */
  permissions: Permission[] | null
  approvals: ReadonlyMap<string, ApprovalDate>
  /** When the Snapshot was read, in ms: dates in another year show it. */
  checkedAt: number
  /** Only the Connected wallet can take a Permission back. */
  canTakeBack: boolean
  /** A Permission came on screen: time to find its approval date. */
  onVisible: (tokenAccount: string) => void
  /** Takes a Permission back; left unwired until the Revoke ticket. */
  onTakeBack?: (permission: Permission) => void
}) {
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
      {permissions === null ? (
        <p className="m-0 text-sm text-muted">{words.checking}</p>
      ) : permissions.length === 0 ? (
        <div className="rounded-2xl border border-line bg-well px-4 py-3.5 text-[15px] leading-[1.55]">
          <p className="m-0 flex items-center gap-2 font-semibold">
            <Icon name="shield" size={16} strokeWidth={2.2} className="flex-none text-pos" />
            {words.none}
          </p>
          <p className="mt-1 mb-0 text-[13.5px] text-muted">{words.noneMore}</p>
        </div>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {permissions.map((permission) => (
            <PermissionRow
              key={permission.tokenAccount}
              permission={permission}
              approval={approvals.get(permission.tokenAccount)}
              checkedAt={checkedAt}
              canTakeBack={canTakeBack}
              onVisible={onVisible}
              onTakeBack={onTakeBack}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
