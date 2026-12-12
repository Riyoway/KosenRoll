import { useEffect, useState } from 'react'
import { LightProgram } from './LightProgram'
import { evaluate, limit, obstacle, instructionMs, type Command } from '../game/minigame'
import type { ScreenProps } from '../app/App'
import type { Stage } from '../game/events'
import { Icon, Art } from './controls'

export function Puzzle({
  send,
  game,
  stage,
  reduced,
}: Pick<ScreenProps, 'send' | 'game' | 'reduced'> & { stage: Extract<Stage, { kind: 'puzzle' }> }) {
  const { deadline, commands, lesson, repeat } = stage
  const maze = lesson.kind === 'maze'
  const until = stage.attempt?.until ?? 0
  const length = commands.length * (maze ? 1 : repeat)
  const paused = game.pausedAt
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!deadline || paused !== null) return
    function tick() {
      const t = Date.now()
      setNow(t)
      if ((deadline && t >= deadline) || (until && t >= until && stage.attempt?.error === null))
        send({ type: 'timeout', now: t })
    }
    tick()
    const timer = setInterval(tick, until ? 48 : 125)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [deadline, paused, send, until, stage.attempt?.error])
  const seconds = deadline
    ? Math.max(0, Math.min(30, Math.ceil((deadline - (paused ?? now)) / 1000)))
    : 30
  const running = until > (paused ?? now)
  const count = running
    ? Math.max(1, length - Math.ceil((until - (paused ?? now)) / instructionMs) + 1)
    : stage.attempt
      ? length
      : 0
  const attempt = maze ? evaluate(commands.slice(0, count), lesson) : evaluate([])
  const goal = maze ? lesson.goal : []
  const canEdit = !!deadline && !running
  const append = (command: Command) => send({ type: 'append', command, now: Date.now() })
  return (
    <section className="panel puzzle">
      <div className="row">
        <h2>
          <Art name="coding" />
          {maze ? '迷路実習' : 'LED実習'}
        </h2>
        <strong className={seconds <= 5 ? 'clock urgent' : 'clock'}>
          <Icon name="clock" />
          {seconds}秒
        </strong>
      </div>
      {maze ? (
        <>
          <p>岩を避け、命令をすべて実行したときに星の上にいれば成功です。</p>
          <fieldset className="grid" aria-label="4行4列の盤面">
            {Array.from({ length: 16 }, (_, i) => {
              const x = i % 4,
                y = Math.floor(i / 4),
                here = attempt.x === x && attempt.y === y
              return (
                <div
                  key={`${x}-${y}`}
                  className={attempt.path.some(([a, b]) => a === x && b === y) ? 'visited' : ''}
                >
                  {here ? (
                    <span
                      role="img"
                      className="robot"
                      aria-label={`現在地 ${x + 1}列目 ${y + 1}行目 ${['右', '下', '左', '上'][attempt.dir]}向き`}
                    >
                      {['→', '↓', '←', '↑'][attempt.dir]}
                    </span>
                  ) : obstacle(x, y, lesson) ? (
                    <span role="img" className="rock" aria-label={`岩 ${x + 1}列目 ${y + 1}行目`} />
                  ) : x === goal[0] && y === goal[1] ? (
                    <span role="img" className="star" aria-label={`ゴール ${x + 1}列目 ${y + 1}行目`}>
                      ★
                    </span>
                  ) : null}
                </div>
              )
            })}
          </fieldset>
        </>
      ) : (
        <LightProgram stage={stage} lesson={lesson} send={send} running={running} count={count} />
      )}
      {!deadline ? (
        <>
          <p>
            {maze
              ? '「前へ進む」で1マス進み、「右を向く」で右に90度回転します。命令は8個まで。'
              : '色のブロックを2〜3個並べ、繰り返す回数を選びます。上から順番に1つずつ光ります。'}
            30秒以内なら何度でも挑戦できます。
          </p>
          <small>学力 +2　成功でさらに 2,000円</small>
          <button
            className="primary wide"
            type="button"
            onClick={() => send({ type: 'startPuzzle', now: Date.now() })}
          >
            実習を始める
          </button>
        </>
      ) : (
        <>
          {maze && (
            <fieldset className="slots" aria-label="命令列">
              {Array.from({ length: limit }, (_, i) => (
                <span
                  key={String(i + 1)}
                  role="img"
                  data-filled={!!commands[i]}
                  data-active={running && i === count - 1}
                  aria-label={commands[i] ?? `空き ${i + 1}`}
                >
                  {commands[i] ? (commands[i] === '前へ進む' ? '↑' : '↷') : i + 1}
                </span>
              ))}
            </fieldset>
          )}
          <fieldset disabled={!canEdit} className="command-buttons">
            {maze && (
              <>
                <button
                  type="button"
                  disabled={commands.length === limit}
                  onClick={() => append('前へ進む')}
                >
                  ↑ 前へ進む
                </button>
                <button
                  type="button"
                  disabled={commands.length === limit}
                  onClick={() => append('右を向く')}
                >
                  ↷ 右を向く
                </button>
              </>
            )}
            <button
              type="button"
              disabled={!commands.length}
              onClick={() => send({ type: 'erase', now: Date.now() })}
            >
              末尾を削除
            </button>
            <button
              type="button"
              disabled={!commands.length}
              onClick={() => send({ type: 'clear', now: Date.now() })}
            >
              全消去
            </button>
          </fieldset>
          <p role="status" className="feedback">
            {running
              ? '実行中…'
              : (stage.attempt?.error ??
                (maze
                  ? '命令は左上の開始地点から実行します。'
                  : 'ブロックをドラッグで移動、タップで削除。'))}
          </p>
          <button
            type="button"
            className="primary wide"
            disabled={!commands.length || running}
            onClick={() => send({ type: 'run', now: Date.now(), animate: !reduced })}
          >
            実行
          </button>
        </>
      )}
    </section>
  )
}
