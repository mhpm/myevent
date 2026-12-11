import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { formatDate, getMyEvents, saveMyEvent } from '../lib/myEvents'

const input =
  'w-full rounded-xl border border-stone-300 bg-white px-4 py-3 outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-200'

export default function Home() {
  const navigate = useNavigate()
  const [myEvents] = useState(getMyEvents)
  const [form, setForm] = useState({ title: '', event_date: '', location: '', description: '' })
  const [image, setImage] = useState(null)
  const [preview, setPreview] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  function pickImage(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      setError('La imagen debe pesar menos de 5 MB.')
      return
    }
    setError('')
    setImage(file)
    setPreview(URL.createObjectURL(file))
  }

  async function createEvent(e) {
    e.preventDefault()
    if (!form.title.trim()) return
    setSaving(true)
    setError('')

    const id = crypto.randomUUID()
    const admin_token = crypto.randomUUID()

    try {
      let image_url = null
      if (image) {
        const ext = image.name.split('.').pop()
        const path = `${id}/${Date.now()}.${ext}`
        const { error: upErr } = await supabase.storage.from('invitaciones').upload(path, image)
        if (upErr) throw upErr
        image_url = supabase.storage.from('invitaciones').getPublicUrl(path).data.publicUrl
      }

      const { error: dbErr } = await supabase.from('events').insert({
        id,
        admin_token,
        title: form.title.trim(),
        description: form.description.trim() || null,
        location: form.location.trim() || null,
        event_date: form.event_date ? new Date(form.event_date).toISOString() : null,
        image_url,
      })
      if (dbErr) throw dbErr

      saveMyEvent({ id, token: admin_token, title: form.title.trim(), event_date: form.event_date || null })
      navigate(`/admin/${id}?t=${admin_token}`)
    } catch (err) {
      console.error(err)
      setError('No se pudo crear el evento. Intenta de nuevo.')
      setSaving(false)
    }
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <header className="mb-8 text-center">
        <h1 className="text-3xl font-bold text-rose-600">Invitaciones</h1>
        <p className="mt-2 text-stone-600">Crea tu evento, comparte el link y mira quién confirma.</p>
      </header>

      <form onSubmit={createEvent} className="space-y-4 rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold">Nuevo evento</h2>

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

        <label className="block">
          <span className="mb-1 block text-sm font-medium">Mensaje para los invitados</span>
          <textarea rows={3} className={input} value={form.description} onChange={update('description')} placeholder="¡Te espero para celebrar!" />
        </label>

        <div>
          <span className="mb-1 block text-sm font-medium">Imagen de la invitación</span>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-stone-300 p-4 text-stone-500 hover:border-rose-400">
            {preview ? (
              <img src={preview} alt="Vista previa" className="max-h-64 rounded-lg object-contain" />
            ) : (
              <span>Toca para elegir una imagen</span>
            )}
            <input type="file" accept="image/*" className="hidden" onChange={pickImage} />
          </label>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          disabled={saving}
          className="w-full rounded-xl bg-rose-600 py-3 font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
        >
          {saving ? 'Creando…' : 'Crear evento y obtener link'}
        </button>
      </form>

      {myEvents.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-lg font-semibold">Mis eventos</h2>
          <ul className="space-y-2">
            {myEvents.map((ev) => (
              <li key={ev.id}>
                <Link
                  to={`/admin/${ev.id}?t=${ev.token}`}
                  className="block rounded-xl bg-white p-4 shadow-sm hover:ring-2 hover:ring-rose-200"
                >
                  <span className="font-medium">{ev.title}</span>
                  {ev.event_date && (
                    <span className="block text-sm text-stone-500">{formatDate(ev.event_date)}</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}
