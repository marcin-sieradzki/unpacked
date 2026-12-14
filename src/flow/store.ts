/** A plain store the View reads with useSyncExternalStore; testable without React (ADR 0006). */
export type Store<State> = {
  getState(): State
  subscribe(listener: () => void): () => void
}

export function createStore<State>(initial: State) {
  let state = initial
  const listeners = new Set<() => void>()
  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    set(next: State) {
      state = next
      for (const listener of listeners) listener()
    },
  }
}
