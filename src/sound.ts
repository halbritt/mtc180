let audioCtx: AudioContext | undefined
let muted = false
let unlockInstalled = false

interface AudioDebugEvent {
  name: string
  ctxState: string
  currentTime: number
}

const audioDebug = {
  get state(): string {
    return audioCtx?.state ?? 'uninitialized'
  },
  unlockCount: 0,
  events: [] as AudioDebugEvent[],
}

if (typeof window !== 'undefined') {
  ;(window as unknown as { __audioDebug?: typeof audioDebug }).__audioDebug =
    audioDebug
}

function createAudioCtx(): AudioContext | undefined {
  if (typeof window === 'undefined') return undefined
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
  return audioCtx
}

export function unlockAudio(): void {
  if (muted) return
  const ctx = createAudioCtx()
  if (!ctx) return
  audioDebug.unlockCount++
  try {
    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          if (ctx.state === 'running') removeGestureListeners()
        })
        .catch(() => {})
    }
    const buf = ctx.createBuffer(1, 1, 22050)
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.connect(ctx.destination)
    src.start(0)
  } catch {
    // Ignore autoplay blocks
  }
  if (ctx.state === 'running') {
    removeGestureListeners()
  }
}

const GESTURE_EVENTS = ['pointerdown', 'keydown', 'touchstart', 'click'] as const

function onGestureUnlock(): void {
  unlockAudio()
}

function removeGestureListeners(): void {
  if (!unlockInstalled || typeof window === 'undefined') return
  unlockInstalled = false
  for (const ev of GESTURE_EVENTS) {
    window.removeEventListener(ev, onGestureUnlock, true)
  }
}

if (typeof window !== 'undefined' && !unlockInstalled) {
  unlockInstalled = true
  for (const ev of GESTURE_EVENTS) {
    window.addEventListener(ev, onGestureUnlock, { capture: true, passive: true })
  }
}

function runWithRunningCtx(name: string, fn: (ctx: AudioContext) => void): void {
  if (muted) return
  const ctx = createAudioCtx()
  if (!ctx) return
  const invoke = () => {
    if (muted) return
    try {
      fn(ctx)
      audioDebug.events.push({
        name,
        ctxState: ctx.state,
        currentTime: ctx.currentTime,
      })
    } catch {
      // Ignore audio blocks
    }
  }
  if (ctx.state === 'running') {
    invoke()
    return
  }
  const tCall = performance.now()
  try {
    void ctx
      .resume()
      .then(() => {
        if (performance.now() - tCall < 1000 && ctx.state === 'running') {
          invoke()
        }
      })
      .catch(() => {})
  } catch {
    // Ignore audio blocks
  }
}

export function isSoundMuted(): boolean {
  return muted
}

export function setSoundMuted(next: boolean): void {
  muted = next
}

export function playSearClick(): void {
  runWithRunningCtx('searClick', (ctx) => {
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
  })
}

export function playReleaseSnap(): void {
  runWithRunningCtx('releaseSnap', (ctx) => {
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
  })
}

export function playBounceThump(strength = 0.7): void {
  runWithRunningCtx('bounceThump', (ctx) => {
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
  })
}

export function playHitChime(): void {
  runWithRunningCtx('hitChime', (ctx) => {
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
  })
}
