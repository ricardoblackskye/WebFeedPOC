export const ALLOWED_ROOM_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_ROOM_FILE_BYTES = 10 * 1024 * 1024

const MAX_LONGEST_EDGE_PX = 1280
const JPEG_QUALITY = 0.85

export function validateRoomImageFile (file) {
  if (!file || typeof file !== 'object') {
    return { valid: false, error: 'Please select an image file.' }
  }

  if (!ALLOWED_ROOM_MIME_TYPES.includes(file.type)) {
    return {
      valid: false,
      error: 'Unsupported image format. Please upload a JPEG, PNG, or WebP photo.'
    }
  }

  if (typeof file.size === 'number' && file.size > MAX_ROOM_FILE_BYTES) {
    return {
      valid: false,
      error: 'Image file is too large. Please upload a photo under 10 MB.'
    }
  }

  return { valid: true }
}

function readFileAsDataUrl (file) {
  return new Promise((resolve, reject) => {
    const reader = new globalThis.FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
      } else {
        reject(new Error('Failed to read image file.'))
      }
    }
    reader.onerror = () => {
      reject(new Error('Failed to read image file.'))
    }
    reader.readAsDataURL(file)
  })
}

function parseDataUrl (dataUrl, fallbackMimeType) {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl)
  if (match) {
    return {
      mimeType: match[1],
      base64: match[2],
      previewUrl: dataUrl
    }
  }
  return {
    mimeType: fallbackMimeType || 'image/jpeg',
    base64: '',
    previewUrl: dataUrl
  }
}

function downscaleWithCanvas (dataUrl, fallbackMimeType) {
  return new Promise((resolve) => {
    if (typeof document === 'undefined' || typeof globalThis.Image === 'undefined') {
      resolve(parseDataUrl(dataUrl, fallbackMimeType))
      return
    }

    const canvas = document.createElement('canvas')
    let ctx = null
    try {
      ctx = canvas.getContext('2d')
    } catch {
      ctx = null
    }

    if (!ctx) {
      resolve(parseDataUrl(dataUrl, fallbackMimeType))
      return
    }

    const img = new globalThis.Image()
    img.onload = () => {
      try {
        const width = img.naturalWidth || img.width
        const height = img.naturalHeight || img.height
        if (!width || !height) {
          resolve(parseDataUrl(dataUrl, fallbackMimeType))
          return
        }

        const longestEdge = Math.max(width, height)
        const scale = longestEdge > MAX_LONGEST_EDGE_PX
          ? MAX_LONGEST_EDGE_PX / longestEdge
          : 1

        const targetWidth = Math.max(1, Math.round(width * scale))
        const targetHeight = Math.max(1, Math.round(height * scale))

        canvas.width = targetWidth
        canvas.height = targetHeight
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight)

        const outputUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY)
        if (typeof outputUrl === 'string' && outputUrl.startsWith('data:image/')) {
          resolve(parseDataUrl(outputUrl, 'image/jpeg'))
        } else {
          resolve(parseDataUrl(dataUrl, fallbackMimeType))
        }
      } catch {
        resolve(parseDataUrl(dataUrl, fallbackMimeType))
      }
    }

    img.onerror = () => {
      resolve(parseDataUrl(dataUrl, fallbackMimeType))
    }

    img.src = dataUrl
  })
}

export async function prepareRoomImage (file) {
  const validation = validateRoomImageFile(file)
  if (!validation.valid) {
    throw new Error(validation.error)
  }

  const rawDataUrl = await readFileAsDataUrl(file)
  return downscaleWithCanvas(rawDataUrl, file.type)
}
