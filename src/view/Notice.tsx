import type { ReactNode } from 'react'
import { cn } from './cn.ts'
import { Icon, type IconName } from './icons.tsx'

/** A message card in place of a Wallet: odd input, an empty Wallet, or a busy connection. */
export function Notice({
  icon,
  tone = 'accent',
  title,
  children,
  actions,
}: {
  icon: IconName
  tone?: 'accent' | 'warn'
  title: string
  children: ReactNode
  actions?: ReactNode
}) {
  return (
    <section
      aria-labelledby="notice"
      className="bg-hero box-border flex w-full flex-col items-start gap-4 rounded-[26px] px-4 py-5 shadow-hero md:flex-row md:gap-5 md:px-7 md:py-6"
    >
      <span
        aria-hidden="true"
        className={cn(
          'grid size-11 flex-none place-items-center rounded-[14px]',
          tone === 'warn' ? 'bg-warn-bg text-warn' : 'bg-accent-soft text-accent-text',
        )}
      >
        <Icon name={icon} size={22} />
      </span>
      <div className="min-w-0 flex-1" role="status">
        <h1
          id="notice"
          className="m-0 font-figure text-[22px] leading-[1.2] font-semibold tracking-[-0.015em] md:text-[26px]"
        >
          {title}
        </h1>
        <div className="mt-2 max-w-[640px] text-[15px] leading-[1.55] text-text-2">{children}</div>
        {actions && <div className="mt-4 flex flex-wrap items-center gap-2.5">{actions}</div>}
      </div>
    </section>
  )
}
