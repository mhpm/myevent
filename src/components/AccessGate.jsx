import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { clearAccessKey, getAccessKey, setAccessKey } from '../lib/access'
import { btnPrimary, input } from '../lib/ui'

async function isValid(key) {
  const { data, error } = await supabase.rpc('check_access_key', { p_key: key })
  if (error) throw error
  return data === true
}

/** Muestra sus hijos solo si en este navegador ya se escribió la clave correcta. */
export default function AccessGate({ children }) {
  const [status, setStatus] = useState(() => (getAccessKey() ? 'checking' : 'locked')) // checking | locked | open
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  // Revisa la clave guardada (por si la cambiaste en Supabase)
  useEffect(() => {
    const saved = getAccessKey()
    if (!saved) return
    isValid(saved)
      .then((ok) => {
        if (!ok) clearAccessKey()
        setStatus(ok ? 'open' : 'locked')
      })
      .catch(() => setStatus('open')) // sin conexión: deja pasar, crear evento volverá a validar
  }, [])

  async function submit(e) {
    e.preventDefault()
    if (!value) return
    setSending(true)
    setError('')
    try {
      if (await isValid(value)) {
        setAccessKey(value)
        setStatus('open')
      } else {
        setError('Clave incorrecta.')
      }
    } catch (err) {
      console.error(err)
      setError('No se pudo comprobar la clave. Intenta de nuevo.')
    }
    setSending(false)
  }

  if (status === 'checking') return <p className="p-10 text-center text-stone-500">Cargando…</p>
  if (status === 'open') return children

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-white text-3xl shadow-sm ring-1 ring-stone-900/5">
            💌
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-stone-900">Mis Eventos</h1>
          <p className="mt-2 text-stone-500">Escribe tu clave para crear y ver tus eventos.</p>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <input
            type="password"
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              setError('')
            }}
            placeholder="Clave de acceso"
            aria-label="Clave de acceso"
            autoComplete="current-password"
            autoFocus
            className={`${input} bg-white text-center`}
          />
          {error && <p className="text-center text-sm text-red-600">{error}</p>}
          <button disabled={sending} className={`${btnPrimary} w-full`}>
            {sending ? 'Revisando…' : 'Entrar'}
          </button>
        </form>
      </div>
    </main>
  )
}
