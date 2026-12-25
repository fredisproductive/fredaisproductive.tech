import { useEffect, useRef } from 'react'
import { startHeroPainting } from './lotusPainting'

export default function HeroPainting({ darkMode }) {
  const canvasRef = useRef(null)
  const darkModeRef = useRef(darkMode)
  darkModeRef.current = darkMode

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined

    return startHeroPainting(canvas, {
      paintSrc: '/assets/lotus.jpg',
      getLightTheme: () => !darkModeRef.current,
    })
  }, [])

  return <canvas ref={canvasRef} className="hero-overlay" aria-hidden="true" />
}
