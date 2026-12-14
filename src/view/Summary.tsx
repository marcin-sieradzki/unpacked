import { shortAddress, summary as words, wallet as walletWords } from '../copy.ts'
import type { WalletPicture } from '../flow/lookup.ts'
import { formatShare } from './format.ts'

function Tile({ label, value, sr }: { label: string; value: string; sr?: string }) {
  return (
    <div className="box-border min-w-[136px] flex-1 rounded-[18px] border border-line bg-well px-[18px] pt-[13px] pb-3.5 md:flex-none">
      <div className="text-[13px] text-muted">{label}</div>
      <div className="mt-0.5 font-figure text-[28px] font-semibold tracking-[-0.02em] tabular-nums">
        <span aria-hidden={sr ? true : undefined}>{value}</span>
        {sr && <span className="sr-only">{sr}</span>}
      </div>
    </div>
  )
}

/** The hero: who, when, the summary sentence, and the Steady and Things to check tiles. */
export function Summary({ address, wallet }: { address: string; wallet: WalletPicture | null }) {
  const steady = wallet?.steadyShare
  return (
    <section
      aria-labelledby="sum"
      className="bg-hero box-border flex w-full flex-col items-stretch gap-4 rounded-[26px] px-4 py-[18px] shadow-hero md:flex-row md:items-center md:gap-6 md:pt-[22px] md:pr-6 md:pb-6 md:pl-7"
    >
      <div className="min-w-0 flex-1">
        <p className="m-0 flex flex-wrap items-center gap-2 text-[13.5px] text-muted" role="status">
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="flex-none">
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
              <animate attributeName="opacity" values=".9;0" dur="1.8s" repeatCount="indefinite" />
            </circle>
            <circle cx="7" cy="7" r="3" fill="var(--accent)" />
          </svg>
          <span>
            <span className="font-number text-[12.5px]">{shortAddress(address)}</span> ·{' '}
            {wallet ? walletWords.checked : walletWords.loading}
          </span>
        </p>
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
        <Tile label={words.checkTile} value={words.checkPending} sr={words.checkPendingLabel} />
      </div>
    </section>
  )
}
