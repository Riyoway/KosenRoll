import { useReducer, type Dispatch } from 'react'
import { initial, reducer, type Action } from '../game/reducer'
import type { GameState } from '../game/events'
import { Brand, Icon, Modal } from '../ui/controls'
import { HomeSigns } from '../ui/HomeSigns'
import { Welcome } from '../ui/Welcome'
import { Board, Results } from '../ui/Board'
import { useReduced, usePreventCopy } from './browser'
import { playCue, useGameSounds } from './sound'

export type ScreenProps = { game: GameState; send: Dispatch<Action>; reduced: boolean }

export function App() {
  const [game, send] = useReducer(reducer, 2, initial)
  useGameSounds(game)
  usePreventCopy()
  const reduced = useReduced()
  const home = game.stage.kind === 'setup' || game.stage.kind === 'rules'
  const over = game.stage.kind === 'results'
  const toggleSound = () => {
    if (!game.sound) void playCue('button')
    send({ type: 'sound' })
  }
  function press(target: EventTarget) {
    if (!game.sound || !(target instanceof Element)) return
    const button = target.closest('button:enabled, input[type="radio"]')
    if (button && !button.matches('[data-sound]') && !button.closest('.command-buttons'))
      void playCue('add', 'press')
  }
  const resume = () => send({ type: 'resume', now: Date.now() })
  const pause = () => send({ type: 'pause', now: Date.now() })
  return (
    <div
      className={`app${home ? ' home' : ''}${game.pausedAt !== null ? ' paused' : ''}`}
      onPointerDownCapture={(e) => {
        if (e.isPrimary && e.button === 0) press(e.target)
      }}
      onKeyDownCapture={(e) => {
        if (e.key !== ' ' && e.key !== 'Enter') return
        if (e.repeat && e.target instanceof HTMLButtonElement) e.preventDefault()
        else if (!e.repeat) press(e.target)
      }}
    >
      <div className="sky" aria-hidden="true">
        <div className="cloud far" />
        <div className="cloud left" />
        <div className="cloud right" />
        <div className="cloud high" />
      </div>
      <header>
        <Brand />
        <nav aria-label="ゲーム操作">
          <button
            type="button"
            className="tool"
            data-sound
            aria-pressed={game.sound}
            onClick={toggleSound}
          >
            <Icon name={game.sound ? 'sound' : 'mute'} />
            効果音 {game.sound ? 'ON' : 'OFF'}
          </button>
          {!home && !over && (
            <button type="button" className="tool" onClick={pause}>
              <Icon name="pause" />
              中断
            </button>
          )}
        </nav>
      </header>
      {home ? (
        <Welcome game={game} send={send} reduced={reduced} />
      ) : over ? (
        <Results game={game} onRestart={pause} />
      ) : (
        <Board game={game} send={send} reduced={reduced} />
      )}
      {game.stage.kind === 'setup' && <HomeSigns sound={game.sound} />}
      {game.pausedAt !== null && (
        <Modal name={over ? 'もう一度遊びますか？' : 'ゲームを終了しますか？'} onClose={resume}>
          <p>{over ? '人数設定に戻ります。' : 'ここまでの進行は保存されません。'}</p>
          <div className="actions">
            <button type="button" onClick={resume}>
              {over ? '戻る' : '続ける'}
            </button>
            <button
              type="button"
              className={over ? 'primary' : 'danger'}
              onClick={() => send({ type: 'quit' })}
            >
              {over ? '再開始' : '終了する'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
