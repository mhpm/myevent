import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { getMyEvents, saveMyEvent } from '../lib/myEvents'
import EventForm from '../components/EventForm'
import { clearAccessKey, getAccessKey } from '../lib/access'
import { copyText } from '../lib/clipboard'
import { btnPrimary, card, page, sectionTitle } from '../lib/ui'

export default function Home() {
  const navigate = useNavigate()
  const [myEvents, setMyEvents] = useState(getMyEvents)
  const [loading, setLoading] = useState(true)
  const [newId] = useState(() => crypto.randomUUID())
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') ?? (loading || myEvents.length > 0 ? 'eventos' : 'nuevo')

  // Trae todos los eventos desde Supabase (funciona en cualquier dispositivo con la clave).
  // Si falla, se queda con los guardados en este navegador.
  useEffect(() => {
    supabase.rpc('list_events', { p_key: getAccessKey() }).then(({ data, error }) => {
      if (error?.message?.includes('Clave de acceso')) {
        clearAccessKey()
        window.location.reload()
        return
      }
      if (error) console.error(error)
      else
        setMyEvents(
          data.map((e) => ({ id: e.id, token: e.admin_token, title: e.title, event_date: e.event_date, rsvp_count: e.rsvp_count })),
        )
      setLoading(false)
    })
  }, [])
  const goTo = (t) => setParams({ tab: t }, { replace: true })

  async function createEvent(values) {
    const admin_token = crypto.randomUUID()
    const { error } = await supabase.rpc('create_event', {
      p_key: getAccessKey(),
      p_id: newId,
      p_admin_token: admin_token,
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
    if (error?.message?.includes('Clave de acceso')) {
      // la clave cambió: pedirla de nuevo
      clearAccessKey()
      window.location.reload()
      return
    }
    if (error) throw error
    saveMyEvent({ id: newId, token: admin_token, title: values.title, event_date: values.event_date })
    navigate(`/admin/${newId}?t=${admin_token}`)
  }

  return (
    <main className={page}>
      <header className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-xl shadow-sm ring-1 ring-stone-900/5">💌</span>
          <h1 className="text-xl font-bold tracking-tight text-stone-900">Mis Eventos</h1>
        </div>
        <button
          onClick={() => {
            clearAccessKey()
            window.location.reload()
          }}
          className="rounded-full px-3 py-2 text-sm text-stone-500 transition hover:bg-white hover:text-rose-600"
        >
          Salir
        </button>
      </header>

      <nav className="mb-6 grid grid-cols-2 gap-1 rounded-2xl bg-white/70 p-1 ring-1 ring-stone-900/5 backdrop-blur" role="tablist">
        <TabButton active={tab === 'eventos'} onClick={() => goTo('eventos')}>
          Mis eventos
          {myEvents.length > 0 && (
            <span className={`rounded-full px-2 py-0.5 text-xs ${tab === 'eventos' ? 'bg-rose-100 text-rose-700' : 'bg-stone-200/70 text-stone-600'}`}>
              {myEvents.length}
            </span>
          )}
        </TabButton>
        <TabButton active={tab === 'nuevo'} onClick={() => goTo('nuevo')}>
          <span aria-hidden="true">＋</span> Nuevo evento
        </TabButton>
      </nav>

      {tab === 'nuevo' ? (
        <EventForm
          eventId={newId}
          submitLabel="Crear evento"
          savingLabel="Creando…"
          onSave={createEvent}
        />
      ) : (
        <EventList events={myEvents} loading={loading} onNew={() => goTo('nuevo')} />
      )}
    </main>
  )
}

function TabButton({ active, onClick, children }) {
  return (
    <button
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
        active ? 'bg-white text-stone-900 shadow-sm ring-1 ring-stone-900/5' : 'text-stone-500 hover:text-stone-800'
      }`}
    >
      {children}
    </button>
  )
}

function EventList({ events, loading, onNew }) {
  const [now] = useState(Date.now)
  if (loading && events.length === 0) {
    return <p className="py-16 text-center text-stone-400">Cargando tus eventos…</p>
  }
  if (events.length === 0) {
    return (
      <div className={`${card} px-6 py-12 text-center`}>
        <p className="text-5xl">🎈</p>
        <p className="mt-4 text-lg font-semibold text-stone-900">Todavía no tienes eventos</p>
        <p className="mx-auto mt-1 max-w-xs text-stone-500">Crea el primero y comparte el link con tus invitados.</p>
        <button onClick={onNew} className={`${btnPrimary} mt-6`}>
          Crear evento
        </button>
      </div>
    )
  }

  // Próximos primero (el más cercano arriba), luego sin fecha, y al final los que ya pasaron
  const time = (ev) => (ev.event_date ? new Date(ev.event_date).getTime() : null)
  const upcoming = events
    .filter((ev) => time(ev) === null || time(ev) >= now)
    .sort((a, b) => (time(a) ?? Infinity) - (time(b) ?? Infinity))
  const past = events.filter((ev) => time(ev) !== null && time(ev) < now).sort((a, b) => time(b) - time(a))

  return (
    <div className="space-y-8">
      {upcoming.length > 0 && <EventGroup title="Próximos" events={upcoming} />}
      {past.length > 0 && <EventGroup title="Ya pasaron" events={past} muted />}
    </div>
  )
}

function EventGroup({ title, events, muted }) {
  return (
    <section>
      <h2 className={`${sectionTitle} mb-3 px-1`}>{title}</h2>
      <ul className="space-y-3">
        {events.map((ev) => (
          <EventItem key={ev.id} ev={ev} muted={muted} />
        ))}
      </ul>
    </section>
  )
}

function DateBadge({ value, muted }) {
  if (!value) {
    return (
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-stone-100 text-xl" aria-hidden="true">
        🗓️
      </span>
    )
  }
  const d = new Date(value)
  return (
    <span
      className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl ${muted ? 'bg-stone-100 text-stone-500' : 'bg-rose-50 text-rose-600'}`}
      aria-hidden="true"
    >
      <span className="text-[11px] font-semibold uppercase leading-none">
        {d.toLocaleDateString('es', { month: 'short' }).replace('.', '')}
      </span>
      <span className="mt-0.5 text-xl font-bold leading-none">{d.getDate()}</span>
    </span>
  )
}

