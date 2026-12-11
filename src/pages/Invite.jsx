import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { formatDate } from '../lib/myEvents'

export function EventCard({ event, children }) {
  return (
    <article className="overflow-hidden rounded-2xl bg-white shadow-sm">
      {event.image_url && (
        <img src={event.image_url} alt={`Invitación: ${event.title}`} className="w-full object-contain" />
      )}
      <div className="space-y-2 p-6">
        <h1 className="text-2xl font-bold">{event.title}</h1>
        {event.event_date && <p className="text-stone-600">📅 {formatDate(event.event_date)}</p>}
        {event.location && <p className="text-stone-600">📍 {event.location}</p>}
        {event.description && <p className="whitespace-pre-line pt-2">{event.description}</p>}
        {children}
      </div>
    </article>
  )
}

export default function Invite() {
  const { id } = useParams()
  const doneKey = `confirmado-${id}`
  const [event, setEvent] = useState(null)
  const [status, setStatus] = useState('loading') // loading | ready | notfound
  const [name, setName] = useState('')
  const [sending, setSending] = useState(false)
  const [confirmedAs, setConfirmedAs] = useState(() => localStorage.getItem(doneKey))
  const [error, setError] = useState('')

  useEffect(() => {
    supabase
      .from('events')
      .select('id, title, description, event_date, location, image_url')
      .eq('id', id)
      .maybeSingle()
      .then(({ data }) => {
        setEvent(data)
        setStatus(data ? 'ready' : 'notfound')
      })
  }, [id])

  async function confirm(e) {
    e.preventDefault()
    const clean = name.trim()
    if (!clean) return
    setSending(true)
    setError('')
    const { error: err } = await supabase.from('rsvps').insert({ event_id: id, name: clean })
    setSending(false)
    if (err) {
      console.error(err)
      setError('No se pudo confirmar. Intenta de nuevo.')
      return
    }
    localStorage.setItem(doneKey, clean)
    setConfirmedAs(clean)
  }

  if (status === 'loading') return <p className="p-10 text-center text-stone-500">Cargando invitación…</p>
  if (status === 'notfound') return <p className="p-10 text-center text-stone-500">Esta invitación no existe o fue eliminada.</p>

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <EventCard event={event}>
        <div className="pt-4">
          {confirmedAs ? (
            <div className="rounded-xl bg-green-50 p-4 text-center text-green-800">
              <p className="text-lg font-semibold">¡Listo, {confirmedAs}! 🎉</p>
              <p>Tu asistencia quedó confirmada.</p>
              <button
                onClick={() => {
                  localStorage.removeItem(doneKey)
                  setConfirmedAs(null)
                  setName('')
                }}
                className="mt-2 text-sm text-green-700 underline"
              >
                Confirmar a otra persona
              </button>
            </div>
          ) : (
            <form onSubmit={confirm} className="space-y-3">
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Tu nombre</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Escribe tu nombre"
                  maxLength={100}
                  required
                  className="w-full rounded-xl border border-stone-300 px-4 py-3 outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-200"
                />
              </label>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <button
                disabled={sending}
                className="w-full rounded-xl bg-rose-600 py-3 text-lg font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {sending ? 'Confirmando…' : 'Confirmar asistencia'}
              </button>
            </form>
          )}
        </div>
      </EventCard>
    </main>
  )
}
