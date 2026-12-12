import { useState } from 'react'
import { exams } from '../content/exams'
import type { Stage } from '../game/events'
import type { ScreenProps } from '../app/App'

type ExamStage = Extract<Stage, { kind: 'exam' }>

function Line({ text, choice }: { text: string; choice?: string }) {
  const [head, tail] = text.split('□')
  if (tail === undefined) return <>{head}</>
  return (
    <>
      {head}
      <mark>{choice ?? '？'}</mark>
      {tail}
    </>
  )
}

export function Exam({ stage, send }: { stage: ExamStage; send: ScreenProps['send'] }) {
  const [picked, setPicked] = useState<number>()
  const { question } = stage
  const { style, topic } = exams[stage.topic]
  const choice = picked === undefined ? undefined : question.choices[picked]
  return (
    <div className="exam">
      <div className="exam-topic">
        {style === 'blocks' ? 'ブロック' : 'Python'}　{topic}
      </div>
      <p id="exam-prompt">{question.prompt}</p>
      {style === 'blocks' ? (
        <div className="exam-program">
          {question.program.map((text, index) => {
            const control =
              text.startsWith('もし') || text.includes('くり返す') || text === 'そうでなければ'
            return (
              <div
                key={String(index + 1)}
                className={control ? 'control' : text.startsWith('  ') ? 'inside' : 'instruction'}
              >
                <Line text={text.trim()} choice={choice} />
              </div>
            )
          })}
        </div>
      ) : (
        <pre className="exam-code">
          <code>
            <Line text={question.program.join('\n')} choice={choice} />
          </code>
        </pre>
      )}
      <fieldset aria-labelledby="exam-prompt" className="answers">
        {question.choices.map((value, i) => (
          <label key={value}>
            <input
              type="radio"
              name="exam-answer"
              checked={picked === i}
              onChange={() => setPicked(i)}
            />
            <span>{value}</span>
          </label>
        ))}
      </fieldset>
      <button
        type="button"
        className="primary wide"
        disabled={picked === undefined}
        onClick={() => {
          if (picked !== undefined) send({ type: 'answer', index: picked })
        }}
      >
        解答する
      </button>
      <small>正解で学力 +3　補習で学力 +1</small>
    </div>
  )
}
