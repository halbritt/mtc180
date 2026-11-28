import { createField } from './field'
import { renderTelemetryHud } from './hud'
import { mountModelControls } from './model-controls'
import {
  defaultAdjustments,
  listLauncherModels,
  type AdjustmentValues,
  type LauncherModel,
} from './models'
import { autoSight } from './physics/autosight'
import { evaluatePractice, type PracticeTarget } from './physics/practice'
import {
  createNominalEnv,
  simulateShot,
  type FullSimulationResult,
} from './physics/simulate'
import { measure, type Sample, type Target } from './physics/telemetry'
import { mountPractice } from './practice-controls'
import { mountReplay } from './replay-controls'
import { mountScorecard, updateScorecardTrace } from './scorecard'
import { mountShootoutPanel } from './shootout-panel'
import { isSoundMuted, playHitChime, setSoundMuted } from './sound'

const fieldHost = document.querySelector<HTMLElement>('#field')!
const metrics = document.querySelector<HTMLDListElement>('#metrics')!
const hud = document.querySelector<HTMLElement>('#hud')
const source = document.querySelector<HTMLElement>('#source')!
const errorBox = document.querySelector<HTMLElement>('#error')!
const file = document.querySelector<HTMLInputElement>('#file')!
const camera = document.querySelector<HTMLSelectElement>('#camera')!
const replaySpeed = document.querySelector<HTMLSelectElement>('#replay-speed')!
const simControlsHost = document.querySelector<HTMLElement>('#simulator-controls')!
const envControlsHost = document.querySelector<HTMLElement>('#env-controls')!
const shootoutHost = document.querySelector<HTMLElement>('#shootout-panel')!
const engDrawer = document.querySelector<HTMLElement>('#engineering-drawer')!
const engToggle = document.querySelector<HTMLButtonElement>('#eng-toggle')!
const engClose = document.querySelector<HTMLButtonElement>('#eng-close')!
const soundToggle = document.querySelector<HTMLButtonElement>('#sound-toggle')!
const gameTopbar = document.querySelector<HTMLElement>('.game-topbar')!
const helpToggle = document.querySelector<HTMLButtonElement>('#help-toggle')!
const helpPanel = document.querySelector<HTMLElement>('#help-panel')!
const helpClose = document.querySelector<HTMLButtonElement>('#help-close')!
const gameModeBtn = document.querySelector<HTMLButtonElement>('#game-mode-btn')!
const gameTargetPill = document.querySelector<HTMLElement>('#game-target-pill')!
const nextTargetTopBtn = document.querySelector<HTMLButtonElement>('#next-target-topbar')!
const gameScorePill = document.querySelector<HTMLElement>('#game-score-pill')!
const resetGameBtn = document.querySelector<HTMLButtonElement>('#reset-game-btn')!
const shotBanner = document.querySelector<HTMLElement>('#shot-banner')!
const shotBannerTitle = document.querySelector<HTMLElement>('#shot-banner-title')!
const shotBannerDetail = document.querySelector<HTMLElement>('#shot-banner-detail')!
const watchAgainBtn = document.querySelector<HTMLButtonElement>('#watch-again-btn')!
const slowmoBtn = document.querySelector<HTMLButtonElement>('#slowmo-btn')!
const nextTargetBtn = document.querySelector<HTMLButtonElement>('#next-target-btn')!
const loadExampleBtn = document.querySelector<HTMLButtonElement>('#load-example-btn')!

function syncTopOffset() {
  const bottom = Math.ceil(gameTopbar.getBoundingClientRect().bottom + 8)
  document.documentElement.style.setProperty('--topbar-bottom', `${Math.max(58, bottom)}px`)
}
if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(syncTopOffset).observe(gameTopbar)
}
window.addEventListener('resize', syncTopOffset)

function setHelpOpen(open: boolean) {
  syncTopOffset()
  helpPanel.hidden = !open
  helpToggle.setAttribute('aria-expanded', String(open))
}
helpToggle.addEventListener('click', () => setHelpOpen(Boolean(helpPanel.hidden)))
helpClose.addEventListener('click', () => setHelpOpen(false))
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !helpPanel.hidden) setHelpOpen(false)
})

function setDrawerOpen(open: boolean) {
  if (open) setHelpOpen(false)
  engDrawer.classList.toggle('is-open', open)
  engDrawer.setAttribute('aria-hidden', String(!open))
  engToggle.setAttribute('aria-expanded', String(open))
}
engToggle.addEventListener('click', () => setDrawerOpen(!engDrawer.classList.contains('is-open')))
engClose.addEventListener('click', () => setDrawerOpen(false))

