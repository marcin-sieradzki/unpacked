import { Button } from '@ui-sdk/react/button'
import { wallet as words } from '../copy.ts'
import type { LookupState } from '../flow/lookup.ts'
import { AddressField } from './AddressField.tsx'
import { Holdings } from './Holdings.tsx'
import { Summary } from './Summary.tsx'

type Shown = Extract<LookupState, { kind: 'loading' | 'loaded' | 'failed' }>

export function WalletView({
  state,
  onLookUp,
}: {
  state: Shown
  onLookUp: (input: string) => void
}) {
  const wallet = state.kind === 'loaded' ? state.wallet : null
  return (
    <div className="flex flex-col gap-3 md:gap-4">
      <AddressField
        key={state.address}
        variant="bar"
        initial={state.address}
        onLookUp={onLookUp}
        className="md:hidden"
      />
      {state.kind === 'failed' ? (
        <section className="bg-card rounded-[22px] border border-line p-5 shadow-card">
          <p className="mt-0 mb-3">{words.failed}</p>
          <Button
            onClick={() => onLookUp(state.address)}
            className="min-h-11 rounded-[14px] border border-line-2 bg-chip px-4 text-sm font-semibold text-text"
          >
            {words.retry}
          </Button>
        </section>
      ) : (
        <>
          <Summary address={state.address} wallet={wallet} />
          <div className="flex flex-col items-start gap-3 md:flex-row md:gap-4">
            <Holdings wallet={wallet} />
          </div>
        </>
      )}
    </div>
  )
}
