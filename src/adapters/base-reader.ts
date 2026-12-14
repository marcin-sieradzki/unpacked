// The Base reader (ADR 0013, Routescope ADR 0016): Phantom's EVM side found through EIP-6963 (rdns
// `app.phantom`), falling back to `window.phantom.ethereum`, and ETH and USDC on Base read from
// Base's public RPC. Read-only: nothing is signed or sent on Base. ethers v6 loads only when the
// balances are first read, so it stays out of the first load.
import { WalletError } from './wallet-port.ts'

type Fetch = (url: string, init?: RequestInit) => Promise<Response>

/** EIP-1193: how a page talks to a browser wallet's EVM side. */
export type Eip1193Provider = {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>
}

/** Where wallets announce themselves (EIP-6963): the window, or a stand-in in tests. */
export type AnnouncePage = Pick<EventTarget, 'addEventListener' | 'dispatchEvent'>

/** ETH and USDC on Base, in base units (ADR 0007): wei and USDC's 6 decimals. */
export type BaseBalances = { eth: bigint; usdc: bigint }

export type BaseReader = {
  /** Whether Phantom's EVM side is in this browser. */
  available(): boolean
  /** The Base address Phantom already shares with this site, or null. Never prompts. */
  sharedAddress(): Promise<string | null>
  /** Asks Phantom for its Base address. Throws a WalletError. */
  askAddress(): Promise<string>
  balances(address: string): Promise<BaseBalances>
}

export const BASE_RPC = 'https://mainnet.base.org'
const BASE_CHAIN_ID = 8453
/** USDC on Base, issued by Circle. */
export const BASE_USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'
export const USDC_DECIMALS = 6
export const ETH_DECIMALS = 18
const PHANTOM_RDNS = 'app.phantom'

type Announcement = { info?: { rdns?: unknown }; provider?: Eip1193Provider }

const firstAddress = (accounts: unknown) =>
  Array.isArray(accounts) && typeof accounts[0] === 'string' ? accounts[0] : null

export function createBaseReader(deps: {
  page: AnnouncePage
  /** `window.phantom?.ethereum`, for a Phantom that does not announce itself. */
  fallback: () => Eip1193Provider | undefined
  fetch: Fetch
}): BaseReader {
  const { page, fallback } = deps
  let announced: Eip1193Provider | undefined
  page.addEventListener('eip6963:announceProvider', (event) => {
    const detail = (event as CustomEvent<Announcement>).detail
    if (detail?.info?.rdns === PHANTOM_RDNS && detail.provider) announced = detail.provider
  })
  page.dispatchEvent(new Event('eip6963:requestProvider'))

  const provider = () => announced ?? fallback()

  let reading: Promise<(address: string) => Promise<BaseBalances>> | null = null
  /** ethers and one provider with a static network, so no eth_chainId calls; made once. */
  function reader() {
    reading ??= import('ethers').then(({ Contract, FetchRequest, JsonRpcProvider }) => {
      const request = new FetchRequest(BASE_RPC)
      request.getUrlFunc = async (req) => {
        const response = await deps.fetch(req.url, {
          method: req.method,
          headers: req.headers,
          body: req.body ? new TextDecoder().decode(req.body) : undefined,
        })
        return {
          statusCode: response.status,
          statusMessage: response.statusText,
          headers: Object.fromEntries(response.headers),
          body: new Uint8Array(await response.arrayBuffer()),
        }
      }
      const rpc = new JsonRpcProvider(request, BASE_CHAIN_ID, { staticNetwork: true })
      const usdc = new Contract(
        BASE_USDC,
        ['function balanceOf(address) view returns (uint256)'],
        rpc,
      )
      return async (address: string) => {
        const [eth, dollars] = await Promise.all([
          rpc.getBalance(address),
          usdc.getFunction('balanceOf').staticCall(address) as Promise<bigint>,
        ])
        return { eth, usdc: dollars }
      }
    })
    return reading
  }

  return {
    available: () => provider() !== undefined,
    async sharedAddress() {
      const wallet = provider()
      if (!wallet) return null
      try {
        return firstAddress(await wallet.request({ method: 'eth_accounts' }))
      } catch {
        return null
      }
    },
    async askAddress() {
      const wallet = provider()
      if (!wallet) throw new WalletError('failed')
      let accounts: unknown
      try {
        accounts = await wallet.request({ method: 'eth_requestAccounts' })
      } catch (error) {
        const rejected = (error as { code?: unknown } | null)?.code === 4001
        throw new WalletError(rejected ? 'rejected' : 'failed', { cause: error })
      }
      const address = firstAddress(accounts)
      if (!address) throw new WalletError('failed')
      return address
    },
    async balances(address) {
      return (await reader())(address)
    },
  }
}