try {
  if (window.localStorage.getItem('mtc180_help_seen_v1') !== '1') {
    setHelpOpen(true)
    window.localStorage.setItem('mtc180_help_seen_v1', '1')
  }
} catch {
  // Ignore storage restrictions
}

soundToggle.addEventListener('click', () => {
  const next = !isSoundMuted()
  setSoundMuted(next)
  soundToggle.setAttribute('aria-pressed', String(!next))
  soundToggle.textContent = next ? 'Sound Off' : 'Sound On'
})

let field: ReturnType<typeof createField> | undefined
const syncAimBtnLabel = (viewName: string) => {
  if (typeof simControls !== 'undefined') {
    simControls.setAimViewButtonText(viewName === 'behind' ? 'Down the Line' : 'Behind Target')
  }
}
try {
  field = createField(fieldHost, (v) => {
    camera.value = v
    syncAimBtnLabel(v)
  })
} catch (error) {
  console.error('Field renderer failed to initialize', error)
  const message = document.createElement('p')
  message.textContent =
    'The 3D view requires WebGL. Trace measurements are available below.'
  fieldHost.replaceChildren(message)
  camera.disabled = true
}

const loadReplay = field
  ? mountReplay(
      field.setCursor,
      (playing) => {
        if (playing) field?.playArmAnimation()
        else field?.stopArmAnimation()
      },
      () => {
        field?.finishPlayback()
      }
    )
  : undefined
replaySpeed.addEventListener('change', () => {
  field?.setReplaySpeed(Number(replaySpeed.value))
})

type TraceState = {
  samples: Sample[]
  measurements: ReturnType<typeof measure>
  sim?: FullSimulationResult
  model?: LauncherModel
  target?: Target
}
let current: TraceState | undefined
let shotSeedCounter = 0
let currentRequest = 0

let gameMode: 'day2' | 'day1' | 'practice_offset' = 'day2'
let gameScore = 0
let gameShots = 0
const PIN_PRESETS_M = [3.2, 4.0, 4.8, 5.5, 6.2]
let pinIndex = 2
interface PinSpec {
  distM: number
  offsetY: number
  hit: boolean | null
}
let roundPins: [PinSpec, PinSpec] = [
  { distM: 4.8, offsetY: 0, hit: null },
  { distM: 3.2, offsetY: 0, hit: null },
]
let activePinSlot: 0 | 1 = 0
let nextRoundPreview: [Omit<PinSpec, 'hit'>, Omit<PinSpec, 'hit'>] = [
  { distM: 3.8, offsetY: 0 },
  { distM: 5.1, offsetY: 0 },
]
const rangeCache = new Map<string, [number, number]>()
let lastPlayedShot:
  | {
      shot: FullSimulationResult
      model: LauncherModel
      adj: AdjustmentValues
      trapCount: number
      target: Target
    }
  | undefined

function getTeeOriginX(rawShot: FullSimulationResult, adj: AdjustmentValues): number {
  const yawRad = ((adj.yawDeg ?? 0) * Math.PI) / 180
  return rawShot.release.posM[0] * Math.cos(yawRad) + rawShot.release.posM[1] * Math.sin(yawRad)
}

