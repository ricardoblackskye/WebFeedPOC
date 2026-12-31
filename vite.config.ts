/// <reference types="vitest" />
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vitest/config'
import react from '@vitejs/plugin-react'

const WIX_CONTACT_ROUTE = '/api/wix-contact'
const WIX_CONTACT_UNAVAILABLE = 'Unable to send your message right now. Please try again.'
const STAGE_ROOM_ROUTE = '/api/stage-room'
const STAGE_ROOM_UNAVAILABLE = 'Unable to generate staged room right now. Please try again.'

type VercelLikeResponse = {
  status: (code: number) => VercelLikeResponse
  json: (body: unknown) => void
  setHeader?: (name: string, value: string | string[]) => void
}

type ContactHandler = (
  req: { method: string; body: unknown; env: Record<string, string | undefined> },
  res: VercelLikeResponse
) => Promise<unknown>

type StageRoomHandler = (
  req: {
    method: string
    headers: Record<string, string | string[] | undefined>
    cookies: Record<string, string>
    body: unknown
    env: Record<string, string | undefined>
  },
  res: VercelLikeResponse
) => Promise<unknown>

function parseCookies (cookieHeader?: string): Record<string, string> {
  const cookies: Record<string, string> = {}
  if (!cookieHeader) {
    return cookies
  }

  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const eqIndex = trimmed.indexOf('=')
    if (eqIndex <= 0) continue

    const name = trimmed.slice(0, eqIndex).trim()
    const rawValue = trimmed.slice(eqIndex + 1).trim()
    if (!name) continue

    try {
      cookies[name] = decodeURIComponent(rawValue)
    } catch {
      cookies[name] = rawValue
    }
  }

  return cookies
}

function readLocalEnvFile (): Record<string, string> {
  const vars: Record<string, string> = {}
  try {
    const raw = readFileSync('.env.local', 'utf8')
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eqIndex = trimmed.indexOf('=')
      if (eqIndex <= 0) continue
      const key = trimmed.slice(0, eqIndex).trim()
      let value = trimmed.slice(eqIndex + 1).trim()
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1)
      }
      if (key === 'OPENROUTER_API_KEY' || key === 'OPENROUTER_IMAGE_MODEL') {
        vars[key] = value
      }
    }
  } catch {
    // .env.local is optional
  }
  return vars
}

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

/**
 * Local development only: serve /api/stage-room through the same handler
 * the Cloudflare Worker routes to, using OPENROUTER_API_KEY from process.env
 * or .env.local so room staging can be tested end to end locally.
 */
function stageRoomDevApi (): Plugin {
  let handlerPromise: Promise<StageRoomHandler> | null = null

  return {
    name: 'stage-room-dev-api',
    configureServer (server) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url ?? '').split('?')[0].replace(/\/$/, '')
        if (pathname !== STAGE_ROOM_ROUTE) {
          next()
          return
        }

        const method = (req.method ?? 'GET').toUpperCase()
        if (method !== 'GET' && method !== 'POST') {
          res.statusCode = 405
          res.setHeader('content-type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ error: 'Method not allowed' }))
          return
        }

        try {
          let body: unknown = {}
          if (method === 'POST') {
            const chunks: Buffer[] = []
            for await (const chunk of req) chunks.push(chunk as Buffer)
            const raw = Buffer.concat(chunks).toString()
            body = raw ? JSON.parse(raw) : {}
          }

          if (!handlerPromise) {
            handlerPromise = server.ssrLoadModule('/api/stage-room.js').then(
              (mod) => mod.default as StageRoomHandler
            )
          }
          const handler = await handlerPromise

          const cookieHeader = Array.isArray(req.headers.cookie)
            ? req.headers.cookie.join('; ')
            : req.headers.cookie
          const cookies = parseCookies(cookieHeader)
          const env = { ...readLocalEnvFile(), ...process.env }

          await new Promise<void>((resolve, reject) => {
            const resLike: VercelLikeResponse = {
              setHeader: (name: string, value: string | string[]) => {
                res.setHeader(name, value)
              },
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
              {
                method,
                headers: req.headers as Record<string, string | string[] | undefined>,
                cookies,
                body,
                env
              },
              resLike
            ).catch(reject)
          })
        } catch {
          if (!res.writableEnded) {
            res.statusCode = 502
            res.setHeader('content-type', 'application/json; charset=utf-8')
            res.end(JSON.stringify({ error: STAGE_ROOM_UNAVAILABLE }))
          }
        }
      })
    }
  }
}

export default defineConfig({
  plugins: [react(), wixContactDevApi(), stageRoomDevApi()],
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
