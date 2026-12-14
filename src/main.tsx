// The entry point: wires the real adapters into the Flow and renders the View (ADR 0006).
import '@fontsource/schibsted-grotesk/latin-400.css'
import '@fontsource/schibsted-grotesk/latin-600.css'
import '@fontsource/familjen-grotesk/latin-600.css'
import '@fontsource/jetbrains-mono/latin-400.css'
import '@fontsource/jetbrains-mono/latin-500.css'
import './view/styles.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { inject } from '@vercel/analytics'
import { pageViewUrl } from './adapters/analytics.ts'
import { createBaseReader, type Eip1193Provider } from './adapters/base-reader.ts'
import { createJupiterTokens } from './adapters/jupiter-tokens.ts'
import { getWallets } from '@wallet-standard/app'
import { createSolanaReader } from './adapters/solana-reader.ts'
import { buildTransaction } from './adapters/transaction.ts'
import { createWalletStandardPort } from './adapters/wallet-standard.ts'
import { createActivity } from './flow/activity.ts'
import { createBasePanel } from './flow/base.ts'
import { createConnection } from './flow/connection.ts'
import { createLookup } from './flow/lookup.ts'
import { createMode } from './flow/mode.ts'
import { createRevoke } from './flow/revoke.ts'
import { KNOWN_DELEGATES } from './model/known-delegates.ts'
import { Root } from './view/Root.tsx'

const reader = createSolanaReader({ endpoint: '/api/rpc', fetch: (url, init) => fetch(url, init) })
const tokens = createJupiterTokens({
  // Keyless from the browser (ADR 0016); VITE_JUPITER_URL=/dev/jupiter replays the Capture in dev.
  base: import.meta.env.VITE_JUPITER_URL ?? 'https://api.jup.ag',
  fetch: (url, init) => fetch(url, init),
  clock: { now: () => Date.now(), sleep: (ms) => new Promise((done) => setTimeout(done, ms)) },
})
const lookup = createLookup({
  reader,
  tokens,
  // The .sol resolver loads only when a name is typed (ADR 0013, 0014).
  names: {
    resolve: (name) =>
      import('./adapters/sol-names.ts').then(({ createSolNames }) =>
        createSolNames({ reader }).resolve(name),
      ),
  },
  // The address stays in the hash, never the query (ADR 0010).
  hash: {
    read: () => location.hash,
    write: (value) => history.replaceState(null, '', `#${value}`),
  },
  permissions: { reader, known: KNOWN_DELEGATES },
})

// Activity reads once the summary is on screen, bounded (ADR 0015).
const activity = createActivity({ reader, lookup })

// Wallets are found through Wallet Standard; a returning visit reconnects silently, never with a
// prompt (ADR 0011).
const port = createWalletStandardPort({
  registry: getWallets(),
  // Read lazily: a browser that blocks storage throws on touching localStorage at all.
  storage: {
    getItem: (key) => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value),
    removeItem: (key) => localStorage.removeItem(key),
  },
})
const connection = createConnection({ port, lookup })

// Revoke is built here, simulated through the proxy and signed and sent by the wallet (ADR 0005);
// web3.js loads only when the first one is built (ADR 0013).
const revoke = createRevoke({
  reader,
  wallet: port,
  build: buildTransaction,
  lookup,
  connection,
  sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
})

// The Base panel: read-only ETH and USDC on Base, only while the Connected wallet is Phantom.
// ethers loads with the first balance read, never in the first load (ADR 0013).
const base = createBasePanel({
  reader: createBaseReader({
    page: window,
    fallback: () => (window as { phantom?: { ethereum?: Eip1193Provider } }).phantom?.ethereum,
    fetch: (url, init) => fetch(url, init),
  }),
  connection,
  connectedIsPhantom: () => port.connectedName() === 'Phantom',
})

// The real Wallet starts only when it is on screen; the demo's code loads only when it starts, and
// never calls the proxy or Jupiter (ADR 0009).
const mode = createMode({
  real: { lookup, connection, activity, revoke, base },
  loadDemo: () => import('./demo.ts').then(({ createDemoFlows }) => createDemoFlows()),
  query: {
    read: () => new URLSearchParams(location.search).has('demo'),
    write(on) {
      const url = new URL(location.href)
      if (on) url.searchParams.set('demo', '')
      else url.searchParams.delete('demo')
      history.replaceState(
        null,
        '',
        `${url.pathname}${url.search.replace('demo=', 'demo')}${url.hash}`,
      )
    },
  },
})
void mode.start()

// Page views only, with the URL cut to the site and `?demo`; custom events are dropped (ADR 0010).
inject({
  beforeSend: (event) =>
    event.type === 'pageview' ? { ...event, url: pageViewUrl(event.url) } : null,
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root mode={mode} />
  </StrictMode>,
)
