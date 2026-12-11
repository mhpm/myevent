import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { LocationPicker } from './Map'
import { DEFAULT_ACCENT, PRESET_COLORS, accentStyle } from '../lib/color'

import { btnPrimary, btnSecondary, card, input, label } from '../lib/ui'

function Section({ title, hint, children }) {
  return (
    <section className={card}>
      <h2 className="text-base font-semibold text-stone-900">{title}</h2>
      {hint && <p className="mt-0.5 text-sm text-stone-500">{hint}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  )
}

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

  const fileBox =
    'flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-stone-200 bg-stone-50/60 p-5 text-center text-sm text-stone-500 transition hover:border-rose-300 hover:bg-rose-50/40'

  return (
    <form onSubmit={submit} className="space-y-4">
      {heading && <h2 className="px-1 text-lg font-semibold text-stone-900">{heading}</h2>}

      <Section title="Datos del evento">
        <label className="block">
          <span className={label}>Nombre del evento *</span>
          <input className={input} value={form.title} onChange={update('title')} placeholder="Cumpleaños de Pedro" required maxLength={120} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={label}>Fecha y hora</span>
            <input type="datetime-local" className={input} value={form.event_date} onChange={update('event_date')} />
          </label>
          <label className="block">
            <span className={label}>Lugar</span>
            <input className={input} value={form.location} onChange={update('location')} placeholder="Casa de Pedro" />
          </label>
        </div>
        <label className="block">
          <span className={label}>Mensaje para los invitados</span>
          <textarea rows={3} className={`${input} resize-none`} value={form.description} onChange={update('description')} placeholder="¡Te espero para celebrar!" />
        </label>
      </Section>

      <Section title="Imagen de la invitación" hint="Se muestra arriba y como fondo de la invitación.">
        <label className={fileBox}>
          {preview ? (
            <>
              <img src={preview} alt="Vista previa" className="max-h-72 rounded-xl object-contain" />
              <span className="mt-2 font-medium text-rose-600">Cambiar imagen</span>
            </>
          ) : (
            <>
              <span className="text-2xl" aria-hidden="true">🖼️</span>
              <span className="font-medium text-stone-700">Elegir imagen</span>
              <span className="text-xs">JPG o PNG, máx. 5 MB</span>
            </>
          )}
          <input type="file" accept="image/*" className="hidden" onChange={pickImage} />
        </label>
        {preview && (
          <button type="button" onClick={removeImage} className="text-sm text-red-600 hover:underline">
            Quitar imagen
          </button>
        )}
      </Section>

      <Section title="Ubicación" hint="Busca la dirección o toca el mapa para poner el pin.">
        <LocationPicker value={coords} onChange={setCoords} />
      </Section>

      <Section title="Música de fondo" hint="Opcional. Suena cuando el invitado toca “Abrir invitación”.">
        {musicPreview ? (
          <div className="space-y-3">
            <p className="truncate text-sm text-stone-600">🎵 {music ? music.name : 'Música actual'}</p>
            <audio src={musicPreview} controls className="w-full" />
            <div className="flex gap-5 text-sm">
              <label className="cursor-pointer font-medium text-rose-600 hover:underline">
                Cambiar música
                <input type="file" accept=".mp3,audio/mpeg" className="hidden" onChange={pickMusic} />
              </label>
              <button type="button" onClick={removeMusic} className="text-red-600 hover:underline">Quitar música</button>
            </div>
          </div>
        ) : (
          <label className={fileBox}>
            <span className="text-2xl" aria-hidden="true">🎵</span>
            <span className="font-medium text-stone-700">Elegir canción</span>
            <span className="text-xs">Archivo .mp3, máx. 10 MB</span>
            <input type="file" accept=".mp3,audio/mpeg" className="hidden" onChange={pickMusic} />
          </label>
        )}
      </Section>

      <Section title="Color de los botones">
        <div className="grid grid-cols-6 gap-3 sm:flex sm:flex-wrap">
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
                className={`aspect-square w-full rounded-full ring-offset-2 transition hover:scale-110 sm:h-10 sm:w-10 ${selected ? 'ring-2 ring-stone-800' : ''}`}
                style={{ backgroundColor: c.value }}
              />
            )
          })}
          <label
            title="Otro color"
            className={`relative aspect-square w-full cursor-pointer overflow-hidden rounded-full bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)] ring-offset-2 transition hover:scale-110 sm:h-10 sm:w-10 ${
              PRESET_COLORS.some((c) => c.value === accent.toLowerCase()) ? '' : 'ring-2 ring-stone-800'
            }`}
          >
            <span className="sr-only">Otro color</span>
            <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
          </label>
        </div>
        <div className="rounded-2xl bg-stone-50 p-4">
          <span className="mb-3 block text-center text-xs text-stone-500">Así se verán los botones</span>
          <span className="block rounded-2xl py-3 text-center font-semibold" style={accentStyle(accent)}>
            Confirmar asistencia
          </span>
        </div>
      </Section>

      {/* Barra de guardar: fija abajo en el celular */}
      <div className="sticky bottom-0 z-10 -mx-5 border-t border-stone-900/5 bg-rose-50/90 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        {error && <p className="mb-2 text-center text-sm text-red-600">{error}</p>}
        <div className="flex gap-3">
          {onCancel && (
            <button type="button" onClick={onCancel} disabled={saving} className={`${btnSecondary} flex-1`}>
              Cancelar
            </button>
          )}
          <button disabled={saving} className={`${btnPrimary} flex-[2]`}>
            {saving ? savingLabel : submitLabel}
          </button>
        </div>
      </div>
    </form>
  )
}
