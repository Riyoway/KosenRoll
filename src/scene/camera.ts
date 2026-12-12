import * as T from 'three'
import { cameraBearing, islands } from './layout'

const debug =
  import.meta.env.DEV && typeof location !== 'undefined'
    ? Number(new URLSearchParams(location.search).get('orbit'))
    : 0
const homeYaw = Math.atan2(cameraBearing[0], cameraBearing[2]) + ((debug % 4 || 0) * Math.PI) / 2
const homePitch = Math.atan2(cameraBearing[1], Math.hypot(cameraBearing[0], cameraBearing[2]))
const clamp = T.MathUtils.clamp
const up = new T.Vector3(0, 1, 0)
export const viewOffset = [0, 0.22, -0.14, 0.37]
const pitchOffset = [0, 0.075, 0.235, 0.025]
export function bearing(player: number) {
  return { yaw: homeYaw + viewOffset[player], pitch: homePitch + pitchOffset[player] }
}
export function look(yaw: number, pitch: number) {
  return new T.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
}

// Fit the whole track, including the pointed undersides, even when looking
// along its long axis. Avoid testing each building and leaf during a drag.
const bounds = islands.flatMap(({ x, z, w, d }) => {
  const points = [new T.Vector3(x, -3 - d * 0.46, z)]
  for (const dx of [-1, 1])
    for (const dz of [-1, 1]) {
      for (const y of [-1.5, 0, 3.85]) points.push(new T.Vector3(x + (dx * w) / 2, y, z + (dz * d) / 2))
    }
  return points
})

function mapExtent(direction: T.Vector3) {
  const right = new T.Vector3().crossVectors(up, direction).normalize()
  const vertical = new T.Vector3().crossVectors(direction, right)
  const box = new T.Box2()
  for (const p of bounds) box.expandByPoint(new T.Vector2(p.dot(right), p.dot(vertical)))
  const middle = box.getCenter(new T.Vector2())
  const center = right.multiplyScalar(middle.x).addScaledVector(vertical, middle.y)
  // Intersect the centre ray with the play surface for an anchored orbit.
  center.addScaledVector(direction, -center.y / direction.y)
  return {
    center,
    size: box.getSize(new T.Vector2()),
  }
}
const overviewShot = { yaw: homeYaw, pitch: 0.72 }
const overviewFrame = mapExtent(look(overviewShot.yaw, overviewShot.pitch))
const right = new T.Vector3()
const vertical = new T.Vector3()

