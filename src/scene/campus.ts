import * as T from 'three'
import type { Kit } from './kit'
import { bush, tree } from './terrain'

const white = '#fcfcfa',
  reveal = '#d3dce0',
  roof = '#72a394',
  frame = '#b5c1c8'
const panel = '#37455b',
  glass = ['#274969', '#365876', '#335471', '#436883']
const half = Math.PI / 2

// One storey is one model unit. Facade modules face local +Z. Leave the glazing
// behind the face of the wall, with separate jambs, sills and lintels.
function windows(k: Kit, width: number, n: number, floors: number, vertical = false) {
  const pitch = width / n
  const pier = vertical ? pitch * 0.54 : 0.034
  const height = vertical ? 0.65 : 0.53
  for (let f = 0; f < floors; f++) {
    const y = f + 0.51
    const sill = y - height / 2
    k.box(0, f + (sill - f) / 2, 0, width, sill - f, 0.105, white)
    k.box(0, (y + height / 2 + f + 1) / 2, 0, width, f + 1 - y - height / 2, 0.105, white)
    k.box(0, y, -0.031, width, height, 0.023, '#2d485d')
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5) * pitch - width / 2
      k.box(u, y, -0.013, pitch - pier, 0.96 * height, 0.011, glass[(j + f) % 4])
      k.box(u - pitch / 2 + pier / 4, y, 0, pier / 2, height, 0.105, vertical ? white : frame)
      k.box(u + pitch / 2 - pier / 4, y, 0, pier / 2, height, 0.105, vertical ? white : frame)
      k.box(u, y + (vertical ? -0.058 : 0.08), -0.002, pitch - pier, 0.023, 0.027, frame)
      if (vertical) k.box(u, sill, 0.012, pitch - pier, 0.029, 0.12, frame)
    }
  }
}
function block(k: Kit, x: number, z: number, w: number, d: number, h: number) {
  k.box(x, h / 2, z, w, h, d, white)
  k.box(x, h + 0.022, z, w - 0.108, 0.046, d - 0.108, roof)
  for (const s of [-1, 1]) {
    k.box(x + (s * (w - 0.05)) / 2, h + 0.046, z, 0.069, 0.096, d, white)
    k.box(x, h + 0.046, z + (s * (d - 0.05)) / 2, w - 0.1, 0.096, 0.069, white)
  }
}

function pavement(k: Kit) {
  k.box(0, 0.01, 3.52, 14.8, 0.025, 2.71, '#7c8592')
  k.box(0.65, 0.03, 3.22, 10.45, 0.026, 2.24, '#b3998f')
  k.box(0.93, 0.051, 1.49, 3.22, 0.018, 5.68, '#beaaa1')
  for (let j = -2; j <= 2; j++) k.box(0.65, 0.048, 3.22 + j * 0.46, 10.45, 0.009, 0.016, '#d2c0b3')
  for (let j = -10; j <= 10; j++) k.box(0.65 + j * 0.49, 0.048, 3.22, 0.012, 0.01, 2.24, '#d3c2b6')
  for (const z of [3.35, 3.48]) k.box(0.62, 0.068, z, 10.43, 0.014, 0.047, '#ffe3a1')
  for (const x of [-3.21, 0.51, 4.16]) k.box(x, 0.072, 2.87, 0.081, 0.016, 1.28, '#f5d284')
  k.box(0.56, 0.071, 4.15, 0.12, 0.021, 1.47, '#ffe3a1')
  for (let j = 0; j < 5; j++) k.box(-6.4 + j * 0.34, 0.032, 4.34, 0.18, 0.012, 0.81, white)
}

function roofLight(k: Kit, x: number, z: number) {
  for (const side of [-1, 1]) {
    const pane = new T.BoxGeometry(1.44, 0.038, 0.36)
      .rotateX(side * 0.62)
      .translate(x, 2.166, z + side * 0.143)
    k.custom(pane, '#9ac3d0')
    for (let n = -3; n <= 3; n++)
      k.beam([x + n * 0.232, 2.08, z + 0.295 * side], [x + n * 0.232, 2.29, z], 0.024, white)
  }
}

