// Clases compartidas para que todas las vistas se vean iguales
export const page = 'mx-auto w-full max-w-xl px-5 pt-6 pb-16 sm:px-6 sm:pt-10'
export const card = 'rounded-3xl bg-white p-5 shadow-sm ring-1 ring-stone-900/5 sm:p-6'
export const input =
  'w-full rounded-2xl border border-stone-200 bg-stone-50/60 px-4 py-3 text-base outline-none transition placeholder:text-stone-400 focus:border-rose-300 focus:bg-white focus:ring-4 focus:ring-rose-100'
export const label = 'mb-1.5 block text-sm font-medium text-stone-700'
export const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-2xl bg-rose-600 px-5 py-3.5 font-semibold text-white shadow-sm shadow-rose-600/20 transition hover:bg-rose-700 active:scale-[0.98] disabled:opacity-60'
export const btnSecondary =
  'inline-flex items-center justify-center gap-2 rounded-2xl bg-stone-100 px-5 py-3.5 font-semibold text-stone-700 transition hover:bg-stone-200 active:scale-[0.98] disabled:opacity-60'
export const sectionTitle = 'text-xs font-semibold uppercase tracking-wider text-stone-400'

// Fecha corta para listas: "sáb 26 dic · 15:00"
export function shortDate(value) {
  if (!value) return null
  const d = new Date(value)
  const day = d.toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '').replace(',', '')
  const time = d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })
  return `${day} · ${time}`
}
