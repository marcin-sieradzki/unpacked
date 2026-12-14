import { Button } from '@ui-sdk/react/button'
import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react'
import { mine, shortAddress } from '../copy.ts'
import type { Activity } from '../flow/activity.ts'
import type { BasePanel } from '../flow/base.ts'
import { onScreen, type Connection } from '../flow/connection.ts'
import type { DemoPrompt } from '../flow/demo-prompt.ts'
import type { Lookup } from '../flow/lookup.ts'
import type { Revoke } from '../flow/revoke.ts'
import { DemoStrip } from './DemoStrip.tsx'
import { Footer } from './Footer.tsx'
import { Header, type HeaderWallet } from './Header.tsx'
import { LookupAnnouncer } from './LookupAnnouncer.tsx'
import { StartScreen } from './StartScreen.tsx'

// Only the demo shows it, so it loads with the demo (ADR 0013).
const DemoWalletPrompt = lazy(() =>
  import('./DemoWalletPrompt.tsx').then(({ DemoWalletPrompt }) => ({ default: DemoWalletPrompt })),
)

// The start screen is the first load; a loaded Wallet and the connect dialog load on demand, so
// the first load stays inside its 150 KB target (ADR 0013).
const loadWalletView = () => import('./WalletView.tsx')
const WalletView = lazy(() => loadWalletView().then(({ WalletView }) => ({ default: WalletView })))
const loadConnectDialog = () => import('./ConnectDialog.tsx')
const ConnectDialog = lazy(() =>
  loadConnectDialog().then(({ ConnectDialog }) => ({ default: ConnectDialog })),
)

/** Fetches both once the start screen is up and the browser is idle, so neither waits later. */
function preloadLater() {
  const load = () => {
    void loadWalletView()
    void loadConnectDialog()
  }
  if ('requestIdleCallback' in window) requestIdleCallback(load, { timeout: 3000 })
  else setTimeout(load, 1500)
}

export function App({
  lookup,
  connection,
  activity,
  revoke,
  base,
  demo,
  onLookUp,
  onDemo,
  onExitDemo,
}: {
  lookup: Lookup
  connection: Connection
  activity: Activity
  revoke: Revoke
  base: BasePanel
  /** While the Demo wallet is on screen: the date its prices come from, and its own prompt. */
  demo: { pricesFrom: string; prompt: DemoPrompt } | null
  onLookUp: (input: string) => void
  onDemo: () => void
  onExitDemo: () => void
}) {
  const state = useSyncExternalStore(lookup.subscribe, lookup.getState)
  const wallet = useSyncExternalStore(connection.subscribe, connection.getState)
  const revokes = useSyncExternalStore(revoke.subscribe, revoke.getState)
  const [connecting, setConnecting] = useState(false)
  // Mounted from the first open on, so it can animate closed afterwards.
  const [dialogWanted, setDialogWanted] = useState(false)
  useEffect(preloadLater, [])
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
    if (open) setDialogWanted(true)
    if (!open) connection.dismiss()
  }

  async function pick(name: string) {
    await connection.connect(name)
    if (connection.getState().status.kind === 'connected') setConnecting(false)
  }

  return (
    <>
      <Header
        loadedAddress={shown ? (shown.name ?? shown.address) : null}
        onLookUp={onLookUp}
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
              {mine.lookingAt(shown.name ?? shortAddress(shown.address))}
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
          <Suspense>
            <WalletView
              state={shown}
              activity={activity}
              base={onScreen(state, wallet) === 'connected' ? base : null}
              canTakeBack={onScreen(state, wallet) === 'connected'}
              onLookUp={onLookUp}
              onRefresh={() => void lookup.refresh()}
              onPermissionVisible={(tokenAccount) => void lookup.findApprovalDate(tokenAccount)}
              revokes={revokes.rows}
              // Read on each render: it follows the lookup and the Revokes, both subscribed above.
              takeBackAllCount={revoke.takeBackAllCount()}
              demo={demo !== null}
              onTakeBack={(tokenAccount) => void revoke.takeBack(tokenAccount)}
              onTakeBackAll={() => void revoke.takeBackAll()}
            />
          </Suspense>
        ) : (
          <StartScreen
            invalidInput={state.kind === 'invalid' ? state.input : null}
            invalidBecause={state.kind === 'invalid' ? state.because : undefined}
            onLookUp={onLookUp}
            onConnect={() => openDialog(true)}
            onDemo={onDemo}
          />
        )}
      </main>
      <Footer />
      <LookupAnnouncer state={state} />
      {demo && (
        <Suspense>
          <DemoWalletPrompt prompt={demo.prompt} />
        </Suspense>
      )}
      {dialogWanted && (
        <Suspense>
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
        </Suspense>
      )}
    </>
  )
}
