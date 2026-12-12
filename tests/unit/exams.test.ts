import { describe, expect, it } from 'vitest'
import { active, arrive } from '../../src/game/events'
import { spaces } from '../../src/content/spaces'
import { initial, reducer } from '../../src/game/reducer'
import { dealExams } from '../../src/game/exam-deck'
import { exams, type ExamTopic } from '../../src/content/exams'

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
    it('keeps the dealt question when paused and remembers the deck on replay', () => {
      const deck = dealExams(4)
      const start = reducer(
        { ...initial(4), stage: { kind: 'rules' } },
        { type: 'begin', examDeck: deck },
      )
      const exam = arrive(start, id)
      if (exam.stage.kind !== 'exam') throw Error('Missing exam')
      expect(exam.stage.question).toBe(deck[exam.stage.topic][0])
      const paused = reducer(exam, { type: 'pause', now: 1 })
      expect(reducer(paused, { type: 'answer', index: 0 })).toBe(paused)
      expect(reducer(paused, { type: 'resume', now: 2 }).stage).toBe(exam.stage)
      expect(reducer(paused, { type: 'quit' }).examDeck).toBe(deck)
    })
  })

it('shuffles prompts and choices, and excludes the previous multiplayer deal', () => {
  const first = dealExams(4, undefined, () => 0.999)
  const changed = dealExams(4, undefined, () => 0)
  const replay = dealExams(4, first, () => 0)
  for (const topic of Object.keys(exams) as ExamTopic[]) {
    expect(exams[topic].questions).toHaveLength(8)
    expect(first[topic][0].bankIndex).not.toBe(changed[topic][0].bankIndex)
    expect(new Set([...first[topic], ...replay[topic]].map((card) => card.bankIndex)).size).toBe(8)
    for (const card of changed[topic]) {
      const original = exams[topic].questions[card.bankIndex]
      expect(card.choices).not.toEqual(original.choices)
      expect(new Set(card.choices)).toEqual(new Set(original.choices))
      expect(card.answer).toBe(original.answer)
    }
  }
})
