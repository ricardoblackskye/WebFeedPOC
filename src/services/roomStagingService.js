const STAGE_ROOM_ENDPOINT = '/api/stage-room'
const FALLBACK_STAGE_ERROR = 'Unable to generate staged room right now. Please try again.'

export async function fetchRoomStagingQuota () {
  try {
    const response = await fetch(STAGE_ROOM_ENDPOINT, {
      method: 'GET',
      credentials: 'same-origin'
    })
    if (!response.ok) {
      return null
    }
    const data = await response.json().catch(() => null)
    if (
      !data ||
      typeof data.used !== 'number' ||
      typeof data.limit !== 'number' ||
      typeof data.remaining !== 'number'
    ) {
      return null
    }
    return {
      used: data.used,
      limit: data.limit,
      remaining: data.remaining
    }
  } catch {
    return null
  }
}

export async function stageRoomWithProducts ({ roomImage, products, roomScale }) {
  const payload = { roomImage, products }
  if (roomScale) {
    payload.roomScale = roomScale
  }

  let response
  try {
    response = await fetch(STAGE_ROOM_ENDPOINT, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload)
    })
  } catch {
    throw new Error(FALLBACK_STAGE_ERROR)
  }

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    const error = new Error(data?.error || FALLBACK_STAGE_ERROR)
    error.status = response.status
    if (response.status === 429) {
      error.quota = {
        used: typeof data?.used === 'number' ? data.used : 5,
        limit: typeof data?.limit === 'number' ? data.limit : 5,
        remaining: typeof data?.remaining === 'number' ? data.remaining : 0
      }
    }
    throw error
  }

  return {
    imageBase64: data?.imageBase64 || '',
    mimeType: data?.mimeType || 'image/png',
    used: data?.used,
    limit: data?.limit,
    remaining: data?.remaining,
    scaleContext: data?.scaleContext ?? null
  }
}
