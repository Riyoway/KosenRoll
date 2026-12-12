import { active, arrive, draw, gradeExam, others, select, settle, tile, type GameState } from './events'
import type { ExamDeck } from './exam-deck'
import {
  duration,
  checkProgram,
  limit,
  accepts,
  instructionMs,
  dealLessons,
  type Command,
  type Lesson,
} from './minigame'
import { destination, isDie, nextPlayer, passes, playersFor } from './rules'

export function initial(count = 2): GameState {
  return {
    players: playersFor(count),
    lessons: dealLessons(() => 0),
    current: 0,
    turn: 0,
    stage: { kind: 'setup' },
    die: 0,
    sound: true,
    pausedAt: null,
  }
}

export type Action =
  | { type: 'count'; value: number }
  | { type: 'rules' | 'back' | 'sound' | 'quit' | 'next' }
  | { type: 'begin'; lessons?: Lesson[]; examDeck?: ExamDeck }
  | { type: 'repeat'; value: 2 | 3; now: number }
  | { type: 'reorder'; from: number; to: number; now: number }
  | { type: 'remove'; index: number; now: number }
  | { type: 'run'; now: number; animate?: boolean }
  | { type: 'pause' | 'resume'; now: number }
  | { type: 'roll' | 'draw' | 'opponent'; die: number }
  | { type: 'arrive'; turn: number }
  | { type: 'choose'; index: number }
  | { type: 'answer'; index: number }
  | { type: 'target'; id: number }
  | { type: 'ticket'; die: number | null }
  | { type: 'startPuzzle' | 'erase' | 'clear' | 'timeout'; now: number }
  | { type: 'append'; command: Command; now: number }

function puzzleDone(game: GameState, success: boolean) {
  return settle(game, tile(game).options[0], { skill: 2, cash: success ? 2000 : 0 }, { success })
}

