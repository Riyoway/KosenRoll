import { it, expect } from 'vitest'
import { arrive, active } from '../../src/game/events'
import { checkProgram, dealLessons, mazes, type Command, type Lesson } from '../../src/game/minigame'
import { initial, reducer, type Action } from '../../src/game/reducer'

it('T11: a balanced draw, four unique programs and both possible orders', () => {
  const patterns = new Set<string>()
  for (let i = 0; i < 120; i++) {
    const draw = dealLessons(() => i / 120)
    expect(draw[0].kind).toBe(i < 60 ? 'maze' : 'lights')
    expect(draw[0].kind).not.toBe(draw[1].kind)
    expect(draw[2].kind).not.toBe(draw[3].kind)
    expect(new Set(draw.map((lesson) => JSON.stringify(lesson))).size).toBe(4)
    for (const lesson of draw) {
      if (lesson.kind !== 'lights') continue
      patterns.add(lesson.pattern.join(''))
      const period = lesson.pattern[0] === lesson.pattern[2] ? 2 : 3
      const code = lesson.pattern.slice(0, period)
      expect(checkProgram(lesson, code, 6 / period)).toBeNull()
      expect(checkProgram(lesson, code, period)).toBeTruthy()
      expect(checkProgram(lesson, [...code].reverse(), 6 / period)).toBeTruthy()
    }
  }
  expect(patterns.size).toBe(12)
})
it('every maze has its own solution of five or six commands', () => {
  const solutions = new Set()
  for (const level of mazes) {
    const [x, y] = level.goal
    const program: Command[] = [...Array(x).fill('前へ進む'), '右を向く', ...Array(y).fill('前へ進む')]
    expect([5, 6]).toContain(program.length)
    expect(checkProgram(level, program, 2)).toBeNull()
    solutions.add(program.join(''))
  }
  expect(solutions.size).toBe(5)
})

const led: Lesson = { kind: 'lights', pattern: ['赤', '青', '赤', '青', '赤', '青'] }
function enter() {
  const game = { ...initial(4), current: 3, lessons: [led, mazes[2], mazes[1], led] }
  const first = arrive(game, 12)
  const second = arrive({ ...first, current: 0 }, 12)
  expect(second.stage).toMatchObject({ kind: 'puzzle', lesson: mazes[2] })
  return reducer(first, { type: 'startPuzzle', now: 0 })
}
const blue: Action = { type: 'append', command: '青', now: 100 }
const red: Action = { type: 'append', command: '赤', now: 100 }
it('score a correct last-moment submission once, even if playback crosses the deadline', () => {
  const sequence: Action[] = [
    blue,
    red,
    { type: 'reorder', from: 0, to: 1, now: 200 },
    { type: 'repeat', value: 3, now: 300 },
    { type: 'run', now: 29999, animate: true },
  ]
  const game = sequence.reduce(reducer, enter())
  expect(game.stage).toMatchObject({ kind: 'puzzle', attempt: { error: null } })
  expect(reducer(game, { type: 'run', now: 30001 })).toBe(game)
  const result = reducer(game, { type: 'timeout', now: 32000 })
  expect(active(result)).toMatchObject({ skill: 2, cash: 12000 })
  expect(reducer(result, { type: 'timeout', now: 33000 })).toBe(result)
})
it('rejects mismatched commands, edits an LED program, and only times out after unpausing', () => {
  const game = enter()
  expect(reducer(game, { type: 'append', command: '前へ進む', now: 20 })).toBe(game)
  const actions: Action[] = [
    red,
    blue,
    red,
    blue,
    { type: 'remove', index: 1, now: 200 },
    { type: 'run', now: 350 },
    { type: 'pause', now: 500 },
    { type: 'resume', now: 50500 },
  ]
  const edited = actions.reduce(reducer, game)
  expect(edited.stage).toMatchObject({ kind: 'puzzle', commands: ['赤', '赤'], deadline: 80000 })
  expect(reducer(edited, { type: 'timeout', now: 79999 })).toBe(edited)
  expect(active(reducer(edited, { type: 'timeout', now: 80000 }))).toMatchObject({
    skill: 2,
    cash: 10000,
  })
})
