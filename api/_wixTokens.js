/**
 * Shared Wix token extraction for API handlers.
 * Underscore prefix keeps Vercel from deploying this file as a function.
 *
 * Wix OAuthStrategy expects token objects:
 *   { accessToken: { value, expiresAt }, refreshToken: { value, role } }
 * Plain strings are ignored by the SDK, which silently creates a brand-new
 * visitor (and therefore an empty cart).
 */

export function getTokens (req) {
  // Preferred: X-Wix-Tokens header with full token objects from the frontend
  const wixTokensHeader = req.headers?.['x-wix-tokens']
  if (wixTokensHeader) {
    try {
      return JSON.parse(wixTokensHeader)
    } catch { /* ignore malformed header */ }
  }

  // Fallback: HttpOnly cookies set by /api/wix-auth (string values only).
  // The access-token expiry is unknown, so mark it expired: the SDK then
  // renews it with the refresh token, preserving the same visitor + cart.
  const refreshValue = req.cookies?.wix_refresh_token
  if (refreshValue) {
    return {
      accessToken: { value: req.cookies.wix_visitor_token || '', expiresAt: 0 },
      refreshToken: { value: refreshValue, role: 'visitor' }
    }
  }

  if (req.body?.tokens) {
    return req.body.tokens
  }

  return null
}