function getModelReachableRangeM(model: LauncherModel): [number, number] {
  const envNow = simControls.getEnv()
  const trapCount = simControls.getTrapCount(model.id)
  const key = `${model.id}|${trapCount}|${(envNow.energyPerTrapJ ?? 0.71).toFixed(3)}|${envNow.turfEn.toFixed(2)}|${envNow.turfMuR.toFixed(3)}|${envNow.projectile ?? 'golf_ball'}`
  const cached = rangeCache.get(key)
  if (cached) return cached

  const defaults: AdjustmentValues = {}
  for (const d of model.adjustments) defaults[d.id] = d.id === 'yawDeg' ? 0 : d.defaultValue
  const discreteDefs = model.adjustments.filter((d) => d.kind === 'discrete' && d.options?.length)
  const contDefs = model.adjustments.filter((d) => d.kind === 'continuous' && d.id !== 'yawDeg')

  const pickOpts = (opts: readonly number[]) =>
    opts.length <= 2 ? [...opts] : [opts[0], opts[Math.floor(opts.length / 2)], opts[opts.length - 1]]
  let combos: AdjustmentValues[] = [{ ...defaults }]
  for (const d of discreteDefs) {
    const vals = pickOpts(d.options!)
    combos = combos.flatMap((c) => vals.map((v) => ({ ...c, [d.id]: v })))
    if (combos.length > 9) combos = combos.filter((_, i) => i % 2 === 0 || i === combos.length - 1)
  }
  if (discreteDefs.length === 0 && contDefs.length > 0) {
    for (const d of contDefs.slice(0, 2)) {
      const vals = [d.min, d.defaultValue, d.max]
      combos = combos.flatMap((c) => vals.map((v) => ({ ...c, [d.id]: v })))
    }
  }
  const detEnv = {
    ...envNow,
    trapCount: model.topology === 'gravity_trebuchet' ? undefined : trapCount,
    energyVarianceJ: 0,
    energyVariancePerTrapJ: 0,
    turfScatterSigmaRad: 0,
    deterministic: true,
    dtS: 0.0005,
  }
  let minM = Infinity
  let maxM = -Infinity
  for (const adj of combos.slice(0, 12)) {
    const res = simulateShot(model, adj, detEnv, { x: 4, y: 0 }, 1)
    if (res.release.leftCradle && res.release.reachable !== false) {
      const m = measure(res.trace)
      minM = Math.min(minM, m.total)
      maxM = Math.max(maxM, m.total)
    }
  }
  const out: [number, number] =
    Number.isFinite(minM) && Number.isFinite(maxM) ? [minM, maxM] : [1.0, 5.5]
  rangeCache.set(key, out)
  return out
}

function drawRoundPins(
  model: LauncherModel,
  mode: 'day2' | 'day1' | 'practice_offset',
  initialBoot = false
): [Omit<PinSpec, 'hit'>, Omit<PinSpec, 'hit'>] {
  const [rawMin, rawMax] = getModelReachableRangeM(model)
  const lo = Math.round(Math.max(0.7, rawMin + 0.12) * 20) / 20
  const hi = Math.round(Math.max(lo + 0.4, rawMax - 0.12) * 20) / 20
  const round5 = (x: number) => Math.round(x * 20) / 20
  if (initialBoot) {
    if (model.id === 'v51_cord_horn' && mode === 'day2') {
      const clampD = (d: number) => round5(Math.min(hi, Math.max(lo, d)))
      return [
        { distM: clampD(4.8), offsetY: 0 },
        { distM: clampD(3.2), offsetY: 0 },
      ]
    }
    const off = mode === 'practice_offset' ? 0.4 : 0
    return [
      { distM: round5(lo + (hi - lo) * 0.72), offsetY: off },
      { distM: round5(lo + (hi - lo) * 0.28), offsetY: -off },
    ]
  }
  let d1 = round5(lo + Math.random() * (hi - lo))
  let d2 = round5(lo + Math.random() * (hi - lo))
  const minGap = Math.min(0.8, (hi - lo) * 0.45)
  for (let i = 0; i < 16 && Math.abs(d1 - d2) < minGap; i++) {
    d2 = round5(lo + Math.random() * (hi - lo))
  }
  if (Math.abs(d1 - d2) < minGap) {
    d1 = round5(lo + (hi - lo) * 0.25)
    d2 = round5(lo + (hi - lo) * 0.75)
  }
  const mkOff = () =>
    mode === 'practice_offset'
      ? round5((Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.5))
      : 0
  return [
    { distM: d1, offsetY: mkOff() },
    { distM: d2, offsetY: mkOff() },
  ]
}

