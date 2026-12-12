import { exams, type ExamTopic, type Question } from '../content/exams'
import { spaces } from '../content/spaces'
import type { ExamDeck } from './exam-deck'
import { adjust, bonus, passes } from './rules'
import type { Command, Lesson } from './minigame'
import type { Effect, Option, Player } from './types'

type OutcomeDetails = {
  target?: number
  dice?: number[]
  success?: boolean
  usedTicket?: boolean
  answer?: { question: Question; selected: string }
}

export type Stage =
  | { kind: 'setup' | 'rules' | 'roll' | 'choice' | 'results' }
  | { kind: 'moving'; to: number }
  | { kind: 'target'; option: Option }
  | { kind: 'exam'; topic: ExamTopic; question: Question }
  | { kind: 'draw'; option: Option; target?: number }
  | { kind: 'duel'; option: Option; target: number; first: number }
  | { kind: 'reroll'; option: Option; first: number }
  | {
      kind: 'puzzle'
      deadline: number | null
      commands: Command[]
      lesson: Lesson
      repeat: 2 | 3
      attempt?: { error: string | null; until: number }
    }
  | {
      kind: 'review'
      before: Player[]
      option: Option
      dice: number[]
      success?: boolean
      extra: boolean
      target?: number
      usedTicket: boolean
      answer?: OutcomeDetails['answer']
    }

export type GameState = {
  lessons: Lesson[]
  examDeck?: ExamDeck
  players: Player[]
  current: number
  stage: Stage
  die: number
  turn: number
  sound: boolean
  pausedAt: number | null
}
export const active = (game: GameState) => game.players[game.current]
export const tile = (game: GameState) => spaces[active(game).position - 1]
export function others(game: GameState) {
  return game.players.filter((p, i) => i !== game.current && p.finishOrder === null)
}

export function arrive(game: GameState, to: number): GameState {
  const moved = {
    ...game,
    players: game.players.map((p, i) => (i === game.current ? { ...p, position: to } : p)),
  }
  const options = tile(moved).options
  return options.length > 1 ? { ...moved, stage: { kind: 'choice' } } : select(moved, options[0])
}

export function select(game: GameState, option: Option, target?: number): GameState {
  const { result, cost = 0 } = option
  if (cost > active(game).cash) return game
  const needsOther = result.kind === 'duel' || (result.kind === 'fixed' && result.effect.other)
  if (needsOther && target === undefined && others(game).length) {
    return { ...game, stage: { kind: 'target', option } }
  }
  switch (result.kind) {
    case 'fixed':
      return settle(game, option, result.effect, { target })
    case 'exam': {
      const { topic } = result
      const question = game.examDeck?.[topic][game.current] ?? exams[topic].questions[game.current]
      return { ...game, stage: { kind: 'exam', topic, question } }
    }
    case 'skill':
    case 'chance':
    case 'duel':
      return { ...game, stage: { kind: 'draw', option, target } }
    case 'puzzle': {
      const index = game.players.filter((p) => p.position >= 12).length - 1
      return {
        ...game,
        stage: { kind: 'puzzle', lesson: game.lessons[index], repeat: 2, deadline: null, commands: [] },
      }
    }
    case 'goal':
      return settle(game, option, {})
    case 'start':
      return game
  }
}

export function draw(game: GameState, die: number): GameState {
  const stage = game.stage
  if (stage.kind !== 'draw') return game
  const { option, target } = stage
  const { result } = option
  if (result.kind === 'skill') {
    const success = passes(active(game).skill, die)
    if (!success && active(game).rerollToken)
      return { ...game, stage: { kind: 'reroll', option, first: die } }
    return settle(game, option, success ? result.pass : result.fail, { dice: [die], success })
  }
  if (result.kind === 'chance') {
    const band = Math.floor(((die - 1) * result.bands.length) / 6)
    return settle(game, option, result.bands[band], { dice: [die] })
  }
  if (result.kind === 'duel') {
    if (target === undefined) return settle(game, option, { social: die <= 3 ? 1 : 3 }, { dice: [die] })
    return { ...game, stage: { kind: 'duel', first: die, target, option } }
  }
  return game
}

export function gradeExam(game: GameState, index: number): GameState {
  if (game.stage.kind !== 'exam' || !Number.isInteger(index)) return game
  const { question } = game.stage
  const selected = question.choices[index]
  if (selected === undefined) return game
  const success = selected === question.answer
  return settle(
    game,
    tile(game).options[0],
    { skill: success ? 3 : 1 },
    { success, answer: { question, selected } },
  )
}

// The current player's entry stats remain intact until this single commit point.
// Deduct any reserved cost before awarding the outcome, including after a reroll.
export function settle(
  game: GameState,
  option: Option,
  effect: Effect,
  { dice = [], target, success, usedTicket = false, answer }: OutcomeDetails = {},
): GameState {
  const before = game.players
  const p = active(game)
  const bonusRule = tile(game).socialBonus
  const extra = !!bonusRule && p.social >= bonusRule.atLeast
  let updated = adjust(p, { cash: -(option.cost ?? 0) })
  updated = adjust(updated, effect)
  if (extra) updated = adjust(updated, bonusRule.effect)
  if (effect.course) {
    updated.course = effect.course
    updated.rerollToken = true
  }
  if (effect.track) updated.track = effect.track
  if (usedTicket) updated.rerollToken = false
  if (option.result.kind === 'goal') {
    updated.finishOrder = before.filter((other) => other.finishOrder !== null).length + 1
    updated.cash += bonus(updated.finishOrder)
  }
  const players = before.map((other) => {
    if (other.id === p.id) return updated
    if (other.id === target && effect.other) return adjust(other, effect.other)
    return other
  })
  return {
    ...game,
    players,
    stage: { kind: 'review', before, option, dice, success, extra, target, usedTicket, answer },
  }
}
