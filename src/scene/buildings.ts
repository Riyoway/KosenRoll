import * as T from 'three'
import type { Kit } from './kit'
import { bush, flag, tree } from './terrain'

const wall = '#fff9eb',
  slab = '#f2eee1',
  roof = '#46566a',
  steel = '#a9bac0',
  frame = '#b6bfc2'
const windows = ['#38546e', '#48708a', '#44687e', '#497691']
function wing(k: Kit, x: number, z: number, w: number, d: number, floors: number, top = roof) {
  const h = floors * 0.91
  k.box(x, h / 2, z, w, h, d, wall)
  k.box(x, h + 0.025, z, w + 0.16, 0.1, d + 0.16, top)
  k.box(x, h + 0.09, z, w - 0.13, 0.055, d - 0.13, '#70878e')
  k.box(x, 0.08, z, w + 0.035, 0.16, d + 0.035, steel)
  for (let side = 0; side < 4; side++) {
    const width = side % 2 ? d : w
    const depth = side % 2 ? w : d
    k.at(x, 0, z, (side * Math.PI) / 2, 1, () => {
      const n = Math.max(2, Math.floor(width / 0.46))
      const span = (width - 0.38) / n
      for (let i = 0; i < floors; i++) {
        const y = i * 0.91 + 0.55
        k.box(0, y, depth / 2 + 0.012, width - 0.3, 0.587, 0.042, '#45677a')
        for (let j = 0; j < n; j++) {
          const u = (j - (n - 1) / 2) * span
          k.box(u, y, depth / 2 + 0.04, span - 0.038, 0.51, 0.032, windows[(j + i + side) % 4])
          k.box(u - span / 2, y, depth / 2 + 0.046, 0.032, 0.59, 0.047, slab)
        }
        k.box(0, y - 0.3, depth / 2 + 0.05, width - 0.28, 0.06, 0.105, slab)
      }
    })
  }
}
function entrance(k: Kit, x: number, z: number, w: number, h: number) {
  const top = h + 0.17
  for (const side of [-1, 1]) {
    k.box(x + side * (w / 2 - 0.6), h / 2, z, 0.43, h, 0.6, '#c2c5be')
    k.box(x + side * (w / 2 - 0.6), 0.1, z, 0.5, 0.2, 0.67, steel)
  }
  k.box(x, h + 0.08, z, w, 0.16, 1.78, roof)
  k.box(x, top + 0.02, z, w - 0.24, 0.05, 1.57, '#748892')
  for (let i = 0; i < 14; i++)
    k.box(x + ((i - 6.5) * (w - 0.3)) / 14, top + 0.056, z, 0.024, 0.022, 1.5, steel)
  k.box(x, 0.03, z + 0.08, w + 0.45, 0.07, 2.1, '#e6d0b4')
}