function updateGameHud(targetX: number) {
  gameModeBtn.textContent =
    gameMode === 'day2'
      ? 'Day 2 · Accuracy'
      : gameMode === 'day1'
        ? 'Day 1 · Distance'
        : 'Practice · Offset (non-rubric)'
  const otherSlot: 0 | 1 = activePinSlot === 0 ? 1 : 0
  const upcomingDistM =
    gameMode === 'day1'
      ? PIN_PRESETS_M[(pinIndex + 1) % PIN_PRESETS_M.length]
      : activePinSlot === 0
        ? roundPins[1].distM
        : nextRoundPreview[0].distM
  const moveText = `Move pin (${upcomingDistM.toFixed(2)} m)`
  nextTargetTopBtn.textContent = moveText
  nextTargetBtn.textContent = moveText

  if (gameMode === 'day1') {
    gameTargetPill.textContent = 'Goal 5.0+ m'
  } else if (gameMode === 'day2') {
    gameTargetPill.textContent = `Pin ${activePinSlot + 1}/2: ${targetX.toFixed(2)} m · Other: ${roundPins[otherSlot].distM.toFixed(2)} m`
  } else {
    const oy = roundPins[activePinSlot].offsetY
    const offStr =
      Math.abs(oy) < 0.01 ? '0.00 m' : oy > 0 ? `${oy.toFixed(2)} m L` : `${Math.abs(oy).toFixed(2)} m R`
    gameTargetPill.textContent = `Offset Pin: ${targetX.toFixed(2)} m (${offStr})`
  }
  gameScorePill.textContent = `Score ${gameScore} · Shots ${gameShots}`
  syncTopOffset()
}

const practice = mountPractice((target) => {
  if (current) {
    renderTelemetryHud(metrics, hud, {
      measurements: current.measurements,
      practiceTarget: target,
      sim: current.sim,
      model: current.model,
      trapCount: simControls.getTrapCount(current.model?.id),
      energyPerTrapJ: simControls.getEnv().energyPerTrapJ,
      energyVariancePerTrapJ: simControls.getEnv().energyVariancePerTrapJ,
    })
  }
  field?.setPractice(target)
})

const models = listLauncherModels()
const modelNames: Record<string, string> = Object.fromEntries(
  models.map((m) => [m.id, m.name])
)

function getPinConfig(pinDistM: number) {
  const activePin = roundPins[activePinSlot]
  const otherSlot: 0 | 1 = activePinSlot === 0 ? 1 : 0
  const otherPin = roundPins[otherSlot]
  const pinRadiusM = gameMode === 'day1' ? 0.08 : simControls.getPinRadiusM()
  const pinOffsetY = gameMode === 'practice_offset' ? activePin.offsetY : 0
  return {
    pinDistM: gameMode === 'day1' ? 5.0 : pinDistM,
    pinOffsetY,
    pinRadiusM,
    pinLabel:
      gameMode === 'day1'
        ? '5.00 m line'
        : gameMode === 'day2'
          ? `Pin ${activePinSlot + 1}/2 · ${pinDistM.toFixed(2)} m`
          : `Pin · ${pinDistM.toFixed(2)} m`,
    secondaryPinSpec:
      gameMode === 'day1'
        ? undefined
        : {
            distM: otherPin.distM,
            offsetY: gameMode === 'practice_offset' ? otherPin.offsetY : 0,
            radiusM: pinRadiusM,
            label: `Pin ${otherSlot + 1}/2 · ${otherPin.distM.toFixed(2)} m`,
          },
  }
}

function withUnifiedOrigin(
  rawShot: FullSimulationResult,
  pinDistM: number,
  pinOffsetY: number,
  teeOriginX: number,
  pinRadiusM: number
) {
  const relTarget: Target = { x: teeOriginX + pinDistM, y: pinOffsetY }
  const m = measure(rawShot.trace, relTarget)
  const rubricAccuracyPts =
    m.radialError !== null && m.radialError <= pinRadiusM ? 5 : 0
  const shot: FullSimulationResult = {
    ...rawShot,
    rubricAccuracyPts,
    rubricTotalProjectedPts:
      rawShot.rubricTotalProjectedPts -
      rawShot.rubricAccuracyPts +
      rubricAccuracyPts,
  }
  return { shot, relTarget }
}

