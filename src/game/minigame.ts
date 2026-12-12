export const duration = 30_000
export const limit = 8
export const instructionMs = 145
export type Lamp = '赤' | '青' | '黄'
export type Command = '前へ進む' | '右を向く' | Lamp
type Cell = readonly [number, number]
export type Maze = { kind: 'maze'; goal: Cell; obstacles: readonly Cell[] }
export type Lights = { kind: 'lights'; pattern: readonly Lamp[] }
export type Lesson = Maze | Lights

// Every path takes five or six instructions. Different goals prevent copying
// the last player's program. The first course is the original 4x4 puzzle.
export const mazes: Maze[] = [
  {
    kind: 'maze',
    goal: [2, 2],
    obstacles: [
      [1, 1],
      [0, 2],
    ],
  },
  {
    kind: 'maze',
    goal: [1, 3],
    obstacles: [
      [2, 0],
      [0, 1],
    ],
  },
  {
    kind: 'maze',
    goal: [3, 1],
    obstacles: [
      [1, 1],
      [2, 2],
    ],
  },
  {
    kind: 'maze',
    goal: [3, 2],
    obstacles: [
      [2, 1],
      [1, 2],
    ],
  },
  {
    kind: 'maze',
    goal: [2, 3],
    obstacles: [
      [3, 0],
      [1, 2],
    ],
  },
]
export const lamps: Lamp[] = ['赤', '青', '黄']
const lights: Lights[] = lamps.flatMap((first) =>
  lamps
    .filter((c) => c !== first)
    .flatMap((second) => {
      const last = lamps.find((c) => c !== first && c !== second) ?? first
      return [
        { kind: 'lights' as const, pattern: [first, second, first, second, first, second] },
        { kind: 'lights' as const, pattern: [first, second, last, first, second, last] },
      ]
    }),
)

// Deal by arrival, not by player number. Each pair gets one of each type.
export function dealLessons(random = Math.random): Lesson[] {
  const routes = [...mazes],
    patterns = [...lights]
  const lessons: Lesson[] = []
  for (let i = 0; i < 2; i++) {
    const route = routes.splice(Math.floor(random() * routes.length), 1)[0]
    const pattern = patterns.splice(Math.floor(random() * patterns.length), 1)[0]
    if (random() < 0.5) lessons.push(route, pattern)
    else lessons.push(pattern, route)
  }
  return lessons
}

export function accepts(lesson: Lesson, command: Command) {
  const arrow = command === '前へ進む' || command === '右を向く'
  return (lesson.kind === 'maze') === arrow
}

export function runLights(commands: readonly Command[], repeat: number) {
  return Array.from({ length: repeat }, () => commands).flat()
}
export function checkProgram(lesson: Lesson, commands: readonly Command[], repeat: number) {
  if (lesson.kind === 'maze') return evaluate(commands, lesson).error
  const output = runLights(commands, repeat)
  if (output.length !== lesson.pattern.length) return '6個のライトをちょうど1回ずつ点灯しよう'
  return output.every((v, i) => v === lesson.pattern[i]) ? null : 'お手本と色の順番が違います'
}

const directions = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
]
export function obstacle(x: number, y: number, maze: Maze = mazes[0]) {
  return maze.obstacles.some(([a, b]) => x === a && y === b)
}
export function evaluate(commands: readonly Command[], maze: Maze = mazes[0]) {
  const { goal } = maze
  let x = 0,
    y = 0,
    dir = 0
  const path = [[0, 0]]
  if (commands.length > limit) throw new RangeError('命令は8個まで')
  for (const command of commands) {
    if (command === '右を向く') {
      dir = (dir + 1) % 4
      continue
    }
    const nx = x + directions[dir][0],
      ny = y + directions[dir][1]
    if (nx < 0 || nx >= 4 || ny < 0 || ny >= 4) return { x, y, dir, path, error: '盤の外に出ます' }
    if (obstacle(nx, ny, maze)) return { x, y, dir, path, error: '障害物にぶつかります' }
    x = nx
    y = ny
    path.push([x, y])
  }
  return { x, y, dir, path, error: x === goal[0] && y === goal[1] ? null : 'ゴールに着いていません' }
}
