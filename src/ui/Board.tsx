import { useEffect, useRef, useState } from 'react'
import { useSourceKey } from '../app/browser'
import { playCue } from '../app/sound'
import { active, tile, type GameState } from '../game/events'
import { bonus, rankings, roll } from '../game/rules'
import { Roulette } from './Roulette'
import { grouped, spinMs, stepMs, travelDelay } from '../scene/layout'
import type { ScreenProps } from '../app/App'
import { Scene, type CameraControls } from './Scene'
import { EventPanel, yen } from './EventPanel'
import { Icon, Modal, Token, Art } from './controls'
import { Puzzle } from './Puzzle'

function Roster({ game }: { game: GameState }) {
  return (
    <section className="roster panel" aria-label="プレイヤー情報">
      <div className="status-line labels">
        <span>位置</span>
        <span>
          <Art name="cash" />
          所持金
        </span>
        <span>
          <Art name="books" />
          学力
        </span>
        <span>
          <Art name="friends" />
          交流
        </span>
      </div>
      {game.players.map((p, i) => (
        <div key={p.id} className={`status-line${game.current === i ? ' current' : ''}`}>
          <span>
            <Token player={p} />
            {p.finishOrder ? '卒業' : p.position}
          </span>
          <span>{yen(p.cash)}</span>
          <span>{p.skill}</span>
          <span>{p.social}</span>
        </div>
      ))}
    </section>
  )
}

function Wheel({ game, send, reduced }: ScreenProps) {
  const p = active(game)
  const spinning = game.stage.kind === 'moving'
  const locked = useRef(false)
  const [landed, setLanded] = useState(false)
  const spinElapsed = useRef(0)
  const space = tile(game)
  const paused = game.pausedAt !== null
  useEffect(() => {
    if (!spinning) {
      spinElapsed.current = 0
      locked.current = false
      setLanded(false)
    }
  }, [spinning])
  useEffect(() => {
    if (!spinning || paused) return
    const start = performance.now()
    const timer = setTimeout(
      () => setLanded(true),
      reduced ? 0 : Math.max(0, spinMs - spinElapsed.current),
    )
    return () => {
      clearTimeout(timer)
      spinElapsed.current += performance.now() - start
    }
  }, [spinning, paused, reduced])
  function spin() {
    if (locked.current || spinning) return
    locked.current = true
    send({ type: 'roll', die: roll() })
  }
  return (
    <section className="panel turn" hidden={!spinning && game.stage.kind !== 'roll'}>
      <h2 className="sign">
        <Token player={p} />
        プレイヤー{p.id}の番
      </h2>
      <p>
        {space.year}年　{space.id}. {space.title}
      </p>
      <div className="roll-area">
        <Roulette value={spinning ? game.die : null} paused={paused} reduced={reduced} />
        <button type="button" disabled={spinning} className="primary" onClick={spin}>
          {spinning ? (landed ? `出目 ${game.die}` : '回転中…') : '振る'}
        </button>
      </div>
    </section>
  )
}