export function reducer(game: GameState, action: Action): GameState {
  const { stage, pausedAt } = game
  if (action.type === 'sound') return { ...game, sound: !game.sound }
  if (pausedAt !== null) {
    if (action.type === 'quit')
      return {
        ...initial(game.players.length),
        sound: game.sound,
        turn: game.turn + 1,
        examDeck: game.examDeck,
      }
    if (action.type !== 'resume') return game
    const paused = action.now - pausedAt
    return {
      ...game,
      pausedAt: null,
      stage:
        stage.kind === 'puzzle' && stage.deadline !== null
          ? {
              ...stage,
              deadline: stage.deadline + paused,
              attempt: stage.attempt?.until
                ? { ...stage.attempt, until: stage.attempt.until + paused }
                : stage.attempt,
            }
          : stage,
    }
  }

  // The submission timestamp decides success. Playback must not eat a win at 29.9s.
  if (stage.kind === 'puzzle' && stage.attempt && 'now' in action) {
    if (action.now >= stage.attempt.until && stage.attempt.error === null) return puzzleDone(game, true)
    if (action.now < stage.attempt.until && action.type !== 'pause') return game
  }
  // A delayed timer, tab switch or last-millisecond click cannot extend the deadline.
  if (
    stage.kind === 'puzzle' &&
    stage.deadline !== null &&
    'now' in action &&
    action.now >= stage.deadline
  ) {
    return puzzleDone(game, false)
  }
  if (action.type === 'pause' && stage.kind !== 'setup' && stage.kind !== 'rules')
    return { ...game, pausedAt: action.now }
  if ('die' in action && action.die !== null && !isDie(action.die)) return game
  switch (stage.kind) {
    case 'setup':
      if (action.type === 'count' && [2, 3, 4].includes(action.value))
        return { ...game, players: playersFor(action.value) }
      if (action.type === 'rules') return { ...game, stage: { kind: 'rules' } }
      break
    case 'rules':
      if (action.type === 'back') return { ...game, stage: { kind: 'setup' } }
      if (action.type === 'begin')
        return {
          ...game,
          lessons: action.lessons ?? game.lessons,
          examDeck: action.examDeck ?? game.examDeck,
          stage: { kind: 'roll' },
        }
      break
    case 'roll':
      if (action.type === 'roll')
        return {
          ...game,
          die: action.die,
          stage: { kind: 'moving', to: destination(active(game).position, action.die) },
        }
      break
    case 'moving':
      if (action.type === 'arrive' && action.turn === game.turn) return arrive(game, stage.to)
      break
    case 'choice':
      if (action.type === 'choose') {
        const option = tile(game).options[action.index]
        if (option) return select(game, option)
      }
      break
    case 'target':
      if (action.type === 'target' && others(game).some((p) => p.id === action.id))
        return select(game, stage.option, action.id)
      break
    case 'exam':
      if (action.type === 'answer') return gradeExam(game, action.index)
      break
    case 'draw':
      if (action.type === 'draw') return draw(game, action.die)
      break
    case 'duel':
      if (action.type === 'opponent') {
        const diff = Math.sign(stage.first - action.die)
        return settle(
          game,
          stage.option,
          { social: 2 + diff, other: { social: 2 - diff } },
          { dice: [stage.first, action.die], target: stage.target },
        )
      }
      break
    case 'reroll':
      if (action.type === 'ticket' && stage.option.result.kind === 'skill') {
        const { die } = action
        const used = die !== null
        const dice = used ? [stage.first, die] : [stage.first]
        const win = used && passes(active(game).skill, die)
        return settle(game, stage.option, win ? stage.option.result.pass : stage.option.result.fail, {
          dice,
          success: win,
          usedTicket: used,
        })
      }
      break
    case 'puzzle': {
      if (stage.deadline === null) {
        if (action.type === 'startPuzzle')
          return { ...game, stage: { ...stage, deadline: action.now + duration } }
        return game
      }
      const commands = stage.commands
      if (action.type === 'run' && commands.length) {
        const error = checkProgram(stage.lesson, commands, stage.repeat)
        const steps = commands.length * (stage.lesson.kind === 'lights' ? stage.repeat : 1)
        if (!action.animate && !error) return puzzleDone(game, true)
        return {
          ...game,
          stage: {
            ...stage,
            attempt: { error, until: action.animate ? action.now + steps * instructionMs : 0 },
          },
        }
      }
      if (action.type === 'repeat' && stage.lesson.kind === 'lights') {
        return { ...game, stage: { ...stage, repeat: action.value, attempt: undefined } }
      }
      if (action.type === 'remove' && stage.lesson.kind === 'lights' && commands[action.index])
        return {
          ...game,
          stage: {
            ...stage,
            commands: commands.filter((_, i) => i !== action.index),
            attempt: undefined,
          },
        }
      if (
        action.type === 'reorder' &&
        stage.lesson.kind === 'lights' &&
        commands[action.from] &&
        commands[action.to]
      ) {
        const edited = [...commands]
        edited.splice(action.to, 0, ...edited.splice(action.from, 1))
        return { ...game, stage: { ...stage, commands: edited, attempt: undefined } }
      }
      const capacity = stage.lesson.kind === 'lights' ? 3 : limit
      if (
        action.type === 'append' &&
        commands.length < capacity &&
        accepts(stage.lesson, action.command)
      )
        return {
          ...game,
          stage: { ...stage, commands: [...commands, action.command], attempt: undefined },
        }
      if (action.type === 'erase' || action.type === 'clear')
        return {
          ...game,
          stage: {
            ...stage,
            commands: action.type === 'clear' ? [] : commands.slice(0, -1),
            attempt: undefined,
          },
        }
      break
    }
    case 'review':
      if (action.type === 'next') {
        const current = nextPlayer(game.players, game.current)
        if (current === null) return { ...game, stage: { kind: 'results' } }
        return { ...game, turn: game.turn + 1, current, stage: { kind: 'roll' } }
      }
  }
  return game
}
