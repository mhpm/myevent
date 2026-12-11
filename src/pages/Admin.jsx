import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { removeMyEvent, saveMyEvent } from '../lib/myEvents'
import { EventCard } from './Invite'
import EventForm from '../components/EventForm'
import { copyText } from '../lib/clipboard'

export default function Admin() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const token = params.get('t')
  const navigate = useNavigate()

  const [event, setEvent] = useState(null)
  const [rsvps, setRsvps] = useState([])
  const [status, setStatus] = useState('loading') // loading | ready | denied
  const [copied, setCopied] = useState('')
  const [editing, setEditing] = useState(false)

  const inviteLink = `${window.location.origin}/e/${id}`
  const adminLink = `${window.location.origin}/admin/${id}?t=${token}`

  const loadRsvps = useCallback(async () => {
    const { data, error } = await supabase.rpc('get_rsvps', { p_event_id: id, p_token: token })
    if (!error) setRsvps(data ?? [])
  }, [id, token])

  useEffect(() => {
    async function load() {
      const { data: ev } = await supabase
        .from('events')
        .select('id, title, description, event_date, location, image_url, lat, lng, music_url, accent_color')
        .eq('id', id)
        .maybeSingle()
      if (!ev || !token) return setStatus('denied')
      setEvent(ev)
      saveMyEvent({ id, token, title: ev.title, event_date: ev.event_date })
      await loadRsvps()
      setStatus('ready')
    }
    load()
    const timer = setInterval(loadRsvps, 15000) // refresca la lista cada 15 s
    return () => clearInterval(timer)
  }, [id, token, loadRsvps])

  async function copy(text, which) {
    if (!(await copyText(text))) {
      window.prompt('Copia el enlace:', text)
      return
    }
    setCopied(which)
    setTimeout(() => setCopied(''), 2000)
  }

  async function removeRsvp(r) {
    if (!confirm(`¿Quitar a ${r.name} de la lista?`)) return
    await supabase.rpc('delete_rsvp', { p_rsvp_id: r.id, p_token: token })
    loadRsvps()
  }

  async function saveEdit(values) {
    const { data: ok, error } = await supabase.rpc('update_event', {
      p_event_id: id,
      p_token: token,
      p_title: values.title,
      p_description: values.description,
      p_event_date: values.event_date,
      p_location: values.location,
      p_image_url: values.image_url,
      p_lat: values.lat,
      p_lng: values.lng,
      p_music_url: values.music_url,
      p_accent_color: values.accent_color,
    })
    if (error) throw error
    if (!ok) throw new Error('Llave de organizador no válida')
    setEvent({ ...event, ...values })
    saveMyEvent({ id, token, title: values.title, event_date: values.event_date })
    setEditing(false)
  }

  async function deleteEvent() {
    if (!confirm('¿Eliminar este evento y todas sus confirmaciones? No se puede deshacer.')) return
    await supabase.rpc('delete_event', { p_event_id: id, p_token: token })
    removeMyEvent(id)
    navigate('/')
  }

  if (status === 'loading') return <p className="p-10 text-center text-stone-500">Cargando…</p>
  if (status === 'denied')
    return (
      <p className="p-10 text-center text-stone-500">
        Este evento no existe o el link de organizador no es válido.{' '}
        <Link to="/" className="text-rose-600 underline">Inicio</Link>
      </p>
    )

  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`¡Estás invitado a ${event.title}! Confirma aquí: ${inviteLink}`)}`

  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 py-8">
      <Link to="/" className="text-sm text-rose-600 hover:underline">← Mis eventos</Link>

      <section className="space-y-3 rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="font-semibold">Link para tus invitados</h2>
        <div className="flex gap-2">
          <input readOnly value={inviteLink} className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm" />
          <button onClick={() => copy(inviteLink, 'invite')} className="rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700">
            {copied === 'invite' ? '¡Copiado!' : 'Copiar'}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <a
            href={inviteLink}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 3h6v6" /><path d="M10 14 21 3" /><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></svg>
            Vista previa
          </a>
          <a href={whatsapp} target="_blank" rel="noreferrer" className="flex items-center justify-center rounded-xl bg-green-600 py-2 text-sm font-semibold text-white hover:bg-green-700">
            Compartir por WhatsApp
          </a>
        </div>
        <p className="text-xs text-stone-500">
          Guarda este link de organizador para ver la lista desde otro dispositivo:{' '}
          <button onClick={() => copy(adminLink, 'admin')} className="text-rose-600 underline">
            {copied === 'admin' ? '¡copiado!' : 'copiar link de organizador'}
          </button>
        </p>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-semibold">Confirmados</h2>
          <span className="rounded-full bg-rose-100 px-3 py-1 text-sm font-bold text-rose-700">{rsvps.length}</span>
        </div>
        {rsvps.length === 0 ? (
          <p className="text-stone-500">Todavía nadie ha confirmado.</p>
        ) : (
          <ol className="divide-y divide-stone-100">
            {rsvps.map((r, i) => (
              <li key={r.id} className="flex items-center justify-between py-2">
                <span>
                  <span className="mr-2 text-stone-400">{i + 1}.</span>
                  {r.name}
                </span>
                <span className="flex items-center gap-3 text-xs text-stone-400">
                  {new Date(r.created_at).toLocaleDateString('es')}
                  <button onClick={() => removeRsvp(r)} className="text-red-500 hover:underline">quitar</button>
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {editing ? (
        <EventForm
          eventId={id}
          initial={event}
          heading="Editar evento"
          submitLabel="Guardar cambios"
          savingLabel="Guardando…"
          onSave={saveEdit}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-stone-500">Así ven tus invitados la invitación</h2>
            <button onClick={() => setEditing(true)} className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-rose-600 shadow-sm hover:ring-2 hover:ring-rose-200">
              ✏️ Editar evento
            </button>
          </div>
          <EventCard event={event} />
        </div>
      )}

      <button onClick={deleteEvent} className="w-full text-sm text-red-600 hover:underline">Eliminar evento</button>
    </main>
  )
}
