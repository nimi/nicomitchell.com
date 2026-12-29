import {
  CatmullRomCurve3,
  Color,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  Path,
  PerspectiveCamera,
  RingGeometry,
  Scene,
  Shape,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three'
import type { Score } from '../lib/score'

type Colors = Record<string, string>
type Note = { group: Group; angle: number; hit: number; size: number; want: 0 | 1; dir: 1 | -1 }
export type Painting = ReturnType<typeof createPainting>

const VOICE_COLORS = ['y', 'o', 'r', 'g', 'b', 'v']
const NARROW = 700

export function createPainting(
  canvas: HTMLCanvasElement,
  score: Score,
  colors: Colors,
  redraw: () => void,
) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const scene = new Scene()
  const camera = new PerspectiveCamera(24, 2, 0.1, 200)
  const world = new Group()
  scene.add(world)

  /* ---- paint: one shared material per palette color ---- */

  const materials: Record<string, MeshBasicMaterial> = {}
  const paint = (name: string) =>
    (materials[name] ??= gouache(new MeshBasicMaterial({ color: colors[name], side: DoubleSide })))
  const target = new Color()
  const tint = (k: number) => {
    for (const name in materials) materials[name].color.lerp(target.set(colors[name]), k)
  }

  /* ---- shapes: slabs, so turning the painting shows it was built, not drawn ---- */

  const slab = (shape: Shape, color: string, depth = 0.14) =>
    new Mesh(new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 40 }), [
      paint(color),
      paint('ink'),
    ])
  const at = <T extends Object3D>(o: T, x = 0, y = 0, z = 0, angle = 0) => {
    o.position.set(x, y, z)
    o.rotation.z = angle
    return o
  }
  const bar = (length: number, width: number, color: string, x = 0, y = 0, z = 0, angle = 0) =>
    at(slab(rect(length, width), color, 0.06), x, y, z, angle)
  const checks = (cols: number, rows: number, size: number) => {
    const g = new Group()
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++)
        g.add(
          at(
            slab(rect(size, size), (i + j) % 2 ? 'ink' : 'w', 0.05),
            (i + 0.5) * size,
            (j + 0.5) * size,
          ),
        )
    return g
  }

  /** Repeatable randomness, so a note keeps its look until the next painting. */
  let seed = 0
  const random = (r: number, c: number, k: number) => {
    const x = Math.sin(r * 127.1 + c * 311.7 + k * 74.7 + seed * 19.19) * 43758.5453
    return x - Math.floor(x)
  }

  function makeNote(r: number, c: number) {
    const g = new Group()
    const q = (k: number) => random(r, c, k)
    const s = 0.62 + q(1) * 0.8
    const pick = (...names: string[]) => names[Math.floor(q(9) * names.length)]

    if (r === 0) {
      // lead: triangles
      g.add(slab(polygon([-0.75 * s, -0.7 * s], [0.8 * s, -0.7 * s], [0.1 * s, 1.1 * s]), 'y'))
      if (q(2) > 0.4)
        g.add(at(slab(circle(0.3 * s), pick('b', 'r', 'ink')), 0.1 * s, -0.2 * s, 0.3))
      if (q(3) > 0.5) g.add(bar(2.4 * s, 0.05, 'ink', 0, 0, 0.5, 0.6 + q(4)))
      if (q(5) > 0.6) {
        const small = polygon([-0.4 * s, -0.4 * s], [0.4 * s, -0.4 * s], [0, 0.5 * s])
        g.add(at(slab(small, 'p'), 0.8 * s, 0.5 * s, -0.4))
      }
    } else if (r === 1) {
      // bell: half circles, sometimes ringed
      g.add(at(slab(halfCircle(0.9 * s), 'o'), 0, 0, 0, q(2) * 2 - 1))
      g.add(
        at(slab(halfCircle(0.5 * s), pick('w', 'v', 'ink')), 0, -0.02, 0.3, q(2) * 2 - 1 + Math.PI),
      )
      if (q(3) > 0.4)
        for (let i = 0; i < 3; i++)
          g.add(
            at(slab(circle((1.15 + i * 0.17) * s, (1.1 + i * 0.17) * s), 'ink', 0.03), 0, 0, -0.2),
          )
    } else if (r === 2) {
      // horn: squares
      g.add(at(slab(rect(1.3 * s, 1.3 * s), 'r'), 0, 0, 0, q(2) * 0.9 - 0.3))
      if (q(3) > 0.35) g.add(at(checks(4, 3, 0.2 * s), 0.1 * s, -0.1 * s, 0.35, q(4) * 0.8))
      g.add(at(slab(rect(0.5 * s, 0.5 * s), pick('y', 'b', 'p')), -0.55 * s, 0.45 * s, 0.5, 0.3))
    } else if (r === 3) {
      // strings: parallel bars
      const n = 4 + Math.floor(q(2) * 3)
      for (let i = 0; i < n; i++) {
        const color = i % 3 === 2 ? 'ink' : 'g'
        g.add(bar((1.9 - i * 0.18) * s, 0.13 * s, color, 0, (i - n / 2) * 0.25 * s, i * 0.09))
      }
      g.rotation.z = q(3) * 1.6 - 0.8
      if (q(4) > 0.4) g.add(at(slab(circle(0.24 * s), pick('r', 'y', 'w')), 0.9 * s, 0.5 * s, 0.4))
    } else if (r === 4) {
      // cello: circles in circles
      g.add(slab(circle(0.95 * s), 'b'))
      g.add(at(slab(circle(0.58 * s), pick('ink', 'v', 's')), 0.12 * s, 0.1 * s, 0.3))
      g.add(at(slab(circle(0.24 * s), pick('y', 'r', 'w')), 0.2 * s, 0.12 * s, 0.6))
      if (q(3) > 0.45) g.add(at(slab(circle(1.22 * s, 1.14 * s), pick('r', 'w', 'p')), 0, 0, -0.35))
    } else {
      // bass: diamonds with a wire
      const diamond = (w: number, h: number) => polygon([0, -h], [w, 0], [0, h], [-w, 0])
      g.add(slab(diamond(0.6 * s, 0.95 * s), 'v'))
      g.add(at(slab(diamond(0.26 * s, 0.4 * s), pick('p', 'y', 'o')), 0, 0, 0.3))
      const wire = new CatmullRomCurve3([
        new Vector3(-1.2 * s, -0.4 * s, 0.4),
        new Vector3(-0.5 * s, 0.35 * s, 0.5),
        new Vector3(0.2 * s, -0.35 * s, 0.5),
        new Vector3(1.1 * s, 0.4 * s, 0.4),
      ])
      g.add(new Mesh(new TubeGeometry(wire, 60, 0.035, 6), paint('ink')))
    }
    return g
  }

  /* ---- the ground: a halo, long diagonals, three creatures ---- */

  const ground = new Group()
  world.add(ground)
  ground.add(
    at(slab(circle(2.5), 'w', 0.05), -6.3, 1.1, -2.6),
    at(slab(circle(2.1), 'p', 0.05), -6.1, 1.1, -2.3),
    at(slab(circle(1.2), 'ink', 0.05), -5.8, 1.25, -2),
    bar(15, 0.06, 'ink', -1.5, 0.2, -1.2, 0.42),
    bar(12, 0.05, 'ink', 3.6, 0.3, -1.4, -0.5),
    bar(12, 0.035, 'ink', 3.9, 0.6, -1.4, -0.44),
    bar(9, 0.11, 'r', 5.6, -0.4, -1.7, 1.05),
    at(checks(7, 4, 0.42), 4.4, -2.7, -1.9, 0.32),
    at(slab(polygon([-2.3, -1.9], [2.6, -1.2], [0.5, 2.7]), 's', 0.05), 1, -0.1, -3),
  )

  const creature = (
    body: string,
    spots: string,
    x: number,
    y: number,
    z: number,
    s: number,
    flip = 1,
  ) => {
    const g = new Group()
    const b = new Shape()
    b.moveTo(-1, 0)
    b.bezierCurveTo(-1.1, 0.9, 0.1, 1, 0.5, 0.5)
    b.bezierCurveTo(0.9, 0.1, 1.3, 0.8, 1.5, 0.3)
    b.bezierCurveTo(1.6, -0.3, 0.8, -0.2, 0.5, -0.5)
    b.bezierCurveTo(0.1, -0.9, -0.9, -0.8, -1, 0)
    g.add(slab(b, body, 0.12))
    for (let i = 0; i < 5; i++)
      g.add(bar(0.06, 0.42 + 0.08 * (i % 2), 'ink', -0.7 + i * 0.26, -0.85, 0.02, (i - 2) * 0.14))
    for (let i = 0; i < 4; i++)
      g.add(
        at(slab(circle(0.1), i % 2 ? 'w' : spots, 0.05), -0.25 + i * 0.24, 0.12 - i * 0.07, 0.16),
      )
    g.add(at(slab(circle(0.2), 'w', 0.05), -0.6, 0.2, 0.16))
    g.add(at(slab(circle(0.09), 'ink', 0.05), -0.63, 0.2, 0.24))
    g.scale.set(s * flip, s, s)
    ground.add(at(g, x, y, z))
    return g
  }
  const creatures = [
    creature('p', 'r', 7.4, 2.1, 0.8, 0.72),
    creature('g', 'y', -8.3, -1.9, 0.8, 0.62, -1),
    creature('o', 'b', 0.6, 2.55, 1, 0.42, -1),
  ]

  /* each new painting mirrors and nudges the ground */
  const home = ground.children.map((o) => ({
    o,
    x: o.position.x,
    y: o.position.y,
    angle: o.rotation.z,
    alive: creatures.includes(o as Group),
    upright: !(o instanceof Mesh), // creatures and the checkerboard never flip up behind the header
  }))
  const arrange = (k: number) => {
    const mx = seed % 2 ? -1 : 1
    const my = seed % 4 > 1 ? -1 : 1
    home.forEach(({ o, x, y, angle, alive, upright }, i) => {
      const nudge = seed ? (random(i, 3, 21) - 0.5) * 1.6 : 0
      o.position.x += (x * mx + nudge - o.position.x) * k
      o.position.y += ((upright ? y : y * my) - o.position.y) * k
      if (!alive) o.rotation.z += (angle * mx * my - o.rotation.z) * k
    })
  }

  const playhead = bar(0.05, 6.2, 'ink', 0, -0.45, 1.6)
  world.add(playhead)

  /* ---- notes ---- */

  const stepX = (c: number) => -7.8 + c * 1.04
  const voiceY = [2, 1.3, 0.5, -0.35, -1.15, -1.95]
  const live = new Map<number, Note>()
  const leaving: Note[] = []

  function sync(next: Score) {
    score = next
    score.forEach((row, r) =>
      row.forEach((on, c) => {
        const key = r * 16 + c
        let note = live.get(key)
        if (on && !note) {
          const group = makeNote(r, c)
          const size = 0.62 + random(r, c, 1) * 0.8
          group.position.set(
            stepX(c) + (random(r, c, 11) - 0.5) * 0.5,
            // tall shapes sit lower, clear of the name and nav
            Math.min(voiceY[r] + random(r, c, 12) - 0.5, 2.6 - 1.3 * size),
            (random(r, c, 13) - 0.5) * 3,
          )
          group.scale.setScalar(0.001)
          world.add(group)
          const dir = random(r, c, 14) > 0.5 ? 1 : -1
          note = { group, angle: group.rotation.z, hit: 0, size: 0.001, want: 1, dir }
          live.set(key, note)
        }
        if (note) note.want = on ? 1 : 0
      }),
    )
  }

  function fresh(next: Score, nextColors: Colors) {
    colors = nextColors
    live.forEach((note) => leaving.push(Object.assign(note, { want: 0 })))
    live.clear()
    seed++
    sync(next)
  }

  const ringGeometry = new RingGeometry(0.96, 1, 64)
  const rings: { mesh: Mesh<RingGeometry, MeshBasicMaterial>; age: number }[] = []

  function strike(r: number, c: number) {
    const note = live.get(r * 16 + c)
    if (!note) return
    note.hit = 1
    note.angle += note.dir * (r === 0 || r === 2 ? Math.PI / 6 : Math.PI / 3)
    if (rings.length > 13) return
    const color = paint(VOICE_COLORS[r]).color.clone()
    const mesh = new Mesh(
      ringGeometry,
      new MeshBasicMaterial({ color, transparent: true, side: DoubleSide }),
    )
    mesh.position.copy(note.group.position)
    mesh.position.z += 0.7
    world.add(mesh)
    rings.push({ mesh, age: 0 })
  }

  /** Returns true once a removed note has shrunk away. */
  function moveNote(note: Note, dt: number, ease: (rate: number) => number) {
    const { group } = note
    note.size += (note.want - note.size) * ease(9)
    note.hit *= dt ? Math.exp(-dt * 5) : 0
    group.scale.setScalar(Math.max(0.001, note.size * (1 + note.hit * 0.38)))
    group.rotation.z += (note.angle - group.rotation.z) * ease(7)
    group.rotation.y = note.hit * 0.7 * note.dir
    if (note.want || note.size >= 0.01) return false
    world.remove(group)
    group.traverse((o) => o instanceof Mesh && o.geometry.dispose())
    return true
  }

  /* ---- looking around ---- */

  const look = { x: 0, y: 0 }
  let drag: { x: number; from: number } | null = null
  const release = () => {
    drag = null
    look.y = 0
    redraw()
  }
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, from: look.y }
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointerup', release)
  canvas.addEventListener('pointercancel', release)
  canvas.addEventListener('pointermove', (e) => {
    if (drag) {
      look.y = Math.max(-1.25, Math.min(1.25, drag.from + (e.clientX - drag.x) * 0.005))
      redraw()
    } else if (e.pointerType === 'mouse') {
      look.y = (e.clientX / innerWidth - 0.5) * 0.42
      look.x = (e.clientY / innerHeight - 0.5) * 0.16
    }
  })

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    const narrow = w < NARROW
    const slope = Math.tan((12 * Math.PI) / 180)
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.position.y = narrow ? 0 : 0.35
    camera.position.z = Math.max(3.4 / slope, (9.2 / (slope * camera.aspect)) * (narrow ? 0.62 : 1))
    camera.updateProjectionMatrix()
    renderer.render(scene, camera) // resizing clears the canvas
  }

  /** Advance by dt seconds and render. dt of 0 jumps straight to the settled state. */
  function draw(time: number, dt: number, position: number) {
    const ease = (rate: number) => (dt ? 1 - Math.exp(-dt * rate) : 1)
    world.rotation.x += (look.x - world.rotation.x) * ease(5)
    world.rotation.y +=
      (look.y + (dt ? Math.sin(time * 0.25) * 0.05 : 0) - world.rotation.y) * ease(5)
    // phones see part of the painting at a time, so it follows the playhead
    const pan = canvas.clientWidth < NARROW && dt ? -stepX(position) * 0.42 : 0
    world.position.x += (pan - world.position.x) * ease(1.2)
    playhead.position.x = stepX(position)

    tint(ease(4))
    arrange(ease(3))
    live.forEach((note, key) => moveNote(note, dt, ease) && live.delete(key))
    for (let i = leaving.length; i--;) if (moveNote(leaving[i], dt, ease)) leaving.splice(i, 1)
    for (let i = rings.length; i--;) {
      const ring = rings[i]
      ring.age += dt * 1.3
      ring.mesh.scale.setScalar(0.6 + ring.age * 1.1)
      ring.mesh.material.opacity = Math.max(0, 1 - ring.age)
      if (ring.age < 1 && dt) continue
      world.remove(ring.mesh)
      ring.mesh.material.dispose()
      rings.splice(i, 1)
    }
    creatures.forEach((g, i) => (g.rotation.z = Math.sin(time * 0.7 + i) * 0.09))
    renderer.render(scene, camera)
  }

  sync(score)
  resize()
  new ResizeObserver(resize).observe(canvas)
  return { draw, sync, fresh, strike }
}

/* ---- outlines ---- */

function polygon(...points: [number, number][]) {
  const s = new Shape()
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
  return s
}

const rect = (w: number, h: number) =>
  polygon([-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2])

function circle(radius: number, hole = 0) {
  const s = new Shape().absarc(0, 0, radius, 0, Math.PI * 2)
  if (hole) s.holes.push(new Path().absarc(0, 0, hole, 0, Math.PI * 2, true))
  return s
}

const halfCircle = (radius: number) => new Shape().absarc(0, 0, radius, 0, Math.PI)

/** A little pigment variation, so flat color reads as paint. */
function gouache(material: MeshBasicMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPaint;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vPaint;
        float hash2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float pigment(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3. - 2. * f);
          return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x),
                     mix(hash2(i + vec2(0, 1)), hash2(i + 1.), f.x), f.y);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float grain = pigment(vPaint.xy * vec2(2.2, 9.)) * .55 + pigment(vPaint.xy * vec2(9., 38.)) * .45;
        diffuseColor.rgb *= .9 + .2 * grain;`,
      )
  }
  return material
}