function recordShotUi(
  shot: FullSimulationResult,
  model: LauncherModel,
  adj: AdjustmentValues,
  target: Target,
  trialName: string,
  scoreRound: boolean
) {
  currentRequest++
  const measurements = measure(shot.trace, target)
  const trapCount = simControls.getTrapCount(model.id)
  const envNow = simControls.getEnv()
  current = {
    samples: shot.trace,
    measurements,
    sim: shot,
    model,
    target,
  }
  if (practice.active) evaluatePractice(shot.trace, practice.active, 'contact')
  renderTelemetryHud(metrics, hud, {
    measurements,
    practiceTarget: practice.active,
    sim: shot,
    model,
    trapCount,
    energyPerTrapJ: envNow.energyPerTrapJ,
    energyVariancePerTrapJ: envNow.energyVariancePerTrapJ,
  })
  loadReplay?.(shot.trace, false)
  const settingLabel = model.adjustments
    .map((d) => `${d.id}=${adj[d.id]}`)
    .join(', ')
  practice.record(
    {
      name: trialName,
      design: model.name,
      setting: settingLabel,
      samples: shot.trace,
    },
    false
  )
  updateScorecardTrace(measurements.carry, measurements.total)
  source.textContent = `${model.name} (${trapCount} traps, ${settingLabel})`
  errorBox.hidden = true

  if (scoreRound) {
    gameShots++
    const radialErr = measurements.radialError ?? 99
    if (gameMode === 'day2') {
      const hit = radialErr <= 0.5
      if (hit) {
        gameScore += 5
        playHitChime()
        shotBannerTitle.textContent = `BULLSEYE! +5 pts · ${measurements.total.toFixed(2)} m`
      } else {
        shotBannerTitle.textContent = `Missed by ${radialErr.toFixed(2)} m · Total ${measurements.total.toFixed(2)} m`
      }
    } else {
      const pts = Math.min(10, Math.floor(Math.max(0, measurements.total)) * 2)
      gameScore += pts
      if (pts >= 8) playHitChime()
      shotBannerTitle.textContent = `${measurements.total.toFixed(2)} m · +${pts} Day-1 pts`
    }
    shotBannerDetail.textContent = `Carry ${measurements.carry.toFixed(2)} m · Roll ${measurements.rollout.toFixed(2)} m`
    shotBanner.hidden = false
    updateGameHud(target.x)
  }
}

const initialEnv = createNominalEnv({
  energyPerTrapJ: 0.71,
  energyVariancePerTrapJ: 0.03,
  energyVarianceJ: 0.05,
  turfScatterSigmaRad: 0.01,
})

function previewCurrentRig(model: LauncherModel, adj: AdjustmentValues) {
  const { pinDistM, pinOffsetY, pinRadiusM, pinLabel, secondaryPinSpec } = getPinConfig(
    simControls.getTargetDistanceM()
  )
  const envNow = simControls.getEnv()
  const trapCount = simControls.getTrapCount(model.id)
  updateGameHud(pinDistM)
  shotBanner.hidden = true
  try {
    const rawShot = simulateShot(
      model,
      adj,
      {
        ...envNow,
        trapCount: model.topology === 'gravity_trebuchet' ? undefined : trapCount,
        energyVarianceJ: 0,
        energyVariancePerTrapJ: 0,
        turfScatterSigmaRad: 0,
        deterministic: true,
      },
      { x: pinDistM, y: pinOffsetY },
      1
    )
    const teeOriginX = getTeeOriginX(rawShot, adj)
    const { shot, relTarget } = withUnifiedOrigin(
      rawShot,
      pinDistM,
      pinOffsetY,
      teeOriginX,
      pinRadiusM
    )
    field?.previewRig(model, adj, {
      trapCount,
      releasePosM: shot.release.posM,
      teeOriginX,
      previewTrace: shot.trace,
      cockFrame: shot.armFrames[0],
      target: relTarget,
      pinRadiusM,
      pinLabel,
      secondaryPin: secondaryPinSpec
        ? {
            target: { x: teeOriginX + secondaryPinSpec.distM, y: secondaryPinSpec.offsetY },
            radiusM: secondaryPinSpec.radiusM,
            label: secondaryPinSpec.label,
          }
        : undefined,
      practice: practice.active,
    })
    recordShotUi(shot, model, adj, relTarget, `${model.id} ready`, false)
  } catch (err) {
    errorBox.textContent =
      'Preview failed. ' + (err instanceof Error ? err.message : String(err))
    errorBox.hidden = false
  }
}

function showShotBanner(
  shot: FullSimulationResult,
  target: Target,
  pinDisplayDistM: number,
  pinRadiusM: number
) {
  const m = measure(shot.trace, target)
  gameShots++
  const radialErr = m.radialError ?? 99
  if (gameMode === 'day2' || gameMode === 'practice_offset') {
    const hit = radialErr <= pinRadiusM
    roundPins[activePinSlot].hit = hit
    if (hit) {
      gameScore += gameMode === 'day2' ? 5 : 0
      playHitChime()
      shotBannerTitle.textContent =
        gameMode === 'day2'
          ? `BULLSEYE! +5 pts · ${m.total.toFixed(2)} m`
          : `HIT! ${m.total.toFixed(2)} m`
    } else {
      shotBannerTitle.textContent = `Missed by ${radialErr.toFixed(2)} m · Total ${m.total.toFixed(2)} m`
    }
  } else {
    const pts = Math.min(10, Math.floor(Math.max(0, m.total)) * 2)
    gameScore += pts
    if (pts >= 8) playHitChime()
    shotBannerTitle.textContent = `${m.total.toFixed(2)} m · +${pts} Day-1 pts`
  }
  shotBannerDetail.textContent = `Carry ${m.carry.toFixed(2)} m · Roll ${m.rollout.toFixed(2)} m`
  shotBanner.hidden = false
  updateGameHud(pinDisplayDistM)
}

