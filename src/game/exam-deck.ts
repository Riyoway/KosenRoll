import { exams, type ExamTopic, type Question } from '../content/exams'

type ExamCard = Question & { bankIndex: number }
export type ExamDeck = Record<ExamTopic, readonly ExamCard[]>

function shuffle<T>(items: readonly T[], random: () => number) {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const item = copy[i]
    copy[i] = copy[j]
    copy[j] = item
  }
  return copy
}

export function dealExams(count: number, previous?: ExamDeck, random = Math.random): ExamDeck {
  const deck: Partial<ExamDeck> = {}
  for (const topic of Object.keys(exams) as ExamTopic[]) {
    const candidates = exams[topic].questions
      .map((question, bankIndex) => ({ ...question, bankIndex }))
      .filter(({ bankIndex }) => !previous?.[topic].some((card) => card.bankIndex === bankIndex))
    deck[topic] = shuffle(candidates, random)
      .slice(0, count)
      .map((card): ExamCard => {
        const [first, second, third] = shuffle(card.choices, random)
        return { ...card, choices: [first, second, third] }
      })
  }
  return deck as ExamDeck
}
