import { Button } from '@ui-sdk/react/button'
import { field, shows, start } from '../copy.ts'
import { AddressField } from './AddressField.tsx'
import { cn } from './cn.ts'
import { Icon, type IconName } from './icons.tsx'
import { WordsCard } from './WordsCard.tsx'

// The example rows in the hero's peek card: decorative, so they use the design's colour discs.
const PEEK = [
  { glyph: '$', from: '#1F74DB', to: '#123FA6', ink: '#FFFFFF', feel: 'pos' },
  { glyph: 'S', from: '#7463F7', to: '#2F36B8', ink: '#FFFFFF', feel: 'warn' },
  { glyph: 'B', from: '#FFC069', to: '#F0841F', ink: '#3A1A00', feel: 'neg' },
] as const
const FEEL = {
  pos: 'bg-pos-bg text-pos',
  warn: 'bg-warn-bg text-warn',
  neg: 'bg-neg-bg text-neg',
}
const SHOW_ICONS: IconName[] = ['coins', 'shield', 'clock']

export function StartScreen({
  invalidInput,
  invalidBecause,
  onLookUp,
  onConnect,
  onDemo,
}: {
  /** What the person typed, when it wasn't a Solana address. */
  invalidInput: string | null
  /** Why a .sol name led nowhere: held as a Collectible, or nobody registered it. */
  invalidBecause?: 'collectible' | 'unknown'
  onLookUp: (input: string) => void
  /** Opens the connect dialog. */
  onConnect: () => void
  /** Starts the Demo wallet. */
  onDemo: () => void
}) {
  return (
    <div className="flex flex-col gap-3 md:gap-4">
      <section
        aria-labelledby="start"
        className="bg-hero flex flex-col items-center gap-9 rounded-[26px] px-4 pt-[22px] pb-5 shadow-hero md:flex-row md:pt-7 md:pr-9 md:pb-7 md:pl-10"
      >
        <div className="flex w-full min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-[7px] text-[11.5px] font-semibold tracking-[0.08em] text-accent-text uppercase">
            <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true">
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
            {start.eyebrow}
          </div>
          <h1
            id="start"
            className="mt-2.5 mb-0 font-figure text-[29px] leading-[1.12] font-semibold tracking-[-0.02em] md:text-[38px]"
          >
            {start.title}
          </h1>
          <p className="mt-3 mb-[18px] max-w-[560px] text-[15px] leading-[1.55] text-text-2 md:text-base">
            {start.lead}
          </p>
          <AddressField
            key={invalidInput ?? ''}
            variant="hero"
            initial={invalidInput ?? ''}
            invalid={invalidInput !== null}
            error={
              invalidBecause === 'collectible'
                ? field.collectible
                : invalidBecause === 'unknown'
                  ? field.unknownName
                  : undefined
            }
            onLookUp={onLookUp}
          />
          <div className="mt-3 flex max-w-[560px] flex-wrap gap-2.5">
            <Button
              onClick={onConnect}
              className="bg-accent-grad h-[52px] border-0 flex-[1_1_100%] rounded-2xl px-6 text-base font-semibold whitespace-nowrap text-accent-ink shadow-glow md:flex-none"
            >
              {start.connect}
            </Button>
            <Button
              onClick={onDemo}
              className="flex h-[52px] flex-[1_1_100%] items-center justify-center gap-[9px] rounded-2xl border border-line-2 bg-chip pr-[22px] pl-[18px] text-base font-semibold whitespace-nowrap text-text md:flex-none"
            >
              <Icon name="flask" strokeWidth={2.2} className="text-accent-text" />
              {start.demo}
            </Button>
          </div>
          <p className="mx-0.5 mt-3 mb-0 max-w-[560px] text-[13.5px] leading-normal text-muted">
            {start.demoNote}
          </p>
          <p className="mx-0.5 mt-2.5 mb-0 flex max-w-[560px] items-center gap-2 text-[13.5px] leading-normal font-semibold text-text-2">
            <Icon name="lock" size={15} className="flex-none text-accent-text" />
            {start.trust}
          </p>
        </div>
        <div
          aria-hidden="true"
          className="bg-card hidden w-[400px] flex-none flex-col gap-2 rounded-[22px] border border-line p-4 shadow-card md:flex"
        >
          <div className="flex items-center justify-between px-1 pb-1 text-xs text-muted">
            <span className="font-semibold tracking-[0.08em] uppercase">{start.peekTitle}</span>
            <span>{start.peekExample}</span>
          </div>
          {start.peek.map((coin, index) => {
            const look = PEEK[index]!
            return (
              <div
                key={coin.name}
                className="flex items-center gap-3 rounded-2xl border border-line bg-well px-3 py-[11px]"
              >
                <span
                  className="grid size-[38px] flex-none place-items-center rounded-full font-figure text-base font-semibold shadow-disc"
                  style={{
                    color: look.ink,
                    background: `radial-gradient(circle at 30% 20%, rgba(255,255,255,.5), rgba(255,255,255,0) 46%), linear-gradient(145deg, ${look.from}, ${look.to})`,
                  }}
                >
                  {look.glyph}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14.5px] font-semibold">{coin.name}</span>
                  <span className="block text-[12.5px] leading-[1.4] text-muted">{coin.short}</span>
                </span>
                <span
                  className={cn(
                    'flex-none rounded-full px-[9px] py-[3px] text-[11.5px] font-semibold whitespace-nowrap',
                    FEEL[look.feel],
                  )}
                >
                  {coin.feel}
                </span>
              </div>
            )
          })}
          <div className="flex items-center gap-2.5 rounded-2xl border border-neg-line bg-neg-bg px-3 py-2.5 text-[12.5px] leading-[1.4]">
            <span className="size-[9px] flex-none rounded-full bg-neg" />
            <span className="min-w-0 flex-1">{start.peekPermission}</span>
            <span className="flex-none font-semibold text-neg">{start.peekTakeBack}</span>
          </div>
        </div>
      </section>

      <section aria-labelledby="shows">
        <h2
          id="shows"
          className="mx-1 mt-0 mb-2.5 text-[11.5px] font-semibold tracking-[0.08em] text-muted uppercase"
        >
          {shows.title}
        </h2>
        <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 md:grid-cols-3">
          {shows.items.map((item, index) => (
            <li
              key={item.title}
              className="bg-card flex items-start gap-3 rounded-[20px] border border-line px-4 py-3.5 shadow-card backdrop-blur-[16px]"
            >
              <span
                aria-hidden="true"
                className="grid size-9 flex-none place-items-center rounded-xl bg-accent-soft text-accent-text"
              >
                <Icon name={SHOW_ICONS[index]!} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-figure text-[17px] leading-[1.25] font-semibold">
                  {item.title}
                </span>
                <span className="mt-1 block text-sm leading-normal text-muted">{item.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <WordsCard />
    </div>
  )
}