// The high portal between the administration wing and the library is taller
// than both adjacent eaves. Its low covered walkway continues through the piers.
function portico(k: Kit) {
  const x = 0.56,
    z = 2.18,
    h = 3.52
  const concrete = '#adb4b9'
  for (const dx of [-1.71, 1.71]) {
    for (const dz of [-0.84, 1.03]) {
      const u = x + dx,
        v = z + dz
      k.box(u, h / 2, v, 0.51, h, 0.62, concrete)
      for (const y of [0.12, 1.27, 2.45, 3.3]) k.box(u, y, v, 0.518, 0.026, 0.629, '#888f97')
      k.box(u, h - 0.145, v, 0.64, 0.29, 0.75, '#9aa3a9')
    }
    k.box(x + dx, h - 0.08, z, 0.51, 0.16, 3.1, '#56606e')
  }
  // Shadow gap, perimeter fascia, coping and standing seams on the broad metal roof.
  k.box(x, h + 0.03, z, 5.11, 0.16, 3.37, '#2e3543')
  k.box(x, h + 0.178, z, 5.48, 0.17, 3.69, '#57606d')
  k.box(x, h + 0.286, z, 5.56, 0.073, 3.78, '#343e4d')
  k.box(x, h + 0.329, z, 5.31, 0.033, 3.56, '#465565')
  for (let j = -11; j <= 11; j++) k.box(x + 0.226 * j, h + 0.36, z, 0.026, 0.033, 3.5, '#80909a')
  for (let j = -6; j <= 6; j++) k.box(x + j * 0.409, h + 0.18, z + 1.85, 0.018, 0.16, 0.025, '#2d394c')
  for (let i = 0; i < 3; i++) k.box(0.2 + i * 1.07, 0.56, -0.24, 0.085, 1.12, 0.11, reveal)
  k.box(1.5, 1.125, -0.24, 2.75, 0.09, 0.54, '#788991')
  k.box(4.23, 1.126, 4.12, 5.52, 0.135, 0.69, '#667684')
  for (let i = 0; i < 3; i++) k.box(3.59 + i * 1.5, 0.56, 4.13, 0.094, 1.12, 0.12, frame)
  for (let j = 0; j < 28; j++) k.box(1.59 + j * 0.196, 1.21, 4.12, 0.023, 0.03, 0.69, frame)
}

export function campus(k: Kit) {
  pavement(k)
  // High rear slab with a blind return, narrow continuous glass bands and radio mast house.
  block(k, -2.77, -2.99, 8.32, 1.83, 4)
  k.at(-2.85, 0, -2.027, 0, 1, () => windows(k, 7.28, 22, 4))
  k.at(-2.77, 0, -3.95, Math.PI, 1, () => windows(k, 7.44, 21, 4))
  k.box(-6.97, 2, -3, 0.155, 4, 1.82, white)
  for (let f = 0; f < 4; f++) {
    k.box(-7.06, f + 0.5, -3.03, 0.038, 0.62, 0.82, '#718090')
    for (let n = 0; n < 6; n++) k.box(-7.08, f + 0.235 + n * 0.105, -3.03, 0.031, 0.022, 0.85, frame)
  }
  k.box(0.57, 4.32, -2.975, 1.69, 0.69, 1.69, white)
  k.box(1.4, 2.2, -2.91, 0.41, 4.4, 1.76, reveal)
  for (let i = -1; i <= 1; i++) {
    const x = 0.6 + i * 0.61
    k.post(x, 5.16, -2.98, 0.026, 1.05, panel)
    k.box(x, 5.49, -2.95, 0.073, 0.43, 0.072, panel)
  }
  for (let i = 0; i < 3; i++) {
    k.box(-1.79 + i * 0.55, 4.22, -3.36, 0.47, 0.35, 0.54, '#e7eeef')
    k.post(-1.79 + i * 0.55, 4.41, -3.36, 0.157, 0.036, steelGrey)
  }
  // Low L-shaped entrance block around the planted courtyard.
  block(k, -5.68, 0.34, 2.48, 4.83, 2)
  block(k, -3.88, 1.955, 1.12, 1.6, 2)
  k.box(-2.65, 1.5, 1.955, 1.34, 1, 1.6, white)
  k.box(-2.65, 2.024, 1.955, 1.23, 0.048, 1.5, roof)
  k.box(-2.13, 0.52, 1.52, 0.22, 1.03, 0.33, white)
  k.box(-2.15, 0.52, 2.51, 0.25, 1.03, 0.29, white)
  k.at(-6.971, 0.001, 0.32, -half, 1, () => windows(k, 4.11, 9, 2, true))
  k.at(-4.39, 0.001, -0.43, half, 1, () => windows(k, 2.62, 6, 2, true))
  k.at(-4.825, 1, 2.808, 0, 1, () => windows(k, 3.29, 7, 1, true))
  k.at(-2.06, 1, 2.81, 0, 1, () => windows(k, 0.32, 1, 1, true))
  k.at(-1.93, 1, 1.94, half, 1, () => windows(k, 1.12, 3, 1, true))
  k.at(-5.74, 0, 2.808, 0, 1, () => windows(k, 1.64, 4, 1, true))
  k.box(-3.83, 0.53, 2.803, 1.84, 0.964, 0.1, '#1f3b4b')
  for (let j = 0; j < 6; j++) k.box(-4.67 + j * 0.341, 0.52, 2.864, 0.028, 0.92, 0.039, steelGrey)
  k.box(-3.78, 1.084, 3.14, 2.36, 0.13, 0.92, '#404d5a')
  for (const x of [-4.63, -3.08]) k.box(x, 0.56, 3.47, 0.08, 1.12, 0.1, frame)
  roofLight(k, -5.69, 0.84)
  roofLight(k, -3.51, 1.91)
  k.inscription('本 館', -2.7, 1.6, 2.827, 0.69, 0.27)
  // Lower green roof and gridded windows on the library side.
  block(k, 4.78, -0.74, 3.83, 5.46, 2)
  k.at(5.07, 0, 2.046, 0, 1, () => windows(k, 2.91, 8, 2))
  k.at(2.814, 0, -0.88, -half, 1, () => windows(k, 4.85, 12, 2))
  k.box(5.4, 2.24, -2.41, 1.5, 0.46, 1.06, white)
  k.box(5.4, 2.49, -2.41, 1.53, 0.047, 1.09, '#86aaa0')
  k.box(-2, 0.035, -0.42, 4.37, 0.07, 2.89, '#8fbe62')
  k.box(-2.04, 0.076, -0.34, 4.22, 0.025, 0.4, '#d7cbac')
  for (let n = 0; n < 3; n++) bush(k, -3.51 + n * 0.85, 0.55, 0.56)
  tree(k, -3.22, -1.24, 0.75)
  portico(k)
  for (let j = 0; j < 8; j++) k.box(-7.36, 0.22, 1.78 - j * 0.52, 0.35, 0.42, 0.54, '#49824d', 0, true)
  k.box(-5.76, 0.18, 3.066, 2.1, 0.35, 0.41, '#4b8946', 0, true)
  // Street-side name stone. No logos or photographs are used as textures.
  k.box(-2.3, 0.38, 4.45, 4.89, 0.74, 0.28, '#424d5c')
  k.box(-2.3, 0.095, 4.45, 5.2, 0.19, 0.45, '#85898d')
  k.inscription('近畿大学工業高等専門学校', -2.3, 0.46, 4.597, 4.62, 0.44, '#ffffff')
}
const steelGrey = '#576974'

