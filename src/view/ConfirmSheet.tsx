import { Button } from '@ui-sdk/react/button'
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ui-sdk/react/dialog'
import { revoke as words } from '../copy.ts'
import { Icon } from './icons.tsx'

/** What the person is about to take back: one Permission, named, or all red and amber ones. */
export type Asking = { kind: 'one'; who: string; what: string } | { kind: 'all'; count: number }

/** A dialog on a computer and a sheet from the bottom on a phone. */
export const sheetClass =
  'bg-hero fixed inset-x-0 top-auto bottom-0 m-0 box-border flex max-h-[88vh] w-auto flex-col overflow-y-auto rounded-t-[24px] p-5 pb-[max(20px,env(safe-area-inset-bottom))] text-text shadow-hero md:inset-x-3 md:top-[16vh] md:bottom-auto md:mx-auto md:max-w-[440px] md:rounded-[24px] md:p-6'

/** The confirm sheet before a Revoke: says what the wallet will show (ADR 0005). */
export function ConfirmSheet({
  asking,
  demo,
  onConfirm,
  onClose,
}: {
  /** Null while closed. */
  asking: Asking | null
  demo: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Dialog open={asking !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogBackdrop className="fixed inset-0 bg-black/55 backdrop-blur-[2px]" />
      <DialogContent className={sheetClass}>
        <span
          aria-hidden="true"
          className="mx-auto -mt-2 mb-3 block h-1 w-10 rounded-full bg-line-2 md:hidden"
        />
        <div className="flex items-start gap-3">
          <DialogTitle className="m-0 min-w-0 flex-1 font-figure text-[22px] leading-[1.2] font-semibold tracking-[-0.01em]">
            {asking?.kind === 'all' ? words.titleAll(asking.count) : words.title}
          </DialogTitle>
          <DialogClose
            aria-label={words.close}
            className="-mt-1.5 -mr-1.5 grid size-11 flex-none place-items-center rounded-[14px] border border-line bg-chip text-text"
          >
            <Icon name="close" />
          </DialogClose>
        </div>
        {asking?.kind === 'one' && (
          <div className="mt-3 rounded-2xl border border-line bg-well px-3.5 py-3">
            <p className="m-0 text-[15.5px] font-semibold [overflow-wrap:anywhere]">{asking.who}</p>
            <p className="mt-0.5 mb-0 text-sm leading-[1.45] text-text-2">{asking.what}</p>
          </div>
        )}
        <DialogDescription className="mt-3.5 mb-0 flex items-start gap-2.5 rounded-2xl border border-pos-line bg-pos-bg px-3.5 py-3 text-[15px] leading-normal font-semibold">
          <Icon name="shield" size={18} strokeWidth={2.2} className="mt-px flex-none text-pos" />
          {words.onlyRemoves}
        </DialogDescription>
        <p className="mt-3 mb-0 text-[14.5px] leading-normal text-text-2">
          {asking?.kind === 'all' ? words.whatThenAll : words.whatThen} {words.approveIn(demo)}
        </p>
        <div className="mt-5 flex flex-col-reverse gap-2.5 md:flex-row md:justify-end">
          <Button
            onClick={onClose}
            className="flex h-12 items-center justify-center rounded-2xl border border-line-2 bg-chip px-5 text-[15px] font-semibold text-text"
          >
            {words.cancel}
          </Button>
          <Button
            onClick={onConfirm}
            className="bg-accent-grad flex h-12 items-center justify-center rounded-2xl border-0 px-5 text-[15px] font-semibold text-accent-ink shadow-glow"
          >
            {asking?.kind === 'all' ? words.confirmAll(asking.count) : words.confirm}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
