import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Point } from './layout'

type Batch = { shape: T.BufferGeometry; matrices: T.Matrix4[]; colors: T.Color[] }
type Size = [number, number, number]
const up = new T.Vector3(0, 1, 0)
const whiteStone = '#fff3db'

// Compile the small repeated parts to a handful of draws per island.
export class Kit {
  private parts = new Map<string, Batch>()
  private frame = new T.Matrix4()
  private seed = 163
  readonly group = new T.Group()
  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  at(x: number, y: number, z: number, yaw: number, scale: number, build: () => void) {
    const parent = this.frame
    const local = new T.Matrix4()
      .makeRotationY(yaw)
      .scale(new T.Vector3(scale, scale, scale))
      .setPosition(x, y, z)
    this.frame = parent.clone().multiply(local)
    build()
    this.frame = parent
  }
  private put(
    key: string,
    create: () => T.BufferGeometry,
    pos: Size,
    size: Size,
    color: string,
    rotation = new T.Quaternion(),
  ) {
    let part = this.parts.get(key)
    if (!part) {
      part = { shape: create(), matrices: [], colors: [] }
      this.parts.set(key, part)
    }
    const m = new T.Matrix4().compose(new T.Vector3(...pos), rotation, new T.Vector3(...size))
    part.matrices.push(m.premultiply(this.frame))
    part.colors.push(new T.Color(color))
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    yaw = 0,
    soft = false,
  ) {
    this.put(
      soft ? 'soft' : 'block',
      () => (soft ? new RoundedBoxGeometry(1, 1, 1, 1, 0.095) : new T.BoxGeometry()),
      [x, y, z],
      [w, h, d],
      color,
      new T.Quaternion().setFromAxisAngle(up, yaw),
    )
  }
  post(x: number, y: number, z: number, r: number, h: number, color: string, top = 1, sides = 12) {
    this.put(
      `post${top}/${sides}`,
      () => new T.CylinderGeometry(top, 1, 1, sides),
      [x, y, z],
      [r, h, r],
      color,
    )
  }
  stone(x: number, y: number, z: number, w: number, h: number, d: number, color = whiteStone) {
    const q = new T.Quaternion().setFromEuler(
      new T.Euler(0.25 * this.random(), 5 * this.random(), 0.25 * this.random()),
    )
    this.put('rock', () => new T.DodecahedronGeometry(1), [x, y, z], [w, h, d], color, q)
  }
  beam(a: Size, b: Size, r: number, color: string, top = 1) {
    const dir = new T.Vector3(...b).sub(new T.Vector3(...a))
    const length = dir.length()
    this.put(
      `rod${top}`,
      () => new T.CylinderGeometry(top, 1, 1, 7),
      [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      [r, length, r],
      color,
      new T.Quaternion().setFromUnitVectors(up, dir.normalize()),
    )
  }
  anchor(name: string, x: number, y: number, z: number) {
    const node = new T.Object3D()
    node.name = name
    node.position.set(x, y, z)
    node.applyMatrix4(this.frame)
    this.group.add(node)
  }
  custom(geometry: T.BufferGeometry, color: string) {
    const mesh = new T.Mesh(geometry, new T.MeshLambertMaterial({ color, flatShading: true }))
    mesh.applyMatrix4(this.frame)
    mesh.castShadow = mesh.receiveShadow = true
    this.group.add(mesh)
    return mesh
  }
  inscription(text: string, x: number, y: number, z: number, w: number, h: number, ink = '#273d54') {
    if (typeof document === 'undefined') return
    const canvas = document.createElement('canvas')
    canvas.width = Math.round((96 * w) / h)
    canvas.height = 96
    const c = canvas.getContext('2d')
    if (!c) return
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = ink
    c.font = 'bold 83px "Yu Gothic", "Hiragino Sans", "Meiryo", sans-serif'
    c.fillText(text, canvas.width / 2, 48, canvas.width)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    const sign = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    )
    sign.position.set(x, y, z)
    sign.applyMatrix4(this.frame)
    this.group.add(sign)
  }
  // Bake rigid custom shapes once in island-local coordinates. Repeating
  // shapes stay instanced, while fabric and textured lettering stay independent.
  private combineSolids() {
    const shapes: T.BufferGeometry[] = []
    for (const child of [...this.group.children]) {
      if (!(child instanceof T.Mesh) || !child.castShadow || !child.material.flatShading) continue
      const geometry: T.BufferGeometry = child.geometry.index
        ? child.geometry.toNonIndexed()
        : child.geometry
      child.updateMatrix()
      geometry.applyMatrix4(child.matrix)
      geometry.deleteAttribute('uv')
      if (!geometry.hasAttribute('color')) {
        const count = geometry.getAttribute('position').count
        const data = new Float32Array(count * 3)
        for (let i = 0; i < count; i++) child.material.color.toArray(data, i * 3)
        geometry.setAttribute('color', new T.BufferAttribute(data, 3))
      }
      shapes.push(geometry)
      this.group.remove(child)
    }
    if (!shapes.length) return
    const mesh = new T.Mesh(
      mergeGeometries(shapes),
      new T.MeshLambertMaterial({ flatShading: true, vertexColors: true }),
    )
    mesh.name = 'static'
    mesh.castShadow = mesh.receiveShadow = true
    this.group.add(mesh)
  }
  finish() {
    this.combineSolids()
    const material = new T.MeshLambertMaterial()
    for (const [name, part] of this.parts) {
      const batch = new T.InstancedMesh(part.shape, material, part.matrices.length)
      batch.name = name
      part.matrices.forEach((m, i) => {
        batch.setMatrixAt(i, m)
        batch.setColorAt(i, part.colors[i])
      })
      batch.castShadow = batch.receiveShadow = true
      this.group.add(batch)
    }
    this.parts.clear()
    return this.group
  }
}

// Closed, bevelled courses with matching corner rings and an inset foot.
export function course(w: number, d: number, r: number, levels: Point[]) {
  const positions: number[] = [],
    indices: number[] = []
  const steps = 5,
    n = 4 * (steps + 1)
  for (const [y, inset] of levels) {
    for (let corner = 0; corner < 4; corner++) {
      const cx = (corner === 0 || corner === 3 ? 1 : -1) * (w / 2 - r)
      const cz = (corner < 2 ? 1 : -1) * (d / 2 - r)
      for (let i = 0; i <= steps; i++) {
        const a = ((corner + i / steps) * Math.PI) / 2
        positions.push(cx + (r - inset) * Math.cos(a), y, cz + (r - inset) * Math.sin(a))
      }
    }
  }
  const last = (levels.length - 1) * n
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    for (let row = 0; row < last; row += n) {
      const a = row + i,
        b = row + j
      indices.push(a, a + n, b, b, a + n, b + n)
    }
    if (i > 0 && i < n - 1) indices.push(0, i, j, last, last + j, last + i)
  }
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  return geom
}
