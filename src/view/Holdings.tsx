import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '@ui-sdk/react/accordion'
import { Button } from '@ui-sdk/react/button'
import type { ReactNode } from 'react'
import {
  holdings as words,
  staked as stakedWords,
  steadiness as feelWords,
  wallet as walletWords,
} from '../copy.ts'
import type { Holding, Steadiness, WalletPicture } from '../flow/lookup.ts'
import { cn } from './cn.ts'
import { formatShare, formatUnits, formatUsd } from './format.ts'
import { Icon } from './icons.tsx'
import { Disc, TokenLogo } from './TokenLogo.tsx'

const FEEL_STYLE: Record<Steadiness, string> = {
  steady: 'bg-pos-bg text-pos',
  'moves-with-crypto': 'bg-warn-bg text-warn',
  jumpy: 'bg-neg-bg text-neg',
  'very-jumpy': 'bg-neg-bg text-neg',
  'not-verified': 'bg-neg-bg text-neg',
  'cant-check': 'bg-off text-off-ink',
}

function Pill({ feel, className }: { feel: Steadiness; className?: string }) {
  return (
    <span
      className={cn(
        'rounded-full px-[9px] py-0.5 text-[11.5px] font-semibold whitespace-nowrap',
        FEEL_STYLE[feel],
        className,
      )}
    >
      {feelWords[feel]}
    </span>
  )
}

const amountOf = (h: Holding) => `${formatUnits(h.amount, h.decimals)} ${h.symbol}`
/** USD when there is a price; otherwise the amount, never a made-up value. */
const valueOf = (h: Holding) => (h.usd === null ? amountOf(h) : formatUsd(h.usd))

/** One row: the summary line is the trigger, the panel holds the details (the design's coin row). */
export function Row({
  value,
  logo,
  name,
  what,
  note,
  figure,
  pill,
  children,
}: {
  value: string
  logo: ReactNode
  name: string
  what: string
  /** A plain line under the Holding, such as a Permanent delegate (ADR 0004). */
  note?: string
  figure: string
  pill: ReactNode
  children: ReactNode
}) {
  return (
    <AccordionItem
      value={value}
      className={({ open }) =>
        cn(
          'rounded-[18px] border transition-[background-color,border-color] duration-300 motion-reduce:transition-none',
          open ? 'border-line bg-well' : 'border-transparent bg-transparent',
        )
      }
    >
      <AccordionHeader className="m-0 text-base font-normal">
        <AccordionTrigger className="group flex min-h-16 w-full cursor-pointer items-start gap-3 rounded-[18px] border-0 bg-transparent px-3 py-[11px] text-left text-base font-normal text-text md:items-center">
          {logo}
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2.5 text-base font-semibold">
              <span className="min-w-0 flex-1">{name}</span>
              <span className="flex-none font-number text-[15px] font-medium tabular-nums md:hidden">
                {figure}
              </span>
            </span>
            <span className="mt-px block text-sm leading-[1.4] text-muted">{what}</span>
            {note && (
              <span className="mt-1 flex items-start gap-1.5 text-[13px] leading-[1.4] text-text-2">
                <Icon
                  name="lock"
                  size={13}
                  strokeWidth={2.2}
                  className="mt-0.5 flex-none text-muted"
                />
                {note}
              </span>
            )}
            <span className="mt-1.5 inline-block md:hidden">{pill}</span>
          </span>
          <span className="hidden flex-none flex-col items-end gap-1 md:flex">
            <span className="font-number text-[15px] font-medium tabular-nums">{figure}</span>
            {pill}
          </span>
          <Icon
            name="chevron"
            size={16}
            strokeWidth={2.4}
            className="mt-[3px] flex-none text-muted transition-transform duration-[250ms] group-aria-expanded:rotate-180 motion-reduce:transition-none md:mt-0"
          />
        </AccordionTrigger>
      </AccordionHeader>
      <AccordionPanel className="flex flex-col gap-2.5 text-text pt-0.5 pr-4 pb-4 pl-4 text-[15px] leading-[1.55] md:pl-[66px]">
        {children}
      </AccordionPanel>
    </AccordionItem>
  )
}

/** Scrolls to the Staked card and moves focus there; a jump, not a glide, under reduced motion. */
function showStaked() {
  const card = document.getElementById('staked-card')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  card?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  card?.focus({ preventScroll: true })
}

