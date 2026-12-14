// Vercel Web Analytics, page views only (ADR 0010): no custom events, and the URL it records is
// cut down to the site and `?demo`, so no address in the hash, a query or a path can reach it.

/** The URL a page view records: the origin, plus `?demo` when the demo is on. */
export function pageViewUrl(href: string): string {
  const url = new URL(href)
  return `${url.origin}/${url.searchParams.has('demo') ? '?demo' : ''}`
}
