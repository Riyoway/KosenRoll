import * as T from 'three'
import { course, type Kit } from './kit'
import type { Point } from './layout'

const wood = '#c65442',
  edge = '#913d32'
export function land(k: Kit, w: number, d: number) {
  // Contract successive rings towards an offset tip. Keep the upper rim level
  // so the turf and every bridge abutment have a common datum.
  const depth = 2.85 + Math.min(w, d) * 0.46
  const strata = [0.006, 0.145, 0.34, 0.6, 0.86, 1, 1]
  const rock = course(w, d, 1.32, [
    [-depth, 0.33],
    [-depth * 0.82, 0.45],
    [-depth * 0.64, 0.48],
    [-depth * 0.5, 0.42],
    [-1.78, 0.34],
    [-1.19, 0.24],
    [-0.34, 0.16],
  ])
  const points = rock.getAttribute('position')
  const count = points.count / strata.length
  const ox = w * 0.064 * Math.cos(w)
  for (let i = 0; i < points.count; i++) {
    const row = Math.floor(i / count),
      a = (i / count) * Math.PI * 2
    const rough = row === 0 || row >= 5 ? 0 : Math.sin(i * 71.33)
    const scale = strata[row] * (1 + 0.067 * rough)
    const x = points.getX(i),
      z = points.getZ(i)
    const progress = Math.min(1, row / 5)
    const round = 0.68 * (1 - progress)
    points.setXYZ(
      i,
      (x * (1 - round) + Math.cos(a + Math.PI / 5) * w * 0.49 * round) * scale + ox * (1 - progress),
      points.getY(i) + rough * 0.17,
      (z * (1 - round) + Math.sin(a + Math.PI / 5) * d * 0.51 * round) * scale + 0.42 * (1 - progress),
    )
  }
  const facets = rock.toNonIndexed()
  facets.computeVertexNormals()
  const rgba = []
  const warm = new T.Color('#d98d6d'),
    cool = new T.Color('#755278')
  const pos = facets.getAttribute('position')
  for (let i = 0; i < pos.count; i += 3) {
    const h = -(pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / (depth * 3)
    const c = warm
      .clone()
      .lerp(cool, h * h)
      .multiplyScalar(1 + 0.09 * Math.sin(i * 11))
    for (let j = 0; j < 3; j++) rgba.push(c.r, c.g, c.b)
  }
  facets.setAttribute('color', new T.Float32BufferAttribute(rgba, 3))
  k.custom(facets, '#ffffff').material.vertexColors = true
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + 0.25
    const shard = new T.ConeGeometry(0.7 + (i % 2) * 0.29, depth * 0.47, 5)
      .rotateZ(Math.PI + 0.13 * Math.cos(a))
      .translate(Math.cos(a) * w * 0.31, -depth * 0.42, Math.sin(a) * d * 0.31)
    k.custom(shard, i % 2 ? '#ad6b5a' : '#bc7965')
  }
  k.custom(
    course(w, d, 1.32, [
      [-0.59, 0.14],
      [-0.42, 0.02],
      [-0.28, 0.02],
      [-0.21, 0.09],
    ]),
    '#b27748',
  )
  k.custom(
    course(w, d, 1.32, [
      [-0.4, 0.08],
      [-0.32, -0.05],
      [-0.12, -0.05],
      [0, 0.07],
    ]),
    '#bad662',
  )
  for (let side = 0; side < 4; side++) {
    const length = side % 2 ? d : w
    k.at(0, 0, 0, (side * Math.PI) / 2, 1, () => {
      for (let x = -length / 2 + 1.25; x < length / 2 - 1; x += 0.66 + k.random() * 1.28) {
        const y = -0.69 - k.random() * 0.68
        k.stone(
          x,
          y,
          (side % 2 ? w : d) / 2 - 0.18 + y * 0.1,
          0.18 + k.random() * 0.3,
          0.12 + k.random() * 0.17,
          0.21,
          k.random() > 0.5 ? '#9d615c' : '#e69b75',
        )
      }
    })
  }
}
export function fence(k: Kit, x: number, z: number, length: number, angle = 0) {
  k.at(x, 0, z, angle, 1, () => {
    const n = Math.ceil(length / 1.1)
    for (let i = 0; i <= n; i++) {
      const u = -length / 2 + (i * length) / n
      k.box(u, 0.32, 0, 0.12, 0.68, 0.13, wood)
      k.box(u, 0.665, 0, 0.15, 0.055, 0.16, '#f69667')
    }
    for (const h of [0.23, 0.49]) k.box(0, h, 0.071, length + 0.08, 0.118, 0.066, '#f18464')
  })
}
export function bridge(k: Kit, a: Point, b: Point) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const yaw = Math.atan2(a[1] - b[1], b[0] - a[0])
  k.at((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, yaw, 1, () => {
    const n = Math.ceil(length / 0.26)
    for (let i = 0; i < n; i++)
      k.box(
        ((i + 0.5) * length) / n - length / 2,
        0.005,
        0,
        length / n - 0.018,
        0.15,
        1.87 + 0.08 * k.random(),
        ['#ff8872', '#f6775e', '#ff9878'][i % 3],
      )
    for (const sign of [-1, 1]) {
      const z = sign * 0.84
      k.box(0, -0.17, z, length, 0.25, 0.16, edge)
      for (const side of [-1, 1])
        k.beam([side * (length / 2 - 0.25), -0.8, z], [side * (length / 2 - 1.5), -0.17, z], 0.12, wood)
      fence(k, 0, z, length - 0.22)
    }
  })
}

