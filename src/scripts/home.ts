import { palettes } from '../lib/palettes'
import { fromPreset, presets, randomScore, type Score } from '../lib/score'
import type { Painting } from './painting'
import { createSynth } from './synth'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const root = document.documentElement
const stage = $('stage')
const grid = $('grid')
const play = $('play')
const motion = $('motion')
const tempo = $<HTMLInputElement>('tempo')
const cells = [...grid.querySelectorAll<HTMLButtonElement>('.cell')]
const cell = (r: number, c: number) => cells[r * 16 + c]
const letters = [...document.querySelectorAll<HTMLElement>('h1 .l')]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

let score: Score = fromPreset(0)
let preset = 0
let palette = Number(root.dataset.palette) || 0
let painting: Painting | undefined
let synth: ReturnType<typeof createSynth> | undefined
let sound = false
let moving = !reduced.matches
let visible = true
let step = 0
let phase = 0

/* ---- score ---- */

const showScore = () =>
  score.forEach((row, r) => row.forEach((v, c) => cell(r, c).setAttribute('aria-pressed', `${v}`)))

const blip = (r: number) => sound && synth?.play(r)

let focused = [0, 0]
function focusCell(r: number, c: number) {
  cell(focused[0], focused[1]).tabIndex = -1
  focused = [r, c]
  cell(r, c).tabIndex = 0
  cell(r, c).focus()
}

grid.addEventListener('click', (e) => {
  const button = (e.target as Element).closest<HTMLElement>('.cell')
  if (!button) return
  const r = Number(button.dataset.r)
  const c = Number(button.dataset.c)
  score[r][c] = !score[r][c]
  focusCell(r, c)
  showScore()
  painting?.sync(score)
  if (score[r][c]) {
    blip(r)
    if (moving) painting?.strike(r, c)
  }
  poke()
})

const arrows: Record<string, [number, number]> = {
  ArrowRight: [0, 1],
  ArrowLeft: [0, -1],
  ArrowDown: [1, 0],
  ArrowUp: [-1, 0],
}
grid.addEventListener('keydown', (e) => {
  const d = arrows[e.key]
  if (!d) return
  e.preventDefault()
  focusCell((focused[0] + d[0] + 6) % 6, (focused[1] + d[1] + 16) % 16)
})

/* ---- palette ---- */

function showPalette() {
  const { scheme, colors } = palettes[palette]
  root.style.colorScheme = scheme
  for (const k in colors) root.style.setProperty(`--${k}`, colors[k])
  $('which').textContent = `Palette ${palette + 1} of ${palettes.length}`
}

$('fresh').addEventListener('click', () => {
  preset++
  score = preset < presets.length ? fromPreset(preset) : randomScore()
  palette = (palette + 1) % palettes.length
  try {
    localStorage.setItem('palette', String(palette))
  } catch {
    // private mode: the palette just won't be remembered
  }
  showPalette()
  showScore()
  painting?.fresh(score, palettes[palette].colors)
  poke()
})

/* ---- clock: runs for motion while on screen, or for sound anywhere on the page ---- */

function advance() {
  for (let r = 0; r < 6; r++) cell(r, step).classList.remove('now')
  step = (step + 1) % 16
  for (let r = 0; r < 6; r++) {
    cell(r, step).classList.add('now')
    if (!score[r][step]) continue
    blip(r)
    if (!moving) continue
    painting?.strike(r, step)
    const letter = letters[(step * 5 + r * 3) % letters.length]
    letter.classList.add('hit')
    setTimeout(() => letter.classList.remove('hit'), 150)
  }
}

let raf = 0
let last = 0
let time = 0
const drawing = () => moving && visible

function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  time += dt
  phase += (dt * Number(tempo.value) * 4) / 60
  while (phase >= 1) {
    phase--
    advance()
  }
  if (drawing()) painting?.draw(time, dt, step + phase)
  raf = requestAnimationFrame(frame)
}

function schedule() {
  cancelAnimationFrame(raf)
  raf = 0
  if (document.hidden || !(drawing() || sound)) return
  last = performance.now()
  raf = requestAnimationFrame(frame)
}

/** Draw a single still, so controls give feedback while motion is paused. */
function poke() {
  if (!moving) painting?.draw(time, 0, step)
}

function showMotion() {
  motion.setAttribute('aria-pressed', String(!moving))
  motion.textContent = moving ? 'Pause motion' : 'Play motion'
}

function setMotion(on: boolean) {
  moving = on
  showMotion()
  schedule()
}

motion.addEventListener('click', () => setMotion(!moving))
reduced.addEventListener('change', (e) => setMotion(!e.matches))
document.addEventListener('visibilitychange', () => {
  if (sound && !document.hidden) synth?.wake()
  schedule()
})
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting
  schedule()
}).observe(stage)

play.addEventListener('click', () => {
  sound = !sound
  if (sound) {
    synth ??= createSynth()
    synth.start().catch(console.error)
  } else {
    synth?.stop()
  }
  play.setAttribute('aria-pressed', String(sound))
  play.textContent = sound ? 'Stop sound' : 'Play sound'
  schedule()
})

showPalette()
showMotion()

/* ---- three.js arrives after the page has painted ---- */

requestAnimationFrame(() =>
  setTimeout(async () => {
    try {
      const { createPainting } = await import('./painting')
      painting = createPainting($<HTMLCanvasElement>('gl'), score, palettes[palette].colors, poke)
      painting.draw(0, 0, step)
    } catch (error) {
      console.error(error)
      root.classList.add('no-gl')
    }
  }),
)
