import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { clearAccessKey, getAccessKey, setAccessKey } from '../lib/access'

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
    <main className="flex min-h-screen items-center justify-center px-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-8 text-center shadow-sm">
        <p className="text-4xl">🔒</p>
        <h1 className="text-xl font-bold text-rose-600">Invitaciones</h1>
        <p className="text-sm text-stone-600">Escribe la clave de acceso para crear y ver tus eventos.</p>
        <input
          type="password"
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setError('')
          }}
          placeholder="Clave de acceso"
          autoComplete="current-password"
          autoFocus
          className="w-full rounded-xl border border-stone-300 px-4 py-3 outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-200"
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={sending} className="w-full rounded-xl bg-rose-600 py-3 font-semibold text-white hover:bg-rose-700 disabled:opacity-60">
          {sending ? 'Revisando…' : 'Entrar'}
        </button>
      </form>
    </main>
  )
}
