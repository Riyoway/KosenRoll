import { useEffect, useRef, useState } from 'react'
import { createWheel, wheelAngle } from '../scene/roulette'
import { spinMs } from '../scene/layout'

export function Roulette({
  value,
  paused,
  reduced,
}: {
  value: number | null
  paused: boolean
  reduced: boolean
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const wheel = useRef<ReturnType<typeof createWheel>>(undefined)
  const [fallback, setFallback] = useState(false)
  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const fail = () => setFallback(true)
    el.addEventListener('webglcontextlost', fail)
    try {
      wheel.current = createWheel(el)
      if (!wheel.current) fail()
    } catch {
      fail()
    }
    return () => {
      el.removeEventListener('webglcontextlost', fail)
      wheel.current?.dispose()
    }
  }, [])
  useEffect(() => {
    wheel.current?.update(value, paused, reduced)
  }, [value, paused, reduced])
  return (
    <div className="wheel" aria-hidden="true">
      <canvas ref={canvas} hidden={fallback} />
      {fallback && (
        <div
          className="flat-wheel"
          style={{
            transform: `rotate(${value ? -wheelAngle(value, 1) : 0}rad)`,
            transitionDuration: reduced || !value ? '0s' : `${spinMs}ms`,
          }}
        >
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <span key={n} style={{ transform: `rotate(${60 * (n - 1)}deg)` }}>
              {n}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
