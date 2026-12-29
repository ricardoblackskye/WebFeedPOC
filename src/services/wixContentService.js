import { createClient, OAuthStrategy } from '@wix/sdk'
import { items } from '@wix/data'

/**
 * Creates a Wix headless client for the second (content) site.
 * This is a separate site from the store and uses its own Client ID.
 */
function createContentClient() {
  const clientId = import.meta.env.VITE_WIX_CONTENT_CLIENT_ID

  if (!clientId) {
    throw new Error('VITE_WIX_CONTENT_CLIENT_ID is not configured')
  }

  return createClient({
    modules: { items },
    auth: OAuthStrategy({ clientId }),
  })
}

/**
 * Fetches all items from a named CMS collection.
 *
 * The collectionId must match the internal ID of the collection in
 * the Wix Content Manager (visible in the dashboard URL or collection settings).
 * It is typically the display name in camelCase with spaces removed,
 * e.g. "About Us" → "AboutUs".
 *
 * @param {string} collectionId - The Wix CMS collection ID
 * @returns {Promise<Object[]>} Array of plain data objects (one per item)
 */
export async function fetchCollection(collectionId) {
  const client = createContentClient()

  try {
    const result = await client.items
      .query(collectionId)
      .find()

    // Fields are returned directly on each item (not nested in .data)
    return result.items
  } catch (error) {
    console.error(`Failed to fetch CMS collection "${collectionId}":`, error)
    throw error
  }
}

/**
 * Fetches the "About Us" CMS collection from the content site.
 * Returns an array of about-us content items.
 */
export async function fetchAboutUs() {
  return fetchCollection('AboutUs')
}

/**
 * Fetches the "FooterPages" CMS collection from the content site.
 * Returns an array of footer content page items (Terms and Conditions, Privacy, Returns Policy, etc.).
 */
export async function fetchFooterPages() {
  return fetchCollection('FooterPages')
}

/**
 * Fetches the "HeaderJewelBox" CMS collection from the content site (#426).
 * Returns an array of top-tile editorial content rows (first published row drives HomeLanding).
 */
export async function fetchHeaderJewelBox() {
  return fetchCollection('HeaderJewelBox')
}

/**
 * Fetches the "AboutLEcrinMaison" CMS collection from the content site (#431).
 * Returns company-level top details rendered above individual profiles on /about.
 */
export async function fetchAboutLEcrinMaison() {
  return fetchCollection('AboutLEcrinMaison')
}

/**
 * Fetches all published journal posts from the Wix Blog/Posts collection (#432),
 * paginating through all result pages.
 */
export async function fetchJournalPosts() {
  const client = createContentClient()

  try {
    // Keep page size <= 50: Wix Blog/Posts omits richContent when limit(100) is requested.
    let result = await client.items
      .query('Blog/Posts')
      .limit(50)
      .find()

    const allItems = [...(result.items || [])]

    while (typeof result.hasNext === 'function' && result.hasNext()) {
      result = await result.next()
      allItems.push(...(result.items || []))
    }

    return allItems
  } catch (error) {
    console.error('Failed to fetch CMS collection "Blog/Posts":', error)
    throw error
  }
}

/**
 * Fetches all blog categories from the Wix Blog/Categories collection (#432).
 */
export async function fetchJournalCategories() {
  const client = createContentClient()

  try {
    let result = await client.items
      .query('Blog/Categories')
      .limit(50)
      .find()

    const allItems = [...(result.items || [])]

    while (typeof result.hasNext === 'function' && result.hasNext()) {
      result = await result.next()
      allItems.push(...(result.items || []))
    }

    return allItems
  } catch (error) {
    console.error('Failed to fetch CMS collection "Blog/Categories":', error)
    throw error
  }
}
