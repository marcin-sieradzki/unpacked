import { Button } from '@ui-sdk/react/button'
import { demo as words, readableDate } from '../copy.ts'
import { Icon } from './icons.tsx'

/** The amber strip under the header while the Demo wallet is on screen (ADR 0009). */
export function DemoStrip({ pricesFrom, onExit }: { pricesFrom: string; onExit: () => void }) {
  return (
    <div className="bg-demo relative flex w-full items-center gap-2.5 border-b border-demo-line px-3 py-0.5 text-[13.5px] md:px-6">
      <span
        aria-hidden="true"
        className="grid size-[26px] flex-none place-items-center rounded-full bg-demo-badge text-demo-badge-ink"
      >
        <Icon name="flask" size={14} strokeWidth={2.4} />
      </span>
      <p role="status" className="m-0 min-w-0 flex-1 py-1 leading-[1.35]">
        <span className="font-semibold text-demo-ink">{words.strip}</span>
        <span className="ml-3 hidden text-text-2 md:inline">{words.more}</span>
        <span className="block text-[12.5px] text-text-2 md:ml-1 md:inline md:text-[13.5px]">
          {words.pricesFrom(readableDate(pricesFrom))}
        </span>
      </p>
      <Button
        onClick={onExit}
        className="group flex h-11 flex-none items-center border-0 bg-transparent p-0"
      >
        <span className="flex h-[34px] items-center rounded-full border border-demo-line bg-demo-btn px-3.5 text-[13px] font-semibold whitespace-nowrap text-text">
          {words.exit}
        </span>
      </Button>
    </div>
  )
}
