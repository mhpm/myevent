import { Link, Route, Routes } from 'react-router-dom'
import { isConfigured } from './lib/supabase'
import Home from './pages/Home'
import AccessGate from './components/AccessGate'
import Invite from './pages/Invite'
import Admin from './pages/Admin'

export default function App() {
  if (!isConfigured) {
    return (
      <main className="mx-auto max-w-lg p-6">
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <h1 className="text-xl font-bold">Falta configurar Supabase</h1>
          <p className="mt-2 text-stone-600">
            Copia <code>.env.example</code> a <code>.env</code>, pon tu URL y publishable key de Supabase y
            reinicia <code>npm run dev</code>. Revisa el README.
          </p>
        </div>
      </main>
    )
  }

  return (
    <Routes>
      <Route path="/" element={<AccessGate><Home /></AccessGate>} />
      <Route path="/e/:id" element={<Invite />} />
      <Route path="/admin/:id" element={<Admin />} />
      <Route
        path="*"
        element={
          <main className="p-6 text-center">
            Página no encontrada. <Link className="text-rose-600 underline" to="/">Ir al inicio</Link>
          </main>
        }
      />
    </Routes>
  )
}
