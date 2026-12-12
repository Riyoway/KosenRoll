import { expect, it } from 'vitest'
import { cueFor } from '../../src/app/sound'
import { arrive, type GameState } from '../../src/game/events'
import { initial, reducer, type Action } from '../../src/game/reducer'

function landing(id: number) {
  return arrive({ ...initial(), sound: true }, id)
}
function soundFor(game: GameState, action: Action) {
  return cueFor(game, reducer(game, action))
}
it('T15: only an accepted turn makes the wheel sound', () => {
  const game: GameState = { ...initial(), sound: true, stage: { kind: 'roll' } }
  const roll: Action = { type: 'roll', die: 5 }
  expect(soundFor(game, roll)).toBe('spin')
  expect(soundFor(reducer(game, roll), roll)).toBeUndefined()
  expect(soundFor({ ...game, sound: false }, roll)).toBeUndefined()
})
it('T15: distinguish payments, income and check outcomes', () => {
  expect(soundFor(landing(5), { type: 'choose', index: 0 })).toBe('purchase')
  expect(soundFor(landing(34), { type: 'choose', index: 0 })).toBe('currency')
  expect(soundFor(landing(40), { type: 'draw', die: 4 })).toBe('cancel')
  expect(soundFor(landing(40), { type: 'draw', die: 5 })).toBe('confirm')
})
it('T15: puzzle editing, retry, successful solution and timeout', () => {
  const start = reducer(landing(12), { type: 'startPuzzle', now: 0 })
  const forward: Action = { type: 'append', command: '前へ進む', now: 100 }
  const turn: Action = { type: 'append', command: '右を向く', now: 300 }
  const first = reducer(start, forward)
  expect(cueFor(start, first)).toBe('add')
  expect(soundFor(first, { type: 'erase', now: 200 })).toBe('remove')
  expect(soundFor(first, { type: 'run', now: 200 })).toBe('cancel')
  const solved = [forward, turn, forward, forward].reduce(reducer, first)
  expect(soundFor(solved, { type: 'run', now: 500 })).toBe('success')
  expect(soundFor(solved, { type: 'timeout', now: 30000 })).toBe('failure')
})
it('enables sound on the first visit and respects a muted restart', () => {
  const start = initial()
  expect(start.sound).toBe(true)
  const muted = reducer({ ...start, stage: { kind: 'roll' } }, { type: 'sound' })
  const paused = reducer(muted, { type: 'pause', now: 2 })
  expect(reducer(paused, { type: 'quit' }).sound).toBe(false)
})
