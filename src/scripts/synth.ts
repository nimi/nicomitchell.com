/** A small subtractive synth. Nothing is created until the visitor asks for sound. */
type Overtone = [ratio: number, gain: number]
type Voice = {
  freq: number
  wave: OscillatorType
  cutoff: number
  decay: number
  gain: number
  attack?: number
  partials?: Overtone[]
}

const detuned: Overtone[] = [
  [1, 0.7],
  [1.004, 0.7],
]

const voices: Voice[] = [
  { freq: 587.33, wave: 'sawtooth', cutoff: 2400, decay: 0.28, gain: 0.13 },
  // inharmonic partials make the bell ring
  {
    freq: 493.88,
    wave: 'sine',
    cutoff: 5000,
    decay: 1.5,
    gain: 0.26,
    partials: [
      [1, 1],
      [2.76, 0.35],
      [5.4, 0.12],
    ],
  },
  { freq: 440, wave: 'square', cutoff: 900, decay: 0.4, gain: 0.12 },
  { freq: 369.99, wave: 'sawtooth', cutoff: 1700, decay: 0.7, gain: 0.09, attack: 0.05 },
  { freq: 146.83, wave: 'triangle', cutoff: 900, decay: 0.8, gain: 0.32, attack: 0.05 },
  { freq: 110, wave: 'sawtooth', cutoff: 520, decay: 0.5, gain: 0.24 },
]

export function createSynth() {
  const ac = new AudioContext()
  const out = new GainNode(ac, { gain: 0.5 })
  const compressor = new DynamicsCompressorNode(ac)
  const delay = new DelayNode(ac, { delayTime: 0.29 })
  const feedback = new GainNode(ac, { gain: 0.34 })
  const wet = new GainNode(ac, { gain: 0.3 })
  out.connect(compressor).connect(ac.destination)
  out.connect(delay).connect(feedback).connect(delay)
  delay.connect(wet).connect(compressor)

  return {
    resume: () => ac.resume(),
    play(r: number) {
      const v = voices[r]
      const now = ac.currentTime
      const end = now + v.decay
      const filter = new BiquadFilterNode(ac, { type: 'lowpass', frequency: v.cutoff })
      const amp = new GainNode(ac, { gain: 0 })
      amp.connect(filter).connect(out)
      filter.frequency.setValueAtTime(v.cutoff, now)
      filter.frequency.exponentialRampToValueAtTime(v.cutoff * 0.35, end)
      amp.gain.setValueAtTime(0, now)
      amp.gain.linearRampToValueAtTime(v.gain, now + (v.attack ?? 0.008))
      amp.gain.exponentialRampToValueAtTime(0.0006, end)
      for (const [ratio, gain] of v.partials ?? detuned) {
        const osc = new OscillatorNode(ac, { type: v.wave, frequency: v.freq * ratio })
        osc.connect(new GainNode(ac, { gain })).connect(amp)
        osc.start(now)
        osc.stop(end + 0.05)
      }
    },
  }
}
