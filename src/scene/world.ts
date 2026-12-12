import * as T from 'three'
import { campus, commons } from './campus'
import { festival, hall, lab, stadium, grandstand } from './buildings'
import { Kit } from './kit'
import { grouped, type Point } from './layout'
import { border, bridge, bush, fence, flag, land, tree } from './terrain'

export class FloatingCampus extends T.Group {
  readonly platforms: T.Group[] = []
  private readonly links: Array<(heights: number[]) => void> = []
  readonly heights: number[] = []
  island(group: T.Group) {
    this.platforms.push(group)
    this.heights.push(0)
    this.add(group)
  }
  connect(from: number, to: number, a: Point, b: Point) {
    const kit = new Kit()
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    bridge(kit, [-length / 2, 0], [length / 2, 0])
    const deck = kit.finish()
    deck.position.set((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2)
    deck.rotation.order = 'YXZ'
    deck.rotation.y = Math.atan2(a[1] - b[1], b[0] - a[0])
    this.links.push((heights) => {
      const rise = heights[to] - heights[from]
      deck.position.y = (heights[from] + heights[to]) / 2
      deck.rotation.z = Math.atan2(rise, length)
      deck.scale.x = Math.hypot(rise, length) / length
    })
    this.add(deck)
  }
  float(time: number) {
    this.platforms.forEach((island, i) => {
      const y = 0.22 * Math.sin(time * 1.06 + i * 1.45) + 0.06 * Math.sin(time * 1.72 + 0.7 * i)
      this.heights[i] = y
      island.position.y = y
    })
    for (const update of this.links) update(this.heights)
  }
}

const cream = '#fff8df'
const palette = ['#359cff', '#fff9e6', '#ffc938', '#f57155', '#fff9e6', '#54c1bb']
function disc(k: Kit, x: number, z: number, color: string, r = 0.76) {
  k.post(x, 0.075, z, r, 0.15, '#bc8251', 1, 32)
  k.post(x, 0.19, z, r * 1.02, 0.1, cream, 0.965, 32)
  k.post(x, 0.248, z, r * 0.86, 0.035, color, 1, 32)
}
function star(k: Kit, x: number, y: number, z: number, r: number, color: string, flat = false) {
  const shape = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const t = (i * Math.PI) / 5,
      s = i % 2 ? r * 0.49 : r
    if (!i) shape.moveTo(0, r)
    else shape.lineTo(s * Math.sin(t), s * Math.cos(t))
  }
  shape.closePath()
  const g = new T.ExtrudeGeometry(shape, {
    depth: 0.054,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.018,
    bevelThickness: 0.015,
  })
  if (flat) g.rotateX(-Math.PI / 2)
  else g.rotateY(-0.42)
  g.translate(x, y, z)
  k.custom(g, color)
}

export function pawn(color: string) {
  const group = new T.Group()
  const profile = [
    [0, 0],
    [0.36, 0],
    [0.44, 0.04],
    [0.48, 0.11],
    [0.48, 0.19],
    [0.43, 0.26],
    [0.39, 0.29],
    [0.33, 0.42],
    [0.25, 0.72],
    [0.24, 0.85],
    [0.25, 0.95],
    [0, 0.95],
  ]
  const base = new T.LatheGeometry(
    profile.map(([r, h]) => new T.Vector2(r, h)),
    32,
  )
  const paint = new T.MeshStandardMaterial({ color, roughness: 0.38 })
  const body = new T.Mesh(base, paint)
  const head = new T.Mesh(new T.SphereGeometry(0.393, 28, 18), paint)
  head.position.y = 1.12
  const rim = new T.Mesh(
    new T.TorusGeometry(0.449, 0.038, 8, 32),
    new T.MeshStandardMaterial({ color: cream }),
  )
  rim.rotation.x = Math.PI / 2
  rim.position.y = 0.225
  group.add(body, head, rim)
  return group
}

