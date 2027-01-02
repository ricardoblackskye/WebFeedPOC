import { describe, it, expect } from 'vitest'
import { isRoomStagingEnabled } from './featureFlags.js'

describe('isRoomStagingEnabled (#444)', () => {
  it('returns true when DEV is true', () => {
    expect(isRoomStagingEnabled({ DEV: true })).toBe(true)
    expect(isRoomStagingEnabled({ DEV: true, VITE_ENABLE_ROOM_STAGING: 'false' })).toBe(true)
  })

  it('returns true when VITE_ENABLE_ROOM_STAGING is "true" (case-insensitive, trimmed)', () => {
    expect(isRoomStagingEnabled({ DEV: false, VITE_ENABLE_ROOM_STAGING: 'true' })).toBe(true)
    expect(isRoomStagingEnabled({ DEV: false, VITE_ENABLE_ROOM_STAGING: ' TRUE ' })).toBe(true)
    expect(isRoomStagingEnabled({ VITE_ENABLE_ROOM_STAGING: 'True' })).toBe(true)
  })

  it('returns false in production when VITE_ENABLE_ROOM_STAGING is unset or not true', () => {
    expect(isRoomStagingEnabled({ DEV: false })).toBe(false)
    expect(isRoomStagingEnabled({ DEV: false, VITE_ENABLE_ROOM_STAGING: 'false' })).toBe(false)
    expect(isRoomStagingEnabled({ DEV: false, VITE_ENABLE_ROOM_STAGING: '1' })).toBe(false)
    expect(isRoomStagingEnabled({})).toBe(false)
    expect(isRoomStagingEnabled(undefined)).toBe(Boolean(import.meta.env?.DEV))
  })
})
