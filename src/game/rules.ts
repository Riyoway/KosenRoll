import type { Player, Stats } from './types'
import { spaces } from '../content/spaces'

export const colors = ['#1475ed', '#ef5362', '#079d7e', '#9158cd']
export function playersFor(count: number): Player[] {
  if (!Number.isInteger(count) || count < 2 || count > 4) throw new RangeError('2〜4人で遊べます')
  return colors.slice(0, count).map((color, i) => ({
    id: i + 1,
    color,
    position: 1,
    cash: 10000,
    skill: 0,
    social: 0,
    course: null,
    track: null,
    rerollToken: false,
    finishOrder: null,
  }))
}

export function roll(random = Math.random) {
  return 1 + Math.floor(random() * 6)
}
export function isDie(value: number) {
  return Number.isInteger(value) && value >= 1 && value <= 6
}
export function destination(position: number, die: number) {
  const stop = spaces.find((s) => s.mandatory && s.id > position)
  return Math.min(position + die, stop?.id ?? spaces.length)
}

export function modifier(skill: number) {
  return skill >= 8 ? 2 : skill >= 4 ? 1 : 0
}
export function passes(skill: number, die: number) {
  return modifier(skill) + die >= 5
}
export function adjust(p: Player, change: Partial<Stats>): Player {
  if (p.finishOrder !== null) return p
  return {
    ...p,
    cash: Math.max(0, p.cash + (change.cash ?? 0)),
    skill: Math.max(0, p.skill + (change.skill ?? 0)),
    social: Math.max(0, p.social + (change.social ?? 0)),
  }
}
export function bonus(place: number) {
  return place === 1 ? 1000 : place === 2 ? 500 : 0
}
export function score(p: Player) {
  return (p.cash + 1000 * (p.skill + p.social)) / 1000
}
export function rankings(players: Player[]) {
  const sorted = [...players].sort((a, b) => score(b) - score(a))
  return sorted.map((player) => ({
    player,
    score: score(player),
    rank: sorted.findIndex((p) => score(p) === score(player)) + 1,
  }))
}
export function nextPlayer(players: Player[], current: number) {
  for (let i = 1; i <= players.length; i++) {
    const index = (current + i) % players.length
    if (players[index].finishOrder === null) return index
  }
  return null
}
