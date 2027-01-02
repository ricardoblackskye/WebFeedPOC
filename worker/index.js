import wixAuthHandler from '../api/wix-auth.js'
import wixCartHandler from '../api/wix-cart.js'
import wixCheckoutHandler from '../api/wix-checkout.js'
import testApiHandler from '../api/testapi.js'
import wixContactHandler from '../api/wix-contact.js'
import stageRoomHandler from '../api/stage-room.js'
import { invokeVercelHandler } from './vercelAdapter.js'

function normalizePath (pathname) {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1)
  }
  return pathname
}

function matchApiRoute (pathname) {
  const path = normalizePath(pathname)

  if (path === '/api/wix-auth') {
    return { handler: wixAuthHandler, extraQuery: {} }
  }

  if (path === '/api/wix-cart') {
    return { handler: wixCartHandler, extraQuery: {} }
  }

  if (path === '/api/wix-cart/add') {
    return { handler: wixCartHandler, extraQuery: { action: 'add' } }
  }

  if (path === '/api/wix-cart/update') {
    return { handler: wixCartHandler, extraQuery: { action: 'update' } }
  }

  if (path === '/api/wix-cart/remove') {
    return { handler: wixCartHandler, extraQuery: { action: 'remove' } }
  }

  if (path === '/api/wix-cart/clear') {
    return { handler: wixCartHandler, extraQuery: { action: 'remove', clear: 'true' } }
  }

  if (path === '/api/wix-checkout' || path === '/api/wix-checkout/order') {
    return { handler: wixCheckoutHandler, extraQuery: {} }
  }

  if (path === '/api/wix-checkout/orders') {
    return { handler: wixCheckoutHandler, extraQuery: { action: 'orders' } }
  }

  if (path === '/api/testapi') {
    return { handler: testApiHandler, extraQuery: {} }
  }

  if (path === '/api/wix-contact') {
    return { handler: wixContactHandler, extraQuery: {} }
  }

  if (path === '/api/stage-room') {
    return { handler: stageRoomHandler, extraQuery: {} }
  }

  return null
}

export default {
  async fetch (request, env) {
    const url = new URL(request.url)
    const normalizedPath = normalizePath(url.pathname)

    if (normalizedPath === '/api' || normalizedPath.startsWith('/api/')) {
      const startedAt = Date.now()
      const route = matchApiRoute(normalizedPath)

      const response = route
        ? await invokeVercelHandler(route.handler, request, env, route.extraQuery)
        : new globalThis.Response(JSON.stringify({ error: 'Not found' }), {
          status: 404,
          headers: { 'content-type': 'application/json; charset=utf-8' }
        })

      console.log(JSON.stringify({
        event: 'api_request',
        method: request.method,
        path: normalizedPath,
        status: response.status,
        durationMs: Date.now() - startedAt
      }))

      return response
    }

    const roomStagingEnabled = String(env?.ENABLE_ROOM_STAGING || '').trim().toLowerCase() === 'true'
    if (normalizedPath === '/stage-products' && !roomStagingEnabled) {
      return new globalThis.Response(null, {
        status: 302,
        headers: {
          location: '/',
          'cache-control': 'no-store'
        }
      })
    }

    if (env?.ASSETS && typeof env.ASSETS.fetch === 'function') {
      return env.ASSETS.fetch(request)
    }

    return new globalThis.Response('Not Found', { status: 404 })
  }
}