function EventItem({ ev, muted }) {
  const [copied, setCopied] = useState(false)
  const inviteLink = `${window.location.origin}/e/${ev.id}`
  const count = ev.rsvp_count != null ? Number(ev.rsvp_count) : null

  async function copy() {
    if (!(await copyText(inviteLink))) {
      window.prompt('Copia el enlace de invitación:', inviteLink)
      return
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const iconBtn =
    'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-stone-400 transition hover:bg-rose-50 hover:text-rose-600'

  return (
    <li className={`${muted ? 'opacity-60' : ''}`}>
      <div className="flex items-center gap-1 rounded-3xl bg-white p-3 pr-2 shadow-sm ring-1 ring-stone-900/5 transition hover:ring-rose-200">
        <Link to={`/admin/${ev.id}?t=${ev.token}`} className="flex min-w-0 flex-1 items-center gap-3">
          <DateBadge value={ev.event_date} muted={muted} />
          <span className="min-w-0">
            <span className="line-clamp-2 font-semibold leading-snug text-stone-900">{ev.title}</span>
            <span className="mt-0.5 block text-sm text-stone-500">
              {ev.event_date
                ? new Date(ev.event_date).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })
                : 'Sin fecha'}
              {count != null && <> · {count === 1 ? '1 confirmado' : `${count} confirmados`}</>}
            </span>
          </span>
        </Link>
        <button
          onClick={copy}
          title="Copiar enlace de invitación"
          aria-label="Copiar enlace de invitación"
          className={`${iconBtn} ${copied ? 'text-green-600' : ''}`}
        >
          {copied ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
          )}
        </button>
        <a
          href={inviteLink}
          target="_blank"
          rel="noreferrer"
          title="Ver invitación en otra pestaña"
          aria-label="Ver invitación en otra pestaña"
          className={iconBtn}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h6v6" /><path d="M10 14 21 3" /><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></svg>
        </a>
      </div>
    </li>
  )
}
