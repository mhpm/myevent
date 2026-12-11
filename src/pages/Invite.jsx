import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import confetti from 'canvas-confetti'
import { EventMap } from '../components/Map'
import { directionsLinks } from '../lib/maps'
import { supabase } from '../lib/supabase'
import { formatDate } from '../lib/myEvents'

function EventLocation({ lat, lng }) {
  const links = directionsLinks(lat, lng)
  const btn = 'flex-1 rounded-xl py-2 text-center text-sm font-semibold text-white'
  return (
    <div className="space-y-2 pt-3">
      <EventMap lat={lat} lng={lng} />
      <div className="flex gap-2">
        <a href={links.google} target="_blank" rel="noreferrer" className={`${btn} bg-blue-600 hover:bg-blue-700`}>Cómo llegar</a>
      </div>
    </div>
  )
}

export function EventCard({ event, children }) {
  return (
    <article className="overflow-hidden rounded-2xl bg-white shadow-xl shadow-rose-900/10 ring-1 ring-black/5">
      {event.image_url && (
        <img src={event.image_url} alt={`Invitación: ${event.title}`} className="w-full object-contain" />
      )}
      <div className="space-y-2 p-6">
        <h1 className="text-2xl font-bold">{event.title}</h1>
        {event.event_date && <p className="text-stone-600">📅 {formatDate(event.event_date)}</p>}
        {event.location && <p className="text-stone-600">📍 {event.location}</p>}
        {event.description && <p className="whitespace-pre-line pt-2">{event.description}</p>}
        {event.lat != null && event.lng != null && <EventLocation lat={event.lat} lng={event.lng} />}
        {children}
      </div>
    </article>
  )
}

function celebrate() {
  const colors = ['#e11d48', '#f472b6', '#facc15', '#a78bfa', '#38bdf8']
  const base = { colors, disableForReducedMotion: true, zIndex: 50 }
  confetti({ ...base, particleCount: 120, spread: 80, startVelocity: 45, origin: { y: 0.7 } })
  // dos cañones laterales un instante después
  setTimeout(() => {
    confetti({ ...base, particleCount: 60, angle: 60, spread: 60, origin: { x: 0, y: 0.8 } })
    confetti({ ...base, particleCount: 60, angle: 120, spread: 60, origin: { x: 1, y: 0.8 } })
  }, 250)
}

// Imagen del evento como fondo desenfocado y tenue
function BlurredBackground({ src }) {
  if (!src) return null
  return (
    <div aria-hidden="true" className="fixed inset-0 -z-10 overflow-hidden">
      <img src={src} alt="" className="h-full w-full scale-125 object-cover blur-3xl saturate-150" />
      <div className="absolute inset-0 bg-white/55" />
    </div>
  )
}

// Nombres: solo letras (con acentos y ñ) y espacios, máximo 20 caracteres
const MAX_NAME = 20
const NOT_ALLOWED = /[^A-Za-zÀ-ÖØ-öø-ÿ ]/g

function cleanName(value) {
  return value.replace(NOT_ALLOWED, '').replace(/ {2,}/g, ' ').replace(/^ /, '').slice(0, MAX_NAME)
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
      .select('id, title, description, event_date, location, image_url, lat, lng')
      .eq('id', id)
      .maybeSingle()
      .then(({ data }) => {
        setEvent(data)
        setStatus(data ? 'ready' : 'notfound')
      })
  }, [id])

  async function confirm(e) {
    e.preventDefault()
    const clean = cleanName(name).trim()
    if (clean.replace(/ /g, '').length < 2) {
      setError('Escribe tu nombre (mínimo 2 letras).')
      return
    }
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
    celebrate()
  }

  if (status === 'loading') return <p className="p-10 text-center text-stone-500">Cargando invitación…</p>
  if (status === 'notfound') return <p className="p-10 text-center text-stone-500">Esta invitación no existe o fue eliminada.</p>

  return (
    <main className="relative isolate min-h-screen px-6 py-10 sm:py-12">
      <BlurredBackground src={event.image_url} />
      <div className="mx-auto max-w-xl">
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
                  onChange={(e) => {
                    setName(cleanName(e.target.value))
                    setError('')
                  }}
                  placeholder="Escribe tu nombre"
                  autoComplete="name"
                  required
                  className="w-full rounded-xl border border-stone-300 px-4 py-3 outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-200"
                />
                <span className="mt-1 block text-right text-xs text-stone-400">
                  {name.length}/{MAX_NAME}
                </span>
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
      </div>
    </main>
  )
}
