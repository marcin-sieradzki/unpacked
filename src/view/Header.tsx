import { Button } from '@ui-sdk/react/button'
import { brand, header, shortAddress, start } from '../copy.ts'
import { AddressField } from './AddressField.tsx'
import { cn } from './cn.ts'
import { Icon } from './icons.tsx'
import { chooseTheme, useTheme } from './theme.ts'

/** Who the header's wallet button speaks for: nobody yet, the Connected wallet, or the demo. */
export type HeaderWallet =
  { kind: 'none' } | { kind: 'connected'; address: string } | { kind: 'demo' }

export function Header({
  loadedAddress,
  onLookUp,
  wallet,
  onWalletPress,
  onDemo,
}: {
  /** The Wallet on screen, whose field sits in the header on desktop. */
  loadedAddress: string | null
  onLookUp: (input: string) => void
  wallet: HeaderWallet
  /** Opens the connect dialog, disconnects, or exits the demo, by the button's state. */
  onWalletPress: () => void
  /** Starts the Demo wallet. */
  onDemo: () => void
}) {
  const theme = useTheme()
  const other = theme === 'dark' ? 'light' : 'dark'
  return (
    <header className="sticky top-0 z-10 flex items-center gap-2.5 border-b border-line bg-head px-3 py-2.5 backdrop-blur-md md:px-6 md:py-3">
      <span
        aria-hidden="true"
        className="bg-accent-grad grid size-8 flex-none place-items-center rounded-[10px] text-accent-ink shadow-mark"
      >
        <Icon name="mark" size={22} strokeWidth={2.3} />
      </span>
      <span className="font-figure text-xl font-semibold tracking-[-0.01em]">{brand.name}</span>
      <span className="ml-1.5 hidden text-[13.5px] text-muted md:inline">{brand.tagline}</span>
      <span className="flex-1" />
      {loadedAddress ? (
        <AddressField
          key={loadedAddress}
          variant="header"
          initial={loadedAddress}
          onLookUp={onLookUp}
          className="hidden max-w-[300px] min-w-0 flex-[0_1_300px] md:block"
        />
      ) : (
        <Button
          onClick={onDemo}
          className="hidden h-11 flex-none items-center gap-2 rounded-full border border-line-2 bg-chip pr-4 pl-[13px] text-sm font-semibold whitespace-nowrap text-text md:flex"
        >
          <Icon name="flask" size={16} strokeWidth={2.2} className="text-accent-text" />
          {start.demo}
        </Button>
      )}
      <WalletButton wallet={wallet} onPress={onWalletPress} />
      <Button
        aria-label={header.themeTo(other)}
        onClick={() => chooseTheme(other)}
        className={cn(
          'grid size-11 flex-none place-items-center rounded-[14px] border border-line bg-chip text-text',
        )}
      >
        <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
      </Button>
    </header>
  )
}

function WalletButton({ wallet, onPress }: { wallet: HeaderWallet; onPress: () => void }) {
  if (wallet.kind === 'none')
    return (
      <Button
        aria-label={header.connectLabel}
        onClick={onPress}
        className="bg-accent-grad h-11 flex-none rounded-full border-0 px-[18px] text-sm font-semibold whitespace-nowrap text-accent-ink shadow-glow"
      >
        <span className="hidden md:inline">{header.connect}</span>
        <span className="md:hidden">{header.connectShort}</span>
      </Button>
    )
  const demo = wallet.kind === 'demo'
  return (
    <Button
      aria-label={demo ? header.demoLabel : header.connectedLabel(shortAddress(wallet.address))}
      onClick={onPress}
      className={cn(
        'flex h-11 flex-none items-center gap-2 rounded-full border bg-chip pr-3.5 pl-2 text-sm font-semibold whitespace-nowrap text-text',
        demo ? 'border-demo-line' : 'border-line',
      )}
    >
      {demo ? (
        <span
          aria-hidden="true"
          className="grid size-7 place-items-center rounded-full bg-demo-badge text-demo-badge-ink"
        >
          <Icon name="flask" size={15} strokeWidth={2.4} />
        </span>
      ) : (
        <span aria-hidden="true" className="bg-avatar size-7 rounded-full" />
      )}
      <span className={cn(!demo && 'font-number font-medium')}>
        {demo ? header.demo : shortAddress(wallet.address)}
      </span>
    </Button>
  )
}
