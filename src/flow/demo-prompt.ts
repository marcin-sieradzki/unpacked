// The Demo wallet prompt (ADR 0009): when the Demo wallet is asked to sign, it asks here, and the
// View shows a small prompt in Unpacked's own style, not Phantom's, with Approve and Reject.
import { createStore, type Store } from './store.ts'

export type DemoPromptState =
  { kind: 'closed' } | { kind: 'open'; /** How many Permissions it takes back. */ count: number }

export type DemoPrompt = Store<DemoPromptState> & {
  /** Opens the prompt; true once the person approves, false once they reject. */
  ask(count: number): Promise<boolean>
  approve(): void
  reject(): void
}

export function createDemoPrompt(): DemoPrompt {
  const store = createStore<DemoPromptState>({ kind: 'closed' })
  let answer: ((approved: boolean) => void) | null = null

  function close(approved: boolean) {
    const done = answer
    answer = null
    store.set({ kind: 'closed' })
    done?.(approved)
  }

  return {
    getState: store.getState,
    subscribe: store.subscribe,
    ask(count) {
      // A new question turns down one still open.
      if (answer) close(false)
      return new Promise<boolean>((resolve) => {
        answer = resolve
        store.set({ kind: 'open', count })
      })
    },
    approve: () => close(true),
    reject: () => close(false),
  }
}
