import { field, notice, wallet as words } from '../copy.ts'
import type { LookupState } from '../flow/lookup.ts'

/** What a screen reader hears as a lookup moves on; the field's own error is not a live region. */
function announcement(state: LookupState): string {
  switch (state.kind) {
    case 'invalid':
      return state.because === 'collectible'
        ? field.collectible
        : state.because === 'unknown'
          ? field.unknownName
          : field.invalid
    case 'loading':
      return words.loading
    case 'loaded':
      return state.refreshing ? words.refreshing : state.wallet.summary
    case 'empty':
    case 'busy':
      return notice[state.kind].title
    case 'not-a-wallet':
      return notice[state.account.kind].title
    case 'start':
      return ''
  }
}

/**
 * One live region, on screen from the first render, so each lookup state is announced: a region
 * that mounts with its text already in it is often not read out.
 */
export function LookupAnnouncer({ state }: { state: LookupState }) {
  return (
    <p role="status" className="sr-only">
      {announcement(state)}
    </p>
  )
}
