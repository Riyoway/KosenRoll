import { describe, expect, it } from 'vitest'
import { spaces } from '../../src/content/spaces'
import { facts } from '../../src/content/school'
import { active, arrive, others, type GameState } from '../../src/game/events'
import { initial, reducer, type Action } from '../../src/game/reducer'
import { destination, modifier, passes, playersFor, rankings, roll, score } from '../../src/game/rules'
import { courses, tracks, type Player } from '../../src/game/types'
import { evaluate, type Command } from '../../src/game/minigame'

function land(id: number, override: Partial<Player> = {}, solo = false) {
  const g = initial()
  Object.assign(g.players[0], override)
  if (solo) Object.assign(g.players[1], { finishOrder: 1, position: 46 })
  return arrive(g, id)
}
function play(g: GameState, ...actions: Action[]) {
  return actions.reduce(reducer, g)
}
const choose = (index: number): Action => ({ type: 'choose', index })
const draw = (die: number): Action => ({ type: 'draw', die })
const target: Action = { type: 'target', id: 2 }
const next: Action = { type: 'next' }

it('T01–T05: starts once, clamps to the first stop and ignores stale inputs', () => {
  for (const n of [1, 2.3, 5]) expect(() => playersFor(n)).toThrow()
  for (const n of [2, 3, 4]) {
    const players = playersFor(n)
    expect(players).toHaveLength(n)
    for (const p of players)
      expect(p).toMatchObject({ position: 1, cash: 10000, skill: 0, social: 0, rerollToken: false })
  }
  expect([0, 0.18, 0.34, 0.55, 0.72, 0.99999].map((n) => roll(() => n))).toEqual([1, 2, 3, 4, 5, 6])
  expect(destination(2, 6)).toBe(3)
  for (let d = 1; d <= 6; d++) {
    expect(destination(3, d)).toBe(4)
    expect(destination(45, d)).toBe(46)
  }
  const g = play(
    initial(),
    { type: 'rules' },
    { type: 'begin' },
    { type: 'roll', die: 6 },
    { type: 'roll', die: 2 },
    { type: 'arrive', turn: 0 },
    choose(0),
    choose(0),
  )
  expect(active(g)).toMatchObject({ position: 3, social: 2 })
  expect(g.players[1].social).toBe(0)
  const h = play(g, next, next, { type: 'roll', die: 1 }, { type: 'arrive', turn: 0 })
  expect(h.current).toBe(1)
  expect(h.stage.kind).toBe('moving')
  expect(play(h, { type: 'pause', now: 1 }, { type: 'quit' }).players).toEqual(initial().players)
})

