import React, { useEffect, useMemo, useRef, useState } from 'react'
import Globe from 'react-globe.gl'
import * as THREE from 'three'

// Composant GlobeInteractif
// - Affiche un globe 3D interactif
// - Permet de voler (fly-to) vers un lieu lorsque "selectedPlace" change
// - Expose un callback onGlobeReady pour signaler que la scène est prête
export default function GlobeInteractif({ places = [], selectedPlace = null, polygonsData = [], onPolygonHover, onGlobeReady }) {
  const globeRef = useRef(null)
  const [isReady, setIsReady] = useState(false)
  const [hiresApplied, setHiresApplied] = useState(false)

  // Remplace le point par un effet d'onde (rings layer)
  const ringsData = useMemo(() => {
    if (!selectedPlace) return []
    return [{
      id: selectedPlace.id,
      lat: selectedPlace.latitude,
      lng: selectedPlace.longitude,
    }]
  }, [selectedPlace])

  useEffect(() => {
    if (!globeRef.current) return
    // Qualité et performance
    const controls = globeRef.current.controls()
    if (controls) {
      controls.enableDamping = true
      controls.dampingFactor = 0.08
      controls.rotateSpeed = 0.5
      controls.zoomSpeed = 0.6
      controls.minDistance = 150
      controls.maxDistance = 700
      // Rotation automatique très légère
      controls.autoRotate = true
      controls.autoRotateSpeed = 0.25
    }

    const renderer = globeRef.current.renderer()
    if (renderer) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 3))
      // Tonemapping et espace colorimétrique pour un rendu plus réaliste
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.outputColorSpace = THREE.SRGBColorSpace
    }

    const scene = globeRef.current.scene()
    if (scene && !isReady) {
      setIsReady(true)
      onGlobeReady && onGlobeReady()
    }

    // Matériau du globe : relief et brillance plus réalistes
    const material = globeRef.current.globeMaterial && globeRef.current.globeMaterial()
    if (material) {
      if ('bumpScale' in material) material.bumpScale = 0
      if ('shininess' in material) material.shininess = 12
      if ('specular' in material) material.specular = new THREE.Color(0x222222)
      if (material.map) {
        const caps = renderer?.capabilities
        material.map.anisotropy = caps ? caps.getMaxAnisotropy() : 8
        material.map.generateMipmaps = true
        material.map.minFilter = THREE.LinearMipmapLinearFilter
        material.map.magFilter = THREE.NearestFilter
        material.map.colorSpace = THREE.SRGBColorSpace
        material.map.needsUpdate = true
      }
      material.needsUpdate = true
    }
  }, [onGlobeReady, isReady])

  // Applique une texture 8K haute résolution une fois le renderer prêt
  useEffect(() => {
    if (!globeRef.current || hiresApplied === true) return
    const material = globeRef.current.globeMaterial && globeRef.current.globeMaterial()
    const renderer = globeRef.current.renderer && globeRef.current.renderer()
    if (!material || !renderer) return

    const loader = new THREE.TextureLoader()
    loader.setCrossOrigin('anonymous')
    const HIRES_URL = 'https://cdn.jsdelivr.net/gh/typpo/spacekit-textures@master/images/earth-daymap-8k.jpg'
    loader.load(
      HIRES_URL,
      (texture) => {
        const caps = renderer.capabilities
        texture.anisotropy = caps ? caps.getMaxAnisotropy() : 16
        texture.generateMipmaps = true
        texture.minFilter = THREE.LinearMipmapLinearFilter
        texture.magFilter = THREE.NearestFilter
        texture.colorSpace = THREE.SRGBColorSpace
        material.map = texture
        material.needsUpdate = true
        setHiresApplied(true)
      },
      undefined,
      () => {}
    )
  }, [hiresApplied])

  useEffect(() => {
    if (!globeRef.current || !selectedPlace) return
    const { latitude, longitude } = selectedPlace
    const globe = globeRef.current
    const controls = globe.controls && globe.controls()

    // Stop rotation et recentrage instantané (snap)
    if (controls) {
      controls.autoRotate = false
      controls.update()
    }
    globe.pointOfView({ lat: latitude, lng: longitude, altitude: 1.35 }, 0)

    // Petite animation pour lisser et garantir la face caméra
    requestAnimationFrame(() => {
      globe.pointOfView({ lat: latitude, lng: longitude, altitude: 1.35 }, 900)
    })

    // Vérification finale (snap) pour éviter un cas bord opposé
    window.setTimeout(() => {
      globe.pointOfView({ lat: latitude, lng: longitude, altitude: 1.35 }, 0)
    }, 950)
  }, [selectedPlace])

  return (
    <Globe
      ref={globeRef}
      width={undefined}
      height={undefined}
      backgroundColor="rgba(0,0,0,0)"
      // Texture par défaut (remplacée ensuite par une version 8K via le matériau)
      globeImageUrl="//unpkg.com/three-globe/example/img/earth-day.jpg"
      bumpImageUrl={null}
      backgroundImageUrl="//unpkg.com/three-globe/example/img/night-sky.png"
      showAtmosphere
      atmosphereColor="#88ccff"
      atmosphereAltitude={0.18}

      // Points layer désactivée (on utilise anneaux/labels)
      pointsData={[]}

      // Rings layer (onde pulsante)
      ringsData={ringsData}
      ringLat={(d) => d.lat}
      ringLng={(d) => d.lng}
      ringColor={() => 'rgba(34,211,238,0.9)'}
      ringMaxRadius={8}
      ringPropagationSpeed={2}
      ringRepeatPeriod={1200}
      ringAltitude={0.005}

      // Labels layer (texte 3D)
      labelsData={selectedPlace ? [{
        lat: selectedPlace.latitude,
        lng: selectedPlace.longitude,
        text: selectedPlace.city || selectedPlace.name,
      }] : []}
      labelText={(d) => d.text}
      labelColor={() => '#e5fdff'}
      labelSize={1.2}
      labelDotRadius={0.5}
      labelAltitude={0.01}
      labelResolution={2}
      labelTypeFace={"Inter, 'Segoe UI', Roboto, Helvetica, Arial, 'Noto Sans', 'Liberation Sans', sans-serif"}

      // Polygons layer
      polygonsData={polygonsData}
      polygonLabel={(d) => d.name}
      polygonGeoJsonGeometry={(d) => d.geometry}
      polygonCapColor={() => 'rgba(34, 211, 238, 0.35)'}
      polygonSideColor={() => 'rgba(34, 211, 238, 0.2)'}
      polygonStrokeColor={() => 'rgba(34, 211, 238, 0.5)'}
      polygonAltitude={0.02}
      polygonCapCurvatureResolution={5}
      polygonsTransitionDuration={900}
      onPolygonHover={(poly, prev) => onPolygonHover && onPolygonHover(poly)}

      // Arcs layer désactivée
      arcsData={[]}
      arcColor={() => ['#22d3ee', '#a5f3fc']}
      arcAltitude={0.2}
      arcStroke={0.6}
      arcDashLength={0.6}
      arcDashGap={0.3}
      arcDashAnimateTime={1200}

      animateIn
    />
  )
}


