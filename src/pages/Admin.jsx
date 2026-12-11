import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { removeMyEvent, saveMyEvent } from '../lib/myEvents'
import EventForm from '../components/EventForm'
import { copyText } from '../lib/clipboard'
import { btnSecondary, card, page, sectionTitle, shortDate } from '../lib/ui'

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

  if (status === 'loading') return <p className="py-20 text-center text-stone-400">Cargando…</p>
  if (status === 'denied')
    return (
      <main className={`${page} text-center`}>
        <div className={`${card} py-12`}>
          <p className="text-4xl">🔍</p>
          <p className="mt-4 font-semibold text-stone-900">No encontramos este evento</p>
          <p className="mt-1 text-sm text-stone-500">No existe o el link de organizador no es válido.</p>
          <Link to="/" className="mt-6 inline-block font-medium text-rose-600 hover:underline">Ir a mis eventos</Link>
        </div>
      </main>
    )

  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`¡Estás invitado a ${event.title}! Confirma aquí: ${inviteLink}`)}`

  return (
    <main className={page}>
      <div className="mb-5 flex items-center justify-between">
        <Link to="/" className="-ml-2 flex items-center gap-1 rounded-full px-2 py-2 text-sm font-medium text-stone-500 transition hover:text-rose-600">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
          Mis eventos
        </Link>
        {!editing && (
          <button onClick={() => setEditing(true)} className="flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-stone-700 shadow-sm ring-1 ring-stone-900/5 transition hover:text-rose-600">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
            Editar
          </button>
        )}
      </div>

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
        <div className="space-y-4">
          {/* Resumen */}
          <section className={card}>
            <div className="flex items-start gap-4">
              {event.image_url ? (
                <img src={event.image_url} alt="" className="h-20 w-16 shrink-0 rounded-2xl object-cover ring-1 ring-stone-900/5" />
              ) : (
                <span className="flex h-20 w-16 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-2xl">🎉</span>
              )}
              <div className="min-w-0">
                <h1 className="text-xl font-bold leading-tight tracking-tight text-stone-900">{event.title}</h1>
                {event.event_date && <p className="mt-1.5 text-sm text-stone-500">{shortDate(event.event_date)}</p>}
                {event.location && <p className="truncate text-sm text-stone-500">{event.location}</p>}
              </div>
            </div>
            <div className="mt-5 flex items-center justify-between rounded-2xl bg-rose-50 px-4 py-3">
              <span className="text-sm font-medium text-rose-700">Confirmados</span>
              <span className="text-2xl font-bold text-rose-600">{rsvps.length}</span>
            </div>
          </section>

          {/* Compartir */}
          <section className={card}>
            <h2 className="text-base font-semibold text-stone-900">Invita a tus amigos</h2>
            <p className="mt-0.5 text-sm text-stone-500">Comparte este link para que confirmen.</p>
            <div className="mt-4 flex items-center gap-2 rounded-2xl bg-stone-50 p-1.5 pl-4 ring-1 ring-stone-900/5">
              <span className="min-w-0 flex-1 truncate text-sm text-stone-600">{inviteLink.replace(/^https?:\/\//, '')}</span>
              <button
                onClick={() => copy(inviteLink, 'invite')}
                className={`shrink-0 rounded-xl px-4 py-2 text-sm font-semibold transition ${copied === 'invite' ? 'bg-green-600 text-white' : 'bg-stone-900 text-white hover:bg-stone-700'}`}
              >
                {copied === 'invite' ? '¡Copiado!' : 'Copiar'}
              </button>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <a href={whatsapp} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-5 py-3.5 font-semibold text-white shadow-sm transition hover:brightness-95 active:scale-[0.98]">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3.7.3 1.2.5 1.7.6.7.2 1.3.2 1.8.1.6-.1 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3zM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 0 1 2.2 12C2.2 6.6 6.6 2.2 12 2.2c2.6 0 5.1 1 6.9 2.9a9.7 9.7 0 0 1 2.9 6.9c0 5.4-4.4 9.8-9.8 9.8zM20.5 3.5A11.8 11.8 0 0 0 12 0C5.4 0 .1 5.3.1 11.9c0 2.1.5 4.1 1.6 5.9L0 24l6.3-1.7c1.7.9 3.7 1.4 5.7 1.4 6.6 0 11.9-5.3 11.9-11.9 0-3.2-1.2-6.2-3.4-8.3z" /></svg>
                Enviar por WhatsApp
              </a>
              <a href={inviteLink} target="_blank" rel="noreferrer" className={btnSecondary}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>
                Vista previa
              </a>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-stone-400">
              Para ver este evento desde otro dispositivo sin clave,{' '}
              <button onClick={() => copy(adminLink, 'admin')} className="font-medium text-rose-600 underline-offset-2 hover:underline">
                {copied === 'admin' ? '¡link copiado!' : 'copia el link de organizador'}
              </button>
              .
            </p>
          </section>

          {/* Lista de confirmados */}
          <section className={card}>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-stone-900">Lista de confirmados</h2>
              <span className={sectionTitle}>{rsvps.length} {rsvps.length === 1 ? 'persona' : 'personas'}</span>
            </div>
            {rsvps.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-3xl">💭</p>
                <p className="mt-2 text-sm text-stone-500">Todavía nadie ha confirmado.</p>
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-stone-100">
                {rsvps.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 py-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-50 text-sm font-semibold text-rose-600">
                      {r.name.trim().charAt(0).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-stone-800">{r.name}</span>
                      <span className="block text-xs text-stone-400">{new Date(r.created_at).toLocaleDateString('es', { day: 'numeric', month: 'short' })}</span>
                    </span>
                    <button
                      onClick={() => removeRsvp(r)}
                      aria-label={`Quitar a ${r.name}`}
                      title="Quitar"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-stone-300 transition hover:bg-red-50 hover:text-red-500"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="pt-4 text-center">
            <button onClick={deleteEvent} className="rounded-full px-4 py-2 text-sm text-stone-400 transition hover:bg-red-50 hover:text-red-600">
              Eliminar evento
            </button>
          </div>
        </div>
      )}
    </main>
  )
}
