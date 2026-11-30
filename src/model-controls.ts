import {
  defaultAdjustments,
  NOMINAL_ENERGY_PER_TRAP_J,
  type AdjustmentDef,
  type AdjustmentValues,
  type LauncherModel,
} from './models'
import type { EnvConfig } from './physics/launch_solver'
import { unlockAudio } from './sound'

export interface ModelControlsOptions {
  host: HTMLElement
  envHost?: HTMLElement
  models: readonly LauncherModel[]
  initialEnv: EnvConfig
  onModelChange: (model: LauncherModel, adj: AdjustmentValues) => void
  onAdjustmentPreview: (model: LauncherModel, adj: AdjustmentValues) => void
  onEnvChange: (env: EnvConfig) => void
  onAutoSight: (model: LauncherModel, targetDistanceM: number) => void
  onLaunch: (model: LauncherModel, adj: AdjustmentValues) => void
  onTargetDistanceChange?: (distM: number) => void
  onPinRadiusChange?: (radiusM: number) => void
  onAimViewToggle?: () => void
  onReset?: () => void
}

export interface ModelControlsHandle {
  getActiveModel: () => LauncherModel
  getAdjustments: (modelId?: string) => AdjustmentValues
  getAllAdjustments: () => Record<string, AdjustmentValues>
  getTrapCount: (modelId?: string) => number
  getTrapCountByModel: () => Record<string, number>
  getEnv: () => EnvConfig
  getTargetDistanceM: () => number
  setTargetDistanceM: (distM: number) => void
  getPinRadiusM: () => number
  setPinRadiusM: (radiusM: number) => void
  setAimViewButtonText: (label: string) => void
  setAdjustmentValues: (adj: AdjustmentValues) => void
  setAutoSightStatus: (message: string, reachable: boolean) => void
}

function plainDofLabel(def: AdjustmentDef): string {
  switch (def.id) {
    case 'notch':
      return 'Ratchet Sear Notch'
    case 'launchDeg':
      return def.kind === 'discrete' ? 'Stop Angle' : 'Launch Elevation'
    case 'stopAngleDeg':
    case 'stopDeg':
      return 'Stop Angle'
    case 'yawDeg':
      return 'Aim left / right'
    case 'peg':
      return 'Backstop Peg'
    case 'flip':
      return 'Backstop Side'
    case 'rolling':
      return 'Rail Mode'
    case 'cockAngleDeg':
      return 'Cocking Angle'
    case 'rampAngleDeg':
      return 'Ramp Tilt'
    case 'counterweightKg':
      return 'Weight'
    case 'dropHeightM':
      return 'Drop height'
    case 'slingLengthM':
      return 'Sling length'
    case 'releasePinAngleDeg':
      return 'Release pin'
    default:
      return def.label
  }
}

function plainOptionLabel(
  def: AdjustmentDef,
  opt: number,
  idx: number,
  totalOpts: number,
  modelId: string
): string {
  if (def.id === 'notch') {
    if (modelId === 'v51_cord_horn' && totalOpts === 6) {
      return [
        'Notch 1 (short)',
        'Notch 2',
        'Notch 3',
        'Notch 4 (<3")',
        'Notch 5 (<3")',
        'Notch 6 (max, <3")',
      ][idx]!
    }
    if (idx === totalOpts - 1) return `Notch ${opt} (max)`
    return `Notch ${opt}`
  }
  if (def.id === 'launchDeg') return `${opt}°`
  if (def.id === 'stopDeg' && modelId === 'v51_cord_horn') {
    return opt === 56 ? `Hole ${opt} (max)` : `Hole ${opt}`
  }
  if (def.id === 'peg') return `Hole ${opt}`
  if (def.id === 'flip') return idx === 0 ? 'Side A' : 'Side B'
  if (def.id === 'rolling') return opt === 0 ? 'Sliding' : 'Rolling'
  return def.optionLabels?.[idx] ?? `${opt}${def.unit ? ' ' + def.unit : ''}`
}

