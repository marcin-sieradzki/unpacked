import { Button } from '@ui-sdk/react/button'
import { shortAddress, wallet } from '../copy.ts'
import type { LookupState } from '../flow/lookup.ts'
import { AddressField } from './AddressField.tsx'
import { formatUnits } from './format.ts'
import solLogo from './logos/sol.png'

type Shown = Extract<LookupState, { kind: 'loading' | 'loaded' | 'failed' }>

export function WalletView({
  state,
  onLookUp,
}: {
  state: Shown
  onLookUp: (input: string) => void
}) {
  return (
    <div className="flex flex-col gap-3 md:gap-4">
      <AddressField
        key={state.address}
        variant="bar"
        initial={state.address}
        onLookUp={onLookUp}
        className="md:hidden"
      />
      <p
        className="mx-1 my-0 flex flex-wrap items-center gap-2 text-[13.5px] text-muted"
        role="status"
      >
        <span className="font-number text-[12.5px]">{shortAddress(state.address)}</span>
        {state.kind === 'loaded' && <span>· {wallet.checked}</span>}
        {state.kind === 'loading' && <span>· {wallet.loading}</span>}
      </p>
      {state.kind === 'failed' ? (
        <section className="bg-card rounded-[22px] border border-line p-5 shadow-card">
          <p className="mt-0 mb-3">{wallet.failed}</p>
          <Button
            onClick={() => onLookUp(state.address)}
            className="min-h-11 rounded-[14px] border border-line-2 bg-chip px-4 text-sm font-semibold text-text"
          >
            {wallet.retry}
          </Button>
        </section>
      ) : (
        <section
          aria-labelledby="own"
          aria-busy={state.kind === 'loading'}
          className="bg-card rounded-[22px] border border-line px-2 pt-4 pb-2 shadow-card backdrop-blur-[16px] md:px-3.5 md:pt-[18px] md:pb-3.5"
        >
          <h2 id="own" className="mx-1 my-0 font-figure text-xl font-semibold tracking-[-0.01em]">
            {wallet.ownTitle}
          </h2>
          <p className="mx-1 mt-1 mb-3 text-sm leading-[1.45] text-muted">{wallet.ownLead}</p>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            <li className="flex min-h-16 items-start gap-3 rounded-[18px] px-3 py-[11px] md:items-center">
              <img
                src={solLogo}
                alt=""
                width={42}
                height={42}
                className="size-[42px] flex-none rounded-full shadow-disc"
              />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2.5 text-base font-semibold">
                  <span className="min-w-0 flex-1">{wallet.sol.name}</span>
                  <span className="flex-none font-number text-[15px] font-medium tabular-nums md:hidden">
                    {state.kind === 'loaded' ? `${formatUnits(state.lamports, 9)} SOL` : '…'}
                  </span>
                </span>
                <span className="mt-px block text-sm leading-[1.4] text-muted">
                  {wallet.sol.what}
                </span>
                <span className="mt-1.5 inline-block rounded-full bg-warn-bg px-[9px] py-0.5 text-[11.5px] font-semibold whitespace-nowrap text-warn md:hidden">
                  {wallet.sol.feel}
                </span>
              </span>
              <span className="hidden flex-none flex-col items-end gap-1 md:flex">
                <span className="font-number text-[15px] font-medium tabular-nums">
                  {state.kind === 'loaded' ? `${formatUnits(state.lamports, 9)} SOL` : '…'}
                </span>
                <span className="rounded-full bg-warn-bg px-[9px] py-0.5 text-[11.5px] font-semibold whitespace-nowrap text-warn">
                  {wallet.sol.feel}
                </span>
              </span>
            </li>
          </ul>
        </section>
      )}
    </div>
  )
}