let resetConfirmPending = false
let resetConfirmTimer: ReturnType<typeof setTimeout> | number = 0

function clearResetConfirm() {
  resetConfirmPending = false
  clearTimeout(resetConfirmTimer)
  resetGameBtn.textContent = 'Reset'
  resetGameBtn.classList.remove('confirm-warn')
}

function resetGame() {
  clearResetConfirm()
  setHelpOpen(false)
  const model = simControls.getActiveModel()
  const defs = defaultAdjustments(model)
  simControls.setAdjustmentValues(defs)
  simControls.setPinRadiusM(0.5)
  simControls.setAutoSightStatus('', true)
  gameScore = 0
  gameShots = 0
  lastPlayedShot = undefined
  pinIndex = 2
  if (gameMode === 'day1') {
    simControls.setTargetDistanceM(PIN_PRESETS_M[pinIndex])
  } else {
    const pair = drawRoundPins(model, gameMode, true)
    roundPins = [
      { ...pair[0], hit: null },
      { ...pair[1], hit: null },
    ]
    activePinSlot = 0
    nextRoundPreview = drawRoundPins(model, gameMode)
    simControls.setTargetDistanceM(roundPins[0].distM)
  }
  field?.clearTransientEffects()
  previewCurrentRig(model, defs)
  camera.value = 'closeup'
  field?.view('closeup')
  syncAimBtnLabel('closeup')
}

resetGameBtn.addEventListener('click', () => {
  if (gameScore > 0 && !resetConfirmPending) {
    resetConfirmPending = true
    resetGameBtn.textContent = 'Confirm reset?'
    resetGameBtn.classList.add('confirm-warn')
    clearTimeout(resetConfirmTimer)
    resetConfirmTimer = setTimeout(clearResetConfirm, 3500)
    return
  }
  resetGame()
})

function launchShotWithSpeed(
  model: LauncherModel,
  adj: AdjustmentValues,
  speedScale: number,
  reuseLast = false
) {
  clearResetConfirm()
  setHelpOpen(false)
  shotBanner.hidden = true
  const { pinDistM, pinOffsetY, pinRadiusM, pinLabel, secondaryPinSpec } = getPinConfig(
    simControls.getTargetDistanceM()
  )
  const trapCount = simControls.getTrapCount(model.id)
  const envNow = {
    ...simControls.getEnv(),
    trapCount: model.topology === 'gravity_trebuchet' ? undefined : trapCount,
  }
  try {
    let shot: FullSimulationResult
    let relTarget: Target
    let teeOriginX: number
    if (reuseLast && lastPlayedShot) {
      teeOriginX = getTeeOriginX(lastPlayedShot.shot, lastPlayedShot.adj)
      ;({ shot, relTarget } = withUnifiedOrigin(
        lastPlayedShot.shot,
        pinDistM,
        pinOffsetY,
        teeOriginX,
        pinRadiusM
      ))
    } else {
      shotSeedCounter++
      const rawShot = simulateShot(
        model,
        adj,
        envNow,
        { x: pinDistM, y: pinOffsetY },
        1000 + shotSeedCounter
      )
      teeOriginX = getTeeOriginX(rawShot, adj)
      ;({ shot, relTarget } = withUnifiedOrigin(
        rawShot,
        pinDistM,
        pinOffsetY,
        teeOriginX,
        pinRadiusM
      ))
      lastPlayedShot = { shot, model, adj, trapCount, target: relTarget }
    }
    const trialName = `${model.id} #${shotSeedCounter}`
    recordShotUi(shot, model, adj, relTarget, trialName, false)
    const launchReq = currentRequest
    field?.playShot(shot, {
      model,
      adjustments: adj,
      trapCount,
      teeOriginX,
      target: relTarget,
      pinRadiusM,
      pinLabel,
      secondaryPin: secondaryPinSpec
        ? {
            target: { x: teeOriginX + secondaryPinSpec.distM, y: secondaryPinSpec.offsetY },
            radiusM: secondaryPinSpec.radiusM,
            label: secondaryPinSpec.label,
          }
        : undefined,
      practice: practice.active,
      speedScale,
      onComplete: () => {
        if (launchReq === currentRequest && !reuseLast) {
          showShotBanner(shot, relTarget, pinDistM, pinRadiusM)
        }
      },
    })
    if (!field && !reuseLast) showShotBanner(shot, relTarget, pinDistM, pinRadiusM)
  } catch (err) {
    errorBox.textContent =
      'Launch failed. ' + (err instanceof Error ? err.message : String(err))
    errorBox.hidden = false
  }
}

