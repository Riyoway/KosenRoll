import * as T from 'three'
import type { FloatingCampus } from './world'

const circle = 2 * Math.PI
const wind = (t: number, x: number) => Math.sin(2.2 * t - 0.18 * x)
const leafColors: Record<string, string[]> = {
  round: ['#8cb736', '#d4b62a', '#73ad33'],
  fir: ['#4ca85d', '#629e30'],
  gold: ['#ff9240', '#ffb516', '#fd6b34'],
  pink: ['#ff6685', '#ff9ea6', '#ffbfc7'],
}

// Draw each leaf as a folded blade. Time and seed determine drift and tumbling,
// so appearance is independent of the game dice and the display refresh rate.
function foliage(campus: FloatingCampus) {
  const origins: { x: number; y: number; z: number; island: number; kind: string; seed: number }[] = []
  const flags: { position: T.BufferAttribute; rest: Float32Array; phase: number }[] = []
  campus.updateMatrixWorld()
  campus.platforms.forEach((island, index) => {
    island.traverse((node) => {
      if (node.name.startsWith('leaves:')) {
        const p = node.getWorldPosition(new T.Vector3())
        for (let i = 0; i < 4; i++)
          origins.push({
            x: p.x,
            y: p.y,
            z: p.z,
            island: index,
            kind: node.name.slice(7),
            seed: origins.length * 2.39996,
          })
      }
      if (node instanceof T.Mesh && node.name === 'flag') {
        const position = node.geometry.getAttribute('position')
        position.setUsage(T.DynamicDrawUsage)
        flags.push({ position, rest: position.array.slice(), phase: flags.length * 1.8 })
      }
    })
  })
  const g = new T.OctahedronGeometry(1)
  g.scale(0.17, 0.025, 0.083)
  const dummy = new T.Object3D()
  const leaves = new T.InstancedMesh(g, new T.MeshLambertMaterial(), origins.length)
  leaves.frustumCulled = false
  leaves.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const leafColor = new T.Color()
  const update = (t: number, frustum: T.Frustum) => {
    for (const { position, rest, phase } of flags) {
      const swell = wind(t, phase)
      for (let i = 0; i < position.count; i++) {
        const x = rest[i * 3],
          y = rest[i * 3 + 1],
          z = rest[i * 3 + 2]
        const flutter = phase + 6.7 * t - 5.4 * x + 0.8 * y
        position.setXYZ(
          i,
          x * (0.95 + 0.03 * Math.cos(flutter)),
          y + x * (0.055 * Math.sin(flutter) + 0.055 * swell),
          z + x * (0.22 * Math.sin(flutter) + 0.12 * swell + 0.035 * Math.sin(2 * flutter)),
        )
      }
      position.needsUpdate = true
    }
    let visible = 0
    origins.forEach(({ x, y, z, seed, island }, i) => {
      const f = (t / (3.2 + 0.85 * Math.cos(seed)) + seed) % 1
      const drift = f * (1.53 + 0.47 * Math.sin(seed))
      const phase = seed + f * circle * 2
      dummy.position.set(
        x + 0.43 * Math.cos(seed) + drift + 0.24 * Math.sin(phase),
        campus.heights[island] + y * (1 - f ** 1.25) + 0.07 * Math.cos(phase * 1.3),
        z + 0.56 * Math.sin(seed) + 0.38 * Math.cos(phase) + wind(t, x) * f * 0.52,
      )
      if (!frustum.containsPoint(dummy.position)) return
      dummy.rotation.set(phase * 1.6, phase, 0.45 * Math.sin(phase) + 0.7)
      dummy.scale.setScalar(Math.min(f * 9, 1, (1 - f) * 5) * (0.84 + 0.23 * Math.sin(seed)))
      dummy.updateMatrix()
      leaves.setMatrixAt(visible, dummy.matrix)
      const shades = leafColors[origins[i].kind]
      leaves.setColorAt(visible++, leafColor.set(shades[i % shades.length]))
    })
    leaves.count = visible
    leaves.instanceMatrix.needsUpdate = true
    if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true
  }
  return { leaves, update }
}

