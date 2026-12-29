export const voices = ['Lead', 'Bell', 'Horn', 'Strings', 'Cello', 'Bass']

/** Opening scores, one string per voice, 16 steps each. After these, paintings are random. */
export const presets = [
  [
    'x.....x...x.....',
    '...x........x...',
    'x.......x.....x.',
    '..x..x....x.....',
    'x...x...x....x..',
    '......x.........',
  ],
  [
    '..x....x......x.',
    'x.......x.......',
    '....x.......x...',
    'x..x...x..x.....',
    'x.....x...x.....',
    '....x........x..',
  ],
  [
    'x..........x....',
    '....x.....x.....',
    'x...x...x...x...',
    '...x...x......x.',
    '..x.......x.....',
    'x.......x.......',
  ],
]

export type Score = boolean[][]

export const fromPreset = (i: number): Score =>
  presets[i].map((row) => [...row].map((c) => c === 'x'))

/** At most two voices per step, and room between notes, so shapes don't pile up. */
export const randomScore = (): Score => {
  const score: Score = []
  for (let r = 0; r < 6; r++) {
    const row: boolean[] = []
    for (let c = 0; c < 16; c++) {
      const crowded = row.slice(-3).includes(true) || score.filter((v) => v[c]).length > 1
      row.push(!crowded && Math.random() < (c % 4 === 0 ? 0.42 : 0.24))
    }
    score.push(row)
  }
  return score
}
