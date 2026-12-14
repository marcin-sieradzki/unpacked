import { Button } from '@ui-sdk/react/button'
import { useSyncExternalStore } from 'react'
import { activity as words } from '../copy.ts'
import type { Activity as ActivityFlow, ActivityEntry } from '../flow/activity.ts'
import { cn } from './cn.ts'
import { Icon } from './icons.tsx'
import { useNow } from './useNow.ts'

function Entry({ entry, now }: { entry: ActivityEntry; now: number }) {
  return (
    <li
      className={cn(
        'box-border rounded-2xl border bg-well px-4 pt-[13px] pb-3.5',
        entry.flagged ? 'border-neg-line' : 'border-line',
      )}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-number text-[12.5px] text-muted">
          {entry.at === null ? words.unknownWhen : words.when(entry.at, now)}
        </span>
        {entry.flagged && (
          <span className="rounded-full bg-neg-bg px-2 py-px text-[11.5px] font-semibold text-neg">
            {words.flagged}
          </span>
        )}
      </div>
      <p className="mt-[5px] mb-0 leading-normal">{entry.text}</p>
      <p className="mt-1.5 mb-0 text-[13px] text-muted">{entry.cost}</p>
      {entry.link && (
        <a
          href={entry.link}
          target="_blank"
          rel="noreferrer"
          className="mt-1.5 inline-flex min-h-11 items-center gap-1.5 text-[13.5px] font-semibold text-accent-text"
        >
          {words.solscanLabel}
          <Icon name="external" size={14} strokeWidth={2.2} />
        </a>
      )}
    </li>
  )
}

/** What happened lately (ADR 0015): read after the summary, 3 first, 7 more on Show more. */
export function Activity({ activity }: { activity: ActivityFlow }) {
  const state = useSyncExternalStore(activity.subscribe, activity.getState)
  const now = useNow()
  if (state.kind === 'idle') return null
  return (
    <section
      aria-labelledby="late"
      aria-busy={state.kind === 'loading' || (state.kind === 'ready' && state.more === 'loading')}
      className="bg-card box-border w-full rounded-[22px] border border-line px-3.5 pt-4 pb-3.5 shadow-card backdrop-blur-[16px] md:px-[18px] md:pt-[18px] md:pb-[18px]"
    >
      <h2 id="late" className="mt-0 mb-3 font-figure text-xl font-semibold tracking-[-0.01em]">
        {words.title}
      </h2>
      {state.kind === 'loading' ? (
        <p className="m-0 text-sm text-muted">{words.loading}</p>
      ) : state.kind === 'failed' ? (
        <p className="m-0 text-sm text-muted">{words.failedToLoad}</p>
      ) : state.entries.length === 0 ? (
        <p className="m-0 text-sm text-muted">{words.none}</p>
      ) : (
        <>
          <ul className="m-0 grid list-none grid-cols-1 gap-2.5 p-0 md:grid-cols-3">
            {state.entries.map((entry) => (
              <Entry key={entry.signature} entry={entry} now={now} />
            ))}
          </ul>
          {state.more !== 'none' && (
            <Button
              onClick={() => void activity.showMore()}
              disabled={state.more === 'loading'}
              className="mt-3 flex min-h-11 items-center gap-2 rounded-[14px] border border-line-2 bg-chip px-4 text-sm font-semibold text-text disabled:cursor-default disabled:opacity-60"
            >
              {state.more === 'loading'
                ? words.loadingMore
                : state.more === 'failed'
                  ? words.showMoreFailed
                  : words.showMore}
              <Icon name="chevron" size={16} strokeWidth={2.4} className="text-accent-text" />
            </Button>
          )}
        </>
      )}
    </section>
  )
}
