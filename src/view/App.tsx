import { useSyncExternalStore } from 'react'
import type { Lookup } from '../flow/lookup.ts'
import { Header } from './Header.tsx'
import { StartScreen } from './StartScreen.tsx'
import { WalletView } from './WalletView.tsx'

export function App({ lookup }: { lookup: Lookup }) {
  const state = useSyncExternalStore(lookup.subscribe, lookup.getState)
  const lookUp = (input: string) => void lookup.lookUp(input)
  const onScreen = state.kind === 'start' || state.kind === 'invalid' ? null : state
  return (
    <>
      <Header loadedAddress={onScreen?.address ?? null} onLookUp={lookUp} />
      <main className="mx-auto box-border w-full max-w-[1280px] px-3 pt-3 pb-5 md:px-6 md:pt-[18px]">
        {onScreen ? (
          <WalletView state={onScreen} onLookUp={lookUp} />
        ) : (
          <StartScreen
            invalidInput={state.kind === 'invalid' ? state.input : null}
            onLookUp={lookUp}
          />
        )}
      </main>
    </>
  )
}