export function lab(k: Kit) {
  for (const j of [-1, 1]) {
    wing(k, j * 2.25, -0.5, 2, 4, 3)
    // Pitched metal roofs, open landings and two flights of exterior stairs.
    const gable = new T.Shape()
    gable.moveTo(-1.08, 0)
    gable.lineTo(0, 0.37)
    gable.lineTo(1.08, 0)
    gable.closePath()
    k.custom(
      new T.ExtrudeGeometry(gable, { bevelEnabled: false, depth: 4.13 }).translate(
        j * 2.25,
        2.81,
        -2.56,
      ),
      roof,
    )
    for (const side of [-1, 1]) {
      k.custom(
        new T.BoxGeometry(1.2, 0.06, 4.25)
          .rotateZ(-side * 0.33)
          .translate(j * 2.25 + side * 0.54, 3.014, -0.5),
        '#566979',
      )
    }
    for (let floor = 0; floor < 2; floor++) {
      const y = floor * 0.91
      const start = j * 1.49
      k.box(start, y + 0.08, 1.98, 0.42, 0.12, 0.94, wall)
      for (let step = 0; step < 10; step++) {
        const u = start + j * (0.23 + step * 0.096)
        k.box(u, y + 0.135 + step * 0.091, 2.03, 0.117, 0.106, 0.58, wall)
        k.box(u, y + 0.31 + step * 0.091, 2.296, 0.021, 0.3, 0.024, frame)
      }
      for (let h = 0; h < 2; h++)
        k.beam(
          [start + j * 0.22, y + 0.49 - h * 0.117, 2.3],
          [j * 2.6, y + 1.375 - h * 0.117, 2.3],
          0.021,
          wall,
        )
    }
    k.box(j * 2.955, 1.78, 2.43, 1.03, 0.32, 0.08, wall)
    k.inscription(j === 1 ? '2 号 館' : '3 号 館', j * 2.955, 1.78, 2.475, 0.81, 0.199)
    k.box(j * 2.25, 2.76, 1.95, 2.59, 0.16, 1.18, wall)
    k.box(j * 1.42, 1.35, 1.64, 0.13, 2.7, 0.14, wall)
    const x = j * 3
    for (let n = 0; n < 3; n++) {
      const h = n * 0.91
      k.box(x, h + 0.065, 1.96, 0.94, 0.13, 0.93, slab)
      k.box(x, h + 0.38, 2.38, 0.94, 0.044, 0.04, steel)
      for (let i = -2; i <= 2; i++) k.box(x + i * 0.21, h + 0.25, 2.38, 0.03, 0.25, 0.03, steel)
    }
    for (let n = -1; n <= 1; n++) k.box(x + n * 0.37, 1.35, 2.32, 0.067, 2.7, 0.07, wall)
    k.box(x, 2.89, 1.96, 1.15, 0.14, 1.07, wall)
  }
  for (let f = 1; f < 3; f++) {
    const y = 0.91 * f
    k.box(0, y, -0.21, 2.5, 0.135, 0.7, slab)
    k.box(0, y + 0.43, -0.21, 2.48, 0.62, 0.51, '#6b90ac')
    k.box(0, y + 0.78, -0.21, 2.5, 0.091, 0.7, slab)
    for (let i = -3; i <= 3; i++) k.box(i * 0.32, y + 0.41, 0.055, 0.04, 0.69, 0.036, wall)
    k.box(0, y + 0.39, 0.066, 2.5, 0.031, 0.04, wall)
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++)
      k.box(side * 2.58, 0.085 - j * 0.025, 2.52 + 0.16 * j, 1.52, 0.17 - j * 0.05, 0.17, steel)
  }
  k.box(0, 0.03, 1.22, 1.74, 0.06, 1.35, '#a6cd52')
  bush(k, -0.38, 1.7, 0.67)
  tree(k, 0.38, 1.02, 0.52)
}

