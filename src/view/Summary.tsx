import { Button } from '@ui-sdk/react/button'
import { shortAddress, summary as words, wallet as walletWords } from '../copy.ts'
import type { WalletPicture } from '../flow/lookup.ts'
import { cn } from './cn.ts'
import { formatShare } from './format.ts'
import { Icon } from './icons.tsx'
import { useNow } from './useNow.ts'

function Tile({
  label,
  value,
  sr,
  tone,
}: {
  label: string
  value: string
  sr?: string
  /** Things to check: red with something to check, green with nothing. */
  tone?: 'neg' | 'pos'
}) {
  return (
    <div
      className={cn(
        'box-border min-w-[136px] flex-1 rounded-[18px] border border-line bg-well px-[18px] pt-[13px] pb-3.5 md:flex-none',
        tone === 'neg' && 'border-neg-line',
        tone === 'pos' && 'border-pos-line',
      )}
    >
      <div className="text-[13px] text-muted">{label}</div>
      <div
        className={cn(
          'mt-0.5 font-figure text-[28px] font-semibold tracking-[-0.02em] tabular-nums',
          tone === 'neg' && 'text-neg',
          tone === 'pos' && 'text-pos',
        )}
      >
        <span aria-hidden={sr ? true : undefined}>{value}</span>
        {sr && <span className="sr-only">{sr}</span>}
      </div>
    </div>
  )
}

/** "checked 2 minutes ago", kept fresh by the shared clock. */
function CheckedAgo({ at }: { at: number }) {
  const now = useNow()
  return <>{walletWords.checked(Math.max(0, Math.round((now - at) / 1000)))}</>
}

/** The hero: who, when (with Refresh), the summary sentence, and the Steady and Things to check tiles. */
export function Summary({
  address,
  name,
  wallet,
  checked,
  onRefresh,
}: {
  address: string
  /** The .sol name the person typed, shown before the address it resolved to (ADR 0014). */
  name?: string
  wallet: WalletPicture | null
  /** When the Snapshot was read, and whether a Refresh is reading; null while loading. */
  checked: { at: number; refreshing: boolean } | null
  onRefresh: () => void
}) {
  const steady = wallet?.steadyShare
  const checks = wallet?.thingsToCheck ?? null
  return (
    <section
      aria-labelledby="sum"
      className="bg-hero box-border flex w-full flex-col items-stretch gap-4 rounded-[26px] px-4 py-[18px] shadow-hero md:flex-row md:items-center md:gap-6 md:pt-[22px] md:pr-6 md:pb-6 md:pl-7"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="m-0 flex items-center gap-2 text-[13.5px] text-muted" role="status">
            <svg
              width="14"
              height="14"
              viewBox="0 0 14 14"
              aria-hidden="true"
              className="flex-none"
            >
              <circle
                className="pulse"
                cx="7"
                cy="7"
                r="3"
                fill="none"
                stroke="var(--accent)"
                strokeWidth="1.4"
              >
                <animate attributeName="r" values="3;6.6" dur="1.8s" repeatCount="indefinite" />
                <animate
                  attributeName="opacity"
                  values=".9;0"
                  dur="1.8s"
                  repeatCount="indefinite"
                />
              </circle>
              <circle cx="7" cy="7" r="3" fill="var(--accent)" />
            </svg>
            <span>
              {name && <span className="font-semibold text-text-2">{name} · </span>}
              <span className="font-number text-[12.5px]">{shortAddress(address)}</span> ·{' '}
              {!checked ? (
                walletWords.loading
              ) : checked.refreshing ? (
                walletWords.refreshing
              ) : (
                <CheckedAgo at={checked.at} />
              )}
            </span>
          </p>
          {checked && (
            <Button
              onClick={onRefresh}
              disabled={checked.refreshing}
              className="-my-2 flex min-h-11 flex-none items-center gap-1.5 rounded-full border-0 bg-transparent px-2.5 text-[13.5px] font-semibold text-accent-text disabled:cursor-default disabled:opacity-60"
            >
              <Icon
                name="refresh"
                size={15}
                strokeWidth={2.2}
                className={checked.refreshing ? 'animate-spin' : undefined}
              />
              {walletWords.refresh}
            </Button>
          )}
        </div>
        <h1
          id="sum"
          className="mt-2 mb-0 font-figure text-[22px] leading-[1.2] font-semibold tracking-[-0.015em] tabular-nums md:text-[28px]"
        >
          {wallet ? wallet.summary : walletWords.loading}
        </h1>
      </div>
      <div className="flex flex-none gap-2.5">
        <Tile
          label={words.steadyTile}
          value={steady == null ? words.noValue : formatShare(steady)}
        />
        {checks === null ? (
          <Tile label={words.checkTile} value={words.checkPending} sr={words.checkPendingLabel} />
        ) : (
          <Tile label={words.checkTile} value={String(checks)} tone={checks > 0 ? 'neg' : 'pos'} />
        )}
      </div>
    </section>
  )
}