function MapList({ game }: { game: GameState }) {
  return (
    <div className="list">
      <small>◆ 必須停止</small>
      {grouped.map(({ spaces }, i) => (
        <section key={spaces[0].id}>
          <h3>{i + 1}年</h3>
          {spaces.map((s) => (
            <div key={s.id} className={s.id === active(game).position ? 'here' : ''}>
              <b>{s.id}</b>
              {s.mandatory ? '◆ ' : ''}
              {s.title}
              <span>
                {game.players
                  .filter((p) => p.position === s.id)
                  .map((p) => (
                    <Token key={p.id} player={p} />
                  ))}
              </span>
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}

export function Board(props: ScreenProps) {
  const { game, send, reduced } = props
  const { stage, turn, pausedAt } = game
  const [overview, setOverview] = useState(false)
  const controls = useRef<CameraControls | null>(null)
  const [manual, setManual] = useState(false)
  const [map, setMap] = useState(false)
  const showMap = (open: boolean) => {
    if (game.sound) void playCue(open ? 'open' : 'close')
    setMap(open)
  }
  const panel = useRef<HTMLDivElement>(null)
  const [entering, setEntering] = useState(!reduced)
  useEffect(() => {
    if (!entering) return
    const timer = setTimeout(() => setEntering(false), 1520)
    return () => clearTimeout(timer)
  }, [entering])
  const lastTurn = useRef(turn)
  useEffect(() => {
    if (lastTurn.current !== turn) setOverview(false)
    lastTurn.current = turn
  }, [turn])
  const space = tile(game)
  const rolling = stage.kind === 'roll' || stage.kind === 'moving'
  const puzzle = stage.kind === 'puzzle'
  const exam = stage.kind === 'exam' || (stage.kind === 'review' && !!stage.answer)
  const code = rolling
    ? 'roll'
    : space.id === 12
      ? 'puzzle'
      : space.options[0].result.kind === 'exam'
        ? 'exam'
        : 'event'
  const links: Partial<Record<'roll' | 'puzzle' | 'event' | 'exam', string>> = import.meta.env
    .SOURCE_LINKS
  const url = links[code]
  useSourceKey(!puzzle && pausedAt === null ? url : undefined)
  const steps = stage.kind === 'moving' ? stage.to - active(game).position : 0
  const elapsed = useRef(0)
  useEffect(() => {
    if (!steps) {
      elapsed.current = 0
      return
    }
    if (pausedAt !== null) return
    const start = performance.now()
    setOverview(false)
    const timeout = setTimeout(
      () => send({ type: 'arrive', turn }),
      reduced ? 0 : Math.max(0, travelDelay + stepMs * steps + 35 - elapsed.current),
    )
    return () => {
      clearTimeout(timeout)
      elapsed.current += performance.now() - start
    }
  }, [steps, turn, reduced, pausedAt, send])
  useEffect(() => {
    if (stage.kind === 'moving') return
    panel.current?.focus({ preventScroll: true })
    panel.current?.scrollTo(0, 0)
    if (scrollY > 0) window.scrollTo(0, 0)
  }, [stage.kind])
  return (
    <main
      className={`game${overview ? ' viewing' : ''}${puzzle || exam ? ' in-puzzle' : ''}${exam ? ' is-exam' : ''}${rolling ? ' is-roll' : ' is-event'}`}
    >
      <div className="playfield">
        <Scene
          state={game}
          overview={overview}
          suspended={map}
          reduced={reduced}
          controls={controls}
          onManual={setManual}
        />
        {entering && !reduced && !overview && stage.kind === 'roll' && (
          <div className="entry" aria-hidden="true">
            <div className="sign">入学式</div>
            <div className="order">
              {game.players.map((player) => (
                <div key={player.id}>
                  <Token player={player} />
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="map-tools">
          <button
            className="tool"
            type="button"
            aria-pressed={overview}
            title="左ドラッグで移動、右ドラッグで回転、ホイールでズーム"
            disabled={stage.kind === 'moving'}
            onClick={() => {
              if (game.sound) void playCue(overview ? 'close' : 'open')
              setOverview(!overview)
            }}
          >
            <Icon name={overview ? 'pin' : 'map'} />
            {overview ? '現在地' : '全体図'}
          </button>
          <button
            className="tool"
            type="button"
            disabled={stage.kind === 'moving'}
            onClick={() => showMap(true)}
          >
            <Icon name="list" />
            マス一覧
          </button>
        </div>
        <div className="zoom-tools">
          {manual && !overview && (
            <button
              type="button"
              className="tool"
              aria-label="現在地に戻す"
              title="現在地に戻す"
              onClick={() => controls.current?.follow()}
            >
              <Icon name="pin" />
            </button>
          )}
          {[-1, 1].map((sign) => (
            <button
              type="button"
              key={sign}
              className="tool"
              aria-label={sign > 0 ? '拡大' : '縮小'}
              disabled={stage.kind === 'moving'}
              onClick={() => controls.current?.zoom(sign * 0.27)}
            >
              {sign > 0 ? '+' : '−'}
            </button>
          ))}
        </div>
        <div key={space.id} className="year-bar">
          {overview ? (
            <>
              <strong>全46マス</strong>
              <span className="mouse-guide">左で移動・右で回転</span>
              <span className="touch-guide">スワイプで回転</span>
            </>
          ) : (
            <>
              <strong>{space.year}年</strong>
              <span>{space.id} / 46</span>
              {space.title}
            </>
          )}
        </div>
        <div className="fallback">
          <MapList game={game} />
        </div>
      </div>
      <div className="side" tabIndex={-1} ref={panel}>
        <Wheel {...props} />
        {rolling ? null : puzzle ? (
          <Puzzle game={game} send={send} stage={stage} reduced={reduced} />
        ) : (
          <EventPanel key={stage.kind} game={game} send={send} />
        )}
        {!puzzle && stage.kind !== 'exam' && <Roster game={game} />}
      </div>
      {map && (
        <Modal name="マス一覧" onClose={() => showMap(false)}>
          <MapList game={game} />
        </Modal>
      )}
    </main>
  )
}

export function Results({ game, onRestart }: { game: GameState; onRestart: () => void }) {
  return (
    <main className="results panel">
      <h1 className="sign">卒業おめでとう！</h1>
      <Art name="trophy" />
      <p>所持金 ÷ 1,000 ＋ 学力 ＋ 交流</p>
      <ol>
        {rankings(game.players).map(({ player: p, rank, score }) => (
          <li key={p.id} className={rank === 1 ? 'winner' : undefined}>
            <div className="row">
              <b>{rank}位</b>
              <Token player={p} />
              プレイヤー{p.id}
              <strong>{score}点</strong>
            </div>
            <p>
              {p.finishOrder}着　着順報酬 +{yen(bonus(p.finishOrder ?? 0))}（加算済み）
            </p>
            <small>
              所持金 {yen(p.cash)}　学力 {p.skill}　交流 {p.social}
            </small>
            <small>
              {p.course}コース　{p.track}
            </small>
          </li>
        ))}
      </ol>
      <button type="button" className="primary wide" onClick={onRestart}>
        <Icon name="restart" />
        もう一度遊ぶ
      </button>
    </main>
  )
}
