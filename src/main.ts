import { createField } from './field'
import { renderTelemetryHud } from './hud'
import { mountModelControls } from './model-controls'
import { listLauncherModels, type AdjustmentValues, type LauncherModel } from './models'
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
const gameModeBtn = document.querySelector<HTMLButtonElement>('#game-mode-btn')!
const gameTargetPill = document.querySelector<HTMLElement>('#game-target-pill')!
const nextTargetTopBtn = document.querySelector<HTMLButtonElement>('#next-target-topbar')!
const gameScorePill = document.querySelector<HTMLElement>('#game-score-pill')!
const shotBanner = document.querySelector<HTMLElement>('#shot-banner')!
const shotBannerTitle = document.querySelector<HTMLElement>('#shot-banner-title')!
const shotBannerDetail = document.querySelector<HTMLElement>('#shot-banner-detail')!
const watchAgainBtn = document.querySelector<HTMLButtonElement>('#watch-again-btn')!
const slowmoBtn = document.querySelector<HTMLButtonElement>('#slowmo-btn')!
const nextTargetBtn = document.querySelector<HTMLButtonElement>('#next-target-btn')!
const loadExampleBtn = document.querySelector<HTMLButtonElement>('#load-example-btn')!

function setDrawerOpen(open: boolean) {
  engDrawer.classList.toggle('is-open', open)
  engDrawer.setAttribute('aria-hidden', String(!open))
  engToggle.setAttribute('aria-expanded', String(open))
}
engToggle.addEventListener('click', () => setDrawerOpen(!engDrawer.classList.contains('is-open')))
engClose.addEventListener('click', () => setDrawerOpen(false))

soundToggle.addEventListener('click', () => {
  const next = !isSoundMuted()
  setSoundMuted(next)
  soundToggle.setAttribute('aria-pressed', String(!next))
  soundToggle.textContent = next ? 'Sound Off' : 'Sound On'
})

let field: ReturnType<typeof createField> | undefined
try {
  field = createField(fieldHost, (v) => {
    camera.value = v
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

let gameMode: 'day2' | 'day1' = 'day2'
let gameScore = 0
let gameShots = 0
const PIN_PRESETS_M = [3.2, 4.0, 4.8, 5.5, 6.2]
let pinIndex = 2
let lastPlayedShot:
  | {
      shot: FullSimulationResult
      model: LauncherModel
      adj: AdjustmentValues
      trapCount: number
      target: Target
    }
  | undefined

function updateGameHud(targetX: number) {
  gameModeBtn.textContent =
    gameMode === 'day2' ? 'Day 2 · Accuracy' : 'Day 1 · Distance'
  gameTargetPill.textContent =
    gameMode === 'day2' ? `Pin ${targetX.toFixed(2)} m` : 'Goal 5.0+ m'
  gameScorePill.textContent = `Score ${gameScore} · Shots ${gameShots}`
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
  return {
    pinDistM: gameMode === 'day2' ? pinDistM : 5.0,
    pinRadiusM: gameMode === 'day2' ? 0.5 : 0.08,
    pinLabel:
      gameMode === 'day2'
        ? `Pin · ${pinDistM.toFixed(2)} m`
        : '5.00 m line',
  }
}

function withUnifiedOrigin(rawShot: FullSimulationResult, pinDistM: number) {
  const rel = rawShot.trace[0] ?? { x: 0, y: 0 }
  const relTarget: Target = { x: rel.x + pinDistM, y: rel.y }
  const m = measure(rawShot.trace, relTarget)
  const rubricAccuracyPts =
    m.radialError !== null && m.radialError <= 0.5 ? 5 : 0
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
  const { pinDistM, pinRadiusM, pinLabel } = getPinConfig(simControls.getTargetDistanceM())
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
      { x: pinDistM, y: 0 },
      1
    )
    const { shot, relTarget } = withUnifiedOrigin(rawShot, pinDistM)
    field?.previewRig(model, adj, {
      trapCount,
      releasePosM: shot.release.posM,
      cockFrame: shot.armFrames[0],
      target: relTarget,
      pinRadiusM,
      pinLabel,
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
  pinDisplayDistM: number
) {
  const m = measure(shot.trace, target)
  gameShots++
  const radialErr = m.radialError ?? 99
  if (gameMode === 'day2') {
    const hit = radialErr <= 0.5
    if (hit) {
      gameScore += 5
      playHitChime()
      shotBannerTitle.textContent = `BULLSEYE! +5 pts · ${m.total.toFixed(2)} m`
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

function launchShotWithSpeed(
  model: LauncherModel,
  adj: AdjustmentValues,
  speedScale: number,
  reuseLast = false
) {
  shotBanner.hidden = true
  const { pinDistM, pinRadiusM, pinLabel } = getPinConfig(simControls.getTargetDistanceM())
  const trapCount = simControls.getTrapCount(model.id)
  const envNow = {
    ...simControls.getEnv(),
    trapCount: model.topology === 'gravity_trebuchet' ? undefined : trapCount,
  }
  try {
    let shot: FullSimulationResult
    let relTarget: Target
    if (reuseLast && lastPlayedShot) {
      ({ shot, relTarget } = withUnifiedOrigin(lastPlayedShot.shot, pinDistM))
    } else {
      shotSeedCounter++
      const rawShot = simulateShot(model, adj, envNow, { x: pinDistM, y: 0 }, 1000 + shotSeedCounter)
      ;({ shot, relTarget } = withUnifiedOrigin(rawShot, pinDistM))
      lastPlayedShot = { shot, model, adj, trapCount, target: relTarget }
    }
    const trialName = `${model.id} #${shotSeedCounter}`
    recordShotUi(shot, model, adj, relTarget, trialName, false)
    const launchReq = currentRequest
    field?.playShot(shot, {
      model,
      adjustments: adj,
      trapCount,
      target: relTarget,
      pinRadiusM,
      pinLabel,
      practice: practice.active,
      speedScale,
      onComplete: () => {
        if (launchReq === currentRequest && !reuseLast) {
          showShotBanner(shot, relTarget, pinDistM)
        }
      },
    })
    if (!field && !reuseLast) showShotBanner(shot, relTarget, pinDistM)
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
    previewCurrentRig(model, adj)
  },
  onAdjustmentPreview(model, adj) {
    previewCurrentRig(model, adj)
  },
  onEnvChange() {
    previewCurrentRig(simControls.getActiveModel(), simControls.getAdjustments())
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
  gameMode = gameMode === 'day2' ? 'day1' : 'day2'
  previewCurrentRig(simControls.getActiveModel(), simControls.getAdjustments())
})

const cycleTarget = () => {
  pinIndex = (pinIndex + 1) % PIN_PRESETS_M.length
  simControls.setTargetDistanceM(PIN_PRESETS_M[pinIndex])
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
  field?.view(
    camera.value as Parameters<ReturnType<typeof createField>['view']>[0]
  )
})

mountScorecard()

async function load(
  read: () => Promise<string>,
  name: string,
  example = false
) {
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