// The crescent facing the lawn is the Kosen hall. Glazing, parapet and
// colonnade share the same centre and angular pitch.
export function commons(k: Kit) {
  const arc = 0.81,
    radius = 6.9
  const span = (inner: number, outer: number, y: number, h: number, col: string) => {
    const s = new T.Shape()
    s.absarc(0, 0, outer, -half - arc, -half + arc, false)
    s.absarc(0, 0, inner, -half + arc, -half - arc, true)
    s.closePath()
    k.custom(
      new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 22 })
        .rotateX(-half)
        .translate(0, y, -5.33),
      col,
    )
  }
  span(4.48, radius, 0, 0.19, reveal)
  span(4.58, radius - 0.13, 0.19, 1.85, '#3d6577')
  span(4.54, radius + 0.02, 0.99, 0.15, frame)
  span(4.5, radius + 0.26, 1.97, 0.17, white)
  span(4.49, radius + 0.27, 2.14, 0.085, panel)
  span(4.52, radius + 0.21, 2.22, 0.023, '#636d7c')
  span(6.84, 7.54, 1.02, 0.15, white)
  span(7.52, 7.555, 1.47, 0.038, white)
  span(7.52, 7.555, 1.31, 0.022, white)
  for (let i = 0; i <= 30; i++) {
    const a = (i / 15 - 1) * arc
    k.at(0, 0, -5.33, a, 1, () => {
      k.box(0, 1.06, radius - 0.12, 0.03, 1.79, 0.058, frame)
      k.box(0, 1.31, 7.53, 0.029, 0.31, 0.028, white)
      if (i % 5 === 0) k.box(0, 0.51, 7.35, 0.126, 1.02, 0.143, white)
      if (i > 0 && i < 30 && i % 6 === 0) {
        k.box(0, 2.39, 5.04, 0.67, 0.28, 0.65, frame)
        k.post(0, 2.54, 5.04, 0.234, 0.044, steelGrey)
      }
    })
  }
  for (const side of [-1, 1]) {
    const angle = arc * side
    k.at(0, 0, -5.33, angle, 1, () => k.box(0, 1.06, 5.7, 0.17, 2.12, 2.4, white))
  }
  for (let i = 0; i < 5; i++) k.box(-2 + i, 0.041, 2.61, 0.95, 0.082, 0.7, '#f5e2bd')
}
