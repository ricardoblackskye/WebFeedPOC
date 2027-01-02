import React from 'react'
import { renderToString } from 'react-dom/server'
import { StaticRouter, Routes, Route, Navigate } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App.jsx'
import HomePage from './pages/HomePage.jsx'
import ProductPageWrapper from './pages/ProductPageWrapper.jsx'
import CategoryPage from './pages/CategoryPage.jsx'
import ArchitecturePage from './pages/ArchitecturePage.jsx'
import JournalPage from './pages/JournalPage.jsx'
import JournalDetailPage from './pages/JournalDetailPage.jsx'
import FooterContentPage, { FOOTER_CMS_ROUTES } from './pages/FooterContentPage.jsx'
import ContactPage from './pages/ContactPage.jsx'
import StageProductsPage from './pages/StageProductsPage.jsx'
import { isRoomStagingEnabled } from './utils/featureFlags.js'

// Re-export for the prerender script to use
export { fetchWixProducts } from './services/wixService.js'

/**
 * Server-side render function for prerendering.
 * @param {string} url - The URL path to render
 * @param {Object} data - Pre-fetched data
 * @param {Array} data.products - Products array from Wix
 * @returns {{ html: string, head: Object }}
 */
export function render(url, data = {}) {
  const helmetContext = {}
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity },
    },
  })

  const html = renderToString(
    <QueryClientProvider client={queryClient}>
      <HelmetProvider context={helmetContext}>
        <StaticRouter location={url}>
        <Routes>
          <Route path="/" element={<App initialProducts={data.products} />}>
            <Route index element={<HomePage />} />
            <Route path="products/:slug" element={<ProductPageWrapper />} />
            <Route path="category/:categoryName" element={<CategoryPage />} />
            <Route path="journal" element={<JournalPage />} />
            <Route path="journal/:slug" element={<JournalDetailPage />} />
            <Route path="architecture" element={<ArchitecturePage />} />
            {FOOTER_CMS_ROUTES.map(({ path, pageTitle, canonicalPath, fallbackDescription }) => (
              <Route
                key={path}
                path={path}
                element={
                  <FooterContentPage
                    pageTitle={pageTitle}
                    canonicalPath={canonicalPath}
                    fallbackDescription={fallbackDescription}
                  />
                }
              />
            ))}
            <Route path="contact" element={<ContactPage />} />
            <Route
              path="stage-products"
              element={isRoomStagingEnabled() ? <StageProductsPage /> : <Navigate to="/" replace />}
            />
          </Route>
          </Routes>
        </StaticRouter>
      </HelmetProvider>
    </QueryClientProvider>
  )

  return {
    html,
    head: helmetContext.helmet,
  }
}
