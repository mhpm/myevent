export const DEFAULT_ACCENT = '#e11d48'

export const PRESET_COLORS = [
  { name: 'Rosa fuerte', value: '#e11d48' },
  { name: 'Rosa chicle', value: '#ec4899' },
  { name: 'Morado', value: '#9333ea' },
  { name: 'Lila', value: '#a78bfa' },
  { name: 'Azul', value: '#2563eb' },
  { name: 'Turquesa', value: '#0d9488' },
  { name: 'Verde', value: '#16a34a' },
  { name: 'Naranja', value: '#ea580c' },
  { name: 'Dorado', value: '#ca8a04' },
  { name: 'Negro', value: '#1c1917' },
]

// Texto blanco o oscuro según qué tan claro sea el color, para que siempre se lea
export function textOn(hex) {
  const n = parseInt((hex ?? DEFAULT_ACCENT).slice(1), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return luminance > 0.4 ? '#1c1917' : '#ffffff'
}

// Estilo para un botón con el color del evento
export function accentStyle(hex) {
  const color = hex || DEFAULT_ACCENT
  return { backgroundColor: color, color: textOn(color) }
}
