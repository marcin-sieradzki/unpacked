// Mounts POST /api/rpc in Vite's dev and preview servers, so nobody needs `vercel dev` (ADR 0001).
// With HELIUS_API_KEY set it calls Helius; without it, the Captures in fixtures/.
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { createRpcProxy } from '../api/rpc.ts'
import { fixtureUpstream } from './fixture-upstream.ts'

function devProxy() {
  const key = process.env.HELIUS_API_KEY
  return createRpcProxy({
    upstreamUrl: `https://mainnet.helius-rpc.com/?api-key=${key ?? ''}`,
    upstream: key ? (url, init) => fetch(url, init) : fixtureUpstream,
    log: (line) => console.log(line),
    now: () => Date.now(),
  })
}

async function toRequest(req: IncomingMessage): Promise<Request> {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  const headers = new Headers()
  for (const [name, value] of Object.entries(req.headers))
    if (typeof value === 'string') headers.set(name, value)
  headers.set('x-forwarded-for', req.socket.remoteAddress ?? 'local')
  const method = req.method ?? 'GET'
  return new Request(`http://${req.headers.host ?? 'localhost'}${req.url ?? '/'}`, {
    method,
    headers,
    body: method === 'GET' || method === 'HEAD' ? undefined : Buffer.concat(chunks),
  })
}

export function rpcMiddleware(): Plugin {
  const mount = (server: {
    middlewares: {
      use: (path: string, fn: (req: IncomingMessage, res: ServerResponse) => void) => void
    }
  }) => {
    const proxy = devProxy()
    server.middlewares.use('/api/rpc', (req, res) => {
      void (async () => {
        const response = await proxy(await toRequest(req))
        res.statusCode = response.status
        response.headers.forEach((value, name) => res.setHeader(name, value))
        res.end(Buffer.from(await response.arrayBuffer()))
      })()
    })
  }
  return { name: 'unpacked-rpc', configureServer: mount, configurePreviewServer: mount }
}
