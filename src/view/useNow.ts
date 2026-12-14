import { useSyncExternalStore } from 'react'

// One shared clock for relative times such as "checked 2 minutes ago": it ticks every 15 s while
// anything listens, and stops when nothing does.
const TICK_MS = 15_000
let now = Date.now()
const listeners = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | undefined

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (timer === undefined) {
    now = Date.now()
    timer = setInterval(() => {
      now = Date.now()
      for (const each of listeners) each()
    }, TICK_MS)
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      clearInterval(timer)
      timer = undefined
    }
  }
}

/** The time in ms, fresh to within 15 s. */
export function useNow(): number {
  return useSyncExternalStore(subscribe, () => now)
}
