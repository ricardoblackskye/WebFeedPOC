export function isRoomStagingEnabled (env = import.meta.env) {
  if (env?.DEV) {
    return true
  }
  return String(env?.VITE_ENABLE_ROOM_STAGING || '').trim().toLowerCase() === 'true'
}
