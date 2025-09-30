import React, { useEffect, useMemo, useState } from 'react'
import GlobeInteractif from './Globe.jsx'
import MinimalUI from './MinimalUI.jsx'
import { placesData as BASE_PLACES } from '../data/places.js'

// Composant Root
// - Contient toute la logique d'état, de filtrage et d'affichage
// - App.jsx ne fait que rendre <Root /> pour garder l'entrypoint minimal
export default function Root() {
  // Lieux de base + lieux utilisateur (persistés)
  const [userPlaces, setUserPlaces] = useState([])
  const allPlaces = useMemo(() => [...BASE_PLACES, ...userPlaces], [userPlaces])
  // Filtres supprimés pour villes; on conserve un mode polygones (désactivé par défaut)
  const [polygonsMode, setPolygonsMode] = useState(false)
  const [selectedId, setSelectedId] = useState(BASE_PLACES[0]?.id || '')
  const [hoveredPolygon, setHoveredPolygon] = useState(null)

  const countries = useMemo(() => Array.from(new Set(allPlaces.map(p => p.country))).sort(), [allPlaces])
  // Charger les lieux utilisateur depuis localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem('user_places')
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) setUserPlaces(parsed)
      }
    } catch (_) {}
  }, [])
  // Persister les lieux utilisateur
  useEffect(() => {
    try {
      localStorage.setItem('user_places', JSON.stringify(userPlaces))
    } catch (_) {}
  }, [userPlaces])

  // La liste et les points restent constants; les filtres ne changent que le rendu du globe
  const visiblePlaces = allPlaces

  const selectedPlace = useMemo(() => visiblePlaces.find(p => p.id === selectedId) || visiblePlaces[0] || null, [visiblePlaces, selectedId])

  // Polygones (Polygons Layer) : lorsqu'un pays est filtré, afficher une "empreinte" polygonale
  // Stratégie: créer des cercles géodésiques (approximés) autour de chaque ville du pays sélectionné
  const polygonsData = useMemo(() => {
    // Sans sélecteur pays, désactivé par défaut
    if (!polygonsMode) return []
    const inCountry = []
    const radiusKm = 200 // rayon ~200km
    const segments = 48
    const toRad = (deg) => deg * Math.PI / 180
    const toDeg = (rad) => rad * 180 / Math.PI
    const R = 6371
    const circleFor = (latDeg, lonDeg) => {
      const lat = toRad(latDeg)
      const lon = toRad(lonDeg)
      const dByR = radiusKm / R
      const coords = []
      for (let i = 0; i <= segments; i++) {
        const brg = 2 * Math.PI * (i / segments)
        const lat2 = Math.asin(Math.sin(lat) * Math.cos(dByR) + Math.cos(lat) * Math.sin(dByR) * Math.cos(brg))
        const lon2 = lon + Math.atan2(Math.sin(brg) * Math.sin(dByR) * Math.cos(lat), Math.cos(dByR) - Math.sin(lat) * Math.sin(lat2))
        coords.push([toDeg(lon2), toDeg(lat2)])
      }
      return {
        type: 'Polygon',
        coordinates: [coords]
      }
    }
    return inCountry.map(p => ({
      id: p.id,
      name: `${p.city}, ${p.country}`,
      geometry: circleFor(p.latitude, p.longitude)
    }))
  }, [polygonsMode, allPlaces])

  // Ajout d'un lieu utilisateur
  const handleAddPlace = (newPlace) => {
    const { name, country, city, latitude, longitude } = newPlace
    if (!name || !country || !city) return
    if (typeof latitude !== 'number' || Number.isNaN(latitude)) return
    if (typeof longitude !== 'number' || Number.isNaN(longitude)) return
    const id = `${city.toLowerCase().replace(/\s+/g,'-')}-${Math.abs(Math.round(latitude*10000))}-${Math.abs(Math.round(longitude*10000))}`
    const place = { id, name, country, city, latitude, longitude }
    setUserPlaces((prev) => {
      const exists = prev.some(p => p.id === id) || BASE_PLACES.some(p => p.id === id)
      if (exists) return prev
      return [...prev, place]
    })
    setSelectedId(id)
  }

  // Suppression d'un lieu utilisateur
  const handleRemovePlace = (id) => {
    setUserPlaces((prev) => prev.filter(p => p.id !== id))
    if (selectedId === id) {
      const first = BASE_PLACES[0] || userPlaces[0] || null
      setSelectedId(first ? first.id : '')
    }
  }

  return (
    <div className="w-screen h-screen overflow-hidden bg-slate-950 text-slate-100">
      <div className="absolute inset-0">
        <GlobeInteractif
          places={visiblePlaces}
          selectedPlace={selectedPlace}
          polygonsData={polygonsData}
          onPolygonHover={setHoveredPolygon}
        />
      </div>
      <MinimalUI
        onSearchSelect={(place) => {
          // Ajoute le lieu et le sélectionne
          const { name, country, city, latitude, longitude, id } = place
          const exists = allPlaces.some(p => p.id === id)
          if (!exists) {
            setUserPlaces((prev) => [...prev, { id, name, country, city, latitude, longitude }])
          }
          setSelectedId(id)
        }}
      />
    </div>
  )
}


