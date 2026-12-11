// Guarda en este navegador los eventos que creaste (con su llave de organizador).
const KEY = 'mis-eventos'

export function getMyEvents() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? []
  } catch {
    return []
  }
}

export function saveMyEvent(event) {
  const list = getMyEvents().filter((e) => e.id !== event.id)
  localStorage.setItem(KEY, JSON.stringify([event, ...list]))
}

export function removeMyEvent(id) {
  localStorage.setItem(KEY, JSON.stringify(getMyEvents().filter((e) => e.id !== id)))
}

export function formatDate(value) {
  if (!value) return null
  return new Date(value).toLocaleString('es', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