function HoldingDetails({ holding, hasStaked }: { holding: Holding; hasStaked: boolean }) {
  return (
    <>
      <p className="m-0 text-[13.5px] text-muted">
        {words.youHave} <span className="font-number text-text">{amountOf(holding)}</span>
        {holding.share !== null && ` · ${words.ofWallet(formatShare(holding.share))}`}
        {!holding.counted && ` · ${words.notCounted}`}
      </p>
      <p className="m-0 text-text-2">{holding.more}</p>
      {holding.liquidStaking && (
        <p className="m-0 text-[13.5px] text-muted">
          {stakedWords.liquidNote}
          {hasStaked && (
            <>
              {' '}
              {/* Not a #staked link: the hash holds the Wallet's address (ADR 0010). */}
              <Button
                onClick={showStaked}
                className="inline cursor-pointer border-0 bg-transparent p-0 text-[13.5px] font-semibold text-accent-text underline underline-offset-2"
              >
                {stakedWords.seeStaked}
              </Button>
            </>
          )}
        </p>
      )}
      {holding.tips.length > 0 && (
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
          {holding.tips.map((tip) => (
            <li
              key={tip}
              className="inline-flex items-center gap-[7px] rounded-full border border-line bg-chip py-[7px] pr-3 pl-2.5 text-[13.5px] leading-[1.3]"
            >
              <Icon
                name="arrow"
                size={13}
                strokeWidth={2.8}
                className="flex-none text-accent-text"
              />
              {tip}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function SmallList({ small }: { small: Holding[] }) {
  return (
    <>
      <p className="m-0 text-text-2">{words.smallMore}</p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {small.map((h) => (
          <li key={h.id} className="flex items-center gap-3 text-sm">
            <TokenLogo logo={h.logo} fallback={h.symbol.slice(0, 1)} small />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{h.name}</span>
              <span className="block truncate font-number text-[12.5px] text-muted">
                {amountOf(h)}
              </span>
            </span>
            <Pill feel={h.steadiness} className="flex-none" />
          </li>
        ))}
      </ul>
    </>
  )
}

export function Holdings({ wallet }: { wallet: WalletPicture | null }) {
  return (
    <section
      aria-labelledby="own"
      aria-busy={wallet === null || wallet.prices === 'checking'}
      className="bg-card w-full min-w-0 flex-1 rounded-[22px] border border-line px-2 pt-4 pb-2 shadow-card backdrop-blur-[16px] md:px-3.5 md:pt-[18px] md:pb-3.5"
    >
      <h2 id="own" className="mx-1 my-0 font-figure text-xl font-semibold tracking-[-0.01em]">
        {walletWords.ownTitle}
      </h2>
      <p className="mx-1 mt-1 mb-3 text-sm leading-[1.45] text-muted">
        {wallet?.prices === 'unavailable' ? words.pricesUnavailable : walletWords.ownLead}
      </p>
      {wallet === null ? (
        <p className="mx-1 mt-0 mb-2 text-sm text-muted">{walletWords.loading}</p>
      ) : (
        <Accordion collapsible className="flex max-w-none flex-col gap-1.5 border-0">
          {wallet.holdings.map((h) => (
            <Row
              key={h.id}
              value={h.id}
              logo={<TokenLogo logo={h.logo} fallback={h.symbol.slice(0, 1)} />}
              name={h.name}
              what={h.what}
              note={h.creatorCanMove ? words.creatorCanMove : undefined}
              figure={valueOf(h)}
              pill={<Pill feel={h.steadiness} />}
            >
              <HoldingDetails holding={h} hasStaked={wallet.staked.length > 0} />
            </Row>
          ))}
          {wallet.small.length > 0 && (
            <Row
              value="small"
              logo={<Disc glyph="?" />}
              name={words.smallTitle}
              what={words.smallWhat(wallet.small.length)}
              figure={String(wallet.small.length)}
              pill={null}
            >
              <SmallList small={wallet.small} />
            </Row>
          )}
        </Accordion>
      )}
      {wallet !== null && wallet.collectibles > 0 && (
        <p className="mx-3 mt-2 mb-1 text-[13.5px] leading-[1.45] text-muted">
          {words.collectibles(wallet.collectibles)}
        </p>
      )}
    </section>
  )
}
