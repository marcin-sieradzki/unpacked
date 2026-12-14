import { Button } from '@ui-sdk/react/button'
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ui-sdk/react/dialog'
import { connect } from '../copy.ts'
import type { ConnectionState } from '../flow/connection.ts'
import { cn } from './cn.ts'
import { Icon } from './icons.tsx'

const PHANTOM_DOWNLOAD = 'https://phantom.com/download'

/** Phantom's browse deep link: opens this page inside the Phantom app on a phone (ADR 0011). */
const openInPhantom = () =>
  `https://phantom.app/ul/browse/${encodeURIComponent(location.href)}?ref=${encodeURIComponent(location.origin)}`

/** A phone or tablet, where wallets live in their own app's browser rather than an extension. */
const onPhone = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

/** The connect dialog: every wallet that can sign and send, Phantom first (ADR 0011). */
export function ConnectDialog({
  open,
  state,
  onOpenChange,
  onPick,
  onDemo,
}: {
  open: boolean
  state: ConnectionState
  onOpenChange: (open: boolean) => void
  onPick: (wallet: string) => void
  onDemo: () => void
}) {
  const { wallets, status } = state
  const busy = status.kind === 'connecting'
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogBackdrop className="fixed inset-0 bg-black/55 backdrop-blur-[2px]" />
      <DialogContent className="bg-hero fixed inset-x-3 top-[12vh] m-0 mx-auto box-border flex max-h-[80vh] w-auto max-w-[440px] flex-col overflow-y-auto rounded-[24px] p-5 text-text shadow-hero md:p-6">
        <div className="flex items-start gap-3">
          <DialogTitle className="m-0 min-w-0 flex-1 font-figure text-[22px] leading-[1.2] font-semibold tracking-[-0.01em]">
            {connect.title}
          </DialogTitle>
          <DialogClose
            aria-label={connect.close}
            className="-mt-1.5 -mr-1.5 grid size-11 flex-none place-items-center rounded-[14px] border border-line bg-chip text-text"
          >
            <Icon name="close" />
          </DialogClose>
        </div>
        <DialogDescription className="mt-2 mb-4 text-[14.5px] leading-normal text-text-2">
          {connect.lead}
        </DialogDescription>

        {wallets.length > 0 ? (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {wallets.map((wallet) => {
              const waiting = busy && status.wallet === wallet.name
              return (
                <li key={wallet.name}>
                  <Button
                    onClick={() => onPick(wallet.name)}
                    disabled={busy}
                    aria-busy={waiting}
                    className={cn(
                      'flex min-h-16 w-full items-center gap-3 rounded-[18px] border border-line bg-well px-3.5 py-2.5 text-left text-base font-semibold text-text',
                      'enabled:hover:border-accent disabled:cursor-progress',
                      busy && !waiting && 'opacity-60',
                    )}
                  >
                    <img
                      src={wallet.icon}
                      alt=""
                      width={40}
                      height={40}
                      className="size-10 flex-none rounded-xl"
                    />
                    <span className="min-w-0 flex-1">{wallet.name}</span>
                    <Icon name="arrow" className="flex-none text-accent-text" />
                  </Button>
                </li>
              )
            })}
          </ul>
        ) : (
          <NoWallet onDemo={onDemo} />
        )}

        <p
          role="status"
          className={cn(
            'mx-0.5 mt-3 mb-0 text-[13.5px] leading-normal font-semibold empty:hidden',
            status.kind === 'rejected' || status.kind === 'failed' ? 'text-neg' : 'text-text-2',
          )}
        >
          {status.kind === 'connecting' && connect.waiting(status.wallet)}
          {status.kind === 'rejected' && connect.rejected(status.wallet)}
          {status.kind === 'failed' && connect.failed(status.wallet)}
        </p>
        <p className="mx-0.5 mt-3 mb-0 flex items-center gap-2 text-[13px] leading-normal text-muted">
          <Icon name="lock" size={14} className="flex-none text-accent-text" />
          {connect.safe}
        </p>
      </DialogContent>
    </Dialog>
  )
}

function NoWallet({ onDemo }: { onDemo: () => void }) {
  const phone = onPhone()
  return (
    <div className="rounded-[18px] border border-line bg-well p-4">
      <p className="m-0 text-base font-semibold">{connect.noneTitle}</p>
      <p className="mt-1 mb-3.5 text-sm leading-normal text-muted">
        {phone ? connect.nonePhone : connect.noneDesk}
      </p>
      <div className="flex flex-col gap-2.5">
        <a
          href={phone ? openInPhantom() : PHANTOM_DOWNLOAD}
          target={phone ? undefined : '_blank'}
          rel="noreferrer"
          className="bg-accent-grad flex h-12 items-center justify-center gap-2 rounded-2xl px-5 text-[15px] font-semibold text-accent-ink no-underline shadow-glow"
        >
          {phone ? connect.openInPhantom : connect.getPhantom}
          {!phone && <Icon name="external" size={16} />}
        </a>
        <Button
          onClick={onDemo}
          className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-line-2 bg-chip px-5 text-[15px] font-semibold text-text"
        >
          <Icon name="flask" size={16} strokeWidth={2.2} className="text-accent-text" />
          {connect.demo}
        </Button>
      </div>
    </div>
  )
}
