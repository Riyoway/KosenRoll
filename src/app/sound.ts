import { useEffect, useRef } from 'react'
import { active, type GameState } from '../game/events'
import sprite from './game-sfx.mp3?inline'

// Offset and duration in seconds in our game mix. See sfx-license.txt for attribution.
const clips = {
  button: [0, 0.3],
  open: [0.3, 0.3],
  close: [0.6, 0.3],
  confirm: [0.9, 0.9],
  add: [1.8, 0.15],
  remove: [1.95, 0.15],
  spin: [2.1, 0.5],
  currency: [2.6, 0.75],
  purchase: [3.35, 1],
  cancel: [4.35, 0.45],
  pause: [4.8, 0.95],
  resume: [5.75, 0.65],
  success: [6.4, 2.5],
  failure: [8.9, 2.4],
} as const
type Cue = keyof typeof clips

let context: AudioContext | undefined
let buffer: Promise<AudioBuffer> | undefined
// Keep the very short contact sound independent of the action on release.
const voices = {
  press: { id: 0, node: null as AudioBufferSourceNode | null },
  effect: { id: 0, node: null as AudioBufferSourceNode | null },
}
function silence() {
  for (const voice of Object.values(voices)) {
    voice.id++
    voice.node?.stop()
    voice.node = null
  }
}

export async function playCue(cue: Cue, channel: 'press' | 'effect' = 'effect') {
  if (typeof AudioContext !== 'function') return
  const voice = voices[channel]
  const id = ++voice.id
  try {
    context ??= new AudioContext()
    const audio = context
    // Unlock synchronously on the first press. The data URL works offline, even on first use.
    const ready = audio.resume()
    buffer ??= fetch(sprite)
      .then((r) => r.arrayBuffer())
      .then((bytes) => audio.decodeAudioData(bytes))
    const [decoded] = await Promise.all([buffer, ready])
    if (id !== voice.id) return
    voice.node?.stop()
    const source = audio.createBufferSource()
    source.buffer = decoded
    const volume = audio.createGain()
    volume.gain.value = channel === 'press' ? 0.29 : 0.46
    source.connect(volume).connect(audio.destination)
    source.start(0, ...clips[cue])
    voice.node = source
  } catch {
    // A blocked or unsupported audio device must never block a turn.
    if (id === voice.id) buffer = undefined
  }
}

// React may render without accepting an action. Only sound the actual transition.
export function cueFor(previous: GameState, game: GameState): Cue | undefined {
  if (!game.sound || !previous.sound || game === previous) return
  if (game.pausedAt !== previous.pausedAt) return game.pausedAt === null ? 'resume' : 'pause'
  const stage = game.stage
  switch (stage.kind) {
    case 'setup':
      return previous.stage.kind === 'rules' ? 'close' : 'button'
    case 'exam':
    case 'rules':
      return 'open'
    case 'roll':
      return previous.stage.kind === 'rules' ? 'confirm' : 'button'
    case 'moving':
      return 'spin'
    case 'draw':
      return stage.option.cost ? 'purchase' : 'button'
    case 'duel':
      return 'button'
    case 'reroll':
      return 'cancel'
    case 'puzzle':
      if (previous.stage.kind !== 'puzzle') return 'open'
      if (stage.attempt) return stage.attempt.error ? 'cancel' : 'button'
      if (previous.stage.deadline === null) return 'confirm'
      return stage.commands.length > previous.stage.commands.length ? 'add' : 'remove'
    case 'review': {
      const p = active(game)
      if (p.finishOrder || stage.option.result.kind === 'puzzle')
        return stage.success === false ? 'failure' : 'success'
      if (stage.success === false)
        return previous.stage.kind === 'reroll' && !stage.usedTicket ? 'button' : 'cancel'
      if (stage.success) return 'confirm'
      const change = p.cash - stage.before[game.current].cash
      if (change > 0) return 'currency'
      if (change < 0) return 'purchase'
      return 'button'
    }
    case 'results':
      return 'success'
    default:
      return previous.stage.kind === 'moving' ? undefined : 'button'
  }
}

export function useGameSounds(game: GameState) {
  const previous = useRef(game)
  useEffect(() => {
    const cue = cueFor(previous.current, game)
    previous.current = game
    if (!game.sound) silence()
    else if (cue) void playCue(cue)
  }, [game])
  useEffect(() => silence, [])
}
