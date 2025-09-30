import React, { useEffect, useRef, useState } from 'react'

// Composant MinimalUI
// - Fournit une interface minimaliste séparée pour filtrer et sélectionner des lieux
// - Usage: <MinimalUI countries={[]} cities={[]} filteredPlaces={[]} selectedId string
//           onChangeCountry fn onChangeCity fn onSelectPlace fn />
// Composant minimal: barre de recherche avec suggestions (type Google Maps)
// Props: filteredPlaces (source), selectedId, onSelectPlace
export default function MinimalUI({
  onSearchSelect,
}) {
  const [query, setQuery] = useState('')
  const [apiSuggestions, setApiSuggestions] = useState([])
  const [loading, setLoading] = useState(false)
  const abortRef = useRef(null)

  // Autocomplete via Nominatim (OpenStreetMap) avec debounce
  useEffect(() => {
    const q = query.trim()
    if (!q) {
      setApiSuggestions([])
      if (abortRef.current) abortRef.current.abort()
      return
    }
    const t = setTimeout(async () => {
      try {
        if (abortRef.current) abortRef.current.abort()
        abortRef.current = new AbortController()
        setLoading(true)
        const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&q=${encodeURIComponent(q)}&limit=8`
        const res = await fetch(url, {
          signal: abortRef.current.signal,
          headers: { 'Accept': 'application/json' }
        })
        if (!res.ok) throw new Error('fetch failed')
        const data = await res.json()
        const mapped = data.map((d) => {
          const lat = parseFloat(d.lat)
          const lon = parseFloat(d.lon)
          const addr = d.address || {}
          const city = addr.city || addr.town || addr.village || addr.hamlet || ''
          const country = addr.country || ''
          const name = d.display_name || `${city}${country? ', ' + country : ''}`
          return { id: `${(city||name).toLowerCase().replace(/\s+/g,'-')}-${Math.abs(Math.round(lat*10000))}-${Math.abs(Math.round(lon*10000))}`, name, city, country, latitude: lat, longitude: lon }
        })
        setApiSuggestions(mapped)
      } catch {
        // ignore
      } finally {
        setLoading(false)
      }
    }, 300)
    return () => clearTimeout(t)
  }, [query])
  return (
    <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 w-[min(1000px,95vw)]">
      <div className="bg-white/10 backdrop-blur rounded-xl p-3 shadow border border-white/10">
        <div className="relative">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un lieu déja visité..."
            className="w-full px-4 py-2 rounded-lg bg-white/10 text-slate-100 border border-white/15 shadow-inner backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-cyan-400/40 placeholder-slate-300/70"
          />
          {(loading || apiSuggestions.length > 0) && (
            <div className="absolute mt-2 w-full max-h-72 overflow-auto bg-slate-900/90 backdrop-blur border border-white/10 rounded-lg shadow-lg z-20">
              {loading && (
                <div className="px-3 py-2 text-[12px] opacity-70">Recherche…</div>
              )}
              {!loading && apiSuggestions.map(s => (
                <button
                  key={s.id}
                  type="button"
                  className="w-full text-left px-3 py-2 hover:bg-white/10"
                  onClick={() => { onSearchSelect && onSearchSelect(s); setQuery('') }}
                >
                  <div className="text-sm">{s.name}</div>
                  <div className="text-[11px] opacity-70">{s.city}{s.country? ', ' + s.country : ''}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {/* boutons de mode retirés */}
    </div>
  )
}