export function grandstand(k: Kit) {
  // Long facade of Building 2, on the far straight of Ground 1.
  k.box(0, 1.77, 0, 10.45, 3.54, 1.45, wall)
  k.box(0, 3.57, 0, 10.67, 0.1, 1.64, roof)
  for (let row = 0; row < 4; row++) {
    for (let j = -10; j <= 10; j++) {
      const x = 0.46 * j
      k.box(x, 0.45 + row * 0.87, 0.74, 0.279, 0.48, 0.046, windows[row])
      k.box(x, 0.52 + row * 0.87, 0.77, 0.28, 0.025, 0.03, steel)
    }
  }
  k.box(-4.85, 1.84, 0.88, 0.76, 3.68, 0.51, slab)
  k.box(4.85, 1.3, 0.92, 0.69, 2.6, 0.4, slab)
  k.inscription('2号館', -4.85, 2.85, 1.147, 0.55, 0.22)
}
export function stadium(k: Kit) {
  // Stadium-shaped lanes made from straight runs and two semicircular ends.
  const oval = (radius: number, y: number, color: string) => {
    const shape = new T.Shape()
    shape.moveTo(-1.15, -radius)
    shape.lineTo(1.15, -radius)
    shape.absarc(1.15, 0, radius, -Math.PI / 2, Math.PI / 2, false)
    shape.lineTo(-1.15, radius)
    shape.absarc(-1.15, 0, radius, Math.PI / 2, (3 * Math.PI) / 2, false)
    const geo = new T.ExtrudeGeometry(shape, { bevelEnabled: false, depth: 0.025, curveSegments: 18 })
    geo.rotateX(-Math.PI / 2).translate(0, y, 0)
    k.custom(geo, color)
  }
  oval(2.25, 0.012, '#cf5340')
  for (let i = 0; i < 4; i++) {
    oval(2.2 - i * 0.18, 0.024 + 0.018 * i, '#fff0cd')
    oval(2.163 - i * 0.18, 0.033 + 0.018 * i, '#cc5747')
  }
  oval(1.56, 0.1, '#9dc977')
  const line = '#fff9d7'
  for (const j of [-1, 1]) {
    k.box(0, 0.134, j * 0.97, 3.94, 0.02, 0.035, line)
    k.box(j * 1.97, 0.134, 0, 0.035, 0.02, 1.96, line)
    for (const s of [-1, 1]) k.box(j * 1.98, 0.35, s * 0.43, 0.048, 0.45, 0.048, line)
    k.box(j * 1.98, 0.58, 0, 0.048, 0.04, 0.93, line)
    k.post(j * 2.17, 1.22, -2.07, 0.051, 2.44, roof)
    k.box(j * 2.17, 2.44, -2.07, 0.86, 0.44, 0.11, roof)
    for (const row of [-1, 1])
      for (const i of [-1, 0, 1])
        k.box(j * 2.17 + i * 0.25, 2.44 + row * 0.094, -2, 0.22, 0.14, 0.05, line)
  }
  k.box(0, 0.134, 0, 0.035, 0.02, 1.94, line)
}
export function festival(k: Kit) {
  for (let n = -1; n <= 1; n++) {
    k.at(n * 2.36, 0, 0, 0, 1, () => {
      const shade = ['#f55e47', '#2a8bde', '#ed9c22'][n + 1]
      k.box(0, 0.32, 0, 1.95, 0.64, 1.14, shade)
      k.box(0, 0.68, 0, 2.02, 0.1, 1.24, '#a96748')
      for (const s of [-1, 1]) {
        for (const j of [-1, 1]) k.post(j * 0.91, 1.03, s * 0.46, 0.04, 0.77, '#e9c395')
        for (let i = -3; i <= 3; i++) {
          const x = i * 0.29,
            col = i % 2 === 0 ? wall : shade
          k.beam([x - 0.112, 1.67, 0], [x - 0.112, 1.36, s * 0.75], 0.025, col)
          k.custom(
            new T.BoxGeometry(0.288, 0.065, 0.829).rotateX(0.39 * s).translate(x, 1.514, s * 0.374),
            col,
          )
          k.box(x, 1.27, s * 0.745, 0.288, 0.19, 0.052, col)
        }
      }
    })
  }
}
export function hall(k: Kit) {
  k.box(-0.5, 1.1, -0.32, 5.86, 2, 4.23, wall)
  const vault = new T.Shape()
  vault.moveTo(-3.04, 0)
  vault.quadraticCurveTo(0, 1.82, 3.04, 0)
  vault.closePath()
  k.custom(
    new T.ExtrudeGeometry(vault, { depth: 4.5, bevelEnabled: false }).translate(-0.5, 2.08, -2.56),
    '#7e9b9f',
  )
  for (let i = -8; i <= 8; i++) {
    const x = i * 0.37
    k.box(x - 0.5, 3.015 - 0.91 * (x / 3.04) ** 2, -0.31, 0.037, 0.062, 4.52, '#b4c0bd')
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      k.box(-0.5 + s * 2.94, 1.64, -1.99 + i * 0.65, 0.1, 0.43, 0.55, '#538196')
      k.box(-0.5 + s * 2.94, 1.09, -2.3 + i * 0.65, 0.106, 2.18, 0.084, '#d4dde3')
    }
  }
  k.box(-0.5, 0.06, -0.32, 5.86, 0.12, 4.23, steel)
  k.box(-0.5, 1.19, 1.864, 3.42, 2.38, 0.17, '#41738e')
  for (let i = -3; i <= 3; i++) k.box(-0.5 + i * 0.52, 1.2, 1.99, 0.104, 2.39, 0.085, slab)
  k.box(-0.5, 2.42, 1.53, 3.75, 0.18, 1.25, slab)
  entrance(k, -0.5, 2.29, 4.54, 1.76)
  for (let i = 0; i < 4; i++)
    k.box(-0.5, 0.09 + i * 0.069, 3.34 - i * 0.18, 3.16, 0.17 + i * 0.13, 0.192, '#e6dacf')
  for (const i of [-1, 1]) {
    flag(k, -0.55 + i * 2.66, 2.56)
    tree(k, -0.55 + i * 3.5, 1.18, 0.95, 'pink')
  }
}
