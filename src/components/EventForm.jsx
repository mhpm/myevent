import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { LocationPicker } from './Map'

const input =
  'w-full rounded-xl border border-stone-300 bg-white px-4 py-3 outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-200'

// ISO -> valor para <input type="datetime-local"> en hora local
function toLocalInput(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

async function uploadImage(eventId, file) {
  const ext = file.name.split('.').pop()
  const path = `${eventId}/${Date.now()}.${ext}`
  const { error } = await supabase.storage.from('invitaciones').upload(path, file)
  if (error) throw error
  return supabase.storage.from('invitaciones').getPublicUrl(path).data.publicUrl
}

/**
 * Formulario de evento para crear o editar.
 * onSave(values) recibe { title, description, location, event_date (ISO|null), image_url }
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

  async function submit(e) {
    e.preventDefault()
    if (!form.title.trim()) return
    setSaving(true)
    setError('')
    try {
      const image_url = image ? await uploadImage(eventId, image) : imageUrl
      await onSave({
        title: form.title.trim(),
        description: form.description.trim() || null,
        location: form.location.trim() || null,
        event_date: form.event_date ? new Date(form.event_date).toISOString() : null,
        image_url,
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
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
