/// <reference types="vitest" />
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vitest/config'
import react from '@vitejs/plugin-react'

const WIX_CONTACT_ROUTE = '/api/wix-contact'
const WIX_CONTACT_UNAVAILABLE = 'Unable to send your message right now. Please try again.'

type VercelLikeResponse = {
  status: (code: number) => VercelLikeResponse
  json: (body: unknown) => void
}

type ContactHandler = (
  req: { method: string; body: unknown; env: Record<string, string | undefined> },
  res: VercelLikeResponse
) => Promise<unknown>

/**
 * Local development only: serve /api/wix-contact through the same handler
 * the Cloudflare Worker routes to, so the contact form can be tested end to
 * end without deploying. The Worker route is what production uses.
 */
function wixContactDevApi (): Plugin {
  let handlerPromise: Promise<ContactHandler> | null = null

  // The client ID is already defined for the Worker in wrangler.jsonc; read
  // it here so local dev needs no extra env file. (Vite config runs with the
  // project root as cwd.)
  const readWranglerVars = (): Record<string, string> => {
    try {
      const raw = readFileSync('wrangler.jsonc', 'utf8')
      const match = raw.match(/"WIX_CONTENT_CLIENT_ID"\s*:\s*"([^"]+)"/)
      return match ? { WIX_CONTENT_CLIENT_ID: match[1] } : {}
    } catch {
      return {}
    }
  }

  return {
    name: 'wix-contact-dev-api',
    configureServer (server) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url ?? '').split('?')[0].replace(/\/$/, '')
        if (pathname !== WIX_CONTACT_ROUTE) {
          next()
          return
        }

        if (req.method !== 'POST') {
          res.statusCode = 405
          res.setHeader('content-type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ error: 'Method not allowed' }))
          return
        }

        try {
          const chunks: Buffer[] = []
          for await (const chunk of req) chunks.push(chunk as Buffer)
          const raw = Buffer.concat(chunks).toString()
          const body = raw ? JSON.parse(raw) : {}

          if (!handlerPromise) {
            handlerPromise = server.ssrLoadModule('/api/wix-contact.js').then(
              (mod) => mod.default as ContactHandler
            )
          }
          const handler = await handlerPromise

          await new Promise<void>((resolve, reject) => {
            const resLike: VercelLikeResponse = {
              status: (code: number) => {
                res.statusCode = code
                return resLike
              },
              json: (data: unknown) => {
                res.setHeader('content-type', 'application/json; charset=utf-8')
                res.end(JSON.stringify(data))
                resolve()
              }
            }
            handler(
              { method: req.method ?? 'POST', body, env: { ...process.env, ...readWranglerVars() } },
              resLike
            ).catch(reject)
          })
        } catch {
          if (!res.writableEnded) {
            res.statusCode = 502
            res.setHeader('content-type', 'application/json; charset=utf-8')
            res.end(JSON.stringify({ error: WIX_CONTACT_UNAVAILABLE }))
          }
        }
      })
    }
  }
}

export default defineConfig({
  plugins: [react(), wixContactDevApi()],
  ssr: {
    // Bundle these packages during SSR (they're ESM but detected as CJS)
    noExternal: ['react-helmet-async', 'react-router-dom', 'react-router']
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test-setup.ts',
    exclude: [
      'e2e/**',
      'node_modules/**'
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'src/test-setup.ts',
        '**/*.test.{js,jsx}',
        '**/*.config.js',
        '**/main.jsx'
      ]
    }
  }
})
