import { Button } from '@ui-sdk/react/button'
import { useState, useSyncExternalStore } from 'react'
import { mine, shortAddress } from '../copy.ts'
import type { Activity } from '../flow/activity.ts'
import type { BasePanel } from '../flow/base.ts'
import { onScreen, type Connection } from '../flow/connection.ts'
import type { Lookup } from '../flow/lookup.ts'
import { ConnectDialog } from './ConnectDialog.tsx'
import { DemoStrip } from './DemoStrip.tsx'
import { Header, type HeaderWallet } from './Header.tsx'
import { StartScreen } from './StartScreen.tsx'
import { WalletView } from './WalletView.tsx'

export function App({
  lookup,
  connection,
  activity,
  base,
  demo,
  onLookUp,
  onDemo,
  onExitDemo,
}: {
  lookup: Lookup
  connection: Connection
  activity: Activity
  base: BasePanel
  /** While the Demo wallet is on screen: the date its prices come from. */
  demo: { pricesFrom: string } | null
  onLookUp: (input: string) => void
  onDemo: () => void
  onExitDemo: () => void
}) {
  const state = useSyncExternalStore(lookup.subscribe, lookup.getState)
  const wallet = useSyncExternalStore(connection.subscribe, connection.getState)
  const [connecting, setConnecting] = useState(false)
  const lookUp = onLookUp
  const shown = state.kind === 'start' || state.kind === 'invalid' ? null : state
  const { status } = wallet
  const headerWallet: HeaderWallet = demo
    ? { kind: 'demo' }
    : status.kind === 'connected'
      ? { kind: 'connected', address: status.address }
      : { kind: 'none' }
  const lookedUpWhileConnected =
    status.kind === 'connected' && onScreen(state, wallet) === 'looked-up'

  function openDialog(open: boolean) {
    setConnecting(open)
    if (!open) connection.dismiss()
  }

  async function pick(name: string) {
    await connection.connect(name)
    if (connection.getState().status.kind === 'connected') setConnecting(false)
  }

  return (
    <>
      <Header
        loadedAddress={shown?.address ?? null}
        onLookUp={lookUp}
        wallet={headerWallet}
        onWalletPress={() =>
          headerWallet.kind === 'demo'
            ? onExitDemo()
            : headerWallet.kind === 'connected'
              ? void connection.disconnect()
              : openDialog(true)
        }
        onDemo={onDemo}
      />
      {demo && <DemoStrip pricesFrom={demo.pricesFrom} onExit={onExitDemo} />}
      <main className="mx-auto box-border w-full max-w-[1280px] px-3 pt-3 pb-5 md:px-6 md:pt-[18px]">
        {lookedUpWhileConnected && shown && (
          <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[18px] border border-line bg-chip py-2 pr-2 pl-4 text-sm md:mb-4">
            <span className="min-w-0 flex-[1_1_220px] text-text-2">
              {mine.lookingAt(shortAddress(shown.address))}
            </span>
            <Button
              onClick={() => void connection.showMine()}
              className="flex h-11 flex-none items-center gap-2 rounded-full border border-line-2 bg-chip pr-4 pl-2 text-sm font-semibold whitespace-nowrap text-text"
            >
              <span aria-hidden="true" className="bg-avatar size-7 rounded-full" />
              {mine.show}
            </Button>
          </div>
        )}
        {shown ? (
          <WalletView
            state={shown}
            activity={activity}
            base={onScreen(state, wallet) === 'connected' ? base : null}
            canTakeBack={onScreen(state, wallet) === 'connected'}
            onLookUp={lookUp}
            onRefresh={() => void lookup.refresh()}
            onPermissionVisible={(tokenAccount) => void lookup.findApprovalDate(tokenAccount)}
          />
        ) : (
          <StartScreen
            invalidInput={state.kind === 'invalid' ? state.input : null}
            onLookUp={lookUp}
            onConnect={() => openDialog(true)}
            onDemo={onDemo}
          />
        )}
      </main>
      <ConnectDialog
        open={connecting}
        state={wallet}
        onOpenChange={openDialog}
        onPick={(name) => void pick(name)}
        onDemo={() => {
          openDialog(false)
          onDemo()
        }}
      />
    </>
  )
}
