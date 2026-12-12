import { it, expect } from 'vitest'
import { Box3, Mesh, Plane, Raycaster, Vector2, Vector3 } from 'three'
import { grouped, path } from '../../src/scene/layout'
import { Director, bearing, look } from '../../src/scene/camera'
import { wheelAngle } from '../../src/scene/roulette'
import { boardModel, titleModel } from '../../src/scene/world'

it('pairs each board definition with its own distinct location and a continuous bridge', () => {
  expect(path).toHaveLength(46)
  expect(new Set(path.map(([x, z]) => JSON.stringify([x, z]))).size).toBe(46)
  for (const area of grouped) {
    expect(area.path.length).toBe(area.spaces.length)
    for (const [i, [x, z]] of area.path.entries()) {
      expect(Math.abs(x) + 0.76).toBeLessThan(area.w / 2)
      expect(Math.abs(z) + 0.76).toBeLessThan(area.d / 2)
      const id = area.spaces[i].id
      const [px, pz] = path[id - 1]
      expect([px, pz]).toEqual([area.x + x, area.z + z])
      if (id > 1) {
        const [a, b] = path[id - 2]
        const distance = Math.hypot(px - a, pz - b)
        expect(distance).toBeGreaterThan(1.5)
        if (i === 0) expect(Math.min(Math.abs(px - a), Math.abs(pz - b))).toBeLessThan(0.01)
        else expect(distance).toBeLessThan(2.6)
      }
    }
  }
})

for (const build of [boardModel, titleModel])
  it(`finite geometry and repeatable bounds for ${build.name}`, () => {
    const model = build()
    const bounds = new Box3().setFromObject(model)
    expect(bounds.equals(new Box3().setFromObject(build()))).toBe(true)
    expect(bounds.getSize(new Vector3()).y).toBeGreaterThan(5)
    let draws = 0
    model.traverse((node) => {
      if (!(node instanceof Mesh)) return
      draws++
      for (const attr of ['position', 'normal']) {
        expect(node.geometry.getAttribute(attr).array.every(Number.isFinite)).toBe(true)
      }
      expect(node.material.side).toBe(0)
    })
    expect(draws).toBeLessThan(100)
  })

it.each([0, 1, 2, 3])('keeps all 46 spaces visible to player index %i', (i) => {
  const model = boardModel()
  model.updateMatrixWorld(true)
  const { yaw, pitch } = bearing(i)
  const direction = look(yaw, pitch)
  const blocked = path.flatMap(([x, z], i) => {
    const ray = new Raycaster(new Vector3(x, 0.286, z), direction)
    return ray.intersectObject(model).length ? [i + 1] : []
  })
  expect(blocked).toEqual([])
})
it('stops every numbered sector upright beneath the pointer after deceleration', () => {
  for (let die = 1; die <= 6; die++) {
    expect(wheelAngle(die, 1) - ((die - 1) * Math.PI) / 3).toBeCloseTo(-6 * Math.PI)
    expect(wheelAngle(die, 0.5)).toBeLessThan(wheelAngle(die, 1) * 0.8)
  }
})
it('keeps both ends of every bridge anchored throughout the flight cycle', () => {
  const world = boardModel()
  const decks = world.children.filter(
    (obj) => !world.platforms.includes(obj as (typeof world.platforms)[number]),
  )
  expect(decks).toHaveLength(4)
  for (const t of [0, 0.35, 1.25, 3, 4.5, 7]) {
    world.float(t)
    world.updateMatrixWorld()
    decks.forEach((deck, i) => {
      const prev = grouped[i].spaces.at(-1)
      if (!prev) throw new Error()
      const [x, z] = path[prev.id - 1],
        [a, b] = path[prev.id]
      const length = Math.hypot(x - a, z - b) - 1.92
      for (const side of [-1, 1]) {
        const endpoint = deck.localToWorld(new Vector3((side * length) / 2, 0, 0))
        expect(endpoint.y).toBeCloseTo(world.heights[side === -1 ? i : i + 1])
      }
    })
  }
})

it.each([false, true])(
  'right-drag preserves zoom and the panned world pivot (overview %s)',
  (overview) => {
    const view = new Director()
    const size = { width: 1280, height: 843, frameWidth: 836, frameHeight: 643, top: -100 }
    const focus = new Vector3(-18, 0.72, 6)
    const update = (now: number) => view.update(now, size, focus, 3, overview, true)
    const base = update(0)
    view.magnify(0.33, overview)
    view.pan(60, 40)
    const zoomed = update(150)
    expect(zoomed.pixels).toBeGreaterThan(base.pixels)
    // The ray through the playing area's centre should hit the same ground point
    // before and after rotation, including with an asymmetric HUD.
    const ray = new Raycaster()
    function centre() {
      const v = new Vector2(
        size.frameWidth / size.width - 1,
        1 - (2 * (-size.top + size.frameHeight / 2 + (overview ? 6 : 0))) / size.height,
      )
      ray.setFromCamera(v, view.camera)
      return ray.ray.intersectPlane(
        new Plane(new Vector3(0, 1, 0), overview ? 0 : -focus.y),
        new Vector3(),
      )
    }
    const pivot = centre()
    const direction = view.camera.getWorldDirection(new Vector3())
    for (const [dx, dy] of [
      [143, 0],
      [-51, 43],
      [1032, -70],
    ]) {
      view.rotate(dx, dy)
      expect(update(400).pixels).toBeCloseTo(zoomed.pixels, 7)
      expect(centre()?.distanceTo(pivot ?? new Vector3())).toBeLessThan(1e-6)
    }
    expect(view.camera.getWorldDirection(new Vector3()).distanceTo(direction)).toBeGreaterThan(0.1)
  },
)
