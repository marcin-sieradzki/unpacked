import { useState } from 'react'
import type { Logo } from '../flow/lookup.ts'
import { cn } from './cn.ts'

// The Guide tokens' saved logos, by mint (ADR 0012). Kept as files, never inlined into the bundle.
const SAVED = import.meta.glob<string>('./logos/*.png', {
  eager: true,
  import: 'default',
  query: '?no-inline',
})
const savedLogo = (mint: string): string | undefined => SAVED[`./logos/${mint}.png`]

const BOX = 'size-[42px] flex-none rounded-full shadow-disc'
const SMALL = 'size-8 text-sm'

function Disc({ glyph, small = false }: { glyph: string; small?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        BOX,
        'grid place-items-center border border-line-2 bg-chip font-figure text-lg font-semibold text-muted',
        small && SMALL,
      )}
    >
      {glyph}
    </span>
  )
}

/** A Holding's logo: saved for Guide tokens, Jupiter's for Verified ones, else a plain disc. */
export function TokenLogo({
  logo,
  fallback,
  small = false,
}: {
  logo: Logo
  fallback: string
  small?: boolean
}) {
  const [broken, setBroken] = useState(false)
  const src = logo.kind === 'guide' ? savedLogo(logo.mint) : logo.kind === 'icon' ? logo.url : null
  if (!src || broken)
    return <Disc glyph={logo.kind === 'disc' ? logo.glyph : fallback} small={small} />
  return (
    <img
      src={src}
      alt=""
      width={small ? 32 : 42}
      height={small ? 32 : 42}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className={cn(BOX, 'bg-chip object-cover', small && SMALL)}
    />
  )
}

export { Disc }
