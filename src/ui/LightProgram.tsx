import { useRef, type PointerEvent } from 'react'
import type { ScreenProps } from '../app/App'
import type { Stage } from '../game/events'
import { lamps, runLights, type Lights, type Lamp, type Command } from '../game/minigame'

type Props = Pick<ScreenProps, 'send'> & {
  stage: Extract<Stage, { kind: 'puzzle' }>
  lesson: Lights
  running: boolean
  count: number
}

function Bulbs({ label, values }: { label: string; values: readonly Command[] }) {
  return (
    <div className="bulbs">
      <strong>{label}</strong>
      {Array.from({ length: 6 }, (_, i) => (
        <span key={String(i + 1)} data-lamp={values[i]}>
          {values[i] ?? '·'}
        </span>
      ))}
    </div>
  )
}

export function LightProgram({ stage, lesson, send, running, count }: Props) {
  const { commands, repeat, deadline } = stage
  const program = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; active: boolean } | null>(null)
  function add(color: Lamp) {
    send({ type: 'append', command: color, now: Date.now() })
  }
  // Tap to add/remove, or move the actual block and drop it into the loop.
  // Pointer capture keeps drag and drop available to touch as well as mouse.
  function blockEvents(color: Lamp, index?: number) {
    return {
      onPointerDown(e: PointerEvent<HTMLButtonElement>) {
        if (!e.isPrimary || e.button !== 0) return
        drag.current = { x: e.clientX, y: e.clientY, active: false }
        e.currentTarget.setPointerCapture(e.pointerId)
      },
      onPointerMove(e: PointerEvent<HTMLButtonElement>) {
        const d = drag.current
        if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return
        const x = e.clientX - d.x,
          y = e.clientY - d.y
        if (!d.active && Math.hypot(x, y) < 6) return
        d.active = true
        e.currentTarget.style.translate = `${x}px ${y}px`
        e.currentTarget.classList.add('dragging')
      },
      onLostPointerCapture(e: PointerEvent<HTMLButtonElement>) {
        e.currentTarget.style.translate = ''
        e.currentTarget.classList.remove('dragging')
      },
      onPointerUp(e: PointerEvent<HTMLButtonElement>) {
        if (!drag.current?.active || !program.current) return
        const box = program.current.getBoundingClientRect()
        const { clientX: x, clientY: y } = e
        if (x < box.left || x > box.right || y < box.top || y > box.bottom) return
        if (index === undefined) add(color)
        else {
          const slot = Math.min(commands.length - 1, Math.floor(((y - box.top) * 3) / box.height))
          if (index !== slot) send({ type: 'reorder', from: index, to: slot, now: Date.now() })
        }
      },
      onClick(e: React.MouseEvent<HTMLButtonElement>) {
        if (e.detail > 0 && drag.current?.active) return
        if (index === undefined) add(color)
        else send({ type: 'remove', index, now: Date.now() })
      },
    }
  }
  return (
    <>
      <p>名張祭のライトを、お手本と同じ順番に点灯させよう。</p>
      <div className="lamps">
        <Bulbs label="お手本" values={lesson.pattern} />
        <Bulbs label="実行" values={runLights(commands, repeat).slice(0, count)} />
      </div>
      {deadline !== null && (
        <fieldset className="blocks" disabled={running} aria-label="点灯プログラム">
          <div className="palette">
            <strong>ブロック</strong>
            {lamps.map((color) => (
              <button
                type="button"
                key={color}
                data-lamp={color}
                disabled={commands.length === 3}
                {...blockEvents(color)}
              >
                {color}を点灯
              </button>
            ))}
          </div>
          <div className="loop">
            <div className="repeats">
              {([2, 3] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={n === repeat}
                  onClick={() => send({ type: 'repeat', value: n, now: Date.now() })}
                >
                  {n}回
                </button>
              ))}
              くり返す
            </div>
            <div className="program" ref={program}>
              {[0, 1, 2].map((i) =>
                commands[i] ? (
                  <button
                    key={String(i + 1)}
                    type="button"
                    aria-label={`${i + 1}番目の${commands[i]}を削除`}
                    data-active={running && (count - 1) % commands.length === i}
                    data-lamp={commands[i]}
                    {...blockEvents(commands[i] as Lamp, i)}
                  >
                    {commands[i]}を点灯
                  </button>
                ) : (
                  <span key={String(i + 1)}>{i === commands.length ? '＋ ここに追加' : i + 1}</span>
                ),
              )}
            </div>
          </div>
        </fieldset>
      )}
    </>
  )
}