export class Director {
  readonly camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 160)
  // Keep the actual point of interest separate from the screen offset for the HUD.
  private pivot = new T.Vector3()
  private height = 0
  private yaw = homeYaw
  private pitch = homePitch
  private from = { pivot: new T.Vector3(), height: 0, yaw: homeYaw, pitch: homePitch }
  private time = 0
  private duration = 0
  private last = 0
  private zoom = 1
  private zoomTarget = 1
  private first = true
  private manual?: { yaw: number; pitch: number; pivot: T.Vector3; scale: number }
  private pixels = 0

  // Take control at the displayed pose, even mid-flight. Orbit and pan never
  // refit the world or reset the wheel zoom.
  private grab() {
    if (!this.manual) {
      this.duration = 0
      this.manual = {
        yaw: this.yaw,
        pitch: this.pitch,
        pivot: this.pivot.clone(),
        scale: this.zoom / this.pixels,
      }
    }
    return this.manual
  }
  pan(dx: number, dy: number) {
    if (!this.pixels) return
    const { pivot } = this.grab()
    // Invert the orthographic screen transform at the pivot's elevation.
    const x = -dx / this.pixels,
      z = -dy / (this.pixels * Math.sin(this.pitch))
    const cos = Math.cos(this.yaw),
      sin = Math.sin(this.yaw)
    pivot.x = clamp(pivot.x + cos * x + sin * z, -25, 23)
    pivot.z = clamp(pivot.z - sin * x + cos * z, -16, 13)
  }
  rotate(dx: number, dy: number) {
    if (!this.pixels) return
    const orbit = this.grab()
    orbit.yaw -= dx * 0.008
    orbit.pitch = clamp(orbit.pitch + dy * 0.005, 0.46, 1.33)
  }
  magnify(amount: number, all: boolean) {
    this.zoomTarget = clamp(this.zoomTarget * Math.exp(amount), all ? 0.72 : 0.48, all ? 3.2 : 1.95)
  }
  handoff(now: number, overview: boolean) {
    this.time = now
    this.zoomTarget = this.zoom = 1
    this.manual = undefined
    this.duration = overview ? 530 : 720
    this.from = { pivot: this.pivot.clone(), height: this.height, yaw: this.yaw, pitch: this.pitch }
  }
  resize() {
    this.duration = 0
    if (this.manual) this.manual.scale = 0
  }

  update(
    now: number,
    viewport: { width: number; height: number; frameWidth: number; frameHeight: number; top: number },
    focus: T.Vector3,
    player: number,
    all: boolean,
    reduced: boolean,
    titleFrame?: { center: T.Vector3; size: T.Vector2 },
  ) {
    const { width: w, height: h, frameWidth: fw, frameHeight: fh, top } = viewport
    const available = fh > 380 ? fh - 115 : Math.max(fh - 88, 110)
    if (this.first) {
      this.first = false
      if (!reduced) {
        const yaw = homeYaw - 0.24
        const pitch = titleFrame ? homePitch + 0.12 : 0.84
        const start = titleFrame ?? mapExtent(look(yaw, pitch))
        const height = titleFrame
          ? Math.max(start.size.y, (start.size.x * h) / w) * 1.19
          : Math.max((start.size.y * h) / available, (start.size.x * h) / (fw * 0.94))
        this.from = { pivot: start.center, height, yaw, pitch }
        this.time = now
        this.duration = titleFrame ? 1050 : 1550
      }
    }
    const t =
      reduced || !this.duration || !this.from.height ? 1 : clamp((now - this.time) / this.duration, 0, 1)
    const s = t * t * (3 - 2 * t)
    const elapsed = clamp((now - this.last) / 1000, 0, 0.08)
    this.last = now
    const shot = this.manual ?? (all ? overviewShot : bearing(player))
    if (this.manual && !reduced) {
      this.yaw = T.MathUtils.damp(this.yaw, shot.yaw, 24, elapsed)
      this.pitch = T.MathUtils.damp(this.pitch, shot.pitch, 24, elapsed)
    } else if (t === 1) {
      this.yaw = shot.yaw
      this.pitch = shot.pitch
    } else {
      const delta = shot.yaw - this.from.yaw
      this.yaw = this.from.yaw + Math.atan2(Math.sin(delta), Math.cos(delta)) * s
      this.pitch = T.MathUtils.lerp(this.from.pitch, shot.pitch, s)
    }
    const frame = titleFrame ?? (all ? overviewFrame : undefined)
    const baseHeight = titleFrame
      ? Math.max(titleFrame.size.y, (titleFrame.size.x * h) / w) * 1.045
      : all
        ? Math.max((overviewFrame.size.y * h) / available, (overviewFrame.size.x * h) / (fw * 0.965))
        : (Math.max(12.65, (16 * fh) / fw) * h) / fh
    if (this.manual && !this.manual.scale) this.manual.scale = baseHeight / h
    this.zoom = reduced ? this.zoomTarget : T.MathUtils.damp(this.zoom, this.zoomTarget, 15, elapsed)
    const height = (this.manual ? this.manual.scale * h : baseHeight) / this.zoom
    const desired = this.manual?.pivot ?? frame?.center ?? focus
    const lift = all || t === 1 ? 0 : Math.min(9, this.from.pivot.distanceTo(desired) * 0.35 + 1.5)
    if (t === 1) this.pivot.copy(desired)
    else this.pivot.lerpVectors(this.from.pivot, desired, s)
    this.height = T.MathUtils.lerp(this.from.height, height, s) + 4 * t * (1 - t) * lift
    this.pixels = h / this.height
    const dir = look(this.yaw, this.pitch)
    const camera = this.camera
    camera.position.copy(this.pivot).addScaledVector(dir, 75)
    camera.lookAt(this.pivot)
    if (!titleFrame) {
      right.crossVectors(up, dir).normalize()
      vertical.crossVectors(dir, right)
      camera.position.addScaledVector(right, (w - fw) / (2 * this.pixels))
      camera.position.addScaledVector(vertical, (top + (h - fh) / 2 + (all ? 6 : 0)) / this.pixels)
    }
    camera.top = this.height / 2
    camera.bottom = -camera.top
    camera.right = (camera.top * w) / h
    camera.left = -camera.right
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    return {
      pixels: this.pixels,
      transitioning:
        t < 1 ||
        Math.abs(this.zoomTarget - this.zoom) > 0.001 ||
        Math.abs(this.pitch - shot.pitch) > 0.001 ||
        Math.abs(this.yaw - shot.yaw) > 0.001,
    }
  }
}

