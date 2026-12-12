import { describe, expect, it } from 'vitest'
import { active, arrive } from '../../src/game/events'
import { spaces } from '../../src/content/spaces'
import { initial, reducer } from '../../src/game/reducer'

const answers = [
  [4, ['7歩', '下', '115%', '黄']],
  [9, ['14歩', '5', '9', '正方形']],
  [22, ['青', '止まる', '25℃・オン', '煙なし・50℃']],
  [28, ['6', '12', '4', '2']],
  [33, ['9', '4', '8', '12']],
  [39, ['9', '12', '4', '5']],
  [44, ['5', '>=', '0', 'n - 1']],
] as const

it('only term finals use the question bank', () => {
  expect(spaces.filter((s) => s.options[0].result.kind === 'exam').map((s) => s.id)).toEqual(
    answers.map(([id]) => id),
  )
  expect(arrive(initial(), 40).stage.kind).toBe('draw')
  expect(arrive(initial(), 45).stage.kind).toBe('draw')
})
for (const [id, expected] of answers)
  describe(`No.${id} term final`, () => {
    it.each([0, 1, 2, 3])('player index %i gets an independently graded question', (current) => {
      const g = initial(4)
      g.players[current].rerollToken = true
      g.players[current].skill = current * 5
      const exam = arrive({ ...g, current }, id)
      if (exam.stage.kind !== 'exam') throw Error('Missing exam')
      const { question } = exam.stage
      expect(question.answer).toBe(expected[current])
      expect(question.program.length).toBeGreaterThan(1)
      expect(new Set(question.choices).size).toBe(3)
      expect(question.choices).toContain(expected[current])
      expect(question.explanation.length).toBeGreaterThan(10)
      expect(reducer(exam, { type: 'draw', die: 6 })).toBe(exam)
      expect(reducer(exam, { type: 'ticket', die: 6 })).toBe(exam)
      for (const index of [-1, 3, 0.5, NaN]) expect(reducer(exam, { type: 'answer', index })).toBe(exam)
      for (const [index, selected] of question.choices.entries()) {
        const ok = selected === expected[current]
        const result = reducer(exam, { type: 'answer', index })
        expect(result.stage).toMatchObject({
          kind: 'review',
          success: ok,
          dice: [],
          answer: { question, selected },
        })
        expect(active(result)).toEqual({ ...active(exam), skill: current * 5 + (ok ? 3 : 1) })
        expect(result.players[(current + 1) % 4]).toBe(exam.players[(current + 1) % 4])
        expect(reducer(result, { type: 'answer', index })).toBe(result)
      }
    })
    it('rotates four distinct exercises on replay and freezes the exercise while paused', () => {
      let g = initial()
      const seen = new Set<string>()
      for (let i = 0; i < 4; i++) {
        const exam = arrive(g, id)
        if (exam.stage.kind !== 'exam') throw Error('Missing exam')
        seen.add(exam.stage.question.program.join(' '))
        const paused = reducer(exam, { type: 'pause', now: 1 })
        expect(reducer(paused, { type: 'answer', index: 0 })).toBe(paused)
        expect(reducer(paused, { type: 'resume', now: 2 }).stage).toBe(exam.stage)
        g = reducer(paused, { type: 'quit' })
      }
      expect(seen.size).toBe(4)
    })
  })
