import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import confetti from 'canvas-confetti'
import { EventMap } from '../components/Map'
import { directionsLinks } from '../lib/maps'
import { supabase } from '../lib/supabase'
import { formatDate } from '../lib/myEvents'
import { DEFAULT_ACCENT, accentStyle } from '../lib/color'

function EventLocation({ lat, lng, accent }) {
  const links = directionsLinks(lat, lng)
  return (
    <div className="space-y-2 pt-3">
      <EventMap lat={lat} lng={lng} />
      <div className="flex gap-2">
        <a href={links.google} target="_blank" rel="noreferrer" className="flex-1 rounded-xl py-2 text-center text-sm font-semibold hover:brightness-95" style={accentStyle(accent)}>Cómo llegar</a>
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
        {event.lat != null && event.lng != null && <EventLocation lat={event.lat} lng={event.lng} accent={event.accent_color} />}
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

// Portada que se toca para abrir la invitación (y así poder iniciar la música)
function OpenCover({ event, onOpen }) {
  return (
    <div className="fixed inset-0 z-40 isolate flex items-center justify-center bg-rose-50 px-6">
      <BlurredBackground src={event.image_url} />
      <div className="w-full max-w-sm rounded-3xl bg-white/80 p-8 text-center shadow-xl shadow-rose-900/10 ring-1 ring-black/5 backdrop-blur">
        <p className="text-5xl">💌</p>
        <p className="mt-4 text-sm font-medium uppercase tracking-wide" style={{ color: event.accent_color || DEFAULT_ACCENT }}>Estás invitado a</p>
        <h1 className="mt-1 text-2xl font-bold">{event.title}</h1>
        <button
          onClick={onOpen}
          autoFocus
          className="mt-6 w-full animate-pulse rounded-xl py-3 text-lg font-semibold hover:brightness-95 focus:animate-none"
          style={accentStyle(event.accent_color)}
        >
          Abrir invitación
        </button>
        <p className="mt-3 text-xs text-stone-500">🎵 Esta invitación tiene música</p>
      </div>
    </div>
  )
}

function MusicButton({ playing, onToggle }) {
  return (
    <button
      onClick={onToggle}
      aria-label={playing ? 'Pausar música' : 'Reproducir música'}
      className="fixed right-4 bottom-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-xl shadow-lg ring-1 ring-black/10 backdrop-blur hover:scale-105"
    >
      <span className={playing ? 'animate-spin [animation-duration:3s]' : ''}>{playing ? '🎵' : '🔇'}</span>
    </button>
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
  const [opened, setOpened] = useState(false)
  const [playing, setPlaying] = useState(false)
  const audioRef = useRef(null)

  async function playMusic() {
    try {
      await audioRef.current?.play()
    } catch {
      setPlaying(false)
    }
  }

  function toggleMusic() {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) playMusic()
    else audio.pause()
  }

  // Pausa la música si el invitado cambia de app/pestaña y la retoma al volver
  useEffect(() => {
    let resume = false
    function onVisibility() {
      const audio = audioRef.current
      if (!audio) return
      if (document.hidden) {
        resume = !audio.paused
        audio.pause()
      } else if (resume) {
        audio.play().catch(() => {})
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    supabase
      .from('events')
      .select('id, title, description, event_date, location, image_url, lat, lng, music_url, accent_color')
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
      {event.music_url && (
        <>
          <audio
            ref={audioRef}
            src={event.music_url}
            loop
            preload="auto"
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
          />
          {opened ? (
            <MusicButton playing={playing} onToggle={toggleMusic} />
          ) : (
            <OpenCover
              event={event}
              onOpen={() => {
                setOpened(true)
                playMusic()
              }}
            />
          )}
        </>
      )}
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
                className="w-full rounded-xl py-3 text-lg font-semibold hover:brightness-95 disabled:opacity-60"
                style={accentStyle(event.accent_color)}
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
