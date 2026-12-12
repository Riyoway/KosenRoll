import type { ScreenProps } from '../app/App'
import { active, others, tile, type GameState, type Stage } from '../game/events'
import { bonus, modifier, nextPlayer, roll } from '../game/rules'
import type { Effect, Option, Stats } from '../game/types'
import { Exam } from './Exam'
import { facts } from '../content/school'
import { Icon, Token, Art, type Item } from './controls'

export const yen = (amount: number) => `${amount.toLocaleString('ja-JP')}円`
function describe(effect: Effect): string {
  if (effect.course) return '振り直し券を1枚獲得'
  const prefix = (n: number) => (n > 0 ? '+' : '')
  return (
    [
      effect.cash ? prefix(effect.cash) + yen(effect.cash) : null,
      effect.skill ? `学力 ${prefix(effect.skill)}${effect.skill}` : null,
      effect.social ? `交流 ${prefix(effect.social)}${effect.social}` : null,
      effect.other ? `相手も${describe(effect.other)}` : null,
    ]
      .filter(Boolean)
      .join('　') || '変化なし'
  )
}
function optionText({ cost, result }: Option) {
  const fee = cost ? `${yen(cost)}　` : ''
  switch (result.kind) {
    case 'fixed':
      return fee + describe(result.effect)
    case 'skill':
      return `${fee}成功で${describe(result.pass)} ／ 失敗で${describe(result.fail)}`
    case 'chance':
      return fee + (cost ? '売上を抽選' : 'ルーレットで結果が決まります')
    default:
      return ''
  }
}
function Changes({ before, after }: { before: Stats; after: Stats }) {
  return (
    <dl className="diff">
      {(['cash', 'skill', 'social'] as const).map((key, i) => {
        const format = key === 'cash' ? yen : String
        const delta = after[key] - before[key]
        return (
          <div key={key}>
            <dt>{['所持金', '学力', '交流'][i]}</dt>
            <dd>
              {format(before[key])}
              <span>→</span>
              <strong className={delta > 0 ? 'positive' : delta < 0 ? 'negative' : ''}>
                {format(after[key])}
              </strong>
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

function Result({ game, stage }: { game: GameState; stage: Extract<Stage, { kind: 'review' }> }) {
  const { before, option, dice, success, target, usedTicket } = stage
  const p = active(game),
    id = p.position
  const other = game.players.find((o) => o.id === target)
  const outcome = option.result.kind
  let name = option.label ?? ''
  if (p.finishOrder) name = `${p.finishOrder}着で卒業　着順報酬 ${yen(bonus(p.finishOrder))}`
  else if (id === 37)
    name =
      p.track === '就職'
        ? '就職先が決まりました'
        : p.track === '大学編入'
          ? '編入先の大学が決まりました'
          : '専攻科への進学が決まりました'
  else if (outcome === 'puzzle') name = success ? '実習成功' : '時間切れ'
  else if (outcome === 'duel' && other)
    name = dice[0] === dice[1] ? '引き分け' : `プレイヤー${dice[0] > dice[1] ? p.id : target}の勝ち`
  else if (outcome === 'skill') name += (name ? '　' : '') + (success ? '成功' : '失敗')
  else if (id === 42)
    name = dice[0] <= 3 ? 'データを復旧できませんでした' : 'バックアップが見つかりました'
  else if (id === 10) name += 'コース　振り直し券 +1枚'
  else if (id === 18 && option.cost)
    name += `　売上 ${yen(p.cash - before[game.current].cash + option.cost)}`
  return (
    <>
      {name && <h3>{name}</h3>}
      {stage.answer && (
        <section className="exam-result">
          <h3 className={success ? 'positive' : 'negative'}>{success ? '正解' : '不正解・補習'}</h3>
          <p>
            あなたの答え　<strong>{stage.answer.selected}</strong>
          </p>
          {!success && (
            <p>
              正解　<strong>{stage.answer.question.answer}</strong>
            </p>
          )}
          <p className="explanation">{stage.answer.question.explanation}</p>
        </section>
      )}
      {dice.length > 0 && (
        <p>
          {usedTicket ? '振り直し　' : ''}出目 {dice.join(outcome === 'duel' ? ' 対 ' : ' → ')}
          {outcome === 'skill'
            ? ` ＋ 補正 ${modifier(before[game.current].skill)} ＝ ${dice[dice.length - 1] + modifier(before[game.current].skill)}`
            : ''}
        </p>
      )}
      {option.cost && <p>支払い {yen(option.cost)}</p>}
      {stage.extra && <p>交流ボーナス　{describe(tile(game).socialBonus?.effect ?? {})}</p>}
      <Changes before={before[game.current]} after={p} />
      {other && (
        <>
          <strong>プレイヤー{other.id}</strong>
          <Changes before={before[other.id - 1]} after={other} />
        </>
      )}
    </>
  )
}

function illustration(id: number): Item {
  if (id === 46) return 'graduation'
  if ([3, 20, 24, 45].includes(id)) return 'trophy'
  if ([5, 8, 17, 18, 19, 29, 41].includes(id)) return 'festival'
  if ([12, 15, 21, 35, 42, 43].includes(id)) return 'coding'
  if ([11, 26, 31, 34, 37].includes(id)) return 'cash'
  if ([2, 6, 16, 23, 27, 30, 36, 38].includes(id)) return 'friends'
  return 'books'
}

export function EventPanel({ game, send }: Pick<ScreenProps, 'game' | 'send'>) {
  const { stage } = game
  const p = active(game)
  const space = tile(game)
  const fact = space.topic && facts[space.topic]
  const boost = modifier(p.skill)
  const next = nextPlayer(game.players, game.current)
  return (
    <section className="panel event">
      <div className="sign eyeline">
        <Token player={p} />
        {space.year}年　マス {space.id}
      </div>
      <h2>
        <Art name={space.options[0].result.kind === 'exam' ? 'coding' : illustration(space.id)} />
        {space.title}
      </h2>
      {stage.kind === 'exam' && <Exam stage={stage} send={send} />}
      {fact &&
        (stage.kind === 'choice' ||
          stage.kind === 'target' ||
          (space.id >= 40 && stage.kind === 'draw')) && (
          <div className="fact">
            <strong>学校紹介</strong>
            {fact.text}
          </div>
        )}
      {stage.kind === 'choice' && (
        <>
          {space.socialBonus && <p>入場時の交流が6以上で、どの選択でも交流 +1</p>}
          <div className="options">
            {space.options.map((opt, i) => {
              const disabled = (opt.cost ?? 0) > p.cash
              return (
                <button
                  type="button"
                  key={opt.label}
                  disabled={disabled}
                  onClick={() => send({ type: 'choose', index: i })}
                >
                  <span>
                    {opt.label}
                    <small>
                      {optionText(opt)}
                      {disabled ? '（所持金不足）' : ''}
                    </small>
                  </span>
                  <Icon name="next" />
                </button>
              )
            })}
          </div>
        </>
      )}
      {stage.kind === 'target' && (
        <>
          <p>
            {stage.option.result.kind === 'duel'
              ? '対戦する相手を選んでください。'
              : '一緒に参加する相手を選んでください。'}
          </p>
          {stage.option.result.kind === 'fixed' && <small>{describe(stage.option.result.effect)}</small>}
          <div className="options">
            {others(game).map((o) => (
              <button key={o.id} type="button" onClick={() => send({ type: 'target', id: o.id })}>
                <Token player={o} />
                プレイヤー{o.id}
                <Icon name="next" />
              </button>
            ))}
          </div>
        </>
      )}
      {stage.kind === 'draw' && (
        <>
          {stage.option.label && <h3>{stage.option.label}</h3>}
          {stage.option.cost && (
            <p>
              支払い {yen(stage.option.cost)}　残り {yen(p.cash - stage.option.cost)}
            </p>
          )}
          {stage.option.result.kind === 'skill' && (
            <>
              <p>出目に学力補正を加えて、5以上で成功です。</p>
              <div className="test-value">
                学力 {p.skill}　補正 +{boost}
              </div>
              <p>
                成功　{describe(stage.option.result.pass)}
                <br />
                失敗　{describe(stage.option.result.fail)}
              </p>
              {p.rerollToken && <small>失敗したら振り直し券を使えます。</small>}
            </>
          )}
          {stage.option.result.kind === 'chance' && (
            <p>
              {stage.option.result.bands.map((item, i, arr) => {
                const count = 6 / arr.length
                return (
                  <span className="band" key={describe(item)}>
                    {i * count + 1}〜{(i + 1) * count}　{describe(item)}
                  </span>
                )
              })}
            </p>
          )}
          {stage.option.result.kind === 'duel' && (
            <p>
              {stage.target
                ? '1人1回ずつ振ります。勝つと交流 +3、負けると +1、引き分けなら両者 +2。'
                : '相手がいないため、1人で振ります。1〜3なら交流 +1、4〜6なら +3。'}
            </p>
          )}
          <button
            className="primary wide"
            type="button"
            onClick={() => send({ type: 'draw', die: roll() })}
          >
            {stage.target ? `プレイヤー${p.id}が振る` : '判定する'}
          </button>
        </>
      )}
      {stage.kind === 'duel' && (
        <>
          <p>
            プレイヤー{p.id}の出目は {stage.first} です。
          </p>
          <button
            className="primary wide"
            type="button"
            onClick={() => send({ type: 'opponent', die: roll() })}
          >
            プレイヤー{stage.target}が振る
          </button>
        </>
      )}
      {stage.kind === 'reroll' && (
        <>
          <h3>
            出目 {stage.first} ＋ 補正 {boost} ＝ {stage.first + boost}　失敗
          </h3>
          <p>振り直し券を使いますか？ 2回目の結果で確定します。</p>
          <div className="actions">
            <button type="button" onClick={() => send({ type: 'ticket', die: null })}>
              使わない
            </button>
            <button
              className="primary"
              type="button"
              onClick={() => send({ type: 'ticket', die: roll() })}
            >
              振り直す
            </button>
          </div>
        </>
      )}
      {stage.kind === 'review' && (
        <>
          <Result game={game} stage={stage} />
          <button className="primary wide" type="button" onClick={() => send({ type: 'next' })}>
            {next === null ? '最終結果を見る' : next === game.current ? '次の手番へ' : '次の人へ'}
            <Icon name="next" />
          </button>
        </>
      )}
    </section>
  )
}
