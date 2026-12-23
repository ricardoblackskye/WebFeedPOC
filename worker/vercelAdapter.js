class InvalidJsonError extends Error {
  constructor (message) {
    super(message)
    this.name = 'InvalidJsonError'
  }
}

export function parseCookies (cookieHeader) {
  const cookies = {}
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

async function parseBody (request) {
  const method = request.method.toUpperCase()
  if (method === 'GET' || method === 'HEAD') {
    return {}
  }

  const rawText = await request.text()
  if (!rawText || !rawText.trim()) {
    return {}
  }

  const contentType = (request.headers.get('content-type') || '').toLowerCase()
  const trimmed = rawText.trim()
  if (contentType.includes('application/json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      return JSON.parse(rawText)
    } catch {
      throw new InvalidJsonError('Invalid JSON request body')
    }
  }

  return rawText
}

export async function createVercelRequest (request, env = {}, extraQuery = {}) {
  const url = new URL(request.url)
  const headers = {}
  request.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value
  })

  const query = { ...extraQuery }
  for (const [key, value] of url.searchParams.entries()) {
    query[key] = value
  }

  const body = await parseBody(request)

  return {
    method: request.method.toUpperCase(),
    url: `${url.pathname}${url.search}`,
    headers,
    cookies: parseCookies(headers.cookie),
    query,
    body,
    env
  }
}

export function createVercelResponse () {
  let statusCode = 200
  const headers = new globalThis.Headers()
  let responseBody = null

  const res = {
    status (code) {
      statusCode = code
      return res
    },
    setHeader (name, value) {
      if (Array.isArray(value)) {
        headers.delete(name)
        for (const item of value) {
          headers.append(name, String(item))
        }
      } else {
        headers.set(name, String(value))
      }
      return res
    },
    getHeader (name) {
      return headers.get(name)
    },
    json (payload) {
      if (!headers.has('content-type')) {
        headers.set('content-type', 'application/json; charset=utf-8')
      }
      responseBody = JSON.stringify(payload)
      return res
    },
    send (payload) {
      if (payload === null || payload === undefined) {
        responseBody = null
      } else if (typeof payload === 'object') {
        return res.json(payload)
      } else {
        responseBody = String(payload)
      }
      return res
    },
    end (payload) {
      if (payload !== undefined) {
        responseBody = typeof payload === 'string' ? payload : String(payload)
      }
      return res
    },
    toResponse () {
      return new globalThis.Response(responseBody, {
        status: statusCode,
        headers
      })
    }
  }

  return res
}

export async function invokeVercelHandler (handler, request, env = {}, extraQuery = {}) {
  try {
    const req = await createVercelRequest(request, env, extraQuery)
    const res = createVercelResponse()
    await handler(req, res)
    return res.toResponse()
  } catch (error) {
    if (error instanceof InvalidJsonError) {
      return new globalThis.Response(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { 'content-type': 'application/json; charset=utf-8' }
      })
    }

    const url = new URL(request.url)
    console.error(JSON.stringify({
      event: 'api_unhandled_error',
      method: request.method,
      path: url.pathname,
      error: error instanceof Error ? error.message : String(error)
    }))

    return new globalThis.Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'content-type': 'application/json; charset=utf-8' }
    })
  }
}
