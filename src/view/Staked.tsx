import { Accordion } from '@ui-sdk/react/accordion'
import { shortAddress, staked as words } from '../copy.ts'
import type { Stake, StakeState } from '../flow/lookup.ts'
import { cn } from './cn.ts'
import { formatUnits, formatUsd } from './format.ts'
import { Row } from './Holdings.tsx'
import { TokenLogo } from './TokenLogo.tsx'

const WRAPPED_SOL = 'So11111111111111111111111111111111111111112'
const SOL_LOGO = { kind: 'guide', mint: WRAPPED_SOL } as const

const STATE_STYLE: Record<StakeState, string> = {
  starting: 'bg-warn-bg text-warn',
  earning: 'bg-pos-bg text-pos',
  stopping: 'bg-warn-bg text-warn',
  ready: 'bg-accent-soft text-accent-text',
}

function StatePill({ state }: { state: StakeState }) {
  return (
    <span
      className={cn(
        'rounded-full px-[9px] py-0.5 text-[11.5px] font-semibold whitespace-nowrap',
        STATE_STYLE[state],
      )}
    >
      {words.state[state]}
    </span>
  )
}

const solOf = (stake: Stake) => `${formatUnits(stake.lamports, 9, 2)} SOL`

const nameOf = (stake: Stake) =>
  !stake.validator
    ? words.notHanded
    : stake.validator.name
      ? words.with(stake.validator.name)
      : words.withAddress(shortAddress(stake.validator.vote))

function StakeDetails({ stake }: { stake: Stake }) {
  return (
    <>
      <p className="m-0 text-[13.5px] text-muted">
        {words.youHave} <span className="font-number text-text">{solOf(stake)}</span> {words.inIt}
        {stake.validator && (
          <>
            {' · '}
            {words.validator}{' '}
            <span className="font-number text-[12.5px] text-text-2">
              {shortAddress(stake.validator.vote)}
            </span>
          </>
        )}
      </p>
      <div className="rounded-2xl border border-line bg-chip px-3.5 py-3">
        <p className="m-0 text-[13.5px] font-semibold">{words.howTitle}</p>
        <p className="mt-1 mb-0 text-[14px] leading-[1.5] text-text-2">{words.how[stake.state]}</p>
      </div>
    </>
  )
}

/** Stake accounts, in the left column under What you own (the design's card and coin row). */
export function Staked({ staked }: { staked: Stake[] }) {
  return (
    <section
      id="staked-card"
      tabIndex={-1}
      aria-labelledby="staked"
      className="bg-card w-full min-w-0 scroll-mt-4 rounded-[22px] border border-line px-2 pt-4 pb-2 shadow-card backdrop-blur-[16px] outline-none md:px-3.5 md:pt-[18px] md:pb-3.5"
    >
      <h2 id="staked" className="mx-1 my-0 font-figure text-xl font-semibold tracking-[-0.01em]">
        {words.title}
      </h2>
      <p className="mx-1 mt-1 mb-3 text-sm leading-[1.45] text-muted">{words.lead}</p>
      <Accordion collapsible className="flex max-w-none flex-col gap-1.5 border-0">
        {staked.map((stake) => (
          <Row
            key={stake.address}
            value={stake.address}
            logo={<TokenLogo logo={SOL_LOGO} fallback="S" />}
            name={nameOf(stake)}
            what={words.what[stake.state]}
            figure={stake.usd === null ? solOf(stake) : formatUsd(stake.usd)}
            pill={<StatePill state={stake.state} />}
          >
            <StakeDetails stake={stake} />
          </Row>
        ))}
      </Accordion>
    </section>
  )
}
