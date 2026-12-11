import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { formatDate, getMyEvents, saveMyEvent } from '../lib/myEvents'
import EventForm from '../components/EventForm'
import { clearAccessKey, getAccessKey } from '../lib/access'
import { copyText } from '../lib/clipboard'

export default function Home() {
  const navigate = useNavigate()
  const [myEvents] = useState(getMyEvents)
  const [newId] = useState(() => crypto.randomUUID())
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') ?? (myEvents.length > 0 ? 'eventos' : 'nuevo')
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
    <main className="mx-auto max-w-xl px-4 py-10">
      <header className="mb-8 text-center">
        <h1 className="text-3xl font-bold text-rose-600">Invitaciones</h1>
        <p className="mt-2 text-stone-600">Crea tu evento, comparte el link y mira quién confirma.</p>
        <button
          onClick={() => {
            clearAccessKey()
            window.location.reload()
          }}
          className="mt-2 text-xs text-stone-400 hover:text-rose-600 hover:underline"
        >
          🔒 Salir
        </button>
      </header>

      <nav className="mb-6 grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 shadow-sm" role="tablist">
        <TabButton active={tab === 'eventos'} onClick={() => goTo('eventos')}>
          📋 Mis eventos
          {myEvents.length > 0 && (
            <span className={`ml-2 rounded-full px-2 text-xs ${tab === 'eventos' ? 'bg-white/25' : 'bg-rose-100 text-rose-700'}`}>
              {myEvents.length}
            </span>
          )}
        </TabButton>
        <TabButton active={tab === 'nuevo'} onClick={() => goTo('nuevo')}>
          ✨ Nuevo evento
        </TabButton>
      </nav>

      {tab === 'nuevo' ? (
        <EventForm
          eventId={newId}
          heading="Nuevo evento"
          submitLabel="Crear evento y obtener link"
          savingLabel="Creando…"
          onSave={createEvent}
        />
      ) : (
        <EventList events={myEvents} onNew={() => goTo('nuevo')} />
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
      className={`flex items-center justify-center rounded-xl py-2.5 text-sm font-semibold transition-colors ${
        active ? 'bg-rose-600 text-white shadow-sm' : 'text-stone-600 hover:bg-rose-50'
      }`}
    >
      {children}
    </button>
  )
}

function EventList({ events, onNew }) {
  const [now] = useState(Date.now)
  if (events.length === 0) {
    return (
      <div className="rounded-2xl bg-white p-10 text-center shadow-sm">
        <p className="text-4xl">🎈</p>
        <p className="mt-3 font-semibold">Todavía no tienes eventos</p>
        <p className="mt-1 text-sm text-stone-500">Crea el primero y comparte el link con tus invitados.</p>
        <button onClick={onNew} className="mt-5 rounded-xl bg-rose-600 px-6 py-3 font-semibold text-white hover:bg-rose-700">
          Crear evento
        </button>
      </div>
    )
  }

  // Próximos primero (el más cercano arriba), luego sin fecha, y al final los que ya pasaron
  const time = (ev) => (ev.event_date ? new Date(ev.event_date).getTime() : null)
  const upcoming = events.filter((ev) => time(ev) === null || time(ev) >= now)
    .sort((a, b) => (time(a) ?? Infinity) - (time(b) ?? Infinity))
  const past = events.filter((ev) => time(ev) !== null && time(ev) < now).sort((a, b) => time(b) - time(a))

  return (
    <div className="space-y-6">
      {upcoming.length > 0 && <EventGroup title="Próximos" events={upcoming} />}
      {past.length > 0 && <EventGroup title="Ya pasaron" events={past} muted />}
    </div>
  )
}

function EventGroup({ title, events, muted }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-stone-500">{title}</h2>
      <ul className="space-y-2">
        {events.map((ev) => (
          <EventItem key={ev.id} ev={ev} muted={muted} />
        ))}
      </ul>
    </section>
  )
}

function EventItem({ ev, muted }) {
  const [copied, setCopied] = useState(false)
  const inviteLink = `${window.location.origin}/e/${ev.id}`

  async function copy() {
    if (!(await copyText(inviteLink))) {
      window.prompt('Copia el enlace de invitación:', inviteLink)
      return
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const iconBtn =
    'flex h-10 w-10 items-center justify-center rounded-lg text-stone-500 hover:bg-rose-50 hover:text-rose-600'

  return (
    <li className={`flex items-center gap-1 rounded-xl bg-white pr-2 shadow-sm hover:ring-2 hover:ring-rose-200 ${muted ? 'opacity-60' : ''}`}>
      <Link to={`/admin/${ev.id}?t=${ev.token}`} className="min-w-0 flex-1 p-4">
        <span className="block truncate font-medium">{ev.title}</span>
        <span className="block text-sm text-stone-500">
          {ev.event_date ? formatDate(ev.event_date) : 'Sin fecha'}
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
    </li>
  )
}
