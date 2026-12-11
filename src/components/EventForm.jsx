import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { LocationPicker } from './Map'
import { DEFAULT_ACCENT, PRESET_COLORS, accentStyle } from '../lib/color'

const input =
  'w-full rounded-xl border border-stone-300 bg-white px-4 py-3 outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-200'

// ISO -> valor para <input type="datetime-local"> en hora local
function toLocalInput(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

async function uploadFile(eventId, file, prefix = '') {
  const ext = file.name.split('.').pop().toLowerCase()
  const path = `${eventId}/${prefix}${Date.now()}.${ext}`
  const { error } = await supabase.storage.from('invitaciones').upload(path, file, { contentType: file.type || undefined })
  if (error) throw error
  return supabase.storage.from('invitaciones').getPublicUrl(path).data.publicUrl
}

/**
 * Formulario de evento para crear o editar.
 * onSave(values) recibe { title, description, location, event_date (ISO|null), image_url, lat, lng, music_url, accent_color }
 */
export default function EventForm({ eventId, initial, heading, submitLabel, savingLabel, onSave, onCancel }) {
  const [form, setForm] = useState({
    title: initial?.title ?? '',
    event_date: toLocalInput(initial?.event_date),
    location: initial?.location ?? '',
    description: initial?.description ?? '',
  })
  const [coords, setCoords] = useState(
    initial?.lat != null && initial?.lng != null ? { lat: initial.lat, lng: initial.lng } : null,
  )
  const [imageUrl, setImageUrl] = useState(initial?.image_url ?? null)
  const [image, setImage] = useState(null)
  const [preview, setPreview] = useState(initial?.image_url ?? null)
  const [musicUrl, setMusicUrl] = useState(initial?.music_url ?? null)
  const [music, setMusic] = useState(null)
  const [musicPreview, setMusicPreview] = useState(initial?.music_url ?? null)
  const [accent, setAccent] = useState(initial?.accent_color ?? DEFAULT_ACCENT)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  function pickImage(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      setError('La imagen debe pesar menos de 5 MB.')
      return
    }
    setError('')
    setImage(file)
    setPreview(URL.createObjectURL(file))
  }

  function removeImage() {
    setImage(null)
    setImageUrl(null)
    setPreview(null)
  }

  function pickMusic(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const isMp3 = file.type === 'audio/mpeg' || file.name.toLowerCase().endsWith('.mp3')
    if (!isMp3) {
      setError('La música debe ser un archivo .mp3.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('El .mp3 debe pesar menos de 10 MB.')
      return
    }
    setError('')
    setMusic(file)
    setMusicPreview(URL.createObjectURL(file))
  }

  function removeMusic() {
    setMusic(null)
    setMusicUrl(null)
    setMusicPreview(null)
  }

  async function submit(e) {
    e.preventDefault()
    if (!form.title.trim()) return
    setSaving(true)
    setError('')
    try {
      const image_url = image ? await uploadFile(eventId, image) : imageUrl
      const music_url = music ? await uploadFile(eventId, music, 'musica-') : musicUrl
      await onSave({
        title: form.title.trim(),
        description: form.description.trim() || null,
        location: form.location.trim() || null,
        event_date: form.event_date ? new Date(form.event_date).toISOString() : null,
        image_url,
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        music_url,
        accent_color: accent.toLowerCase(),
      })
    } catch (err) {
      console.error(err)
      setError('No se pudo guardar. Intenta de nuevo.')
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold">{heading}</h2>

      <label className="block">
        <span className="mb-1 block text-sm font-medium">Nombre del evento *</span>
        <input className={input} value={form.title} onChange={update('title')} placeholder="Cumpleaños de Pedro" required maxLength={120} />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Fecha y hora</span>
          <input type="datetime-local" className={input} value={form.event_date} onChange={update('event_date')} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Lugar</span>
          <input className={input} value={form.location} onChange={update('location')} placeholder="Casa de Pedro" />
        </label>
      </div>

      <div>
        <span className="mb-1 block text-sm font-medium">Ubicación en el mapa</span>
        <LocationPicker value={coords} onChange={setCoords} />
      </div>

      <label className="block">
        <span className="mb-1 block text-sm font-medium">Mensaje para los invitados</span>
        <textarea rows={3} className={input} value={form.description} onChange={update('description')} placeholder="¡Te espero para celebrar!" />
      </label>

      <div>
        <span className="mb-1 block text-sm font-medium">Imagen de la invitación</span>
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-stone-300 p-4 text-stone-500 hover:border-rose-400">
          {preview ? (
            <>
              <img src={preview} alt="Vista previa" className="max-h-64 rounded-lg object-contain" />
              <span className="mt-2 text-sm text-rose-600">Toca para cambiar la imagen</span>
            </>
          ) : (
            <span>Toca para elegir una imagen</span>
          )}
          <input type="file" accept="image/*" className="hidden" onChange={pickImage} />
        </label>
        {preview && (
          <button type="button" onClick={removeImage} className="mt-2 text-sm text-red-600 hover:underline">
            Quitar imagen
          </button>
        )}
      </div>

      <div>
        <span className="mb-1 block text-sm font-medium">Música de fondo (.mp3, opcional)</span>
        {musicPreview ? (
          <div className="space-y-2 rounded-xl border border-stone-300 p-3">
            <p className="truncate text-sm text-stone-600">🎵 {music ? music.name : 'Música actual'}</p>
            <audio src={musicPreview} controls className="w-full" />
            <div className="flex gap-4 text-sm">
              <label className="cursor-pointer text-rose-600 hover:underline">
                Cambiar música
                <input type="file" accept=".mp3,audio/mpeg" className="hidden" onChange={pickMusic} />
              </label>
              <button type="button" onClick={removeMusic} className="text-red-600 hover:underline">Quitar música</button>
            </div>
          </div>
        ) : (
          <label className="flex cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-stone-300 p-4 text-stone-500 hover:border-rose-400">
            🎵 Toca para elegir un .mp3 (máx. 10 MB)
            <input type="file" accept=".mp3,audio/mpeg" className="hidden" onChange={pickMusic} />
          </label>
        )}
        <p className="mt-1 text-xs text-stone-500">Suena cuando el invitado toca “Abrir invitación”.</p>
      </div>

      <div>
        <span className="mb-1 block text-sm font-medium">Color de los botones</span>
        <div className="flex flex-wrap items-center gap-2">
          {PRESET_COLORS.map((c) => {
            const selected = accent.toLowerCase() === c.value
            return (
              <button
                key={c.value}
                type="button"
                title={c.name}
                aria-label={c.name}
                aria-pressed={selected}
                onClick={() => setAccent(c.value)}
                className={`h-9 w-9 rounded-full ring-offset-2 transition-transform hover:scale-110 ${selected ? 'ring-2 ring-stone-800' : ''}`}
                style={{ backgroundColor: c.value }}
              />
            )
          })}
          <label
            title="Otro color"
            className={`relative flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden rounded-full bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)] ring-offset-2 hover:scale-110 ${
              PRESET_COLORS.some((c) => c.value === accent.toLowerCase()) ? '' : 'ring-2 ring-stone-800'
            }`}
          >
            <span className="sr-only">Otro color</span>
            <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
          </label>
        </div>
        <div className="mt-3 rounded-xl bg-stone-50 p-3">
          <span className="mb-2 block text-xs text-stone-500">Así se verán los botones de la invitación:</span>
          <span className="block rounded-xl py-2.5 text-center font-semibold" style={accentStyle(accent)}>
            Confirmar asistencia
          </span>
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex gap-3">
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={saving} className="flex-1 rounded-xl border border-stone-300 py-3 font-semibold hover:bg-stone-50">
            Cancelar
          </button>
        )}
        <button disabled={saving} className="flex-1 rounded-xl bg-rose-600 py-3 font-semibold text-white hover:bg-rose-700 disabled:opacity-60">
          {saving ? savingLabel : submitLabel}
        </button>
      </div>
    </form>
  )
}
