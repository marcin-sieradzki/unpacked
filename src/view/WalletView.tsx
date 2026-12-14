import { Button } from '@ui-sdk/react/button'
import type { Activity as ActivityFlow } from '../flow/activity.ts'
import type { BasePanel } from '../flow/base.ts'
import { notice, shortAddress, wallet as words } from '../copy.ts'
import type { LookupState, NotAWallet } from '../flow/lookup.ts'
import type { RevokeRow } from '../flow/revoke.ts'
import { Activity } from './Activity.tsx'
import { AddressField } from './AddressField.tsx'
import { BaseCard } from './BaseCard.tsx'
import { cn } from './cn.ts'
import { Holdings } from './Holdings.tsx'
import { Icon, type IconName } from './icons.tsx'
import { Notice } from './Notice.tsx'
import { Permissions } from './Permissions.tsx'
import { Staked } from './Staked.tsx'
import { Summary } from './Summary.tsx'
import { WordsCard } from './WordsCard.tsx'

type Shown = Exclude<LookupState, { kind: 'start' | 'invalid' }>

const ODD_ICONS: Record<NotAWallet['kind'], IconName> = {
  mint: 'coins',
  program: 'mark',
  'token-account': 'coins',
  'app-account': 'lock',
}

const actionClass =
  'flex min-h-11 items-center gap-2 rounded-[14px] border border-line-2 bg-chip px-4 text-sm font-semibold whitespace-nowrap text-text'

function RefreshButton({ onRefresh }: { onRefresh: () => void }) {
  return (
    <Button onClick={onRefresh} className={actionClass}>
      <Icon name="refresh" size={16} strokeWidth={2.2} className="text-accent-text" />
      {words.refresh}
    </Button>
  )
}

function NotAWalletNotice({
  account,
  onLookUp,
}: {
  account: NotAWallet
  onLookUp: (input: string) => void
}) {
  const copy = notice[account.kind]
  return (
    <Notice
      icon={ODD_ICONS[account.kind]}
      title={copy.title}
      actions={
        account.kind === 'token-account' && (
          <Button
            onClick={() => onLookUp(account.owner)}
            className={cn(
              actionClass,
              'bg-accent-grad border-0 text-accent-ink shadow-glow whitespace-normal',
            )}
          >
            {notice.lookUpOwner}
            <Icon name="arrow" size={16} strokeWidth={2.4} />
          </Button>
        )
      }
    >
      <p className="m-0">{copy.text}</p>
      {account.kind === 'token-account' && (
        <p className="mt-2 mb-0 text-[13.5px] text-muted">
          {notice.ownedBy}{' '}
          <span className="font-number text-[12.5px] text-text-2">
            {shortAddress(account.owner)}
          </span>
        </p>
      )}
    </Notice>
  )
}

const NO_APPROVALS: ReadonlyMap<string, never> = new Map<string, never>()

export function WalletView({
  state,
  activity,
  base,
  canTakeBack,
  onLookUp,
  onRefresh,
  onPermissionVisible,
  revokes,
  takeBackAllCount,
  demo,
  onTakeBack,
  onTakeBackAll,
}: {
  state: Shown
  activity: ActivityFlow
  /** The Base panel, only while the Connected wallet is on screen; never for a Looked-up wallet. */
  base: BasePanel | null
  /** The Connected wallet is on screen, so its Permissions can be taken back. */
  canTakeBack: boolean
  onLookUp: (input: string) => void
  onRefresh: () => void
  onPermissionVisible: (tokenAccount: string) => void
  /** The Revokes started, by Token account. */
  revokes: ReadonlyMap<string, RevokeRow>
  takeBackAllCount: number
  /** The Demo wallet is on screen. */
  demo: boolean
  onTakeBack: (tokenAccount: string) => void
  onTakeBackAll: () => void
}) {
  return (
    <div className="flex flex-col gap-3 md:gap-4">
      <AddressField
        key={state.name ?? state.address}
        variant="bar"
        initial={state.name ?? state.address}
        onLookUp={onLookUp}
        className="md:hidden"
      />
      {state.kind === 'busy' ? (
        <Notice
          icon="clock"
          tone="warn"
          title={notice.busy.title}
          actions={<RefreshButton onRefresh={onRefresh} />}
        >
          <p className="m-0">{notice.busy.text}</p>
        </Notice>
      ) : state.kind === 'empty' ? (
        <Notice
          icon="search"
          title={notice.empty.title}
          actions={<RefreshButton onRefresh={onRefresh} />}
        >
          <p className="m-0">{notice.empty.text}</p>
        </Notice>
      ) : state.kind === 'not-a-wallet' ? (
        <NotAWalletNotice account={state.account} onLookUp={onLookUp} />
      ) : (
        <>
          <Summary
            address={state.address}
            name={state.name}
            wallet={state.kind === 'loaded' ? state.wallet : null}
            checked={
              state.kind === 'loaded' ? { at: state.checkedAt, refreshing: state.refreshing } : null
            }
            onRefresh={onRefresh}
          />
          <div className="flex flex-col items-start gap-3 md:flex-row md:gap-4">
            <div className="flex w-full min-w-0 flex-1 flex-col gap-3 md:gap-4">
              <Holdings wallet={state.kind === 'loaded' ? state.wallet : null} />
              {state.kind === 'loaded' && state.wallet.staked.length > 0 && (
                <Staked staked={state.wallet.staked} />
              )}
            </div>
            <div className="box-border flex w-full min-w-0 flex-col gap-3 md:w-[430px] md:flex-none md:gap-4">
              <Permissions
                permissions={state.kind === 'loaded' ? state.wallet.permissions : null}
                approvals={state.kind === 'loaded' ? state.approvals : NO_APPROVALS}
                checkedAt={state.kind === 'loaded' ? state.checkedAt : 0}
                canTakeBack={canTakeBack}
                revokes={revokes}
                takeBackAllCount={takeBackAllCount}
                demo={demo}
                onVisible={onPermissionVisible}
                onTakeBack={onTakeBack}
                onTakeBackAll={onTakeBackAll}
              />
              <WordsCard />
              {base && <BaseCard panel={base} />}
            </div>
          </div>
          <Activity activity={activity} />
        </>
      )}
    </div>
  )
}