const simControls = mountModelControls({
  host: simControlsHost,
  envHost: envControlsHost,
  models,
  initialEnv,
  onModelChange(model, adj) {
    clearResetConfirm()
    if (gameMode !== 'day1') {
      const [minM, maxM] = getModelReachableRangeM(model)
      const lo = Math.max(0.7, minM + 0.05)
      const hi = Math.max(lo + 0.3, maxM - 0.05)
      const outOfRange = roundPins.some((p) => p.distM < lo || p.distM > hi)
      if (outOfRange) {
        const pair = drawRoundPins(model, gameMode)
        roundPins = [
          { ...pair[0], hit: null },
          { ...pair[1], hit: null },
        ]
        activePinSlot = 0
        nextRoundPreview = drawRoundPins(model, gameMode)
        simControls.setTargetDistanceM(roundPins[0].distM)
      }
    }
    previewCurrentRig(model, adj)
  },
  onAdjustmentPreview(model, adj) {
    previewCurrentRig(model, adj)
  },
  onEnvChange() {
    previewCurrentRig(simControls.getActiveModel(), simControls.getAdjustments())
  },
  onTargetDistanceChange(distM) {
    roundPins[activePinSlot].distM = distM
    previewCurrentRig(simControls.getActiveModel(), simControls.getAdjustments())
  },
  onPinRadiusChange() {
    previewCurrentRig(simControls.getActiveModel(), simControls.getAdjustments())
  },
  onAimViewToggle() {
    setHelpOpen(false)
    const nextView = field?.getActiveView() === 'behind' ? 'downrange' : 'behind'
    camera.value = nextView
    field?.view(nextView)
    syncAimBtnLabel(nextView)
  },
  onAutoSight(model, targetDistanceM) {
    if (!Number.isFinite(targetDistanceM) || targetDistanceM < 0) {
      simControls.setAutoSightStatus(
        'Target distance must be a finite non-negative number.',
        false
      )
      return
    }
    try {
      const envNow = {
        ...simControls.getEnv(),
        trapCount:
          model.topology === 'gravity_trebuchet'
            ? undefined
            : simControls.getTrapCount(model.id),
      }
      const res = autoSight(model, envNow, targetDistanceM)
      simControls.setAdjustmentValues(res.adjustments)
      simControls.setAutoSightStatus(res.statusMessage, res.reachable)
      previewCurrentRig(model, res.adjustments)
    } catch (err) {
      simControls.setAutoSightStatus(
        err instanceof Error ? err.message : String(err),
        false
      )
    }
  },
  onLaunch(model, adj) {
    launchShotWithSpeed(model, adj, 1, false)
  },
})

const initPair = drawRoundPins(simControls.getActiveModel(), gameMode, true)
roundPins = [
  { ...initPair[0], hit: null },
  { ...initPair[1], hit: null },
]
activePinSlot = 0
nextRoundPreview = drawRoundPins(simControls.getActiveModel(), gameMode)
simControls.setTargetDistanceM(roundPins[0].distM)
previewCurrentRig(simControls.getActiveModel(), simControls.getAdjustments())

mountShootoutPanel({
  host: shootoutHost,
  models,
  getEnv: () => simControls.getEnv(),
  getAdjustmentsByModel: () => simControls.getAllAdjustments(),
  getTrapCountByModel: () => simControls.getTrapCountByModel(),
  onResults(summaries) {
    field?.setCepOverlays(summaries, modelNames)
  },
  onToggleCep(visible) {
    field?.setCepVisible(visible)
  },
})