function arch(k: Kit, x: number, z: number) {
  k.at(x, 0, z, -0.3, 1, () => {
    for (const i of [-1, 1]) {
      k.box(i * 0.95, 0.72, 0, 0.35, 1.44, 0.56, '#7796ac')
      k.box(i * 0.95, 0.15, 0, 0.54, 0.3, 0.73, cream)
      k.box(i * 0.75, 0.8, 0, 0.065, 1.36, 0.41, '#5fffff')
    }
    const curve = new T.TorusGeometry(0.95, 0.227, 6, 10, Math.PI).translate(0, 1.42, 0)
    k.custom(curve, cream)
    k.custom(new T.TorusGeometry(0.75, 0.073, 8, 16, Math.PI).translate(0, 1.42, 0.058), '#41eeff')
    star(k, 0, 2.43, 0.22, 0.37, '#ffbd24')
  })
}

// A compact arrangement of the same campus landmarks for player selection.
export function titleModel() {
  const model = new FloatingCampus()
  let k = new Kit()
  k.at(-3, 0, 2.45, 0, 1, () => {
    land(k, 21.4, 15)
    border(k, 21.4, 15)
    k.at(-0.34, 0, -1.44, 0, 1.27, () => campus(k))
    for (const z of [-4.9, -2.35, 0.35, 3.02]) tree(k, -10, z, 0.83, z < 0 ? 'round' : 'gold')
    for (const z of [-5.21, -2.56, 2.18]) tree(k, 9.28, z, 0.99)
    for (const x of [-8.1, -5.66, -3.64, 2.68, 7.09]) tree(k, x, -6.92, 0.89)
    fence(k, -2.06, 7.12, 4.84)
    fence(k, 8.28, 7.17, 3.36)
    flag(k, -9.57, 5.37, '#0b67cd')
    for (const [x, z] of [
      [-9.45, 6.51],
      [-5.89, 6.7],
      [-2.94, 6.77],
      [2.81, 5.92],
      [8.51, 6.27],
    ]) {
      bush(k, x, z, 1.3)
      k.stone(x + 0.46, 0.21, z - 0.26, 0.36, 0.39, 0.3)
    }
    const road: Point[] = [
      [-7.81, 5.87],
      [-4.45, 5.97],
      [-1.64, 6.15],
      [1.11, 6.32],
      [3.61, 5.19],
      [6.08, 5.11],
      [8.26, 4.91],
    ]
    road.forEach(([x, z], i) => {
      disc(k, x, z, palette[i % palette.length], i === 0 ? 1.02 : 0.79)
    })
    star(k, 1.11, 0.28, 6.32, 0.43, cream, true)
    star(k, 3.61, 1, 5.19, 0.56, '#ffcc31')
  })
  const front = k.finish()
  model.island(front)
  k = new Kit()
  k.at(14.43, 0, -5.12, 0, 0.91, () => {
    land(k, 11.3, 15)
    border(k, 11.3, 15)
    k.at(0, 0, -3.91, 0, 1.04, () => lab(k))
    k.at(0.08, 0, 2.92, 0, 1.42, () => stadium(k))
    tree(k, -4.74, -4.82, 1.18, 'gold')
    tree(k, 4.5, -2.66, 0.98)
    flag(k, 4.2, -5.9)
    fence(k, 1.26, 7, 5.2)
    tree(k, -4.33, 5.6, 0.94)
    tree(k, 4.52, 5.4, 1.02)
  })
  model.island(k.finish())
  model.connect(0, 1, [7.33, -0.94], [9.53, -0.94])
  k = new Kit()
  k.at(13.83, 0, 6.46, 0, 0.91, () => {
    land(k, 9.86, 6.9)
    border(k, 9.86, 6.9)
    k.at(-0.1, 0, -1.56, 0, 0.76, () => commons(k))
    tree(k, 3.88, 1.8, 0.89, 'gold')
    tree(k, -3.86, -2.2, 0.83)
    arch(k, 0.05, 1.99)
    disc(k, -2.94, 1.42, '#f3795d', 0.7)
    disc(k, -1.54, 2.01, '#ffce39', 0.66)
    disc(k, 0.05, 1.99, '#45dbe7', 0.87)
  })
  model.island(k.finish())
  model.connect(0, 2, [7.47, 7.78], [9.66, 7.78])
  const piece = pawn('#ff483c')
  piece.scale.setScalar(1.62)
  piece.position.set(-10.81, 0.268, 8.32)
  piece.children.forEach((m) => {
    m.castShadow = true
  })
  front.add(piece)
  return model
}