function cloudBank() {
  const puffs = [
    [-1.8, -0.12, 0.25, 1.02, 0.72],
    [-0.82, 0.06, 0.54, 1.48, 0.87],
    [0, 0.34, 0, 1.35, 1.43],
    [0.93, 0.22, 0.25, 1.25, 0.98],
    [1.92, -0.03, 0, 0.91, 0.65],
    [0.2, 0, -0.76, 1.69, 1.01],
  ]
  const clusters = 12
  const clouds = new T.InstancedMesh(
    new T.SphereGeometry(1, 12, 8),
    new T.MeshLambertMaterial({ color: '#bccdd7', emissive: '#9caabe' }),
    clusters * puffs.length,
  )
  clouds.instanceMatrix.setUsage(T.DynamicDrawUsage)
  clouds.frustumCulled = false
  const pose = new T.Object3D()
  const bounds = new T.Sphere()
  return {
    clouds,
    update(t: number, frustum: T.Frustum) {
      let visible = 0
      for (let i = 0; i < clusters; i++) {
        const s = 1.16 + 0.52 * (1 + Math.cos(i * 8.32))
        const x = ((i * 21.77 + t * (0.53 + 0.14 * s)) % 90) - 45
        const z = 28 * Math.sin(7.41 * i)
        const y = -9.4 - 1.6 * Math.cos(i * 15) + 0.41 * Math.sin(t * 0.42 + i)
        bounds.center.set(x, y, z)
        bounds.radius = 3.1 * s
        if (!frustum.intersectsSphere(bounds)) continue
        for (const [dx, dy, dz, r, h] of puffs) {
          pose.position.set(x + dx * s, y + dy * s, z + dz * s)
          pose.scale.set(r * s, h * s * 0.82, r * s * 0.91)
          pose.updateMatrix()
          clouds.setMatrixAt(visible++, pose.matrix)
        }
      }
      clouds.count = visible
      clouds.instanceMatrix.needsUpdate = true
    },
  }
}

// Folded wings pivot at the shoulders. The tips trail the downstroke, then
// flatten during the glide. Each bird banks into its own oval flight path.
function flock(title: boolean) {
  const birds = new T.Group()
  const bodyGeo = new T.SphereGeometry(1, 10, 7).scale(0.105, 0.087, 0.335)
  const white = new T.MeshStandardMaterial({ color: '#fffef8', roughness: 0.75 })
  const blue = new T.MeshStandardMaterial({ color: '#567692' })
  const amber = new T.MeshLambertMaterial({ color: '#ff9b36' })
  const beakGeo = new T.ConeGeometry(0.06, 0.18, 6).rotateX(Math.PI / 2)
  const wingShape = new T.Shape()
  wingShape.moveTo(0, 0.075)
  wingShape.lineTo(0.37, 0.16)
  wingShape.lineTo(0.83, -0.18)
  wingShape.lineTo(0.38, -0.072)
  wingShape.lineTo(0, -0.1)
  wingShape.closePath()
  const wingGeo = new T.ExtrudeGeometry(wingShape, { depth: 0.029, bevelEnabled: false }).rotateX(
    Math.PI / 2,
  )
  const tipGeo = new T.ConeGeometry(0.067, 0.27, 4).rotateZ(-Math.PI / 2).rotateY(0.58)
  const gulls = Array.from({ length: 6 }, (_, i) => {
    const bird = new T.Group()
    const body = new T.Mesh(bodyGeo, white)
    const beak = new T.Mesh(beakGeo, amber)
    beak.position.set(0, 0.043, 0.37)
    bird.add(body, beak)
    const wings = [1, -1].map((side) => {
      const joint = new T.Group()
      joint.scale.x = side
      const tip = new T.Mesh(tipGeo, blue)
      tip.position.set(0.783, -0.014, -0.143)
      joint.add(new T.Mesh(wingGeo, white), tip)
      bird.add(joint)
      return joint
    })
    bird.scale.setScalar((title ? 0.99 : 0.75) - 0.045 * (i % 3))
    birds.add(bird)
    return { bird, wings }
  })
  return {
    birds,
    update(t: number) {
      gulls.forEach(({ bird, wings }, i) => {
        const j = i % 3
        const first = i < 3
        const a = t * (first ? 0.226 : 0.176) + (first ? -0.75 : 2.27) - j * 0.118
        const rx = (title ? 13 : 19) + j * 0.54
        const rz = (title ? 6.9 : 10) + j * 0.88
        const y = (first ? 5.91 : 4.76) + 0.53 * Math.sin(2 * a) - 0.23 * j
        bird.position.set((title ? 1 : -1) + Math.sin(a) * rx, y, (title ? -2 : 0) + Math.cos(a) * rz)
        bird.rotation.set(
          0.06 * Math.sin(2 * a),
          Math.atan2(rx * Math.cos(a), -rz * Math.sin(a)),
          -0.26 + 0.12 * Math.sin(2 * a),
          'YXZ',
        )
        const beat = t * 10.3 + i * 3.01
        const glide = Math.max(0, Math.min(1, Math.sin(t * 1.6 + i * 0.83) * 2 + 0.6))
        wings.forEach((wing, n) => {
          wing.rotation.z = (n ? -1 : 1) * (0.21 + 0.58 * Math.sin(beat) * glide)
          wing.rotation.x = 0.16 * Math.cos(beat) * glide
        })
      })
    },
  }
}

export function addWeather(scene: T.Scene, campus: FloatingCampus, title: boolean) {
  const breeze = foliage(campus)
  const sky = cloudBank()
  const gulls = flock(title)
  scene.add(sky.clouds, breeze.leaves, gulls.birds)
  const clip = new T.Matrix4()
  const frustum = new T.Frustum()
  return (t: number, camera: T.Camera) => {
    campus.float(t)
    frustum.setFromProjectionMatrix(
      clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    breeze.update(t, frustum)
    sky.update(t, frustum)
    gulls.update(t)
  }
}
