import { useEffect, useState } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

const DEFAULT_CENTER = [23.6, -102.5] // México
const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

// Pin propio (evita el problema de los íconos por defecto de Leaflet con Vite)
const pinIcon = L.divIcon({
  className: '',
  html: `<svg width="36" height="48" viewBox="0 0 36 48" xmlns="http://www.w3.org/2000/svg">
    <path d="M18 0C8 0 0 8 0 18c0 13.5 18 30 18 30s18-16.5 18-30C36 8 28 0 18 0z" fill="#e11d48"/>
    <circle cx="18" cy="18" r="7" fill="#fff"/></svg>`,
  iconSize: [36, 48],
  iconAnchor: [18, 48],
})

function FlyTo({ position, zoom }) {
  const map = useMap()
  useEffect(() => {
    if (position) map.flyTo(position, zoom ?? Math.max(map.getZoom(), 16), { duration: 0.8 })
  }, [map, position, zoom])
  return null
}

function ClickToPlace({ onChange }) {
  useMapEvents({ click: (e) => onChange({ lat: e.latlng.lat, lng: e.latlng.lng }) })
  return null
}

/** Mapa de solo lectura para la invitación */
export function EventMap({ lat, lng }) {
  return (
    <div className="isolate overflow-hidden rounded-xl ring-1 ring-black/10">
      <MapContainer center={[lat, lng]} zoom={16} scrollWheelZoom={false} className="h-56 w-full">
        <TileLayer url={TILE_URL} attribution={ATTRIBUTION} />
        <Marker position={[lat, lng]} icon={pinIcon} />
      </MapContainer>
    </div>
  )
}

/** Selector de ubicación: buscar dirección, tocar el mapa o arrastrar el pin */
export function LocationPicker({ value, onChange }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [message, setMessage] = useState('')
  const [flyTarget, setFlyTarget] = useState(null)

  const position = value ? [value.lat, value.lng] : null

  function place(lat, lng) {
    onChange({ lat, lng })
    setFlyTarget([lat, lng])
  }

  async function search(e) {
    e?.preventDefault()
    if (!query.trim()) return
    setSearching(true)
    setMessage('')
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&accept-language=es&q=${encodeURIComponent(query)}`
      const data = await (await fetch(url)).json()
      setResults(data)
      if (data.length === 0) setMessage('No encontré esa dirección. Prueba con calle, colonia y ciudad, o toca el mapa.')
    } catch {
      setMessage('No se pudo buscar. Toca el mapa para poner el pin.')
    }
    setSearching(false)
  }

  function useMyLocation() {
    if (!navigator.geolocation) return setMessage('Tu navegador no permite obtener la ubicación.')
    navigator.geolocation.getCurrentPosition(
      (p) => place(p.coords.latitude, p.coords.longitude),
      () => setMessage('No se pudo obtener tu ubicación.'),
    )
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && search(e)}
          placeholder="Buscar dirección o lugar"
          className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-white px-4 py-2 outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-200"
        />
        <button type="button" onClick={search} disabled={searching} className="rounded-xl bg-stone-800 px-4 text-sm font-semibold text-white hover:bg-stone-700 disabled:opacity-60">
          {searching ? '…' : 'Buscar'}
        </button>
      </div>

      {results.length > 0 && (
        <ul className="divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200 bg-white text-sm">
          {results.map((r) => (
            <li key={r.place_id}>
              <button
                type="button"
                onClick={() => {
                  place(Number(r.lat), Number(r.lon))
                  setResults([])
                }}
                className="w-full px-3 py-2 text-left hover:bg-rose-50"
              >
                {r.display_name}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="isolate overflow-hidden rounded-xl ring-1 ring-black/10">
        <MapContainer center={position ?? DEFAULT_CENTER} zoom={position ? 16 : 5} className="h-64 w-full">
          <TileLayer url={TILE_URL} attribution={ATTRIBUTION} />
          <ClickToPlace onChange={(p) => onChange(p)} />
          <FlyTo position={flyTarget} />
          {position && (
            <Marker
              position={position}
              icon={pinIcon}
              draggable
              eventHandlers={{
                dragend: (e) => {
                  const { lat, lng } = e.target.getLatLng()
                  onChange({ lat, lng })
                },
              }}
            />
          )}
        </MapContainer>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-stone-500">
          {position ? 'Arrastra el pin para ajustarlo.' : 'Toca el mapa para poner el pin.'}
        </span>
        <span className="flex gap-3">
          <button type="button" onClick={useMyLocation} className="text-rose-600 hover:underline">📍 Usar mi ubicación</button>
          {position && (
            <button type="button" onClick={() => onChange(null)} className="text-red-600 hover:underline">Quitar pin</button>
          )}
        </span>
      </div>
      {message && <p className="text-sm text-amber-700">{message}</p>}
    </div>
  )
}
