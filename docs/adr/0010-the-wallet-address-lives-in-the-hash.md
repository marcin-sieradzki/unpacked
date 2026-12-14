# The Wallet's address lives in the URL hash, and nowhere else outside the browser

A lookup writes `#a=<address or .sol name>` so a tour can be shared and reloaded. The hash, not a `?a=` query, because the query is sent to Vercel, recorded by Web Analytics page views and leaked in Referer headers. Addresses go only to the proxy (and Helius) and Jupiter; Vercel Web Analytics records page views only, with no events that carry an address; the proxy logs no addresses. `?demo` stays a query: it says nothing about anyone.
