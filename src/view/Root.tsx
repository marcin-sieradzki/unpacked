import { useSyncExternalStore } from 'react'
import type { Mode } from '../flow/mode.ts'
import { App } from './App.tsx'

/** Shows the real Wallet or the Demo wallet, whichever the mode has on screen (ADR 0009). */
export function Root({ mode }: { mode: Mode }) {
  const current = useSyncExternalStore(mode.subscribe, mode.getState)
  return (
    <App
      // A new set of flows starts the screen afresh: no dialog left open across the switch.
      key={current.kind}
      lookup={current.flows.lookup}
      connection={current.flows.connection}
      activity={current.flows.activity}
      revoke={current.flows.revoke}
      base={current.flows.base}
      demo={
        current.kind === 'demo' ? { pricesFrom: current.pricesFrom, prompt: current.prompt } : null
      }
      onLookUp={(input) => void mode.lookUp(input)}
      onDemo={() => void mode.enterDemo()}
      onExitDemo={mode.exitDemo}
    />
  )
}
