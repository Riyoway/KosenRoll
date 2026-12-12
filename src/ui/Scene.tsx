import { useEffect, useRef, useState } from 'react'
import type { GameState } from '../game/events'
import { createBoard } from '../scene/BoardScene'

export type CameraControls = Pick<ReturnType<typeof createBoard>, 'zoom' | 'follow'>
export function Scene({
  title = false,
  state,
  overview = false,
  reduced,
  suspended = false,
  controls,
  onManual,
}: {
  title?: boolean
  state: GameState
  overview?: boolean
  reduced: boolean
  suspended?: boolean
  controls?: { current: CameraControls | null }
  onManual?: (manual: boolean) => void
}) {
  const el = useRef<HTMLDivElement>(null)
  const board = useRef<ReturnType<typeof createBoard> | null>(null)
  const [lost, setLost] = useState(false)
  useEffect(() => {
    if (!el.current || lost) return
    try {
      board.current = createBoard(el.current, title, () => setLost(true), onManual)
      if (controls) controls.current = board.current
    } catch (error) {
      console.warn('3D表示を開始できませんでした', error)
      setLost(true)
    }
    return () => {
      if (controls) controls.current = null
      board.current?.dispose()
      board.current = null
    }
  }, [title, lost, onManual, controls])
  useEffect(() => {
    board.current?.update({ state, overview, reduced, paused: suspended || state.pausedAt !== null })
  }, [state, overview, reduced, suspended])
  if (lost) return title ? <div className="poster" aria-hidden="true" /> : null
  return <div ref={el} aria-hidden="true" className={`scene${overview ? ' overview' : ''}`} />
}