it('T17/T14: complete board, grades, stops, sources and isolated start', () => {
  expect(spaces.map((s) => s.id)).toEqual(Array.from({ length: 46 }, (_, i) => i + 1))
  expect(spaces.map((s) => s.year).join('')).toBe(
    `1111122222${'3'.repeat(12)}${'4'.repeat(12)}${'5'.repeat(12)}`,
  )
  expect(spaces.filter((s) => s.mandatory).map((s) => s.id)).toEqual([3, 4, 10, 12, 18, 34, 45, 46])
  expect(new Set(spaces.flatMap((s) => (s.topic ? [s.topic] : []))).size).toBe(4)
  for (const s of spaces)
    if (s.topic) expect(facts[s.topic].url).toMatch(/^https:\/\/www\.ktc\.ac\.jp\//)
  expect(land(1).players).toEqual(initial().players)
})

// Independent expectations: space, choice, roll, cash delta, skill delta, social delta.
const cases: number[][] = [
  [3, 0, 0, 0, 0, 2],
  [3, 1, 3, 0, 0, 1],
  [3, 1, 4, 0, 0, 3],
  [5, 0, 0, -1000, 0, 3],
  [5, 1, 0, 0, 2, 0],
  [6, 0, 0, 0, 0, 2],
  [7, 0, 0, 0, 2, 0],
  [8, 0, 0, 1000, 0, 2],
  [11, 0, 0, -2000, 3, 0],
  [11, 1, 0, 0, 1, 0],
  [13, 0, 0, 0, 1, -2],
  [14, 0, 0, 0, 2, 0],
  [15, 0, 0, 0, 1, 0],
  [15, 1, 5, -2000, 5, 0],
  [15, 1, 4, -2000, 2, 0],
  [16, 0, 0, 0, 2, 0],
  [17, 0, 0, -1000, 0, 2],
  [18, 1, 0, 0, 4, 0],
  [18, 2, 0, 0, 0, 4],
  [19, 0, 0, 0, 0, 2],
  [20, 0, 5, 2000, 3, 0],
  [20, 0, 4, 0, 1, 0],
  [21, 0, 0, -2000, 0, 4],
  [21, 1, 0, 0, 2, 0],
  [25, 0, 0, 0, 2, 0],
  [26, 0, 0, -1000, 0, 0],
  [27, 0, 0, 0, 3, 0],
  [27, 1, 0, 0, 2, 1],
  [27, 2, 0, -1000, 0, 4],
  [29, 0, 0, 0, 1, 1],
  [30, 0, 0, 0, 2, 0],
  [30, 1, 0, 0, 1, 1],
  [31, 0, 5, -2000, 5, 0],
  [31, 0, 4, -2000, 1, 0],
  [31, 1, 0, 0, 1, 0],
  [32, 0, 0, 0, 2, 0],
  [35, 0, 0, 0, 2, 0],
  [35, 1, 5, 0, 4, 0],
  [35, 1, 4, 0, 1, 0],
  [37, 0, 0, 3000, 0, 2],
  [38, 0, 0, 0, 2, 0],
  [38, 1, 0, -1000, 0, 3],
  [42, 0, 3, 0, -2, 0],
  [42, 0, 4, 0, 0, 0],
  [45, 0, 5, 0, 4, 0],
  [45, 0, 4, 0, 2, 0],
]
cases.push([40, 0, 5, 0, 3, 0], [40, 0, 4, 0, 1, 0])
it.each(cases)('T18: No.%i option %i die %i', (id, option, die, cash, skill, social) => {
  const g = play(land(id, { social: 3, skill: 2 }), choose(option), draw(die))
  expect(g.stage.kind).toBe('review')
  expect(active(g)).toMatchObject({ cash: 10000 + cash, skill: 2 + skill, social: 3 + social })
})
it('T06: money checks and zero floors', () => {
  for (const id of [17, 26])
    for (const cash of [0, 500, 1000]) expect(active(land(id, { cash })).cash).toBe(0)
  for (const [id, index, fee] of [
    [5, 0, 1000],
    [11, 0, 2000],
    [15, 1, 2000],
    [18, 0, 2000],
    [21, 0, 2000],
    [27, 2, 1000],
    [31, 0, 2000],
    [38, 1, 1000],
  ]) {
    const g = land(id, { cash: fee - 1 })
    expect(reducer(g, choose(index))).toBe(g)
    expect(reducer(land(id, { cash: fee }), choose(index)).stage.kind).not.toBe('choice')
  }
  expect(active(land(13)).social).toBe(0)
  expect(active(play(land(42, { rerollToken: true }), draw(1)))).toMatchObject({
    skill: 0,
    rerollToken: true,
  })
})
it('T07/T08: checks, one-use ticket, no repeated cost', () => {
  expect([3, 4, 7, 8].map(modifier)).toEqual([0, 1, 1, 2])
  expect(passes(8, 2)).toBe(false)
  expect(passes(8, 3)).toBe(true)
  courses.forEach((course, i) => {
    expect(active(play(land(10), choose(i)))).toMatchObject({ course, rerollToken: true })
  })
  tracks.forEach((track, i) => {
    expect(active(play(land(34), choose(i)))).toMatchObject({
      track,
      cash: [14000, 10000, 10000][i],
      skill: [0, 4, 2][i],
      social: [0, 0, 2][i],
    })
  })
  const g = play(land(15, { rerollToken: true }), choose(1), draw(2))
  expect(g.stage.kind).toBe('reroll')
  for (const die of [1, 6, null]) {
    const ticket: Action = { type: 'ticket', die }
    expect(active(play(g, ticket, ticket))).toMatchObject({
      cash: 8000,
      skill: die === 6 ? 5 : 2,
      rerollToken: die === null,
    })
  }
  expect(play(land(45, { rerollToken: true }), draw(6)).stage.kind).toBe('review')
})
it('T09: social bonuses use entry stats, proceeds do not include costs', () => {
  for (const social of [5, 6]) {
    for (const die of [1, 2, 3, 4, 5, 6]) {
      const g = play(land(18, { social }), choose(0), draw(die))
      expect(active(g)).toMatchObject({
        cash: 10000 + 4000 * Math.floor((die - 1) / 2),
        social: social === 6 ? 7 : 5,
      })
    }
    expect(active(play(land(18, { social }), choose(2))).social).toBe(social === 6 ? 11 : 9)
    expect(active(play(land(18, { social }), choose(1))).social).toBe(social === 6 ? 7 : 5)
    expect(active(land(29, { social }))).toMatchObject({
      skill: social === 6 ? 2 : 1,
      social: social + 1,
    })
  }
})
it.each([
  [2, 0, 1, 0, 1],
  [16, 1, 1, 1, 0],
  [23, 1, 1, 1, 0],
  [36, 1, 1, 0, 1],
  [41, 0, 2, 0, 2],
  [43, 2, 0, 1, 0],
])('T18: No.%i with or without a partner', (id, skill, social, s, t) => {
  for (const solo of [false, true]) {
    const start = play(land(id, {}, solo), choose(1))
    expect(others(start)).toHaveLength(solo ? 0 : 1)
    expect(play(start, { type: 'target', id: 1 })).toBe(start)
    const g = play(start, target, target)
    expect(active(g)).toMatchObject({ skill, social })
    expect(g.players[1]).toMatchObject({ skill: solo ? 0 : s, social: solo ? 0 : t })
  }
})
it('T10: duel, ties and single-player fallback', () => {
  for (const die of [2, 3, 4]) {
    const g = play(land(24, { rerollToken: true }), target, draw(3), draw(6), { type: 'opponent', die })
    expect(g.players.map((p) => p.social)).toEqual([5 - die, die - 1])
    expect(active(g).rerollToken).toBe(true)
    expect(active(play(land(24, {}, true), draw(die))).social).toBe(die > 3 ? 3 : 1)
  }
})
it('T12/T13: finish bonus and ties', () => {
  let g = initial(4)
  for (let i = 0; i < 4; i++) g = play(arrive(g, 46), next)
  expect(g.players.map((p) => p.cash)).toEqual([11000, 10500, 10000, 10000])
  expect(g.stage.kind).toBe('results')
  expect(rankings(g.players).map((row) => row.rank)).toEqual([1, 2, 3, 3])
  expect(score({ ...g.players[0], cash: 12500, skill: 15, social: 12 })).toBe(39.5)
  expect(rankings(initial(3).players).map((row) => row.rank)).toEqual([1, 1, 1])
  expect(play(land(46), next).current).toBe(1)
})

const f = '前へ進む',
  r = '右を向く'
const solution: Command[] = [f, f, r, f, f]
const append = (command: Command): Action => ({ type: 'append', command, now: 400 })
describe('T11: programming exercise', () => {
  it('evaluates final cell and rejects collisions', () => {
    expect(evaluate(solution).error).toBeNull()
    for (const c of [
      [r, f, f],
      [f, r, f],
      [r, r, f],
      [...solution, f],
    ])
      expect(evaluate(c as Command[]).error).toBeTruthy()
    expect(() => evaluate(Array(9).fill(r))).toThrow()
  })
  it('pauses only during confirmation and settles once', () => {
    const run: Action = { type: 'run', now: 600 }
    const g = play(
      land(12),
      { type: 'startPuzzle', now: 100 },
      append(f),
      run,
      { type: 'clear', now: 700 },
      ...solution.map(append),
    )
    const cleared = play(
      g,
      { type: 'pause', now: 900 },
      { type: 'timeout', now: 40000 },
      { type: 'resume', now: 40900 },
      { type: 'run', now: 70099 },
      run,
      { type: 'timeout', now: 80000 },
    )
    expect(active(cleared)).toMatchObject({ cash: 12000, skill: 2 })
    expect(cleared.players[1].skill).toBe(0)
    for (const type of ['run', 'timeout', 'pause'] as const)
      expect(active(play(g, { type, now: 30100 }, run))).toMatchObject({ cash: 10000, skill: 2 })
  })
})

it.each([2, 3, 4])('T19: %i players finish for every fixed die', (n) => {
  for (let die = 1; die <= 6; die++) {
    let g = play(initial(n), { type: 'rules' }, { type: 'begin' })
    for (let step = 0; step < 1500 && g.stage.kind !== 'results'; step++) {
      const before = g
      const actions: Record<typeof g.stage.kind, Action> = {
        setup: { type: 'rules' },
        rules: { type: 'begin' },
        roll: { type: 'roll', die },
        moving: { type: 'arrive', turn: g.turn },
        choice: choose(0),
        exam: { type: 'answer', index: 0 },
        draw: draw(die),
        duel: { type: 'opponent', die },
        target: { type: 'target', id: others(g)[0]?.id },
        reroll: { type: 'ticket', die },
        puzzle:
          g.stage.kind === 'puzzle' && g.stage.deadline
            ? { type: 'timeout', now: 31000 }
            : { type: 'startPuzzle', now: 1 },
        review: next,
      }
      g = reducer(g, actions[g.stage.kind])
      expect(g).not.toBe(before)
    }
    expect(g.stage.kind).toBe('results')
    for (const p of g.players)
      expect(p).toMatchObject({ position: 46, course: courses[0], track: tracks[0] })
  }
})
