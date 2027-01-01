import { useState, useCallback, useEffect, useRef } from 'react'
import {
  SAVED_PRODUCTS_STORAGE_KEY,
  normalizeSavedProduct,
  loadSavedProducts,
  saveSavedProducts
} from '../utils/roomStaging'

const SAVED_PRODUCTS_EVENT = 'lecrin:saved-products-changed'

function getBrowserStorage () {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function notifySavedProductsChanged () {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return
  try {
    window.dispatchEvent(new Event(SAVED_PRODUCTS_EVENT))
  } catch {
    // Ignore event dispatch failures in restricted environments
  }
}

export function useSavedProducts () {
  const [savedProducts, setSavedProducts] = useState(() => loadSavedProducts(getBrowserStorage()))
  const savedRef = useRef(savedProducts)
  savedRef.current = savedProducts

  useEffect(() => {
    if (typeof window === 'undefined') return undefined

    const syncFromStorage = () => {
      const latest = loadSavedProducts(getBrowserStorage())
      savedRef.current = latest
      setSavedProducts(latest)
    }

    const handleStorage = (event) => {
      if (!event || event.key === null || event.key === SAVED_PRODUCTS_STORAGE_KEY) {
        syncFromStorage()
      }
    }

    window.addEventListener('storage', handleStorage)
    window.addEventListener(SAVED_PRODUCTS_EVENT, syncFromStorage)

    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener(SAVED_PRODUCTS_EVENT, syncFromStorage)
    }
  }, [])

  const isSaved = useCallback((productId) => {
    if (productId === undefined || productId === null) return false
    const targetId = String(productId).trim()
    if (!targetId) return false
    return savedProducts.some((item) => item.id === targetId)
  }, [savedProducts])

  const commitNext = useCallback((nextItems) => {
    const persisted = saveSavedProducts(getBrowserStorage(), nextItems)
    savedRef.current = persisted
    setSavedProducts(persisted)
    notifySavedProductsChanged()
  }, [])

  const toggleSaved = useCallback((product) => {
    const normalized = normalizeSavedProduct(product)
    if (!normalized) return

    const prev = savedRef.current
    const exists = prev.some((item) => item.id === normalized.id)
    const next = exists
      ? prev.filter((item) => item.id !== normalized.id)
      : [...prev, normalized]
    commitNext(next)
  }, [commitNext])

  const removeSaved = useCallback((productId) => {
    if (productId === undefined || productId === null) return
    const targetId = String(productId).trim()
    if (!targetId) return

    const next = savedRef.current.filter((item) => item.id !== targetId)
    commitNext(next)
  }, [commitNext])

  const clearSaved = useCallback(() => {
    commitNext([])
  }, [commitNext])

  return {
    savedProducts,
    isSaved,
    toggleSaved,
    removeSaved,
    clearSaved
  }
}
