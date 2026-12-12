import { useEffect, useRef, type ReactNode } from 'react'
import type { Player } from '../game/types'
import logo from './dice.svg'

const strokes = {
  next: 'M4 12h16m-6-6 6 6-6 6',
  back: 'M20 12H4m6-6-6 6 6 6',
  sound: 'M3 9h4l5-5v16l-5-5H3zM16 8q3 4 0 8M19 5q6 7 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  users:
    'M11 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M1.5 20v-1a6 5 0 1 1 12 0v1m1-16a3.5 3.5 0 0 1 0 7m2.5 3q5 1 5 6',
  check: 'M4.5 12.5l5 5 10-11',
  close: 'M6 6l12 12M6 18L18 6',
  pause: 'M8 5v14M16 5v14',
  map: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
  pin: 'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13M15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  list: 'M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1',
  money: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8.5 7l3.5 5 3.5-5M12 12v5m-3-5h6m-6 3h6',
  skill: 'M1 9l11-5 11 5-11 5zM5 11v5q7 5 14 0v-5M22 10v6',
  link: 'M13 4h7v7m0-7L10 14m0-9H4v15h15v-6',
  restart: 'M3 11a9 9 0 1 1 2 7M3 5v6h6',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v6l3 1',
}
export function Icon({ name }: { name: keyof typeof strokes }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'pause' ? 4 : 2.1}
      strokeLinecap="round"
      strokeLinejoin="round"
      width="20"
      height="20"
    >
      <path d={strokes[name]} />
    </svg>
  )
}
export function Brand() {
  return (
    <div className="brand">
      <img src={logo} alt="" width="42" height="42" />
      Kosen<span>Roll</span>
    </div>
  )
}
const items = [
  'dice',
  'move',
  'graduation',
  'books',
  'festival',
  'coding',
  'cash',
  'friends',
  'trophy',
] as const
export type Item = (typeof items)[number]
export function Art({ name }: { name: Item }) {
  const i = items.indexOf(name)
  return (
    <span
      aria-hidden="true"
      className="art"
      style={{ backgroundPosition: `${(i % 3) * 50}% ${Math.floor(i / 3) * 50}%` }}
    />
  )
}
export function Face({ id }: { id: number }) {
  return <span aria-hidden="true" className="face" data-player={id} />
}
export function Token({ player }: { player: Player }) {
  return (
    <span
      role="img"
      className="token"
      style={{ backgroundColor: player.color }}
      aria-label={`プレイヤー${player.id}`}
    >
      <Face id={player.id} />
      <b>{player.id}</b>
    </span>
  )
}
export function Modal({
  name,
  onClose,
  children,
}: {
  name: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    el?.showModal()
    return () => el?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={name}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div className="row">
        <h2>{name}</h2>
        <button type="button" aria-label="閉じる" onClick={onClose} className="icon-button">
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  )
}
