let audioCtx: AudioContext | undefined
let muted = false

function getCtx(): AudioContext | undefined {
  if (muted || typeof window === 'undefined') return undefined
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  if (!Ctor) return undefined
  if (!audioCtx) {
    try {
      audioCtx = new Ctor()
    } catch {
      return undefined
    }
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

export function isSoundMuted(): boolean {
  return muted
}

export function setSoundMuted(next: boolean): void {
  muted = next
}

export function playSearClick(): void {
  const ctx = getCtx()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(1150, now)
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.045)
    gain.gain.setValueAtTime(0.14, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.055)
  } catch {
    // Ignore audio blocks
  }
}

export function playReleaseSnap(): void {
  const ctx = getCtx()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(240, now)
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.14)
    gain.gain.setValueAtTime(0.18, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.17)
  } catch {
    // Ignore audio blocks
  }
}

export function playBounceThump(strength = 0.7): void {
  const ctx = getCtx()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(140, now)
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.09)
    gain.gain.setValueAtTime(Math.min(0.2, Math.max(0.03, 0.14 * strength)), now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.11)
  } catch {
    // Ignore audio blocks
  }
}

export function playHitChime(): void {
  const ctx = getCtx()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    for (const [idx, freq] of [523.25, 659.25, 783.99].entries()) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const t0 = now + idx * 0.065
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, t0)
      gain.gain.setValueAtTime(0.11, t0)
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.25)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t0)
      osc.stop(t0 + 0.26)
    }
  } catch {
    // Ignore audio blocks
  }
}
