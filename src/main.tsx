// The entry point: wires the real adapters into the Flow and renders the View (ADR 0006).
import '@fontsource/schibsted-grotesk/latin-400.css'
import '@fontsource/schibsted-grotesk/latin-600.css'
import '@fontsource/familjen-grotesk/latin-600.css'
import '@fontsource/jetbrains-mono/latin-400.css'
import '@fontsource/jetbrains-mono/latin-500.css'
import './view/styles.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createJupiterTokens } from './adapters/jupiter-tokens.ts'
import { getWallets } from '@wallet-standard/app'
import { createSolanaReader } from './adapters/solana-reader.ts'
import { createWalletStandardPort } from './adapters/wallet-standard.ts'
import { createConnection } from './flow/connection.ts'
import { createLookup } from './flow/lookup.ts'
import { App } from './view/App.tsx'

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
  // The address stays in the hash, never the query (ADR 0010).
  hash: {
    read: () => location.hash,
    write: (value) => history.replaceState(null, '', `#${value}`),
  },
})
void lookup.start()

// Wallets are found through Wallet Standard; a returning visit reconnects silently, never with a
// prompt (ADR 0011).
const connection = createConnection({
  port: createWalletStandardPort({
    registry: getWallets(),
    // Read lazily: a browser that blocks storage throws on touching localStorage at all.
    storage: {
      getItem: (key) => localStorage.getItem(key),
      setItem: (key, value) => localStorage.setItem(key, value),
      removeItem: (key) => localStorage.removeItem(key),
    },
  }),
  lookup,
})
void connection.start()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App lookup={lookup} connection={connection} />
  </StrictMode>,
)
