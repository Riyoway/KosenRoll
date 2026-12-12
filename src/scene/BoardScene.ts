import * as T from 'three'
import { active, type GameState } from '../game/events'
import { islands, offset, path, travelDelay, stepMs, type Point } from './layout'
import { boardModel, pawn, titleModel } from './world'
import { spaces } from '../content/spaces'
import { Director, bearing, look, orbitInput } from './camera'
import { addWeather } from './weather'

const up = new T.Vector3(0, 1, 0)
const direction = look(bearing(0).yaw, bearing(0).pitch)
const screenRight = new T.Vector3().crossVectors(up, direction).normalize()
const screenUp = new T.Vector3().crossVectors(direction, screenRight)
const smooth = (t: number) => t * t * (3 - 2 * t)
const clamp = (value: number) => Math.max(0, Math.min(1, value))

// Measure each component in camera space. A world-axis bounding box leaves large
// empty corners around an oblique view of the archipelago.
function frameOf(model: T.Group) {
  const box = new T.Box2()
  const mat = new T.Matrix4()
  const vertex = new T.Vector3()
  const projected = new T.Vector2()
  model.updateMatrixWorld()
  model.traverse((part) => {
    if (!(part instanceof T.Mesh)) return
    if (part.name === 'static') {
      const pos = part.geometry.getAttribute('position')
      for (let i = 0; i < pos.count; i++) {
        vertex.fromBufferAttribute(pos, i).applyMatrix4(part.matrixWorld)
        box.expandByPoint(projected.set(vertex.dot(screenRight), vertex.dot(screenUp)))
      }
      return
    }
    const instances = part instanceof T.InstancedMesh ? part.count : 1
    part.geometry.computeBoundingBox()
    const bounds = part.geometry.boundingBox
    for (let i = 0; i < instances; i++) {
      if (part instanceof T.InstancedMesh) {
        part.getMatrixAt(i, mat)
        mat.premultiply(part.matrixWorld)
      } else mat.copy(part.matrixWorld)
      for (let j = 0; j < 8; j++) {
        vertex
          .set(
            j & 1 ? bounds.max.x : bounds.min.x,
            j & 2 ? bounds.max.y : bounds.min.y,
            j & 4 ? bounds.max.z : bounds.min.z,
          )
          .applyMatrix4(mat)
        box.expandByPoint(projected.set(vertex.dot(screenRight), vertex.dot(screenUp)))
      }
    }
  })
  const mid = box.getCenter(new T.Vector2())
  return {
    center: screenRight.clone().multiplyScalar(mid.x).addScaledVector(screenUp, mid.y),
    size: box.getSize(new T.Vector2()),
  }
}
type View = { state: GameState; overview: boolean; reduced: boolean; paused: boolean }
export function createBoard(
  host: HTMLDivElement,
  title: boolean,
  onLost: () => void,
  onManual?: (manual: boolean) => void,
) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'default' })
  if (!gl) throw new Error('WebGL 2 unavailable')
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const scene = new T.Scene()
  const model = title ? titleModel() : boardModel()
  const light = new T.DirectionalLight('#fff5e9', 2.38)
  light.position.set(-28, 36, 21)
  const span = title ? 23 : 29
  light.castShadow = true
  Object.assign(light.shadow.camera, {
    left: -span,
    right: span,
    top: span,
    bottom: -span,
    near: 10,
    far: 87,
  })
  light.shadow.camera.updateProjectionMatrix()
  const shadowSize = window.innerWidth < 720 ? 1024 : 1536
  light.shadow.mapSize.set(shadowSize, shadowSize)
  light.shadow.normalBias = (span / shadowSize) * 2.2
  light.shadow.bias = -0.00018
  light.shadow.radius = 2
  const sky = new T.HemisphereLight('#ddecff', '#ffc9d6', 1.69)
  scene.add(sky, light, model)
  const portal = new T.PointLight('#20ecff', 2.75, 2.8)
  if (title) portal.position.set(13.875, 0.8, 8.27)
  else portal.position.set(-12.56, 0.84, -10.85)
  scene.add(portal)
  const frame = title ? frameOf(model) : undefined
  const weather = addWeather(scene, model, title)
  // Architecture and trees are rigid on each island. Sample the initial
  // shadow map in that island's resting coordinates as it bobs up and down.
  const offsets = model.platforms.map((platform) => {
    const offset = { value: 0 }
    platform.traverse((part) => {
      if (!(part instanceof T.Mesh) || !part.receiveShadow) return
      part.material.onBeforeCompile = (shader: {
        uniforms: Record<string, T.IUniform>
        vertexShader: string
      }) => {
        shader.uniforms.islandRise = offset
        shader.vertexShader = `uniform float islandRise;\n${shader.vertexShader.replace(
          '#include <shadowmap_vertex>',
          `#ifdef USE_SHADOWMAP
            worldPosition.y -= islandRise;
            #endif
            #include <shadowmap_vertex>
            #ifdef USE_SHADOWMAP
            worldPosition.y += islandRise;
            #endif`,
        )}`
      }
    })
    return offset
  })
  let restingHeights: number[] | undefined
  const director = new Director()
  const camera = director.camera
  const marker = new T.Mesh(
    new T.TorusGeometry(0.79, 0.043, 8, 40),
    new T.MeshBasicMaterial({ color: 0xffffff }),
  )
  marker.rotation.x = Math.PI / 2
  if (!title) scene.add(marker)
  const pieces: T.Group[] = []
  const nodes: HTMLSpanElement[] = []
  function mark(cls: string, text: string, parent: HTMLElement = host) {
    const el = document.createElement('span')
    el.className = cls
    el.textContent = text
    el.setAttribute('aria-hidden', 'true')
    nodes.push(el)
    parent.append(el)
    return el
  }
  const layers = title ? [] : islands.map(() => mark('label-layer', ''))
  const years = layers.map((layer, i) => mark('year-label', `${i + 1}年`, layer))
  const numbers = title ? [] : spaces.map((s) => mark('tile-label', String(s.id), layers[s.year - 1]))
  let labelsDirty = true
  const labelCamera = new T.Matrix4()
  const visibleLayer = layers.map(() => false)
  const region = new T.Vector3()
  const focus = new T.Vector3()
  const nextCenter = new T.Vector3()
  const viewport = { width: 0, height: 0, frameWidth: 0, frameHeight: 0, top: 0 }
  const badges: HTMLSpanElement[] = []
  host.prepend(canvas)
  let view: View | undefined
  let request = 0,
    start = 0,
    elapsed = 0,
    lastFrame = 0,
    motion = 0,
    handoff = 0
  let w = 0,
    h = 0
  // Keep labels and controls at native CSS resolution. Only the WebGL buffer
  // adapts, and only after sustained over-budget frames (never a single hitch).
  let ratio = 1,
    nativeRatio = 1,
    slowFrames = 0,
    fastFrames = 0
  function resizeBuffer(next: number) {
    ratio = next
    slowFrames = fastFrames = 0
    renderer.setDrawingBufferSize(w, h, ratio)
  }
  function adapt(dt: number) {
    slowFrames = dt > 52 && dt < 500 ? slowFrames + 1 : 0
    fastFrames = dt > 0 && dt < 39 ? fastFrames + 1 : 0
    const floor = Math.min(nativeRatio, w >= 720 ? 0.8 : 1)
    if (slowFrames >= 10 && ratio > floor) resizeBuffer(Math.max(floor, ratio * 0.8))
    else if (fastFrames >= 150 && ratio < nativeRatio) resizeBuffer(Math.min(nativeRatio, ratio * 1.15))
  }
  const screen = new T.Vector3()
  function position(node: HTMLElement, x: number, y: number, z: number, dx = 0, dy = 0) {
    screen.set(x, y, z).project(camera)
    const hidden = Math.abs(screen.x) > 1.09 || Math.abs(screen.y) > 1.25
    if (node.hidden !== hidden) node.hidden = hidden
    if (!hidden)
      node.style.transform = `translate(-50%,-50%) translate(${(((screen.x + 1) * w) / 2 + dx).toFixed(1)}px,${(((1 - screen.y) * h) / 2 + dy).toFixed(1)}px)`
    return !hidden
  }
  function updateLabels(pixels: number, all: boolean, moving: boolean, state: GameState) {
    if (labelsDirty || !labelCamera.equals(camera.matrixWorld) || numberScale !== pixels) {
      labelCamera.copy(camera.matrixWorld)
      numberScale = pixels
      labelsDirty = false
      visibleLayer.fill(false)
      host.style.setProperty('--number-size', `${Math.max(9, Math.min(18, pixels * 0.63))}px`)
      numbers.forEach((node, i) => {
        if (!all && !moving && state.players.some((p) => p.position === i + 1)) {
          node.hidden = true
        } else if (position(node, path[i][0], 0.29, path[i][1])) visibleLayer[spaces[i].year - 1] = true
      })
      years.forEach((node, i) => {
        if (!all) node.hidden = true
        else if (position(node, islands[i].x, w < 500 ? 4.4 : 3.47, islands[i].z - 1))
          visibleLayer[i] = true
      })
    }
    // For an upright orthographic camera the entire island shifts by the
    // same number of CSS pixels along screen Y, including its label layer.
    const scale = -pixels * camera.matrixWorld.elements[5]
    layers.forEach((layer, i) => {
      if (visibleLayer[i])
        layer.style.transform = `translateY(${(scale * model.heights[i]).toFixed(2)}px)`
    })
  }
  let numberScale = 0
  function render(now: number) {
    request = 0
    if (!view || !w || !h || document.hidden) return
    const { state, overview, reduced, paused } = view
    const { stage, players } = state
    const current = active(state)
    const all = overview || title
    const activeAnimation = !reduced && !paused && !document.hidden
    const idle = stage.kind !== 'moving' && now - handoff > 850 && !host.classList.contains('rotating')
    if (activeAnimation && idle && now - lastFrame < 31) {
      schedule()
      return
    }
    if (activeAnimation) {
      const dt = now - lastFrame
      motion += Math.max(0, Math.min(0.1, dt * 0.001))
      if (idle && lastFrame > 0) adapt(dt)
    }
    lastFrame = now
    if (!paused) elapsed = Math.max(0, now - start)
    const moving = stage.kind === 'moving' && !reduced
    const last = stage.kind === 'moving' ? stage.to : current.position
    const steps = last - current.position
    const progress = moving ? clamp((elapsed - travelDelay) / (steps * stepMs)) : 1
    const distance = progress * steps
    const t = distance % 1
    const index = current.position - 1 + Math.floor(distance)
    const end = Math.min(last - 1, index + 1)
    const a = path[index]
    const b = path[end]
    const center: Point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    const island = islands[spaces[index].year - 1]
    const next = islands[spaces[end].year - 1]
    region.set(island.x, 0.72, island.z).lerp(nextCenter.set(next.x, 0.72, next.z), smooth(t))
    focus.set(center[0], 0.86, center[1]).lerp(region, 0.46)
    const { pixels, transitioning } = director.update(
      now,
      viewport,
      focus,
      state.current,
      overview,
      reduced,
      frame,
    )
    weather(reduced ? 0 : motion, camera)
    portal.position.y = 0.82 + model.heights[title ? 2 : 4]
    restingHeights ??= model.heights.slice()
    for (let i = 0; i < offsets.length; i++) offsets[i].value = model.heights[i] - restingHeights[i]
    const level = (i: number) => model.heights[spaces[i].year - 1]
    if (!title) {
      marker.material.color.set(current.color)
      marker.position.set(center[0], level(index) + 0.245, center[1])
      marker.scale.setScalar(1.04 + 0.035 * Math.sin(motion * 3.65))
      marker.visible = !moving
      updateLabels(pixels, all, moving, state)
      players.forEach((p, i) => {
        const travel = moving && p === current
        const group = players.filter((other) => other.position === p.position)
        const [dx, dz] = offset(group.indexOf(p), group.length)
        const [x, z] = travel ? center : path[p.position - 1]
        const mesh = pieces[i]
        const shift = travel ? Math.max(0, 1 - distance * 2) : 1
        const scale = group.length > 1 && (!travel || distance === 0) ? 0.6 : 0.84
        mesh.scale.setScalar(scale)
        mesh.position.set(
          x + dx * shift,
          0.274 +
            (travel
              ? T.MathUtils.lerp(level(index), level(end), t) + Math.sin(t * Math.PI) * 0.57
              : level(p.position - 1)) +
            (p === current && !moving && !reduced
              ? 0.32 * Math.sin(Math.PI * clamp((now - handoff - 220) / 420))
              : 0),
          z + dz * shift,
        )
        const label = badges[i]
        if ((all || group.length > 1) && !travel) {
          position(
            label,
            x,
            level(p.position - 1) + 0.29,
            z,
            (group.indexOf(p) - (group.length - 1) / 2) * (all ? 16 : w < 600 ? 23 : 31),
            all ? 13 : -pixels * 1.04 - 17,
          )
        } else {
          position(
            label,
            mesh.position.x,
            mesh.position.y + 1.55 * scale + Math.min(0.56, 17 / pixels),
            mesh.position.z,
          )
        }
        label.classList.toggle('active', p === current)
        label.classList.toggle('compact', all)
        label.classList.toggle('together', group.length > 1 && !all)
      })
    }
    renderer.render(scene, camera)
    if (import.meta.env.DEV) {
      const info = renderer.info
      canvas.dataset.render = JSON.stringify({
        calls: info.render.calls,
        triangles: info.render.triangles,
        geometries: info.memory.geometries,
      })
    }
    if (activeAnimation || (!reduced && transitioning && !paused)) schedule()
  }
  function schedule() {
    if (!request) request = requestAnimationFrame(render)
  }
  const observer = new ResizeObserver(() => {
    w = host.clientWidth
    h = host.clientHeight
    if (w && h) {
      viewport.width = w
      viewport.height = h
      viewport.frameWidth = host.parentElement?.clientWidth || w
      viewport.frameHeight = host.parentElement?.clientHeight || h
      viewport.top = host.offsetTop
      labelsDirty = true
      nativeRatio = Math.min(devicePixelRatio, w < 720 ? 1.75 : 1.5, Math.sqrt(2_500_000 / (w * h)))
      resizeBuffer(nativeRatio)
      director.resize()
      schedule()
    }
  })
  observer.observe(host)
  const visibility = () => {
    if (document.hidden) cancelAnimationFrame(request)
    request = 0
    lastFrame = performance.now()
    if (!document.hidden) schedule()
  }
  document.addEventListener('visibilitychange', visibility)
  const zoom = (delta: number) => {
    director.magnify(delta, !!view?.overview)
    onManual?.(true)
    schedule()
  }
  const stopInput = title
    ? undefined
    : orbitInput(
        host,
        () =>
          !!view &&
          !view.paused &&
          view.state.stage.kind !== 'moving' &&
          view.state.stage.kind !== 'puzzle',
        () => !!view?.overview,
        (dx, dy) => {
          director.rotate(dx, dy)
          onManual?.(true)
          schedule()
        },
        zoom,
        (dx, dy) => {
          director.pan(dx, dy)
          onManual?.(true)
          schedule()
        },
      )

  canvas.addEventListener('webglcontextlost', onLost)
  let diagnostic: T.Material | undefined
  if (import.meta.env.DEV) {
    const mode = new URLSearchParams(location.search).get('scene')
    if (mode === 'clay' || mode === 'sun' || mode === 'color') portal.visible = false
    if (mode === 'clay' || mode === 'sun') {
      diagnostic = new T.MeshStandardMaterial({ color: 0xdddddd, roughness: 1 })
      scene.overrideMaterial = diagnostic
      model.traverse((node) => {
        if (node instanceof T.InstancedMesh) node.instanceColor = null
      })
      if (mode === 'sun') sky.intensity = 0.18
    }
    if (mode === 'wire') {
      diagnostic = new T.MeshBasicMaterial({ wireframe: true })
      scene.overrideMaterial = diagnostic
    }
    if (mode === 'color') {
      light.intensity = 0
      sky.intensity = 0
      scene.add(new T.AmbientLight('#ffffff', Math.PI))
    }
  }
  function follow() {
    director.handoff(performance.now(), false)
    onManual?.(false)
    schedule()
  }
  return {
    zoom,
    follow,
    update(next: View) {
      labelsDirty = true
      const now = performance.now()
      if (!title && !pieces.length) {
        for (const p of next.state.players) {
          const shape = pawn(p.color)
          pieces.push(shape)
          scene.add(shape)
          const label = mark('piece-label', String(p.id))
          const photo = document.createElement('span')
          photo.className = 'face'
          photo.dataset.player = String(p.id)
          const number = document.createElement('b')
          number.textContent = String(p.id)
          label.replaceChildren(photo, number)
          label.style.backgroundColor = p.color
          badges.push(label)
        }
      }
      if (next.overview !== view?.overview || next.state.turn !== view?.state.turn) {
        director.handoff(now, next.overview)
        onManual?.(false)
        handoff = now
      }
      if (next.state.stage !== view?.state.stage) {
        if (next.state.stage.kind === 'moving' && !next.overview) follow()
        start = now
        elapsed = 0
      } else if (view?.paused && !next.paused) start = now - elapsed
      view = next
      schedule()
    },
    dispose() {
      observer.disconnect()
      document.removeEventListener('visibilitychange', visibility)
      stopInput?.()
      cancelAnimationFrame(request)
      canvas.removeEventListener('webglcontextlost', onLost)
      const materials = new Set<T.Material>()
      scene.traverse((node) => {
        if (node instanceof T.Mesh) {
          node.geometry.dispose()
          node.material.map?.dispose()
          materials.add(node.material)
          if (node instanceof T.InstancedMesh) node.dispose()
        }
      })
      for (const m of materials) m.dispose()
      diagnostic?.dispose()
      light.shadow.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      for (const node of nodes) node.remove()
      canvas.remove()
    },
  }
}
