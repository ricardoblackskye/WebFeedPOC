import { useQuery } from '@tanstack/react-query'
import { fetchHeaderJewelBox } from '../services/wixContentService'
import { DEFAULT_HEADER_JEWEL_BOX, normalizeHeaderJewelBox } from '../data/headerJewelBox'

/**
 * Fetches and normalizes the top-tile editorial content from Wix CMS (`HeaderJewelBox`, #426).
 *
 * - When `VITE_WIX_CONTENT_CLIENT_ID` is unconfigured or `enabled` is false, returns
 *   `DEFAULT_HEADER_JEWEL_BOX` immediately without network delay.
 * - While the initial query is pending on `/`, returns `headerLoading: true` and
 *   `headerContent: null` so `HomeLanding` renders dimension-matched placeholders
 *   without flashing mock SVGs.
 * - On query error or empty/unpublished collection, falls back to `DEFAULT_HEADER_JEWEL_BOX`.
 */
export function useWixHeaderContent({ enabled = true } = {}) {
  const clientId = import.meta.env.VITE_WIX_CONTENT_CLIENT_ID
  const isConfigured = typeof clientId === 'string' && clientId.trim().length > 0
  const shouldFetch = Boolean(enabled) && isConfigured

  const { data, isPending, error } = useQuery({
    queryKey: ['wix-content', 'fetchHeaderJewelBox'],
    queryFn: fetchHeaderJewelBox,
    staleTime: 10 * 60 * 1000,
    enabled: shouldFetch,
  })

  if (!shouldFetch) {
    return {
      headerContent: DEFAULT_HEADER_JEWEL_BOX,
      headerLoading: false,
      headerError: null,
    }
  }

  if (isPending) {
    return {
      headerContent: null,
      headerLoading: true,
      headerError: null,
    }
  }

  const normalized = error ? null : normalizeHeaderJewelBox(data)

  return {
    headerContent: normalized ?? DEFAULT_HEADER_JEWEL_BOX,
    headerLoading: false,
    headerError: error?.message ?? null,
  }
}