export function boardModel() {
  const model = new FloatingCampus()
  for (const [index, area] of grouped.entries()) {
    const k = new Kit()
    land(k, area.w, area.d)
    border(k, area.w, area.d)
    if (index === 0) {
      k.at(0, 0, -1.62, 0, 0.654, () => campus(k))
      flag(k, -5.37, 0.42, '#1976ff')
      tree(k, -5.15, -2.18, 0.63)
      tree(k, 5.15, -2.18, 0.8)
      fence(k, -0.8, 4.12, 5.5)
    } else if (index === 1) {
      k.at(-0.33, 0, -0.84, 0, 0.99, () => stadium(k))
      k.at(-0.32, 0, -3.69, 0, 0.71, () => grandstand(k))
      tree(k, -4.98, -2.45, 1.01, 'fir')
      tree(k, 4.66, -1.75, 1.1, 'gold')
      flag(k, 4.2, 0.81)
      fence(k, -2.86, 4.03, 3.82)
    } else if (index === 2) {
      k.at(-2.94, 0, -2.34, 0, 1.1, () => lab(k))
      k.at(-1.25, 0, 1.83, 0, 0.85, () => festival(k))
      tree(k, 3.84, -2.91, 1.27)
      tree(k, 3.08, -1.23, 1.22, 'gold')
      tree(k, 4.49, -0.05, 0.77, 'fir')
      fence(k, -7.52, -2.5, 4.72, Math.PI / 2)
    } else if (index === 3) {
      k.at(-0.7, 0, -3.34, 0, 1.04, () => commons(k))
      tree(k, 3.91, -1.27, 1.02, 'gold')
      tree(k, 5.86, -2.61, 1.3, 'fir')
      tree(k, -4.34, 2.02, 1.04)
      fence(k, -0.16, -5.31, 6)
    } else {
      k.at(0.2, 0, -2.55, 0, 1.12, () => hall(k))
      arch(k, -6.56, -1.9)
      tree(k, 4.16, -0.48, 0.83, 'pink')
      tree(k, -5.07, -4.36, 0.92, 'fir')
      fence(k, -2.4, 5.28, 6.2)
    }
    for (const [x, z] of [
      [area.w / 2 - 1.1, -area.d / 2 + 1],
      [-area.w / 2 + 1, -area.d / 2 + 1],
      [0.7, area.d / 2 - 1.2],
      [-1.4, area.d / 2 - 1.2],
    ]) {
      if (area.path.every(([a, b]) => Math.hypot(x - a, z - b) > 1.41)) {
        bush(k, x, z)
        k.stone(x - 0.32, 0.23, z + 0.26, 0.34, 0.42, 0.31)
      }
    }
    area.path.forEach(([x, z], i) => {
      const s = area.spaces[i]
      disc(k, x, z, s.mandatory ? '#ffcb42' : cream)
      if (i > 0) {
        const [u, v] = area.path[i - 1]
        k.box(
          (x + u) / 2,
          0.026,
          (z + v) / 2,
          Math.hypot(x - u, z - v),
          0.05,
          0.65,
          '#f7dda6',
          Math.atan2(v - z, x - u),
        )
      }
    })
    const group = k.finish()
    group.position.set(area.x, 0, area.z)
    group.name = `Year ${index + 1}`
    model.island(group)
    if (index) {
      const prev = grouped[index - 1]
      const [ax, az] = prev.path[prev.path.length - 1]
      const [bx, bz] = area.path[0]
      const u = prev.x + ax,
        v = prev.z + az,
        x = area.x + bx,
        z = area.z + bz
      const dx = Math.abs(x - u) < 0.01 ? 0 : Math.sign(x - u) * 0.96,
        dz = Math.abs(z - v) < 0.01 ? 0 : Math.sign(z - v) * 0.96
      model.connect(index - 1, index, [u + dx, v + dz], [x - dx, z - dz])
    }
  }
  return model
}
