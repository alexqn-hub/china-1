import { useEffect, useRef, useState } from 'react'
import createGlobe, { type Marker } from 'cobe'
import { useStudy } from './study'

type RGB = [number, number, number]

/** Resolves a colour token to the 0–1 RGB triple cobe expects, so the globe stays on the palette. */
function tokenRGB(name: string): RGB {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  c.fillRect(0, 0, 1, 1)
  const [r, g, b] = c.getImageData(0, 0, 1, 1).data
  return [r / 255, g / 255, b / 255]
}

const toAngles = (lat: number, lon: number) => [Math.PI - ((lon * Math.PI) / 180 - Math.PI / 2), (lat * Math.PI) / 180] as const
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

export function Globe() {
  const { study, t } = useStudy()
  const geo = study.geo!
  const canvas = useRef<HTMLCanvasElement>(null)
  const [active, setActive] = useState<number | null>(null)
  const [pinned, setPinned] = useState<number | null>(null)
  const focus = useRef<number | null>(null)
  focus.current = active ?? pinned
  const cities = geo.hubs.reduce((n, h) => n + h.cities.length, 0)

  useEffect(() => {
    const el = canvas.current!
    const dark = document.documentElement.dataset.theme === 'dark'
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const dpr = Math.min(devicePixelRatio, 2)
    const accent = tokenRGB('--color-accent')
    const dim = tokenRGB('--color-rule-2')
    let size = el.offsetWidth
    let phi = toAngles(...geo.center)[0], theta = toAngles(...geo.center)[1]
    let drag = 0, dragFrom: number | null = null, visible = true, frame = 0

    const globe = createGlobe(el, {
      devicePixelRatio: dpr, width: size * dpr, height: size * dpr, phi, theta,
      ...(dark
        ? { dark: 1, diffuse: 2.2, mapBrightness: 9, mapBaseBrightness: 0.04, baseColor: tokenRGB('--color-paper-3'), glowColor: tokenRGB('--color-paper-2') }
        : { dark: 0, diffuse: 1.6, mapBrightness: 2, mapBaseBrightness: 0, baseColor: tokenRGB('--color-paper'), glowColor: tokenRGB('--color-paper-3') }),
      mapSamples: 24000, markerColor: accent,
      scale: 1.45, markerElevation: 0.01, markers: [],
    })

    const markers = (time: number): Marker[] => geo.hubs.flatMap((h, i) => h.cities.map((c) => {
      const on = focus.current == null || focus.current === i
      const pulse = still || !on ? 0 : Math.sin(time / 500 + c.lon) * 0.008
      return { location: [c.lat, c.lon] as [number, number], size: (focus.current === i ? 0.06 : 0.045) + pulse, color: on ? accent : dim }
    }))

    const tick = (time: number) => {
      const h = focus.current == null ? null : geo.hubs[focus.current].cities
      const [tPhi, tTheta] = h ? toAngles(mean(h.map((c) => c.lat)), mean(h.map((c) => c.lon))) : toAngles(...geo.center)
      const sway = still ? 0 : Math.sin(time / 4000) * 0.35
      if (dragFrom == null) drag *= 0.97
      phi += (tPhi + sway + drag - phi) * (still ? 1 : 0.06)
      theta += (tTheta - theta) * (still ? 1 : 0.06)
      globe.update({ phi, theta, markers: markers(time), width: size * dpr, height: size * dpr })
      if (visible && !still) frame = requestAnimationFrame(tick)
    }
    const draw = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(tick) }

    const resize = new ResizeObserver(() => { size = el.offsetWidth; draw() })
    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) draw() })
    resize.observe(el); seen.observe(el)
    const down = (e: PointerEvent) => { dragFrom = e.clientX - drag * 200; el.setPointerCapture(e.pointerId) }
    const move = (e: PointerEvent) => { if (dragFrom != null) { drag = (e.clientX - dragFrom) / 200; if (still) draw() } }
    const up = () => { dragFrom = null; if (still) draw() }
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
    const redraw = () => draw()
    el.addEventListener('globe:focus', redraw)
    requestAnimationFrame(() => el.setAttribute('data-ready', ''))
    draw()

    return () => {
      cancelAnimationFrame(frame); resize.disconnect(); seen.disconnect(); globe.destroy()
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up)
      el.removeEventListener('globe:focus', redraw)
    }
  }, [geo])

  useEffect(() => { canvas.current?.dispatchEvent(new Event('globe:focus')) }, [active, pinned])

  return (
    <div className="globe-block">
      <div className="globe">
        <canvas ref={canvas} role="img" aria-label={t.globeLabel(study.request.country, cities)} />
      </div>
      <div>
      <ul className="hubs">
        {geo.hubs.map((h, i) => (
          <li key={h.region}>
            <button type="button" aria-pressed={pinned === i} onClick={() => setPinned(pinned === i ? null : i)}
              onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)}
              onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
              <b>{h.region}</b><span>{h.cities.map((c) => c.name).join(', ')}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="legend">{t.hubsNote}</p>
      </div>
    </div>
  )
}