// Capture the pointer so the orbit survives leaving the canvas. A brief right
// click has no game effect. Left-drag moves the view in either camera mode.
export function orbitInput(
  host: HTMLElement,
  enabled: () => boolean,
  overview: () => boolean,
  rotate: (dx: number, dy: number) => void,
  zoom: (delta: number) => void,
  pan: (dx: number, dy: number) => void,
) {
  let drag: { id: number; x: number; y: number; ready: boolean; orbit: boolean } | undefined
  let timeout: number | undefined
  const events = new AbortController()
  const on = { signal: events.signal }
  function start() {
    if (!drag || !enabled()) return
    drag.ready = true
    host.classList.add('rotating')
  }
  function end() {
    clearTimeout(timeout)
    if (drag && host.hasPointerCapture(drag.id)) host.releasePointerCapture(drag.id)
    drag = undefined
    host.classList.remove('rotating')
  }
  host.addEventListener('contextmenu', (e) => e.preventDefault(), on)
  host.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey || !enabled() || !e.deltaY) return
      e.preventDefault()
      const pixels = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? host.clientHeight : 1)
      zoom(clamp(-pixels * 0.0019, -0.42, 0.42))
    },
    { ...on, passive: false },
  )
  host.addEventListener(
    'pointerdown',
    (e) => {
      if (drag || !enabled() || (e.button !== 2 && e.button !== 0)) return
      e.preventDefault()
      host.setPointerCapture(e.pointerId)
      const orbit = e.button === 2 || (e.pointerType === 'touch' && overview())
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, ready: false, orbit }
      if (!orbit || overview()) start()
      else timeout = window.setTimeout(start, 180)
    },
    on,
  )
  host.addEventListener(
    'pointermove',
    (e) => {
      if (!drag || drag.id !== e.pointerId) return
      const x = e.clientX - drag.x,
        y = e.clientY - drag.y
      if (!drag.ready) {
        if (Math.hypot(x, y) < 5) return
        clearTimeout(timeout)
        start()
      }
      if (!enabled()) {
        end()
        return
      }
      if (drag.orbit) rotate(x, y)
      else pan(x, y)
      drag.x = e.clientX
      drag.y = e.clientY
    },
    on,
  )
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    host.addEventListener(
      name,
      (e) => {
        if (drag?.id === e.pointerId) end()
      },
      on,
    )
  window.addEventListener('blur', end, on)
  window.addEventListener(
    'keydown',
    (e) => {
      if (!enabled() || e.altKey || e.metaKey || e.ctrlKey || document.querySelector('dialog[open]'))
        return
      if (e.key === '+' || e.key === '=' || e.key === '-') {
        e.preventDefault()
        zoom(e.key === '-' ? -0.25 : 0.25)
        return
      }
      if (!overview()) return
      const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')
      const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')
      if (dx || dy) {
        e.preventDefault()
        rotate(dx * 28, dy * 22)
      }
    },
    on,
  )
  return () => {
    end()
    events.abort()
  }
}
