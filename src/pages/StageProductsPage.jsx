import { useState, useEffect, useRef, useMemo } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import ImageModal from '../components/ImageModal'
import { useSavedProducts } from '../hooks/useSavedProducts'
import {
  MAX_STAGED_PRODUCTS,
  MAX_ROOM_GENERATIONS,
  toggleProductSelection,
  loadLocalQuotaUsed,
  saveLocalQuotaUsed
} from '../utils/roomStaging'
import { prepareRoomImage } from '../utils/roomImage'
import { fetchRoomStagingQuota, stageRoomWithProducts } from '../services/roomStagingService'
import { SITE_NAME } from '../utils/structuredData'
import { toAbsoluteUrl } from '../utils/wixSeo'
import './StageProductsPage.css'

function getBrowserStorage () {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

const SCALE_ADJUSTMENT_OPTIONS = [
  { value: 'smaller', label: 'Smaller' },
  { value: 'true', label: 'True to scale' },
  { value: 'larger', label: 'Larger' }
]

function formatAnchorSummary (anchors) {
  if (!Array.isArray(anchors) || anchors.length === 0) return ''
  return anchors
    .map((anchor) => {
      if (!anchor?.name) return null
      if (typeof anchor.estimatedHeightCm === 'number' && anchor.estimatedHeightCm > 0) {
        return `${anchor.name} (~${Math.round(anchor.estimatedHeightCm)} cm)`
      }
      if (typeof anchor.estimatedWidthCm === 'number' && anchor.estimatedWidthCm > 0) {
        return `${anchor.name} (~${Math.round(anchor.estimatedWidthCm)} cm)`
      }
      return anchor.name
    })
    .filter(Boolean)
    .join(', ')
}

function getDownloadExtension (mimeType) {
  if (mimeType === 'image/jpeg') return 'jpg'
  if (mimeType === 'image/webp') return 'webp'
  return 'png'
}

function StageProductsPage () {
  const outletContext = useOutletContext() || {}
  const fallbackSaved = useSavedProducts()
  const savedProducts = outletContext.savedProducts ?? fallbackSaved.savedProducts
  const removeSaved = outletContext.removeSaved ?? fallbackSaved.removeSaved

  const [selectedIds, setSelectedIds] = useState([])
  const [quotaUsed, setQuotaUsed] = useState(() => loadLocalQuotaUsed(getBrowserStorage()))
  const [quotaLimit, setQuotaLimit] = useState(MAX_ROOM_GENERATIONS)

  const [roomImage, setRoomImage] = useState(null)
  const [ceilingHeightInput, setCeilingHeightInput] = useState('')
  const [scaleAdjustment, setScaleAdjustment] = useState('true')
  const [uploadError, setUploadError] = useState(null)
  const [staging, setStaging] = useState(false)
  const [stageError, setStageError] = useState(null)
  const [stagedResult, setStagedResult] = useState(null)
  const [viewMode, setViewMode] = useState('staged')
  const [modalState, setModalState] = useState(null)

  const fileInputRef = useRef(null)

  useEffect(() => {
    let active = true
    fetchRoomStagingQuota().then((serverQuota) => {
      if (!active || !serverQuota) return
      const storage = getBrowserStorage()
      const localUsed = loadLocalQuotaUsed(storage)
      const mergedUsed = Math.max(localUsed, serverQuota.used)
      const saved = saveLocalQuotaUsed(storage, mergedUsed)
      setQuotaUsed(saved)
      if (typeof serverQuota.limit === 'number' && serverQuota.limit > 0) {
        setQuotaLimit(serverQuota.limit)
      }
    })
    return () => {
      active = false
    }
  }, [])

  // Keep selectedIds synced if saved products change
  useEffect(() => {
    const savedIdSet = new Set(savedProducts.map((item) => item.id))
    setSelectedIds((prev) => {
      const next = prev.filter((id) => savedIdSet.has(id))
      return next.length === prev.length ? prev : next
    })
  }, [savedProducts])

  const selectedProducts = useMemo(() => {
    const selectedSet = new Set(selectedIds)
    return savedProducts.filter((item) => selectedSet.has(item.id))
  }, [savedProducts, selectedIds])

  const remaining = Math.max(0, quotaLimit - quotaUsed)
  const quotaReached = remaining <= 0
  const maxSelectedReached = selectedIds.length >= MAX_STAGED_PRODUCTS

  const handleToggleSelect = (productId) => {
    setSelectedIds((prev) => toggleProductSelection(prev, productId, MAX_STAGED_PRODUCTS))
  }

  const handleRemoveSaved = (productId) => {
    setSelectedIds((prev) => prev.filter((id) => id !== productId))
    removeSaved(productId)
  }

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    setUploadError(null)
    setStageError(null)

    try {
      const prepared = await prepareRoomImage(file)
      setRoomImage(prepared)
      setStagedResult(null)
      setViewMode('staged')
    } catch (err) {
      setUploadError(err?.message || 'Unable to load the selected image.')
    }
  }

  const handleRemovePhoto = () => {
    setRoomImage(null)
    setStagedResult(null)
    setStageError(null)
    setUploadError(null)
    setViewMode('staged')
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleStageRoom = async () => {
    if (!roomImage || selectedProducts.length === 0 || staging || quotaReached) return

    setStaging(true)
    setStageError(null)

    try {
      const rawCeiling = Number(ceilingHeightInput)
      const parsedCeiling =
        ceilingHeightInput.trim() !== '' &&
        Number.isFinite(rawCeiling) &&
        rawCeiling >= 180 &&
        rawCeiling <= 500
          ? Math.round(rawCeiling)
          : undefined

      const result = await stageRoomWithProducts({
        roomImage: {
          base64: roomImage.base64,
          mimeType: roomImage.mimeType
        },
        products: selectedProducts.map((product) => ({
          name: product.name,
          imageUrl: product.image,
          ...(product.dimensions ? { dimensions: product.dimensions } : {})
        })),
        roomScale: {
          ...(parsedCeiling ? { ceilingHeightCm: parsedCeiling } : {}),
          scaleAdjustment
        }
      })

      const dataUrl = `data:${result.mimeType};base64,${result.imageBase64}`
      setStagedResult({
        imageBase64: result.imageBase64,
        mimeType: result.mimeType,
        dataUrl,
        scaleContext: result.scaleContext ?? null
      })
      setViewMode('staged')

      const storage = getBrowserStorage()
      const nextUsed = typeof result.used === 'number'
        ? Math.max(quotaUsed + 1, result.used)
        : quotaUsed + 1
      const persisted = saveLocalQuotaUsed(storage, nextUsed)
      setQuotaUsed(persisted)
      if (typeof result.limit === 'number' && result.limit > 0) {
        setQuotaLimit(result.limit)
      }
    } catch (err) {
      setStageError(err?.message || 'Unable to generate staged room right now. Please try again.')
      if (err?.status === 429) {
        const storage = getBrowserStorage()
        const limitUsed = err.quota?.used ?? quotaLimit
        const persisted = saveLocalQuotaUsed(storage, limitUsed)
        setQuotaUsed(persisted)
      }
    } finally {
      setStaging(false)
    }
  }

  useEffect(() => {
    if (!modalState) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setModalState(null)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [modalState])

  const openPreviewModal = () => {
    if (!roomImage) return
    setModalState({
      images: [roomImage.previewUrl],
      currentIndex: 0,
      label: 'Uploaded room preview'
    })
  }

  const openResultModal = () => {
    if (!stagedResult) return
    if (roomImage) {
      setModalState({
        images: [roomImage.previewUrl, stagedResult.dataUrl],
        currentIndex: viewMode === 'original' ? 0 : 1,
        label: viewMode === 'original' ? 'Original room photo' : 'Staged room result'
      })
      return
    }
    setModalState({
      images: [stagedResult.dataUrl],
      currentIndex: 0,
      label: 'Staged room result'
    })
  }

  const canGenerate = Boolean(roomImage) && selectedProducts.length > 0 && !staging && !quotaReached
  const anchorSummary = formatAnchorSummary(stagedResult?.scaleContext?.anchors)

  return (
    <div className="stage-page">
      <Helmet>
        <title>Stage a Room | {SITE_NAME}</title>
        <meta
          name="description"
          content={`Preview how curated antiques from ${SITE_NAME} look inside your own room using AI room staging.`}
        />
        <link rel="canonical" href={toAbsoluteUrl('/stage-products')} />
      </Helmet>

      <div className="stage-page-header">
        <h2 className="stage-heading">Stage a Room</h2>
        <span className="stage-quota-badge" aria-live="polite">
          {remaining} of {quotaLimit} generations remaining
        </span>
      </div>

      <section className="stage-card stage-instructions" aria-labelledby="stage-instructions-title">
        <h3 id="stage-instructions-title" className="stage-card-title">How it works</h3>
        <ol className="stage-steps">
          <li>Save antique pieces while browsing the collection using the &ldquo;Save item&rdquo; button.</li>
          <li>Select up to {MAX_STAGED_PRODUCTS} saved pieces below and upload 1 photo of your room.</li>
          <li>Click &ldquo;Add products&rdquo; to preview the selected antiques staged naturally in your space.</li>
        </ol>
        {quotaReached && (
          <p className="stage-membership-note" role="status">
            You have used all {quotaLimit} complimentary room stagings. Membership access with additional room stagings is coming soon.
          </p>
        )}
      </section>

      <section className="stage-card stage-saved-section" aria-labelledby="stage-saved-title">
        <div className="stage-section-header">
          <h3 id="stage-saved-title" className="stage-card-title">Saved Products</h3>
          {maxSelectedReached && (
            <span className="stage-selection-helper" role="status">
              Maximum of {MAX_STAGED_PRODUCTS} products selected
            </span>
          )}
        </div>

        {savedProducts.length === 0 ? (
          <div className="stage-empty-state">
            <p className="stage-empty-text">
              You have not saved any pieces yet. Save items from the collection to stage them in your room.
            </p>
            <Link to="/#products" className="stage-browse-link">
              Browse the collection
            </Link>
          </div>
        ) : (
          <ul className="stage-product-list">
            {savedProducts.map((product) => {
              const isChecked = selectedIds.includes(product.id)
              const isDisabled = !isChecked && maxSelectedReached
              return (
                <li key={product.id} className="stage-product-item">
                  <label className="stage-product-label">
                    <input
                      type="checkbox"
                      className="stage-product-checkbox"
                      checked={isChecked}
                      disabled={isDisabled}
                      onChange={() => handleToggleSelect(product.id)}
                    />
                    {product.image && (
                      <img
                        src={product.image}
                        alt={product.name}
                        className="stage-product-thumb"
                      />
                    )}
                    <span className="stage-product-meta">
                      <span className="stage-product-name">{product.name}</span>
                      {typeof product.price === 'number' && (
                        <span className="stage-product-price">£{product.price.toFixed(2)}</span>
                      )}
                      {product.dimensions?.summary && (
                        <span className="stage-product-dimensions">{product.dimensions.summary}</span>
                      )}
                    </span>
                  </label>
                  <button
                    type="button"
                    className="stage-remove-btn"
                    onClick={() => handleRemoveSaved(product.id)}
                  >
                    Remove
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="stage-card stage-upload-section" aria-labelledby="stage-upload-title">
        <div className="stage-section-header">
          <h3 id="stage-upload-title" className="stage-card-title">Upload Room Photo</h3>
          {roomImage && (
            <button
              type="button"
              className="stage-remove-photo-btn"
              onClick={handleRemovePhoto}
            >
              Remove photo
            </button>
          )}
        </div>

        <p className="stage-upload-hint">
          Upload one room photo (JPEG, PNG, or WebP, up to 10 MB). Uploading a new photo replaces the current preview.
        </p>

        <div className="stage-upload-control">
          <label htmlFor="stage-room-file" className="stage-upload-label">
            Choose a room photo
          </label>
          <input
            ref={fileInputRef}
            id="stage-room-file"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="stage-file-input"
            onChange={handleFileChange}
          />
        </div>

        {uploadError && (
          <p className="stage-error-banner" role="alert">
            {uploadError}
          </p>
        )}
      </section>

      {roomImage && (
        <section className="stage-card stage-preview-section" aria-labelledby="stage-preview-title">
          <h3 id="stage-preview-title" className="stage-card-title">Room Preview</h3>
          <div className="stage-image-frame">
            <button
              type="button"
              className="stage-image-trigger"
              aria-label="View uploaded room preview full size"
              onClick={openPreviewModal}
            >
              <img
                src={roomImage.previewUrl}
                alt="Uploaded room preview"
                className="stage-preview-image"
              />
            </button>
          </div>
          <p className="stage-zoom-hint">Click image to view full size</p>

          <div className="stage-scale-controls">
            <div className="stage-scale-field">
              <label htmlFor="stage-ceiling-height" className="stage-scale-label">
                Ceiling height (cm, optional)
              </label>
              <input
                id="stage-ceiling-height"
                type="number"
                min="180"
                max="500"
                placeholder="Auto (~250)"
                className="stage-scale-input"
                value={ceilingHeightInput}
                onChange={(event) => setCeilingHeightInput(event.target.value)}
              />
            </div>

            <div className="stage-scale-field">
              <span className="stage-scale-label">Scale tweak</span>
              <div className="stage-scale-toggle" role="group" aria-label="Scale adjustment">
                {SCALE_ADJUSTMENT_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={
                      scaleAdjustment === option.value
                        ? 'stage-scale-btn is-active'
                        : 'stage-scale-btn'
                    }
                    aria-pressed={scaleAdjustment === option.value}
                    onClick={() => setScaleAdjustment(option.value)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="stage-actions">
            <button
              type="button"
              className="stage-submit-btn"
              disabled={!canGenerate}
              onClick={handleStageRoom}
            >
              {staging ? 'Staging your room…' : 'Add products'}
            </button>
            {selectedProducts.length === 0 && !quotaReached && (
              <span className="stage-action-hint">
                Select at least 1 saved product above to enable staging.
              </span>
            )}
          </div>

          {stageError && (
            <p className="stage-error-banner" role="alert">
              {stageError}
            </p>
          )}
        </section>
      )}

      {stagedResult && (
        <section className="stage-card stage-result-section" aria-labelledby="stage-result-title">
          <div className="stage-section-header">
            <h3 id="stage-result-title" className="stage-card-title">Staged Room Result</h3>
            <div className="stage-view-toggle" role="group" aria-label="Compare original and staged room">
              <button
                type="button"
                className={viewMode === 'original' ? 'stage-toggle-btn is-active' : 'stage-toggle-btn'}
                aria-pressed={viewMode === 'original'}
                onClick={() => setViewMode('original')}
              >
                Original
              </button>
              <button
                type="button"
                className={viewMode === 'staged' ? 'stage-toggle-btn is-active' : 'stage-toggle-btn'}
                aria-pressed={viewMode === 'staged'}
                onClick={() => setViewMode('staged')}
              >
                Staged
              </button>
            </div>
          </div>

          <div className="stage-image-frame">
            {viewMode === 'original' && roomImage ? (
              <button
                type="button"
                className="stage-image-trigger"
                aria-label="View original room photo full size"
                onClick={openResultModal}
              >
                <img
                  src={roomImage.previewUrl}
                  alt="Original room photo"
                  className="stage-result-image"
                />
              </button>
            ) : (
              <button
                type="button"
                className="stage-image-trigger"
                aria-label="View staged room result full size"
                onClick={openResultModal}
              >
                <img
                  src={stagedResult.dataUrl}
                  alt="Staged room result"
                  className="stage-result-image"
                />
              </button>
            )}
          </div>
          <p className="stage-zoom-hint">Click image to view full size</p>
          {anchorSummary && (
            <p className="stage-scale-note">Scaled using: {anchorSummary}</p>
          )}

          <div className="stage-result-footer">
            <a
              href={stagedResult.dataUrl}
              download={`lecrin-staged-room.${getDownloadExtension(stagedResult.mimeType)}`}
              className="stage-download-link"
            >
              Download staged room
            </a>
          </div>
        </section>
      )}

      {modalState && (
        <ImageModal
          images={modalState.images}
          currentIndex={modalState.currentIndex}
          productName={modalState.label}
          onClose={() => setModalState(null)}
          onNavigate={(nextIndex) =>
            setModalState((prev) => {
              if (!prev) return null
              const nextLabel = prev.images.length > 1
                ? (nextIndex === 0 ? 'Original room photo' : 'Staged room result')
                : prev.label
              return { ...prev, currentIndex: nextIndex, label: nextLabel }
            })}
        />
      )}
    </div>
  )
}

export default StageProductsPage
