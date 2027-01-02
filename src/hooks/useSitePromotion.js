import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchSitePromotion } from '../services/wixService'
import { selectActivePromotion } from '../utils/sitePromotion'

/**
 * Fetches and selects the active site-wide promotion from Wix CMS (`SitePromotion`, #438).
 * Any query error resolves gracefully to `promotion: null`.
 */
export function useSitePromotion () {
  const { data, isPending, isError } = useQuery({
    queryKey: ['wix-site-promotion'],
    queryFn: fetchSitePromotion,
    staleTime: 10 * 60 * 1000,
    retry: 0
  })

  const promotion = useMemo(() => {
    if (isError || !data) return null
    return selectActivePromotion(data)
  }, [data, isError])

  return {
    promotion,
    loading: isPending
  }
}