export function tree(
  k: Kit,
  x: number,
  z: number,
  s = 1,
  kind: 'round' | 'fir' | 'gold' | 'pink' = 'round',
) {
  k.at(x, 0, z, 0, s, () => {
    k.anchor(`leaves:${kind}`, 0, kind === 'fir' ? 1.77 : 2.1, 0)
    k.post(0, 0.64, 0, 0.105, 1.3, '#87533a', 0.63, 7)
    if (kind === 'fir') {
      for (let i = 0; i < 3; i++)
        k.post(0, 1 + i * 0.49, 0, 0.69 - i * 0.105, 1.29, ['#318966', '#40ab69', '#85ca59'][i], 0.03, 8)
    } else {
      const colors =
        kind === 'gold'
          ? ['#ef9926', '#ffb739', '#ffcf49']
          : kind === 'pink'
            ? ['#e8858f', '#ffadb3', '#ffc1bb']
            : ['#5eb748', '#8bcd46', '#acd74a']
      for (let i = 0; i < 4; i++) {
        const a = i * 2.4,
          dx = Math.sin(a) * 0.38,
          dz = Math.cos(a) * 0.38
        k.beam([0, 0.65, 0], [dx, 1.25, dz], 0.065, '#87533a', 0.48)
        k.stone(dx, 1.46 + 0.09 * i, dz, 0.58, 0.62, 0.58, colors[i % 2])
      }
      k.stone(0, 2, 0, 0.71, 0.79, 0.74, colors[2])
    }
    bush(k, 0.08, 0.14, 0.7)
  })
}
export function bush(k: Kit, x: number, z: number, s = 1) {
  k.stone(x, 0.21 * s, z, 0.49 * s, 0.4 * s, 0.38 * s, '#68ac48')
  k.stone(x + 0.36 * s, 0.19 * s, z + 0.01, 0.32 * s, 0.28 * s, 0.3 * s, '#97c942')
}
export function border(k: Kit, w: number, d: number) {
  for (let i = 0; i < Math.floor((w + d) * 1.8); i++) {
    const side = i % 4
    const offset = k.random() * 0.36 + 0.3
    const x = side % 2 ? (k.random() - 0.5) * (w - 1.7) : (w / 2 - offset) * (side === 0 ? 1 : -1)
    const z = side % 2 ? (d / 2 - offset) * (side === 1 ? 1 : -1) : (k.random() - 0.5) * (d - 1.7)
    if (i % 5 === 0) k.stone(x, 0.13, z, 0.19, 0.24, 0.21)
    else {
      for (let j = -1; j <= 1; j++) {
        k.beam([x, 0.01, z], [x + 0.12 * j, 0.1 + 0.14 * k.random(), z + 0.07], 0.057, '#81b63f', 0.05)
      }
      if (i % 3 === 0) k.stone(x, 0.25, z, 0.1, 0.085, 0.096, i % 2 ? '#fffbe5' : '#ffd12a')
    }
  }
}
export function flag(k: Kit, x: number, z: number, color = '#f95242') {
  k.post(x, 1.17, z, 0.045, 2.34, '#fff7d2')
  k.post(x, 0.085, z, 0.24, 0.17, '#f7ebca')
  k.stone(x, 2.42, z, 0.096, 0.096, 0.096, '#ffbd39')
  k.at(x, 2.33, z, -0.25, 1, () => {
    // A closed, notched double hem. Both faces share the same pinned edge.
    const vertices: number[] = [],
      indices: number[] = []
    const segments = 18
    for (let i = 0; i <= segments; i++) {
      const u = i / segments
      for (const [t, thickness] of [
        [0, 0.014],
        [0.5, 0.014],
        [1, 0.014],
        [1, -0.014],
        [0.5, -0.014],
        [0, -0.014],
      ]) {
        vertices.push(u * (t === 0.5 ? 1 : 1.26), -0.74 * t - u * 0.08, thickness)
      }
      if (i === 0) continue
      for (let j = 0; j < 6; j++) {
        const a = (i - 1) * 6 + j,
          b = (i - 1) * 6 + ((j + 1) % 6)
        indices.push(a, b, a + 6, b, b + 6, a + 6)
      }
    }
    const n = segments * 6
    indices.push(
      0,
      1,
      5,
      5,
      1,
      4,
      4,
      1,
      2,
      2,
      3,
      4,
      n,
      n + 5,
      n + 1,
      n + 5,
      n + 4,
      n + 1,
      n + 4,
      n + 2,
      n + 1,
      n + 2,
      n + 4,
      n + 3,
    )
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    const cloth = k.custom(geo, color)
    cloth.name = 'flag'
    cloth.castShadow = false
  })
}
