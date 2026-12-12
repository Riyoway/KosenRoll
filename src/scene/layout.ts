import { spaces } from '../content/spaces'

export const cameraBearing = [-0.59, 0.685, 1] as const
export type Point = [x: number, z: number]
type Island = { x: number; z: number; w: number; d: number; path: Point[] }
const short: Point[] = [
  [-4.4, 2.2],
  [-2.2, 3],
  [0, 2.2],
  [2.2, 3],
  [4.4, 2.2],
]
export const islands: Island[] = [
  { x: -18, z: 6, w: 11.6, d: 9, path: short },
  { x: -3.6, z: 6, w: 11.6, d: 9, path: short },
  {
    x: 13,
    z: 6,
    w: 16,
    d: 11.6,
    path: [
      [-6.6, 2.2],
      [-5.6, 4],
      [-3.5, 4],
      [-1.4, 4],
      [0.7, 4],
      [2.8, 4],
      [4.9, 4],
      [6.6, 2.8],
      [6.6, 0.95],
      [6.6, -0.9],
      [6.6, -2.75],
      [6.6, -4.6],
    ],
  },
  {
    x: 13,
    z: -9,
    w: 16,
    d: 11.6,
    path: [
      [6.6, 4.6],
      [6.6, 2.5],
      [5, 1.1],
      [3, 1.1],
      [1.2, 2.2],
      [0.1, 4],
      [-2, 4],
      [-4.1, 4],
      [-6.2, 4],
      [-6.6, 2],
      [-6.6, 0],
      [-6.6, -2],
    ],
  },
  {
    x: -6,
    z: -9,
    w: 16,
    d: 11.6,
    path: [
      [6.6, -2],
      [6.6, 0.1],
      [6.6, 2.2],
      [5.8, 4],
      [3.7, 4],
      [1.6, 4],
      [-0.5, 4],
      [-2.6, 4],
      [-4.7, 4],
      [-6.6, 3.1],
      [-6.6, 1],
      [-6.6, -1.1],
    ],
  },
]
export const path: Point[] = islands.flatMap((island) =>
  island.path.map(([x, z]): Point => [island.x + x, island.z + z]),
)
export const grouped = islands.map((island, index) => ({
  ...island,
  spaces: spaces.filter((s) => s.year === index + 1),
}))

// Separate arrivals on a shared tile. One piece stays centred.
export function offset(index: number, total: number): Point {
  if (total === 1) return [0, 0]
  const angle = (2 * Math.PI * index) / total + 0.36
  return [0.47 * Math.cos(angle), 0.47 * Math.sin(angle)]
}
export const spinMs = 1280
export const travelDelay = spinMs + 180
export const stepMs = 210