gameModeBtn.addEventListener('click', () => {
  clearResetConfirm()
  gameMode =
    gameMode === 'day2'
      ? 'day1'
      : gameMode === 'day1'
        ? 'practice_offset'
        : 'day2'
  if (gameMode !== 'day1') {
    const pair = drawRoundPins(simControls.getActiveModel(), gameMode)
    roundPins = [
      { ...pair[0], hit: null },
      { ...pair[1], hit: null },
    ]
    activePinSlot = 0
    nextRoundPreview = drawRoundPins(simControls.getActiveModel(), gameMode)
    simControls.setTargetDistanceM(roundPins[0].distM)
  }
  previewCurrentRig(simControls.getActiveModel(), simControls.getAdjustments())
})

const cycleTarget = () => {
  clearResetConfirm()
  if (gameMode === 'day1') {
    pinIndex = (pinIndex + 1) % PIN_PRESETS_M.length
    simControls.setTargetDistanceM(PIN_PRESETS_M[pinIndex])
  } else if (activePinSlot === 0) {
    activePinSlot = 1
    simControls.setTargetDistanceM(roundPins[1].distM)
  } else {
    roundPins = [
      { ...nextRoundPreview[0], hit: null },
      { ...nextRoundPreview[1], hit: null },
    ]
    activePinSlot = 0
    nextRoundPreview = drawRoundPins(simControls.getActiveModel(), gameMode)
    simControls.setTargetDistanceM(roundPins[0].distM)
  }
  previewCurrentRig(simControls.getActiveModel(), simControls.getAdjustments())
}
nextTargetTopBtn.addEventListener('click', cycleTarget)
nextTargetBtn.addEventListener('click', cycleTarget)

watchAgainBtn.addEventListener('click', () => {
  if (!lastPlayedShot) return
  launchShotWithSpeed(lastPlayedShot.model, lastPlayedShot.adj, 1, true)
})
slowmoBtn.addEventListener('click', () => {
  if (!lastPlayedShot) return
  launchShotWithSpeed(lastPlayedShot.model, lastPlayedShot.adj, 0.35, true)
})

function display(input: unknown, name: string, example: boolean) {
  if (
    !input ||
    typeof input !== 'object' ||
    !('samples' in input) ||
    !Array.isArray(input.samples)
  ) {
    throw new Error('Supply a JSON object containing a samples array.')
  }
  const samples: Sample[] = input.samples
  const target = 'target' in input ? (input.target as Target) : undefined
  const design = 'design' in input ? input.design : undefined
  const setting = 'setting' in input ? input.setting : undefined
  if (
    (design !== undefined && typeof design !== 'string') ||
    (setting !== undefined && typeof setting !== 'string')
  ) {
    throw new Error('Use text for the optional design and setting labels.')
  }
  const measurements = measure(samples, target)
  const trace: TraceState = { samples, measurements, target }
  if (practice.active) evaluatePractice(samples, practice.active, 'contact')
  renderTelemetryHud(metrics, hud, {
    measurements,
    practiceTarget: practice.active,
  })
  if (camera.value === 'closeup') camera.value = 'orbit'
  field?.show(samples, target, practice.active)
  loadReplay?.(samples)
  current = trace
  practice.record({ name, design, setting, samples }, example)
  updateScorecardTrace(measurements.carry, measurements.total)
  source.textContent = name
  errorBox.hidden = true
}

camera.addEventListener('change', () => {
  setHelpOpen(false)
  field?.view(
    camera.value as Parameters<ReturnType<typeof createField>['view']>[0]
  )
  syncAimBtnLabel(camera.value)
})

mountScorecard()

async function load(
  read: () => Promise<string>,
  name: string,
  example = false
) {
  setHelpOpen(false)
  const request = ++currentRequest
  try {
    const content = await read()
    if (request === currentRequest) display(JSON.parse(content), name, example)
  } catch (error) {
    if (request !== currentRequest) return
    errorBox.textContent =
      'Could not load trace. ' +
      (error instanceof Error ? error.message : String(error))
    errorBox.hidden = false
  }
}

file.addEventListener('change', () => {
  const selected = file.files?.[0]
  if (selected) void load(() => selected.text(), selected.name)
  file.value = ''
})

loadExampleBtn.addEventListener('click', () => {
  void load(
    async () => {
      const response = await fetch('./example.json')
      if (!response.ok) throw new Error('Example data could not be retrieved.')
      return response.text()
    },
    'Synthetic example trace',
    true
  )
})
