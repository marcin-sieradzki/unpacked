import { Button } from '@ui-sdk/react/button'
import { brand, header, links, shortAddress, start } from '../copy.ts'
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
      <a
        href={links.site}
        aria-label={header.siteLabel}
        className="hidden h-11 flex-none items-center px-1 text-[13.5px] font-semibold whitespace-nowrap text-muted no-underline hover:text-text lg:flex"
      >
        {header.site}
      </a>
      <WalletButton wallet={wallet} onPress={onWalletPress} />
      <GitHubLink />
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

/** The source on GitHub, beside the theme toggle, as in the live market view's top bar. Phones have no room for it here; the footer carries it. */
function GitHubLink() {
  return (
    <a
      href={links.code}
      target="_blank"
      rel="noreferrer"
      aria-label={header.code}
      title={header.code}
      className="hidden size-11 flex-none place-items-center rounded-[14px] border border-line bg-chip text-text hover:text-accent-text md:grid"
    >
      <GitHubMark className="size-[18px]" />
    </a>
  )
}

export function GitHubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={cn('fill-current', className)}>
      <path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z" />
    </svg>
  )
}
