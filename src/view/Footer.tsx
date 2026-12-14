import { footer, header, links } from '../copy.ts'
import { GitHubMark } from './Header.tsx'

/** What Unpacked is, who made it, and where its code is; the site link phones lack in the header. */
export function Footer() {
  return (
    <footer className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line px-3 pt-4 pb-6 text-[13px] text-muted md:px-6">
      <p className="m-0">{footer.about}</p>
      <span className="flex flex-wrap items-center gap-x-4">
        <a
          href={links.site}
          className="inline-flex min-h-11 items-center font-semibold text-accent-text no-underline hover:underline"
        >
          {header.site}
        </a>
        <a
          href={links.code}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-accent-text no-underline hover:underline"
        >
          <GitHubMark className="size-4" />
          {header.code}
        </a>
      </span>
    </footer>
  )
}
