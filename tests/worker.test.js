import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

function loadWranglerConfig () {
  const raw = readFileSync(path.resolve(process.cwd(), 'wrangler.jsonc'), 'utf8')
  const withoutComments = raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
  return JSON.parse(withoutComments)
}

describe('Cloudflare Wrangler configuration (#414)', () => {
  it('configures Module Worker entrypoint with nodejs_compat and ASSETS binding', () => {
    const config = loadWranglerConfig()
    expect(config.name).toBe('webfeedpoc')
    expect(config.main).toBe('worker/index.js')
    expect(config.compatibility_date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(config.compatibility_flags).toContain('nodejs_compat')
    expect(config.assets).toEqual(expect.objectContaining({
      directory: './dist',
      binding: 'ASSETS',
      not_found_handling: 'single-page-application',
      run_worker_first: ['/api/*']
    }))
  })

  it('enables both Workers logs and traces observability', () => {
    const config = loadWranglerConfig()
    expect(config.observability?.enabled).toBe(true)
    expect(config.observability?.logs?.enabled).toBe(true)
    expect(config.observability?.traces?.enabled).toBe(true)
  })

  it('sets non-secret WIX_SITE_URL in vars and never stores WIX_CLIENT_ID in config', () => {
    const config = loadWranglerConfig()
    expect(config.vars?.WIX_SITE_URL).toBe('https://www.lecrinmaison.co.uk')
    expect(config.vars?.WIX_CLIENT_ID).toBeUndefined()
  })
})
