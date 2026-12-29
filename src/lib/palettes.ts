/**
 * One palette per painting; "New painting" moves to the next.
 * Sequencer voices: y lead, o bell, r horn, g strings, b cello, v bass.
 * w is paper, p and s are the quiet tints, and the rest are page sections.
 */
const base = [
  {
    ground: '#c3cccb',
    ink: '#22282f',
    w: '#f1f3f0',
    y: '#c8a650',
    o: '#b8755b',
    r: '#863a40',
    g: '#61796a',
    b: '#3c556d',
    v: '#6d5973',
    p: '#dcc5c0',
    s: '#a3b4ba',
    work: '#d6cdcf',
    proj: '#b5c1b3',
    deep: '#22303d',
    ondeep: '#edf0ee',
  },
  {
    ground: '#b9aec2',
    ink: '#2a2237',
    w: '#f4f1f5',
    y: '#dab97c',
    o: '#c78b70',
    r: '#8d3f59',
    g: '#6c8076',
    b: '#48527d',
    v: '#694a72',
    p: '#e3cdd3',
    s: '#9b9dba',
    work: '#a9b0c4',
    proj: '#d8c2bd',
    deep: '#33284a',
    ondeep: '#f1ecf4',
  },
  {
    ground: '#232b36',
    ink: '#e6e5de',
    w: '#2f3946',
    y: '#cfae68',
    o: '#bd7f66',
    r: '#a4525a',
    g: '#7d9a87',
    b: '#6485a3',
    v: '#8c7598',
    p: '#d9bfb9',
    s: '#4b5c6c',
    work: '#303c40',
    proj: '#423b4c',
    deep: '#cdd3d0',
    ondeep: '#232b36',
  },
  {
    ground: '#c4c5a6',
    ink: '#2a2d20',
    w: '#f3f4ea',
    y: '#cf9f3d',
    o: '#b36a41',
    r: '#783533',
    g: '#5d6c40',
    b: '#4a6a75',
    v: '#6b5262',
    p: '#dfceb9',
    s: '#a0ab8c',
    work: '#b3c0bf',
    proj: '#d9c2a5',
    deep: '#2f3a2c',
    ondeep: '#f0f1e4',
  },
  {
    ground: '#d8bcb8',
    ink: '#35212b',
    w: '#f8f2f1',
    y: '#c89b48',
    o: '#c26a50',
    r: '#8b303f',
    g: '#516c5e',
    b: '#40596b',
    v: '#73506c',
    p: '#ecdad6',
    s: '#b6999f',
    work: '#c3cbc2',
    proj: '#c2adbb',
    deep: '#46263a',
    ondeep: '#f7ecec',
  },
  {
    ground: '#8eaaa9',
    ink: '#13282d',
    w: '#eef3f1',
    y: '#d8b75f',
    o: '#c68059',
    r: '#873f3a',
    g: '#3e6a5d',
    b: '#2c4e62',
    v: '#5c5272',
    p: '#d8cfc2',
    s: '#6c8d92',
    work: '#c9cfb9',
    proj: '#a8b4c6',
    deep: '#173a42',
    ondeep: '#eaf2ef',
  },
]

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const darken = (hex: string, k: number) =>
  '#' +
  [1, 3, 5]
    .map((i) =>
      Math.round(parseInt(hex.slice(i, i + 2), 16) * k)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')

/** Large blocks of color carry text, so deepen them until light text clears WCAG AA. */
const solid = (hex: string, light: string) => {
  let k = 1
  let color = hex
  while (contrast(color, light) < 5.2) color = darken(hex, (k -= 0.03))
  return color
}

export const palettes = base.map((p) => {
  const isDark = luminance(p.ink) > luminance(p.w)
  const [light, dark] = isDark ? [p.ink, p.ground] : [p.w, p.ink]
  return {
    scheme: isDark ? 'dark' : 'light',
    colors: {
      ...p,
      light,
      dark,
      bS: solid(p.b, light),
      gS: solid(p.g, light),
      rS: solid(p.r, light),
    } as Record<string, string>,
  }
})

/** First-paint styles: palette 1, registered as colors so that changes can transition. */
export const paletteCss =
  Object.entries(palettes[0].colors)
    .map(([k, v]) => `@property --${k}{syntax:'<color>';inherits:true;initial-value:${v}}`)
    .join('') +
  `:root{color-scheme:light;${Object.entries(palettes[0].colors)
    .map(([k, v]) => `--${k}:${v}`)
    .join(';')}}`
