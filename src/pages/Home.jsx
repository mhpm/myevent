import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { formatDate, getMyEvents, saveMyEvent } from '../lib/myEvents'
import EventForm from '../components/EventForm'

export default function Home() {
  const navigate = useNavigate()
  const [myEvents] = useState(getMyEvents)
  const [newId] = useState(() => crypto.randomUUID())

  async function createEvent(values) {
    const admin_token = crypto.randomUUID()
    const { error } = await supabase.from('events').insert({ id: newId, admin_token, ...values })
    if (error) throw error
    saveMyEvent({ id: newId, token: admin_token, title: values.title, event_date: values.event_date })
    navigate(`/admin/${newId}?t=${admin_token}`)
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <header className="mb-8 text-center">
        <h1 className="text-3xl font-bold text-rose-600">Invitaciones</h1>
        <p className="mt-2 text-stone-600">Crea tu evento, comparte el link y mira quién confirma.</p>
      </header>

      <EventForm
        eventId={newId}
        heading="Nuevo evento"
        submitLabel="Crear evento y obtener link"
        savingLabel="Creando…"
        onSave={createEvent}
      />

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
