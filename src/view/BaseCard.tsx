import { Button } from '@ui-sdk/react/button'
import { useSyncExternalStore, type ReactNode } from 'react'
import { base as words, shortAddress } from '../copy.ts'
import type { BaseBalances, BasePanel } from '../flow/base.ts'
import { formatUnits } from './format.ts'
import { TokenLogo } from './TokenLogo.tsx'

const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
// Saved beside the Guide logos; ETH has no Solana mint, so its file has a name of its own.
const ETH_LOGO = { kind: 'guide', mint: 'base-eth' } as const
const USDC_LOGO = { kind: 'guide', mint: USDC_MINT } as const

const buttonClass =
  'flex min-h-11 items-center gap-2 rounded-[14px] border border-line-2 bg-chip px-4 text-sm font-semibold whitespace-nowrap text-text'

function Coin({
  logo,
  name,
  what,
  figure,
}: {
  logo: ReactNode
  name: string
  what: string
  figure: string | null
}) {
  return (
    <li className="flex min-h-16 items-center gap-3 px-1 py-[11px]">
      {logo}
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold">{name}</span>
        <span className="mt-px block text-sm leading-[1.4] text-muted">{what}</span>
      </span>
      <span className="flex-none font-number text-[15px] font-medium tabular-nums">
        {figure ?? <span className="text-muted">…</span>}
      </span>
    </li>
  )
}

function Coins({ balances }: { balances: BaseBalances | null }) {
  return (
    <ul className="m-0 flex list-none flex-col p-0" aria-busy={balances === null}>
      <Coin
        logo={<TokenLogo logo={ETH_LOGO} fallback="E" />}
        name={words.eth.name}
        what={words.eth.what}
        figure={balances && `${formatUnits(balances.eth, 18, 4)} ETH`}
      />
      <Coin
        logo={<TokenLogo logo={USDC_LOGO} fallback="$" />}
        name={words.usdc.name}
        what={words.usdc.what}
        figure={balances && `${formatUnits(balances.usdc, 6, 2)} USDC`}
      />
    </ul>
  )
}

/**
 * "Also in your Phantom: Base" (ADR 0013): read-only ETH and USDC on Base, in the right column
 * under Words you'll see. Shown by the caller only while the Connected wallet is on screen.
 */
export function BaseCard({ panel }: { panel: BasePanel }) {
  const state = useSyncExternalStore(panel.subscribe, panel.getState)
  if (state.kind === 'hidden') return null
  return (
    <section
      aria-labelledby="base"
      className="bg-card rounded-[22px] border border-line px-3.5 py-4 shadow-card backdrop-blur-[16px] md:px-5 md:pt-[18px] md:pb-5"
    >
      <h2 id="base" className="m-0 font-figure text-xl font-semibold tracking-[-0.01em]">
        {words.title}
      </h2>
      <p className="mt-1 mb-2 text-sm leading-[1.45] text-muted">{words.lead}</p>
      {state.kind === 'ask' || state.kind === 'asking' ? (
        <div className="mt-3 flex flex-col items-start gap-2">
          <Button
            onClick={() => void panel.ask()}
            disabled={state.kind === 'asking'}
            className="bg-accent-grad flex min-h-11 items-center rounded-[14px] border-0 px-4 text-sm font-semibold text-accent-ink shadow-glow disabled:opacity-70"
          >
            {state.kind === 'asking' ? words.asking : words.show}
          </Button>
          {state.kind === 'ask' && state.said === 'no' && (
            <p role="status" className="m-0 text-[13.5px] text-text-2">
              {words.saidNo}
            </p>
          )}
        </div>
      ) : state.kind === 'failed' ? (
        <div className="mt-3 flex flex-wrap items-center gap-3" role="status">
          <p className="m-0 flex-1 text-[14px] text-text-2">{words.failed}</p>
          <Button onClick={() => void panel.retry()} className={buttonClass}>
            {words.retry}
          </Button>
        </div>
      ) : (
        <>
          <Coins balances={state.kind === 'loaded' ? state.balances : null} />
          {state.kind === 'loaded' && (
            <p className="mt-1 mb-0 px-1 text-[13px] text-muted">
              {words.address}{' '}
              <span className="font-number text-[12.5px] text-text-2">
                {shortAddress(state.address)}
              </span>
            </p>
          )}
        </>
      )}
    </section>
  )
}
