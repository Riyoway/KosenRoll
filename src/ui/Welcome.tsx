import { dealLessons } from '../game/minigame'
import { dealExams } from '../game/exam-deck'
import { colors } from '../game/rules'
import { Icon, Token, Art, Face } from './controls'
import { Scene } from './Scene'
import type { ScreenProps } from '../app/App'
import { useRef, useEffect } from 'react'

function Title() {
  return (
    <h1 className="title">
      <span>近大高専</span>人生ゲーム
      <svg viewBox="0 0 80 80" className="spark" aria-hidden="true">
        <path
          fill="#ffb625"
          d="M37 0Q41 31 65 32Q41 38 37 65Q32 38 9 32Q33 27 37 0M65 42Q66 57 79 60Q66 62 65 77Q62 62 50 60Q62 57 65 42"
        />
      </svg>
    </h1>
  )
}
export function Welcome({ game, send, reduced }: ScreenProps) {
  const rules = game.stage.kind === 'rules'
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (rules) heading.current?.focus()
  }, [rules])
  return (
    <main className={`welcome${rules ? ' learning' : ''}`}>
      <div className="diorama">
        <Scene title state={game} reduced={reduced} />
      </div>
      {!rules ? (
        <section className="setup" key="setup">
          <Title />
          <fieldset>
            <legend>
              <Icon name="users" />
              プレイ人数
            </legend>
            <div className="counts">
              {[2, 3, 4].map((n) => (
                <label key={n}>
                  <input
                    type="radio"
                    name="players"
                    value={n}
                    checked={game.players.length === n}
                    onChange={() => send({ type: 'count', value: n })}
                  />
                  <span className="tick">
                    <Icon name="check" />
                  </span>
                  <span className="pawns" aria-hidden="true">
                    {colors.slice(0, n).map((color, i) => (
                      <Face key={color} id={i + 1} />
                    ))}
                  </span>
                  <span>
                    <b>{n}</b> 人
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <button type="button" className="primary start" onClick={() => send({ type: 'rules' })}>
            ゲームを始める <Icon name="next" />
          </button>
        </section>
      ) : (
        <section className="rules panel" key="rules">
          <h2 ref={heading} tabIndex={-1} className="sign">
            遊び方
          </h2>
          <div className="rule-body">
            <div className="order" aria-label="プレイ順" role="img">
              {game.players.map((p) => (
                <div key={p.id}>
                  <Token player={p} />
                </div>
              ))}
            </div>
            <p className="rule-intro">
              番号順に端末を渡して遊びます。
              <br />
              全員が10,000円を持って入学します。
            </p>
            <div className="lesson">
              <Art name="move" />
              <div>
                <h3>ルーレットで進む</h3>
                <p>
                  出た数だけ1〜6マス進み、黄色いマスでは必ず止まります。期末考査はプログラムを読んで3択問題を解きます。
                </p>
              </div>
            </div>
            <div className="lesson">
              <Art name="graduation" />
              <div>
                <h3>卒業したら得点を比べる</h3>
                <p>
                  1,000円につき1点。学力と交流を足した総合点で競い、同点は同順位です。卒業が1着なら1,000円、2着なら500円が加わります。
                </p>
              </div>
            </div>
            <small>金額や得点はゲーム内の設定です。再読み込みで進行は失われます。</small>
          </div>
          <div className="actions">
            <button type="button" onClick={() => send({ type: 'back' })}>
              <Icon name="back" />
              戻る
            </button>
            <button
              type="button"
              className="primary"
              onClick={() =>
                send({
                  type: 'begin',
                  lessons: dealLessons(),
                  examDeck: dealExams(game.players.length, game.examDeck),
                })
              }
            >
              入学する <Icon name="next" />
            </button>
          </div>
        </section>
      )}
    </main>
  )
}
