import * as T from 'three'
import { spinMs } from './layout'

const tau = Math.PI * 2
const sector = tau / 6
// Each number starts clockwise from 12 o'clock. The disk turns clockwise
// and stops with the selected number upright under the fixed pointer.
export function wheelAngle(die: number, progress: number) {
  const t = Math.min(1, Math.max(0, progress))
  return (-3 * tau + (die - 1) * sector) * (1 - (1 - t) ** 2.7)
}

function numberMap(value: number, ink: string) {
  const image = document.createElement('canvas')
  image.width = 128
  image.height = 128
  const c = image.getContext('2d')
  if (c) {
    c.font = '900 112px Arial,sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = ink
    c.fillText(String(value), 64, 69)
  }
  const map = new T.CanvasTexture(image)
  map.colorSpace = T.SRGBColorSpace
  return map
}

export function createWheel(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!gl) return
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
  renderer.setSize(448, 448, false)
  const camera = new T.OrthographicCamera(-1.23, 1.23, 1.23, -1.23, 0.1, 12)
  camera.position.z = 6
  const scene = new T.Scene()
  const light = new T.DirectionalLight(0xfff7e7, 2.3)
  light.position.set(-3, 4, 5)
  const rim = new T.DirectionalLight(0xc6e8ff, 1.7)
  rim.position.set(3, 1, -3)
  scene.add(light, rim, new T.HemisphereLight(0xfffafa, 0xc9dfff, 1.45))
  const unit = new T.Group(),
    disc = new T.Group()
  scene.add(unit)
  unit.add(disc)
  unit.position.y = -0.05
  const navy = '#0c408f',
    blue = '#116fef',
    gold = '#ffad16',
    ivory = '#fffbea'
  function part(parent: T.Group, g: T.BufferGeometry, color: string, z: number) {
    const mesh = new T.Mesh(g, new T.MeshPhongMaterial({ color, shininess: 46, specular: 0x383838 }))
    mesh.position.z = z
    parent.add(mesh)
    return mesh
  }
  function ring(parent: T.Group, radius: number, width: number, z: number, color: string) {
    part(parent, new T.TorusGeometry(radius, width, 10, 72), color, z)
  }
  function drum(r: number, height: number, z: number, color: string) {
    part(disc, new T.CylinderGeometry(r, r, height, 72).rotateX(Math.PI / 2), color, z)
  }
  drum(1.085, 0.285, -0.092, navy)
  ring(disc, 1.02, 0.069, -0.206, navy)
  ring(disc, 1.07, 0.023, -0.129, '#4bb1ff')
  ring(disc, 1.033, 0.065, 0.047, blue)
  ring(disc, 0.968, 0.025, 0.085, gold)
  drum(0.967, 0.043, 0.052, ivory)
  for (let n = 0; n < 6; n++) {
    const wedge = new T.Group()
    wedge.rotation.z = -n * sector
    disc.add(wedge)
    const shape = new T.Shape()
    const a = Math.PI / 2 - sector / 2 + 0.016
    const b = Math.PI / 2 + sector / 2 - 0.016
    shape.absarc(0, 0, 0.925, a, b, false)
    shape.absarc(0, 0, 0.175, b, a, true)
    shape.closePath()
    part(
      wedge,
      new T.ExtrudeGeometry(shape, {
        depth: 0.057,
        bevelSize: 0.009,
        bevelThickness: 0.009,
        bevelSegments: 2,
        curveSegments: 22,
      }),
      n % 2 ? '#f6fcff' : blue,
      0.076,
    )
    const face = new T.Mesh(
      new T.PlaneGeometry(0.53, 0.53),
      new T.MeshBasicMaterial({
        map: numberMap(n + 1, n % 2 ? navy : '#ffffff'),
        transparent: true,
        depthWrite: false,
      }),
    )
    face.position.set(0, 0.627, 0.151)
    wedge.add(face)
    for (let i = -1; i <= 1; i++) {
      const theta = (i * sector) / 3
      const stud = part(wedge, new T.SphereGeometry(0.037, 10, 8), i === 0 ? gold : ivory, 0.115)
      stud.position.x = 1.039 * Math.sin(theta)
      stud.position.y = 1.039 * Math.cos(theta)
    }
  }
  drum(0.231, 0.12, 0.155, navy)
  ring(disc, 0.206, 0.031, 0.223, ivory)
  const hub = part(disc, new T.SphereGeometry(0.189, 28, 16), gold, 0.22)
  hub.scale.z = 0.66
  const pointer = new T.Group()
  unit.add(pointer)
  pointer.position.set(0, 1.11, 0.256)
  const arrow = new T.Shape()
  arrow.moveTo(-0.147, 0.049)
  arrow.quadraticCurveTo(0, 0.165, 0.147, 0.049)
  arrow.lineTo(0, -0.257)
  arrow.closePath()
  part(
    pointer,
    new T.ExtrudeGeometry(arrow, {
      bevelThickness: 0.025,
      bevelSize: 0.022,
      depth: 0.089,
      bevelSegments: 3,
    }),
    gold,
    0,
  )
  part(pointer, new T.SphereGeometry(0.052, 16, 12), ivory, 0.125)
  let raf = 0,
    elapsed = 0,
    base = 0,
    die = 1
  function paint() {
    const t = Math.min(1, elapsed / spinMs)
    const angle = wheelAngle(die, t)
    disc.rotation.z = angle
    const force = Math.sin(t * Math.PI)
    unit.rotation.x = -0.48 + 0.14 * force
    unit.rotation.y = 0.11 * Math.sin(t * tau) * force
    pointer.rotation.z = 0.27 * force * Math.max(0, Math.cos(angle * 6))
    renderer.render(scene, camera)
  }
  function tick(time: number) {
    elapsed = Math.max(0, time - base)
    paint()
    if (elapsed < spinMs) raf = requestAnimationFrame(tick)
  }
  return {
    update(roll: number | null, paused: boolean, reduced: boolean) {
      cancelAnimationFrame(raf)
      if (roll === null) {
        die = 1
        elapsed = 0
        paint()
      } else {
        die = roll
        if (paused) return
        if (reduced) {
          elapsed = spinMs
          paint()
          return
        }
        base = performance.now() - elapsed
        raf = requestAnimationFrame(tick)
      }
    },
    dispose() {
      cancelAnimationFrame(raf)
      scene.traverse((node) => {
        if (node instanceof T.Mesh) {
          node.material.map?.dispose()
          node.material.dispose()
          node.geometry.dispose()
        }
      })
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
