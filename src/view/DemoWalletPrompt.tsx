import { Button } from '@ui-sdk/react/button'
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ui-sdk/react/dialog'
import { useSyncExternalStore } from 'react'
import { demoPrompt as words } from '../copy.ts'
import type { DemoPrompt } from '../flow/demo-prompt.ts'
import { sheetClass } from './ConfirmSheet.tsx'
import { Icon } from './icons.tsx'

/**
 * The Demo wallet's own prompt (ADR 0009), in Unpacked's look and never Phantom's: what the request
 * does, with Approve and Reject. Closing it any other way rejects.
 */
export function DemoWalletPrompt({ prompt }: { prompt: DemoPrompt }) {
  const state = useSyncExternalStore(prompt.subscribe, prompt.getState)
  return (
    <Dialog open={state.kind === 'open'} onOpenChange={(open) => !open && prompt.reject()}>
      <DialogBackdrop className="fixed inset-0 bg-black/55 backdrop-blur-[2px]" />
      <DialogContent className={sheetClass}>
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="grid size-9 flex-none place-items-center rounded-full bg-demo-badge text-demo-badge-ink"
          >
            <Icon name="flask" size={17} strokeWidth={2.4} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-semibold text-text-2">{words.name}</span>
            <DialogTitle className="m-0 font-figure text-xl leading-[1.2] font-semibold tracking-[-0.01em]">
              {words.title}
            </DialogTitle>
          </span>
        </div>
        <div className="mt-4 rounded-2xl border border-line bg-well px-3.5 py-3">
          <p className="m-0 text-[13px] text-muted">{words.from}</p>
          <p className="mt-0.5 mb-0 text-[17px] font-semibold">
            {state.kind === 'open' ? words.what(state.count) : ''}
          </p>
          <DialogDescription className="mt-1 mb-0 text-sm leading-[1.45] text-text-2">
            {words.change}
          </DialogDescription>
          <p className="mt-3 mb-0 flex justify-between gap-3 border-t border-line pt-2.5 text-[13.5px]">
            <span className="text-muted">{words.fee}</span>
            <span className="font-number text-text-2">{words.feeValue}</span>
          </p>
        </div>
        <p className="mx-0.5 mt-3 mb-0 flex items-center gap-2 text-[13px] leading-normal text-muted">
          <Icon name="lock" size={14} className="flex-none text-accent-text" />
          {words.pretend}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <Button
            onClick={prompt.reject}
            className="flex h-12 items-center justify-center rounded-2xl border border-line-2 bg-chip px-5 text-[15px] font-semibold text-text"
          >
            {words.reject}
          </Button>
          <Button
            onClick={prompt.approve}
            className="bg-accent-grad flex h-12 items-center justify-center rounded-2xl border-0 px-5 text-[15px] font-semibold text-accent-ink shadow-glow"
          >
            {words.approve}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