function formatSliderReadout(def: AdjustmentDef, val: number): string {
  if (def.id === 'yawDeg') {
    if (Math.abs(val) < 0.05) return '0.0°'
    return val > 0 ? `${val.toFixed(1)}° L` : `${Math.abs(val).toFixed(1)}° R`
  }
  return `${val}${def.unit ? ' ' + def.unit : ''}`
}

export function mountModelControls(
  opts: ModelControlsOptions
): ModelControlsHandle {
  const { host, models } = opts
  const envHost = opts.envHost ?? host
  const adjByModel: Record<string, AdjustmentValues> = {}
  const trapCountByModel: Record<string, number> = {}
  for (const m of models) {
    adjByModel[m.id] = defaultAdjustments(m)
    trapCountByModel[m.id] = m.trapBank.count
  }
  let activeModel = models[0]
  const baseEnergyPerTrap =
    opts.initialEnv.energyPerTrapJ ?? NOMINAL_ENERGY_PER_TRAP_J
  const baseVarPerTrap = opts.initialEnv.energyVariancePerTrapJ ?? 0.03
  let env: EnvConfig = {
    ...opts.initialEnv,
    energyPerTrapJ: baseEnergyPerTrap,
    trapCount: trapCountByModel[activeModel.id],
    energyVariancePerTrapJ: baseVarPerTrap,
    windVecMps: [...opts.initialEnv.windVecMps] as [number, number, number],
  }

  host.innerHTML = `
    <div class="game-controls-bar">
      <div class="game-select-row">
        <label class="inline-field compact-field">
          <span>Launcher</span>
          <select id="model-select" name="model" data-testid="model-select"></select>
        </label>
        <p id="model-desc" class="muted-note sr-only"></p>
      </div>
      <div id="model-controls" class="model-controls" data-testid="model-controls"></div>
      <div class="autosight-bar">
        <label class="inline-field compact-field">
          <span>Pin (m)</span>
          <input id="autosight-target" name="targetDistanceM" data-testid="autosight-target" type="number" min="0" step="0.05" value="4.80" />
        </label>
        <label class="inline-field compact-field" title="Handout announces competition target size on the day; radius shown is a guess">
          <span>Radius (guess)</span>
          <input id="pin-radius-input" name="pinRadiusM" data-testid="pin-radius-input" type="number" min="0.05" max="2.00" step="0.05" value="0.50" />
        </label>
        <button type="button" id="autosight-btn" data-testid="autosight-btn" data-action="autosight">Aim Assist</button>
        <button type="button" id="reset-btn" data-testid="reset-btn" data-action="reset" title="Clear the prior shot and reload the launcher">Reset</button>
        <button type="button" id="launch-btn" class="primary-btn launch-cta" data-testid="launch" data-action="launch">Launch!</button>
      </div>
      <p id="autosight-status" class="status-note" role="status" hidden></p>
    </div>
  `

  envHost.innerHTML = `
    <section class="sim-card" aria-label="Spring bank & environment">
      <h2>Spring bank &amp; turf</h2>
      <div class="env-grid">
        <label>Energy / trap (J)
          <input id="env-trap-energy" name="energyPerTrapJ" data-env="energyPerTrapJ" type="number" min="0.1" max="3" step="0.01" value="${baseEnergyPerTrap.toFixed(2)}" />
        </label>
        <label>Trap count
          <input id="env-trap-count" name="trapCount" data-env="trapCount" type="number" min="1" max="6" step="1" value="${trapCountByModel[activeModel.id]}" />
        </label>
        <label>Variance / trap (±J)
          <input id="env-trap-variance" name="energyVariancePerTrapJ" type="number" min="0" max="0.5" step="0.01" value="${baseVarPerTrap.toFixed(2)}" />
        </label>
        <label>Turf firmness (e_n)
          <input id="env-turf-en" name="turfEn" type="number" min="0" max="1" step="0.01" value="${env.turfEn}" />
        </label>
        <label>Grass resistance (μ_r)
          <input id="env-turf-mur" name="turfMuR" type="number" min="0.02" max="0.5" step="0.01" value="${env.turfMuR}" />
        </label>
        <label>Head/tail wind (m/s)
          <input id="env-wind-x" name="windX" type="number" min="-15" max="15" step="0.5" value="${env.windVecMps[0]}" />
        </label>
        <label>Crosswind (m/s)
          <input id="env-wind-y" name="windY" type="number" min="-15" max="15" step="0.5" value="${env.windVecMps[1]}" />
        </label>
        <label>Projectile
          <select id="env-projectile" name="projectile">
            <option value="golf_ball"${env.projectile === 'golf_ball' ? ' selected' : ''}>Dimpled golf ball</option>
            <option value="smooth_ball"${env.projectile === 'smooth_ball' ? ' selected' : ''}>Smooth sphere</option>
          </select>
        </label>
      </div>
      <p id="env-bank-summary" class="status-note"></p>
      <p id="eng-exact-settings" class="muted-note"></p>
    </section>
  `

  const modelSelect = host.querySelector<HTMLSelectElement>('#model-select')!
  const modelDesc = host.querySelector<HTMLElement>('#model-desc')!
  const controlsBox = host.querySelector<HTMLElement>('#model-controls')!
  const targetInput = host.querySelector<HTMLInputElement>('#autosight-target')!
  const pinRadiusInput = host.querySelector<HTMLInputElement>('#pin-radius-input')!
  const autosightBtn = host.querySelector<HTMLButtonElement>('#autosight-btn')!
  const resetBtn = host.querySelector<HTMLButtonElement>('#reset-btn')!
  const launchBtn = host.querySelector<HTMLButtonElement>('#launch-btn')!
  const statusBox = host.querySelector<HTMLElement>('#autosight-status')!

  for (const m of models) {
    modelSelect.append(new Option(m.name, m.id))
  }
  modelSelect.value = activeModel.id

  const controlRefs = new Map<
    string,
    { el: HTMLInputElement | HTMLSelectElement; readout?: HTMLElement; def: AdjustmentDef }
  >()
  const exactSettingsEl = envHost.querySelector<HTMLElement>('#eng-exact-settings')!
  let aimViewBtn: HTMLButtonElement | undefined
  let aimViewLabel = 'Behind Target'
  const repeatTimers = {
    delay: 0 as ReturnType<typeof setTimeout> | number,
    repeat: 0 as ReturnType<typeof setInterval> | number,
  }
  const clearNudgeTimers = () => {
    clearTimeout(repeatTimers.delay)
    clearInterval(repeatTimers.repeat)
  }

  function refreshExactSettings() {
    const adj = adjByModel[activeModel.id]
    const parts = activeModel.adjustments.map((d) => {
      const val = adj[d.id] ?? d.defaultValue
      if (d.kind === 'discrete' && d.options && d.options.length > 0) {
        const idx = d.options.indexOf(val)
        const exact = idx >= 0 ? (d.optionLabels?.[idx] ?? `${val}${d.unit ? ' ' + d.unit : ''}`) : `${val}`
        return `${d.label}: ${exact}`
      }
      return `${d.label}: ${val}${d.unit ? ' ' + d.unit : ''}`
    })
    exactSettingsEl.textContent = `Exact rig settings — ${parts.join(' · ')}`
  }

  function renderModelDofs() {
    clearNudgeTimers()
    controlRefs.clear()
    aimViewBtn = undefined
    modelDesc.textContent = `${activeModel.description} (${activeModel.rubricCompliance.notes})`
    const adj = adjByModel[activeModel.id]
    const nodes: HTMLElement[] = []

    for (const def of activeModel.adjustments) {
      const wrap = document.createElement('div')
      wrap.className = 'dof-row'
      const headRow = document.createElement('div')
      headRow.className = 'dof-head-row'
      const title = document.createElement('span')
      title.className = 'dof-label'
      title.textContent = plainDofLabel(def)
      headRow.append(title)

      if (def.id === 'yawDeg') {
        const aimBtn = document.createElement('button')
        aimBtn.type = 'button'
        aimBtn.id = 'aim-view-btn'
        aimBtn.className = 'aim-cam-btn'
        aimBtn.dataset.testid = 'aim-view-btn'
        aimBtn.title = 'Switch between Behind target and Down the line aiming views'
        aimBtn.textContent = aimViewLabel
        aimBtn.addEventListener('click', () => opts.onAimViewToggle?.())
        aimViewBtn = aimBtn
        headRow.append(aimBtn)
      }

      if (def.kind === 'discrete' && def.options && def.options.length > 0) {
        const sel = document.createElement('select')
        sel.name = def.id
        sel.dataset.adjId = def.id
        def.options.forEach((opt, i) => {
          const text = plainOptionLabel(def, opt, i, def.options!.length, activeModel.id)
          sel.append(new Option(text, String(opt)))
        })
        sel.value = String(adj[def.id] ?? def.defaultValue)
        sel.addEventListener('change', () => {
          adjByModel[activeModel.id][def.id] = Number(sel.value)
          refreshExactSettings()
          opts.onAdjustmentPreview(activeModel, { ...adjByModel[activeModel.id] })
        })
        wrap.append(headRow, sel)
        controlRefs.set(def.id, { el: sel, def })
      } else {
        const sliderWrap = document.createElement('div')
        sliderWrap.className = 'dof-slider-wrap'
        const range = document.createElement('input')
        range.type = 'range'
        range.name = def.id
        range.dataset.adjId = def.id
        range.min = String(def.min)
        range.max = String(def.max)
        range.step = String(def.step)
        const val = adj[def.id] ?? def.defaultValue
        range.value = String(val)
        const readout = document.createElement('span')
        readout.className = 'dof-readout'
        readout.textContent = formatSliderReadout(def, val)

        const applySliderNum = (raw: number) => {
          const clamped = Math.min(def.max, Math.max(def.min, raw))
          const snapped = Math.round(clamped / def.step) * def.step
          const clean = Math.abs(snapped) < def.step * 0.1 ? 0 : Number(snapped.toFixed(4))
          range.value = String(clean)
          adjByModel[activeModel.id][def.id] = clean
          readout.textContent = formatSliderReadout(def, clean)
          refreshExactSettings()
          opts.onAdjustmentPreview(activeModel, { ...adjByModel[activeModel.id] })
        }

        const handleSlider = () => applySliderNum(Number(range.value))
        range.addEventListener('input', handleSlider)
        range.addEventListener('change', handleSlider)

        if (def.id === 'yawDeg') {
          const makeNudgeBtn = (dir: 1 | -1) => {
            const btn = document.createElement('button')
            btn.type = 'button'
            btn.className = 'yaw-nudge-btn'
            btn.dataset.testid = dir > 0 ? 'yaw-nudge-left' : 'yaw-nudge-right'
            btn.setAttribute('aria-label', dir > 0 ? 'Aim 0.1 deg left' : 'Aim 0.1 deg right')
            btn.title = dir > 0 ? 'Aim 0.1° left (hold to repeat)' : 'Aim 0.1° right (hold to repeat)'
            btn.textContent = dir > 0 ? '◀' : '▶'
            let pointerHandled = false
            const stepOnce = () => applySliderNum((adjByModel[activeModel.id][def.id] ?? 0) + dir * def.step)
            btn.addEventListener('pointerdown', (e) => {
              if (e.button !== 0 && e.pointerType === 'mouse') return
              pointerHandled = true
              clearNudgeTimers()
              stepOnce()
              repeatTimers.delay = setTimeout(() => {
                stepOnce()
                repeatTimers.repeat = setInterval(stepOnce, 75)
              }, 260)
            })
            for (const ev of ['pointerup', 'pointercancel', 'pointerleave', 'blur'] as const) {
              btn.addEventListener(ev, clearNudgeTimers)
            }
            btn.addEventListener('click', () => {
              if (pointerHandled) {
                pointerHandled = false
                return
              }
              stepOnce()
            })
            return btn
          }
          sliderWrap.append(makeNudgeBtn(1), range, makeNudgeBtn(-1), readout)
        } else {
          sliderWrap.append(range, readout)
        }
        wrap.append(headRow, sliderWrap)
        controlRefs.set(def.id, { el: range, readout, def })
      }
      nodes.push(wrap)
    }

    controlsBox.replaceChildren(...nodes)
    refreshExactSettings()
  }

  function setAdjustmentValues(adj: AdjustmentValues) {
    adjByModel[activeModel.id] = { ...adjByModel[activeModel.id], ...adj }
    for (const [id, ref] of controlRefs) {
      if (id in adj) {
        const v = adj[id]
        ref.el.value = String(v)
        if (ref.readout) {
          ref.readout.textContent = formatSliderReadout(ref.def, v)
        }
      }
    }
    refreshExactSettings()
  }

  function setAutoSightStatus(message: string, reachable: boolean) {
    statusBox.textContent = message
    statusBox.setAttribute('role', reachable ? 'status' : 'alert')
    statusBox.className = reachable ? 'status-note' : 'status-note status-warn'
    statusBox.hidden = !message
  }

  const trapEnergyIn = envHost.querySelector<HTMLInputElement>('#env-trap-energy')!
  const trapCountIn = envHost.querySelector<HTMLInputElement>('#env-trap-count')!
  const trapVarIn = envHost.querySelector<HTMLInputElement>('#env-trap-variance')!
  const bankSummaryEl = envHost.querySelector<HTMLElement>('#env-bank-summary')!
  const enIn = envHost.querySelector<HTMLInputElement>('#env-turf-en')!
  const murIn = envHost.querySelector<HTMLInputElement>('#env-turf-mur')!
  const wxIn = envHost.querySelector<HTMLInputElement>('#env-wind-x')!
  const wyIn = envHost.querySelector<HTMLInputElement>('#env-wind-y')!
  const projSel = envHost.querySelector<HTMLSelectElement>('#env-projectile')!

  const refreshBankUi = () => {
    const isGravity = activeModel.topology === 'gravity_trebuchet'
    trapCountIn.disabled = isGravity
    const count = isGravity ? 0 : (trapCountByModel[activeModel.id] ?? activeModel.trapBank.count)
    const perTrap = env.energyPerTrapJ ?? baseEnergyPerTrap
    const varTrap = env.energyVariancePerTrapJ ?? baseVarPerTrap
    if (!isGravity) trapCountIn.value = String(count)
    const gravEnergy =
      activeModel.trapBank.count * activeModel.trapBank.nominalEnergyPerTrapJ
    bankSummaryEl.textContent = isGravity
      ? `Gravity counterweight (${gravEnergy.toFixed(2)} J)`
      : `${count} traps × ${perTrap.toFixed(2)} J = ${(count * perTrap).toFixed(2)} J nominal (±${varTrap.toFixed(2)} J/trap)`
  }

  modelSelect.addEventListener('change', () => {
    const found = models.find((m) => m.id === modelSelect.value)
    if (!found) return
    activeModel = found
    if (activeModel.topology !== 'gravity_trebuchet') {
      env = { ...env, trapCount: trapCountByModel[activeModel.id] ?? activeModel.trapBank.count }
    }
    refreshBankUi()
    renderModelDofs()
    setAutoSightStatus('', true)
    opts.onModelChange(activeModel, { ...adjByModel[activeModel.id] })
  })

  const syncEnv = () => {
    const numOr = (el: HTMLInputElement, fallback: number, minVal: number) => {
      const v = el.valueAsNumber
      return Number.isFinite(v) && v >= minVal ? v : fallback
    }
    const perTrap = numOr(trapEnergyIn, env.energyPerTrapJ ?? baseEnergyPerTrap, 0.05)
    const countRaw = Math.max(1, Math.min(6, Math.round(numOr(trapCountIn, trapCountByModel[activeModel.id] ?? activeModel.trapBank.count, 1))))
    if (activeModel.topology !== 'gravity_trebuchet') {
      trapCountByModel[activeModel.id] = countRaw
    }
    const count = activeModel.topology === 'gravity_trebuchet' ? 0 : countRaw
    const varPerTrap = numOr(trapVarIn, env.energyVariancePerTrapJ ?? baseVarPerTrap, 0)
    env = {
      ...env,
      energyPerTrapJ: perTrap,
      trapCount: activeModel.topology === 'gravity_trebuchet' ? undefined : count,
      energyVariancePerTrapJ: varPerTrap,
      nominalEnergyJ:
        activeModel.topology === 'gravity_trebuchet'
          ? activeModel.trapBank.count * activeModel.trapBank.nominalEnergyPerTrapJ
          : count * perTrap,
      turfEn: Math.min(1, Math.max(0, numOr(enIn, env.turfEn, 0))),
      turfMuR: Math.max(1e-3, numOr(murIn, env.turfMuR, 1e-3)),
      windVecMps: [
        Number.isFinite(wxIn.valueAsNumber) ? wxIn.valueAsNumber : 0,
        Number.isFinite(wyIn.valueAsNumber) ? wyIn.valueAsNumber : 0,
        0,
      ],
      projectile: projSel.value === 'smooth_ball' ? 'smooth_ball' : 'golf_ball',
    }
    refreshBankUi()
    opts.onEnvChange({ ...env, windVecMps: [...env.windVecMps] })
  }

  for (const el of [trapEnergyIn, trapCountIn, trapVarIn, enIn, murIn, wxIn, wyIn, projSel]) {
    el.addEventListener('input', syncEnv)
    el.addEventListener('change', syncEnv)
  }

  targetInput.addEventListener('change', () => {
    const d = targetInput.valueAsNumber
    if (Number.isFinite(d) && d >= 0) opts.onTargetDistanceChange?.(d)
  })

  pinRadiusInput.addEventListener('change', () => {
    const r = Math.min(2.0, Math.max(0.05, pinRadiusInput.valueAsNumber || 0.5))
    pinRadiusInput.value = r.toFixed(2)
    opts.onPinRadiusChange?.(r)
  })

  autosightBtn.addEventListener('click', () => {
    const dist = targetInput.valueAsNumber
    opts.onAutoSight(activeModel, dist)
  })

  resetBtn.addEventListener('click', () => {
    opts.onReset?.()
  })

  launchBtn.addEventListener('click', () => {
    unlockAudio()
    opts.onLaunch(activeModel, { ...adjByModel[activeModel.id] })
  })

  refreshBankUi()
  renderModelDofs()

  return {
    getActiveModel: () => activeModel,
    getAdjustments: (id?: string) => ({ ...(adjByModel[id ?? activeModel.id] ?? {}) }),
    getAllAdjustments: () => {
      const copy: Record<string, AdjustmentValues> = {}
      for (const m of models) copy[m.id] = { ...adjByModel[m.id] }
      return copy
    },
    getTrapCount: (id?: string) => trapCountByModel[id ?? activeModel.id] ?? activeModel.trapBank.count,
    getTrapCountByModel: () => ({ ...trapCountByModel }),
    getEnv: () => ({ ...env, windVecMps: [...env.windVecMps] }),
    getTargetDistanceM: () =>
      Number.isFinite(targetInput.valueAsNumber) ? targetInput.valueAsNumber : 4.8,
    setTargetDistanceM: (distM: number) => {
      if (Number.isFinite(distM)) targetInput.value = distM.toFixed(2)
    },
    getPinRadiusM: () =>
      Number.isFinite(pinRadiusInput.valueAsNumber) && pinRadiusInput.valueAsNumber >= 0.05
        ? Math.min(2.0, pinRadiusInput.valueAsNumber)
        : 0.5,
    setPinRadiusM: (radiusM: number) => {
      if (Number.isFinite(radiusM) && radiusM >= 0.05) {
        pinRadiusInput.value = Math.min(2.0, radiusM).toFixed(2)
      }
    },
    setAimViewButtonText: (label: string) => {
      aimViewLabel = label
      if (aimViewBtn) aimViewBtn.textContent = label
    },
    setAdjustmentValues,
    setAutoSightStatus,
  }
}
