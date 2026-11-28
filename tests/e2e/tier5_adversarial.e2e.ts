import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { describe, expect, it } from 'vitest'
import { launchApp, type BrowserAppSession } from './helpers/browser_cdp'
import {
  M4_SELECTORS,
  type LauncherModel,
  type MonteCarloRequest,
  loadModelsModule,
} from './helpers/contracts'
import { createNominalEnv, defaultAdjustmentsForModel } from './helpers/fixtures'
import { runWorkerJob } from './helpers/worker_harness'

async function withBrowserApp<T>(
  fn: (app: BrowserAppSession) => Promise<T>,
  options: Parameters<typeof launchApp>[0] = {}
): Promise<T> {
  const app = await launchApp(options)
  try {
    return await fn(app)
  } finally {
    await app.close()
  }
}

async function withTempJsonFile<T>(
  content: string,
  filename: string,
  fn: (filePath: string) => Promise<T>
): Promise<T> {
  const cacheBase = path.join(os.homedir(), '.cache')
  fs.mkdirSync(cacheBase, { recursive: true })
  const dir = fs.mkdtempSync(path.join(cacheBase, 'mtc180-e2e-t5-'))
  const filePath = path.join(dir, filename)
  fs.writeFileSync(filePath, content)
  try {
    return await fn(filePath)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

const SAMPLE_CANVAS_HASH_EXPR = `
  return await new Promise((resolve) => {
    requestAnimationFrame(() => {
      const glCanvas = document.querySelector('#field canvas');
      if (!glCanvas || !glCanvas.width || !glCanvas.height) {
        resolve({ hash: 0, distinctColors: 0 });
        return;
      }
      const w = Math.min(160, glCanvas.width);
      const h = Math.min(120, glCanvas.height);
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const ctx = off.getContext('2d');
      if (!ctx) {
        resolve({ hash: 0, distinctColors: 0 });
        return;
      }
      ctx.drawImage(glCanvas, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h).data;
      let hash = 2166136261;
      const colors = new Set();
      for (let i = 0; i < data.length; i += 16) {
        const key = ((data[i] << 24) | (data[i + 1] << 16) | (data[i + 2] << 8) | data[i + 3]) >>> 0;
        colors.add(key);
        hash = Math.imul(hash ^ key, 16777619) >>> 0;
      }
      resolve({ hash, distinctColors: colors.size });
    });
  });
`

describe('Tier 5 — Adversarial Hardening & Regression E2E (T5-01..T5-04)', () => {
  it('T5-01: async load() resolution cannot overwrite user Launch or slider preview', async () => {
    const staleJson = JSON.stringify({
      design: 'stale-import',
      samples: [
        { t: 0, x: 0, y: 0, z: 0.2 },
        { t: 0.5, x: 2.0, y: 0, z: 0, event: 'contact' },
        { t: 1.0, x: 2.5, y: 0, z: 0, event: 'rest' },
      ],
      target: { x: 2.5, y: 0 },
    })

    await withTempJsonFile(staleJson, 'slow-import.json', async (fp) => {
      await withBrowserApp(async (app) => {
        await app.evalExpr(`
          const origText = File.prototype.text;
          window.__pendingReads = [];
          File.prototype.text = function() {
            const p = origText.call(this);
            return new Promise((resolve, reject) => {
              window.__pendingReads.push(() => p.then(resolve, reject));
            });
          };
        `)

        await app.uploadFile('#file', fp)
        await app.waitForFunction('window.__pendingReads.length === 1', 5_000)

        await app.click(M4_SELECTORS.launchBtn)
        await app.waitForFunction(
          `/MTC-180/i.test(document.querySelector('#source')?.textContent || '')`,
          5_000
        )
        const sourceAfterLaunch = await app.getText('#source')
        const hudAfterLaunch = await app.getText('#hud')
        expect(hudAfterLaunch).toMatch(/speed/i)
        expect(hudAfterLaunch).not.toContain('—')

        // Resolve the stale async file import after the user launched
        await app.evalExpr(`
          const fn = window.__pendingReads.shift();
          if (fn) fn();
          await new Promise((r) => setTimeout(r, 80));
        `)

        expect(await app.getText('#source')).toBe(sourceAfterLaunch)
        expect(await app.getText('#hud')).toBe(hudAfterLaunch)

        // Repeat race with a slider adjustment preview
        await app.uploadFile('#file', fp)
        await app.waitForFunction('window.__pendingReads.length === 1', 5_000)
        const previewOk = await app.evalExpr<boolean>(`
          const sel = document.querySelector('#model-controls select, #model-controls input[type="range"]');
          if (!sel) return false;
          if (sel.tagName === 'SELECT') {
            sel.selectedIndex = sel.selectedIndex === 0 && sel.options.length > 1 ? 1 : 0;
            sel.dispatchEvent(new Event('change', { bubbles: true }));
          } else {
            sel.value = sel.value === sel.min ? sel.max : sel.min;
            sel.dispatchEvent(new Event('input', { bubbles: true }));
            sel.dispatchEvent(new Event('change', { bubbles: true }));
          }
          return true;
        `)
        expect(previewOk).toBe(true)
        const sourceAfterPreview = await app.getText('#source')
        expect(sourceAfterPreview).toContain('MTC-180')

        await app.evalExpr(`
          const fn = window.__pendingReads.shift();
          if (fn) fn();
          await new Promise((r) => setTimeout(r, 80));
        `)
        expect(await app.getText('#source')).toBe(sourceAfterPreview)
        expect(app.getPageErrors()).toEqual([])
        expect(app.getConsoleErrors()).toEqual([])
      })
    })
  })

  it('T5-02: scrubbing #replay-time and visibilitychange stop both ball clock and 3D arm animation', async () => {
    await withBrowserApp(async (app) => {
      await app.click(M4_SELECTORS.launchBtn)
      await app.waitForFunction(`!document.querySelector('#replay').hidden`, 10_000)
      await app.selectOption('#replay-speed', '0.25')

      // Start replay and wait for clock to advance
      await app.click('#replay-play')
      await app.waitForFunction(
        `(document.querySelector('#replay-clock')?.textContent || '').trim() !== '' && !/^(0\\.00)\\s*\\//.test((document.querySelector('#replay-clock')?.textContent || '').trim())`,
        5_000
      )

      // Scrub #replay-time -> must reset toggle to Play and cancel arm animation RAF
      await app.setInput('#replay-time', '0.50')
      expect((await app.getText('#replay-play')).trim()).toBe('Play')
      const clockAtScrub = await app.getText('#replay-clock')
      await app.evalExpr(`return await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))`)
      const hashAfterScrub = await app.evalExpr<{ hash: number; distinctColors: number }>(SAMPLE_CANVAS_HASH_EXPR)
      await app.evalExpr(`return await new Promise((r) => setTimeout(r, 250))`)
      const hashAfterScrubWait = await app.evalExpr<{ hash: number; distinctColors: number }>(SAMPLE_CANVAS_HASH_EXPR)
      const clockAfterScrubWait = await app.getText('#replay-clock')

      expect(hashAfterScrub.distinctColors).toBeGreaterThan(1)
      expect(clockAfterScrubWait).toBe(clockAtScrub)
      expect(hashAfterScrubWait.hash).toBe(hashAfterScrub.hash)

      // Play again, then simulate tab becoming hidden via visibilitychange
      await app.click('#replay-play')
      await app.waitForFunction(
        `(document.querySelector('#replay-clock')?.textContent || '').trim() !== ${JSON.stringify(clockAfterScrubWait)}`,
        5_000
      )
      await app.evalExpr(`
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
        document.dispatchEvent(new Event('visibilitychange'));
      `)
      expect((await app.getText('#replay-play')).trim()).toBe('Play')
      const clockAtHide = await app.getText('#replay-clock')
      await app.evalExpr(`return await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))`)
      const hashAtHide = await app.evalExpr<{ hash: number; distinctColors: number }>(SAMPLE_CANVAS_HASH_EXPR)
      await app.evalExpr(`return await new Promise((r) => setTimeout(r, 250))`)
      const hashAfterHideWait = await app.evalExpr<{ hash: number; distinctColors: number }>(SAMPLE_CANVAS_HASH_EXPR)
      expect(await app.getText('#replay-clock')).toBe(clockAtHide)
      expect(hashAfterHideWait.hash).toBe(hashAtHide.hash)
      expect(app.getPageErrors()).toEqual([])
      expect(app.getConsoleErrors()).toEqual([])
    })
  })

  it('T5-03: shootout recovers cleanly after worker.onerror, handles edge inputs, and worker survives null messages', async () => {
    // 1. Node worker_harness resilience on malformed null payload followed by valid job
    const modelsMod = await loadModelsModule()
    const v51 = (modelsMod.listLauncherModels() as LauncherModel[]).find(
      (m) => m.id === 'v51_cord_horn'
    )!
    const nullOutcome = await runWorkerJob(null as unknown as MonteCarloRequest)
    expect(nullOutcome.error).toBeDefined()
    expect(nullOutcome.error!.type).toBe('error')
    expect(nullOutcome.error!.jobId).toBe('')

    const validAfterNull = await runWorkerJob({
      jobId: 'after-null',
      models: [v51],
      adjustmentsByModel: { [v51.id]: defaultAdjustmentsForModel(v51) },
      env: createNominalEnv(),
      rubricConfig: { task: 'day1_distance' },
      trialsPerModel: 5,
      baseSeed: 101,
    })
    expect(validAfterNull.error).toBeUndefined()
    expect(validAfterNull.done?.results).toHaveLength(1)

    // 2. Browser worker.onerror recovery + edge inputs + real browser Worker null payload
    await withBrowserApp(async (app) => {
      // Real browser Worker null-message resilience check
      const workerNullRes = await app.evalExpr<{ errType: string; errJobId: string; okType: string }>(`
        const w = new Worker('/src/workers/montecarlo.worker.ts', { type: 'module' });
        const nextMsg = () => new Promise((resolve, reject) => {
          w.onmessage = (ev) => resolve(ev.data);
          w.onerror = (err) => reject(new Error(err.message || 'worker error'));
        });
        const p1 = nextMsg();
        w.postMessage(null);
        const m1 = await p1;
        const p2 = nextMsg();
        w.postMessage('malformed');
        const m2 = await p2;
        w.terminate();
        return { errType: m1.type, errJobId: m1.jobId, okType: m2.type };
      `)
      expect(workerNullRes.errType).toBe('error')
      expect(workerNullRes.errJobId).toBe('')
      expect(workerNullRes.okType).toBe('error')

      // Wrap window.Worker so the 1st Worker created by shootout-panel triggers onerror
      await app.evalExpr(`
        const RealWorker = window.Worker;
        let workerCalls = 0;
        window.Worker = function(url, opts) {
          workerCalls++;
          if (workerCalls === 1) {
            const fake = {
              onmessage: null,
              onerror: null,
              terminate() {},
              postMessage() {
                setTimeout(() => {
                  if (typeof fake.onerror === 'function') {
                    fake.onerror({ message: 'Simulated worker crash' });
                  }
                }, 10);
              },
            };
            return fake;
          }
          return new RealWorker(url, opts);
        };
      `)

      await app.setInput('#shootout-trials', '10')
      await app.click(M4_SELECTORS.runShootoutBtn)
      await app.waitForFunction(
        `!document.querySelector('#shootout-error').hidden && document.querySelector('#shootout-status')?.textContent === 'Error'`,
        5_000
      )
      expect(await app.getText('#shootout-error')).toContain('Simulated worker crash')
      expect(await app.evalExpr<boolean>(`return document.querySelector('#run-shootout').disabled`)).toBe(false)

      // Retry click must spawn a fresh real Worker and complete cleanly
      await app.click(M4_SELECTORS.runShootoutBtn)
      await app.waitForFunction(
        `document.querySelectorAll(${JSON.stringify(M4_SELECTORS.shootoutRows)}).length >= 2 && document.querySelector('#shootout-error').hidden`,
        15_000
      )
      const tableText = await app.getText(M4_SELECTORS.shootoutTable)
      expect(tableText).not.toMatch(/\bNaN\b/)

      // Edge input: 0 models selected -> explicit error message
      await app.evalExpr(`
        document.querySelectorAll('.shootout-models input[type="checkbox"]').forEach((cb) => {
          cb.checked = false;
        });
      `)
      await app.click(M4_SELECTORS.runShootoutBtn)
      await app.waitForFunction(`!document.querySelector('#shootout-error').hidden`, 2_000)
      expect(await app.getText('#shootout-error')).toMatch(/at least one/i)

      // Edge input: trials = 0, window = 0 -> clamps trials >= 1 and window === 0 (0 shots in window)
      await app.evalExpr(`
        const firstCb = document.querySelector('.shootout-models input[type="checkbox"]');
        if (firstCb) firstCb.checked = true;
      `)
      await app.setInput('#shootout-trials', '0')
      await app.setInput('#shootout-window', '0')
      await app.click(M4_SELECTORS.runShootoutBtn)
      await app.waitForFunction(
        `document.querySelectorAll(${JSON.stringify(M4_SELECTORS.shootoutRows)}).length === 1 && /Completed 1 trials/i.test(document.querySelector('#shootout-status')?.textContent || '')`,
        10_000
      )
      const shotsCell = await app.evalExpr<string>(
        `return document.querySelector('#shootout-results tbody tr td:nth-child(6)')?.textContent?.trim() || '';`
      )
      expect(shotsCell).toBe('0')
      expect(app.getPageErrors()).toEqual([])
      expect(app.getConsoleErrors()).toEqual([])
    })
  })

  it('T5-04: all 9 models pass interactive select/adjust/autosight/launch matrix and 15 launches show zero DOM/canvas leaks', async () => {
    await withBrowserApp(async (app) => {
      const modelIds = await app.evalExpr<string[]>(
        `return Array.from(document.querySelectorAll('#model-select option')).map((o) => o.value);`
      )
      expect(modelIds).toHaveLength(9)

      const runInteractiveModel = async (modelId: string, idx: number) => {
        await app.selectOption('#model-select', modelId)
        await app.evalExpr(`
          const ctrl = document.querySelector('#model-controls input[type="range"], #model-controls select');
          if (ctrl) {
            if (ctrl.tagName === 'SELECT') {
              ctrl.selectedIndex = ctrl.options.length > 1 ? 1 : 0;
              ctrl.dispatchEvent(new Event('change', { bubbles: true }));
            } else {
              ctrl.value = ctrl.min;
              ctrl.dispatchEvent(new Event('input', { bubbles: true }));
              ctrl.dispatchEvent(new Event('change', { bubbles: true }));
            }
          }
        `)
        await app.setInput(M4_SELECTORS.autosightTarget, idx < 9 ? '2.50' : '3.50')
        await app.click(M4_SELECTORS.autosightBtn)
        await app.waitForFunction(
          `(document.querySelector(${JSON.stringify(M4_SELECTORS.autosightStatus)})?.textContent || '').trim().length > 0`,
          5_000
        )

        await app.evalExpr(`document.querySelector('#source').textContent = '__waiting_' + ${idx}`)
        await app.click(M4_SELECTORS.launchBtn)
        await app.waitForFunction(
          `!document.querySelector('#source')?.textContent?.startsWith('__waiting_') && (document.querySelector('#source')?.textContent || '').trim().length > 0`,
          10_000
        )
        const metricsText = await app.getText('#metrics')
        const hudText = await app.getText('#hud')
        expect(metricsText).not.toMatch(/\b(NaN|Infinity|undefined)\b/i)
        expect(hudText).not.toMatch(/\b(NaN|Infinity|undefined)\b/i)
        expect(hudText).toMatch(/speed/i)
      }

      // Exercise all 9 models first, then 6 more launches = 15 total sequential launches
      for (let i = 0; i < 15; i++) {
        await runInteractiveModel(modelIds[i % modelIds.length], i)
      }

      await app.evalExpr(
        `return await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))`
      )
      const leakStats = await app.evalExpr<{ canvasCount: number; labelCount: number }>(`
        return {
          canvasCount: document.querySelectorAll('#field canvas').length,
          labelCount: document.querySelectorAll('#field .field-label').length,
        };
      `)
      expect(leakStats.canvasCount).toBe(1)
      expect(leakStats.labelCount).toBeGreaterThanOrEqual(1)
      expect(leakStats.labelCount).toBeLessThanOrEqual(20)
      expect(app.getPageErrors()).toEqual([])
      expect(app.getConsoleErrors()).toEqual([])
    })
  }, 60_000)

  it('T5-05: game UI layout, plain controls, progressive labels, camera sync, and consistent origin math', async () => {
    await withBrowserApp(async (app) => {
      const checkViewport = async (width: number, height: number) => {
        await app.send('Emulation.setDeviceMetricsOverride', {
          width,
          height,
          deviceScaleFactor: 1,
          mobile: width < 640,
        })
        await app.evalExpr(`return await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))`)
        const layout = await app.evalExpr<{ overflowX: boolean; drawerHidden: string; drawerLeft: number; winW: number }>(`
          const drawer = document.querySelector('#engineering-drawer');
          return {
            overflowX: document.documentElement.scrollWidth > window.innerWidth,
            drawerHidden: drawer?.getAttribute('aria-hidden') || '',
            drawerLeft: drawer ? drawer.getBoundingClientRect().left : 9999,
            winW: window.innerWidth,
          };
        `)
        expect(layout.overflowX).toBe(false)
        expect(layout.drawerHidden).toBe('true')
        expect(layout.drawerLeft).toBeGreaterThanOrEqual(layout.winW)
      }

      await checkViewport(390, 844)
      await checkViewport(1440, 900)

      // Real control labels on main bar + exact numeric details inside Engineering drawer
      const ctrlText = await app.evalExpr<string>(`
        return Array.from(document.querySelectorAll('#model-controls .dof-label, #model-controls option'))
          .map((n) => n.textContent || '').join('|');
      `)
      expect(ctrlText).toContain('Ratchet Sear Notch')
      expect(ctrlText).toContain('Stop Angle')
      expect(ctrlText).toContain('Aim left / right')
      expect(ctrlText).toContain('Notch 6 (max, <3")')
      expect(await app.getText('#eng-exact-settings')).toContain('Ratchet Sear Notch')
      expect(await app.getText('#next-target-topbar')).toBe(await app.getText('#next-target-btn'))

      // Pre-launch: close-up cam, ball in cup, Day 2 pin labels only (no spoilers)
      const aimSnap = await app.evalExpr<{ state: { phase: string; ballInCup: boolean; ballInFlight: boolean; cameraPreset: string }; camVal: string; labels: string[] }>(`
        return {
          state: window.__simState,
          camVal: document.querySelector('#camera')?.value || '',
          labels: Array.from(document.querySelectorAll('#field .field-label')).map((el) => (el.textContent || '').trim()),
        };
      `)
      expect(aimSnap.state.phase).toBe('aiming')
      expect(aimSnap.state.ballInCup).toBe(true)
      expect(aimSnap.state.ballInFlight).toBe(false)
      expect(aimSnap.camVal).toBe('closeup')
      expect(aimSnap.labels).toContain('Pin 1/2 · 4.80 m')
      expect(aimSnap.labels).toContain('Pin 2/2 · 3.20 m')
      expect(aimSnap.labels.some((t) => /Practice target|Release|Carry|Bounce|Rest/.test(t))).toBe(false)

      await app.click(M4_SELECTORS.launchBtn)
      await app.waitForFunction(`window.__simState?.phase === 'release'`, 5_000)
      const relSnap = await app.evalExpr<{ elapsedS: number; ballInCup: boolean; ballInFlight: boolean; camVal: string }>(`
        return { ...window.__simState, camVal: document.querySelector('#camera')?.value || '' };
      `)
      expect(relSnap.elapsedS).toBe(0)
      expect(relSnap.ballInCup).toBe(true)
      expect(relSnap.ballInFlight).toBe(false)
      expect(relSnap.camVal).toBe('closeup')

      await app.waitForFunction(`window.__simState?.phase === 'flight'`, 5_000)
      const flySnap = await app.evalExpr<{ ballInCup: boolean; ballInFlight: boolean; camVal: string }>(`
        return { ...window.__simState, camVal: document.querySelector('#camera')?.value || '' };
      `)
      expect(flySnap.ballInCup).toBe(false)
      expect(flySnap.ballInFlight).toBe(true)
      expect(flySnap.camVal).toBe('follow')

      await app.waitForFunction(`window.__simState?.phase === 'rest'`, 10_000)
      expect(await app.isHidden('#shot-banner')).toBe(false)
      const restSnap = await app.evalExpr<{ camVal: string; bannerTitle: string; labels: string[]; visibleBoth: boolean }>(`
        const spans = Array.from(document.querySelectorAll('#field .field-label span'));
        const pinSpan = spans.find((s) => (s.textContent || '').startsWith('Pin 1/2 ·'));
        const restSpan = spans.find((s) => (s.textContent || '').startsWith('Rest ·'));
        const inView = (el) => {
          if (!el || getComputedStyle(el).visibility !== 'visible') return false;
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.left >= 0 && r.right <= window.innerWidth && r.top >= 0 && r.bottom <= window.innerHeight;
        };
        return {
          camVal: document.querySelector('#camera')?.value || '',
          bannerTitle: document.querySelector('#shot-banner-title')?.textContent || '',
          labels: spans.map((s) => (s.textContent || '').trim()),
          visibleBoth: inView(pinSpan) && inView(restSpan),
        };
      `)
      expect(restSnap.camVal).toBe('pin')
      expect(await app.getText('#game-target-pill')).toContain('Pin 1/2: 4.80 m')
      expect(restSnap.visibleBoth).toBe(true)
      expect(restSnap.labels.some((t) => /^Pin 1\/2 · 4\.80 m/.test(t))).toBe(true)
      expect(restSnap.labels.some((t) => /^Carry ·/.test(t))).toBe(true)
      expect(restSnap.labels.some((t) => /^Rest ·/.test(t))).toBe(true)
      expect(restSnap.labels.some((t) => /Practice target|Bounce/.test(t))).toBe(false)
      const mMiss = restSnap.bannerTitle.match(/Missed by ([0-9.]+) m .* Total ([0-9.]+) m/)
      if (mMiss) {
        const missM = Number(mMiss[1])
        const totalM = Number(mMiss[2])
        expect(missM).toBeGreaterThanOrEqual(Math.abs(totalM - 4.8) - 0.02)
      }

      await checkViewport(390, 844)
      const mobileBannerGap = await app.evalExpr<number>(`
        const topbar = document.querySelector('.game-topbar').getBoundingClientRect();
        const banner = document.querySelector('#shot-banner').getBoundingClientRect();
        return banner.top - topbar.bottom;
      `)
      expect(mobileBannerGap).toBeGreaterThanOrEqual(4)
      expect(app.getPageErrors()).toEqual([])
      expect(app.getConsoleErrors()).toEqual([])
    })
  })

  it('T5-06: 0.1 deg aim nudges, camera preservation, behind-target view, first-visit help, Day-2 two-pin rounds, first-shot audio, and unobstructed 8 camera presets', async () => {
    await withBrowserApp(async (app) => {
      // 1. First-visit help opens once, closes, stays closed on reload, reopens via ?
      expect(await app.isHidden('#help-panel')).toBe(false)
      expect(await app.evalExpr<boolean>(`return window.__simCamera?.ballMeshVisible`)).toBe(false)
      await app.click('#help-close')
      expect(await app.isHidden('#help-panel')).toBe(true)
      await app.evalExpr(`window.__beforeReload = true`)
      await app.send('Page.reload')
      await app.waitForFunction(`!window.__beforeReload && document.readyState === 'complete' && Boolean(window.__simState)`, 10_000)
      expect(await app.isHidden('#help-panel')).toBe(true)
      await app.click('#help-toggle')
      expect(await app.isHidden('#help-panel')).toBe(false)
      await app.click('#help-close')

      // 2. Behind-target aiming camera + 0.1 deg yaw nudge + camera preservation + visible aim reticle shift
      await app.selectOption('#camera', 'behind')
      await app.evalExpr(`return await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))`)
      const camBefore = await app.evalExpr<{ view: string; pos: number[]; target: number[]; yawRad: number; aimReticle: number[] | null }>(
        `return window.__simCamera;`
      )
      expect(camBefore.view).toBe('behind')
      await app.click('[data-testid="yaw-nudge-left"]')
      await app.evalExpr(`return await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))`)
      const yawOneStep = await app.evalExpr<{ val: string; txt: string; cam: { view: string; pos: number[]; target: number[]; yawRad: number; aimReticle: number[] | null } }>(`
        return {
          val: document.querySelector('input[data-adj-id="yawDeg"]').value,
          txt: document.querySelector('input[data-adj-id="yawDeg"]').parentElement.querySelector('.dof-readout').textContent,
          cam: window.__simCamera,
        };
      `)
      expect(yawOneStep.val).toBe('0.1')
      expect(yawOneStep.txt).toBe('0.1° L')
      expect(yawOneStep.cam.view).toBe('behind')
      expect(yawOneStep.cam.pos).toEqual(camBefore.pos)
      expect(yawOneStep.cam.target).toEqual(camBefore.target)
      expect(yawOneStep.cam.yawRad).toBeGreaterThan(camBefore.yawRad)
      expect(yawOneStep.cam.aimReticle![2]).toBeLessThan(camBefore.aimReticle![2])

      // Hold-to-repeat nudge right moves multiple 0.1 deg steps without resetting camera
      const nudgePt = await app.evalExpr<{ x: number; y: number }>(`
        const r = document.querySelector('[data-testid="yaw-nudge-right"]').getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      `)
      await app.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: nudgePt.x, y: nudgePt.y, button: 'left', clickCount: 1 })
      await app.waitForFunction(`Number(document.querySelector('input[data-adj-id="yawDeg"]')?.value || 0) <= -0.3`, 4_000)
      await app.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: nudgePt.x, y: nudgePt.y, button: 'left', clickCount: 1 })
      const camAfterHold = await app.evalExpr<{ view: string; pos: number[] }>(`return window.__simCamera;`)
      expect(camAfterHold.view).toBe('behind')
      expect(camAfterHold.pos).toEqual(camBefore.pos)

      // 3. Matching Move pin buttons advance Day 2 round; switching to short-range 1-trap scales pins to reachable range
      expect(await app.getText('#next-target-topbar')).toBe('Move pin (3.20 m)')
      expect(await app.getText('#next-target-btn')).toBe('Move pin (3.20 m)')
      await app.click('#next-target-topbar')
      expect(await app.getText('#game-target-pill')).toContain('Pin 2/2: 3.20 m')
      await app.selectOption('#model-select', 'direct_arm_1trap')
      const oneTrapPin = await app.evalExpr<number>(`return Number(document.querySelector('#autosight-target').value);`)
      expect(oneTrapPin).toBeGreaterThan(0.5)
      expect(oneTrapPin).toBeLessThan(2.5)
      await app.selectOption('#model-select', 'v51_cord_horn')
      await app.setInput('#pin-radius-input', '0.25')

      // 4. All 8 camera presets have zero tree occlusion on desktop and mobile
      for (const [w, h] of [[1440, 900], [390, 844]] as const) {
        await app.send('Emulation.setDeviceMetricsOverride', {
          width: w, height: h, deviceScaleFactor: 1, mobile: w < 640,
        })
        for (const preset of ['closeup', 'behind', 'downrange', 'side', 'overhead', 'orbit', 'follow', 'pin']) {
          await app.selectOption('#camera', preset)
          await app.evalExpr(`return await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))`)
          const check = await app.evalExpr<{ treeHits: number }>(`return window.__checkTreeOcclusion();`)
          expect(check.treeHits, `tree hits in ${preset} at ${w}x${h}`).toBe(0)
        }
      }

      expect(app.getPageErrors()).toEqual([])
      expect(app.getConsoleErrors()).toEqual([])
    })

    // 5. Truly fresh page load: Launch! as very first gesture unlocks AudioContext & plays Shot #1
    await withBrowserApp(async (freshApp) => {
      const preAudio = await freshApp.evalExpr<{ state: string; unlockCount: number }>(`return window.__audioDebug;`)
      expect(preAudio.state).toBe('uninitialized')
      expect(preAudio.unlockCount).toBe(0)
      const pt = await freshApp.evalExpr<{ x: number; y: number }>(`
        const r = document.querySelector('#launch-btn').getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      `)
      await freshApp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', clickCount: 1 })
      await freshApp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', clickCount: 1 })
      await freshApp.waitForFunction(`window.__simState?.phase === 'flight'`, 8_000)
      const postAudio = await freshApp.evalExpr<{ state: string; unlockCount: number; events: Array<{ name: string; ctxState: string }> }>(
        `return window.__audioDebug;`
      )
      expect(postAudio.state).toBe('running')
      expect(postAudio.unlockCount).toBeGreaterThanOrEqual(1)
      expect(postAudio.events.some((e) => e.name === 'searClick' && e.ctxState === 'running')).toBe(true)
      expect(postAudio.events.some((e) => e.name === 'releaseSnap' && e.ctxState === 'running')).toBe(true)
      expect(freshApp.getPageErrors()).toEqual([])
      expect(freshApp.getConsoleErrors()).toEqual([])
    })
  }, 60_000)

  it('T5-07: Reset near Launch clears prior shot and reloads launcher while preserving settings, launcher, score, and dragged camera view', async () => {
    await withBrowserApp(async (app) => {
      // Help mentions corrected Reset semantics and #reset-btn sits next to #launch-btn in .autosight-bar
      expect(await app.getText('#help-panel')).toContain('Reset:')
      expect(await app.getText('#help-panel')).toContain('current camera view unchanged')
      expect(await app.exists('#reset-game-btn')).toBe(false)
      expect(await app.exists('.autosight-bar #reset-btn')).toBe(true)
      await app.click('#help-close')

      // Zero overflow on 390x844 mobile with Reset next to Launch!
      await app.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true })
      await app.evalExpr(`return await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))`)
      expect(await app.evalExpr<boolean>(`return document.documentElement.scrollWidth <= window.innerWidth`)).toBe(true)
      await app.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })

      // Configure non-default launcher settings, pin, radius (guess), sound, & Engineering inputs, then score
      await app.selectOption('select[data-adj-id="notch"]', '5')
      await app.selectOption('select[data-adj-id="launchDeg"]', '50')
      await app.click('[data-testid="yaw-nudge-left"]')
      await app.click('[data-testid="yaw-nudge-left"]')
      await app.click('#next-target-topbar')
      await app.setInput('#pin-radius-input', '1.20')
      await app.click('#sound-toggle')
      await app.setInput('#env-trap-energy', '0.75')
      await app.setInput('#grading input[name="late"]', '2')
      await app.click('#launch-btn')
      await app.waitForFunction(`window.__simState?.phase === 'rest'`, 10_000)

      expect(await app.getText('#game-score-pill')).toBe('Score 5 · Shots 1')
      expect(await app.isHidden('#shot-banner')).toBe(false)
      const shotLabels = await app.evalExpr<string[]>(
        `return Array.from(document.querySelectorAll('#field .field-label')).map((e) => (e.textContent || '').trim())`
      )
      expect(shotLabels.some((t) => /^Carry ·/.test(t))).toBe(true)
      expect(shotLabels.some((t) => /^Rest ·/.test(t))).toBe(true)
      expect(await app.evalExpr<boolean>(`return window.__simCamera?.ballMeshVisible`)).toBe(true)

      // Move to Side elevation and drag OrbitControls canvas to a custom camera angle
      await app.selectOption('#camera', 'side')
      await app.evalExpr(`return await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))`)
      await app.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 720, y: 450, button: 'left', clickCount: 1 })
      await app.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 560, y: 360, button: 'left' })
      await app.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 560, y: 360, button: 'left', clickCount: 1 })
      await app.evalExpr(`return await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))`)
      const camBefore = await app.evalExpr<{ view: string; pos: number[]; target: number[] }>(`return window.__simCamera`)

      // Single Reset tap clears shot & reloads launcher while preserving EVERYTHING else (including dragged camera)
      await app.click('#reset-btn')
      await app.evalExpr(`return await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))`)
      expect(await app.isHidden('#shot-banner')).toBe(true)
      expect(await app.evalExpr<boolean>(`return window.__simCamera?.ballMeshVisible`)).toBe(false)
      expect(await app.evalExpr<boolean>(`return window.__simState?.phase === 'aiming' && window.__simState?.ballInCup === true && window.__simState?.ballInFlight === false`)).toBe(true)
      const afterLabels = await app.evalExpr<string[]>(
        `return Array.from(document.querySelectorAll('#field .field-label')).map((e) => (e.textContent || '').trim())`
      )
      expect(afterLabels.some((t) => /^(Carry|Rest|Release|Bounce) ·/.test(t))).toBe(false)
      expect(afterLabels).toContain('Pin 2/2 · 3.20 m')

      const camAfter = await app.evalExpr<{ view: string; pos: number[]; target: number[] }>(`return window.__simCamera`)
      expect(camAfter.pos).toEqual(camBefore.pos)
      expect(camAfter.target).toEqual(camBefore.target)
      expect(await app.evalExpr<string>(`return document.querySelector('#camera').value`)).toBe('side')
      expect(await app.evalExpr<string>(`return document.querySelector('#model-select').value`)).toBe('v51_cord_horn')
      expect(await app.evalExpr<string>(`return document.querySelector('select[data-adj-id="notch"]').value`)).toBe('5')
      expect(await app.evalExpr<string>(`return document.querySelector('select[data-adj-id="launchDeg"]').value`)).toBe('50')
      expect(await app.evalExpr<string>(`return document.querySelector('input[data-adj-id="yawDeg"]').value`)).toBe('0.2')
      expect(await app.getText('#game-target-pill')).toContain('Pin 2/2: 3.20 m')
      expect(await app.getText('#pin-radius-input')).toBe('1.20')
      expect(await app.getText('#game-score-pill')).toBe('Score 5 · Shots 1')
      expect(await app.getText('#sound-toggle')).toBe('Sound Off')
      expect(await app.getText('#env-trap-energy')).toBe('0.75')
      expect(await app.getText('#grading input[name="late"]')).toBe('2')
      expect(app.getPageErrors()).toEqual([])
      expect(app.getConsoleErrors()).toEqual([])
    })
  }, 60_000)

  it('T5-08: non-colliding turf labels, behind-target sightline, opaque mobile drawer, scrollable help above controls, and mobile screen budget', async () => {
    await withBrowserApp(async (app) => {
      await app.click('#help-close')

      // 1. Turf yardage & scoring label non-collision
      const turfOverlap = await app.evalExpr<{ count: number; overlaps: string[] }>(`
        const boxes = window.__turfLabelBounds || [];
        const overlaps = [];
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i], b = boxes[j];
            const dx = Math.max(0, Math.max(a.xMin, b.xMin) - Math.min(a.xMax, b.xMax));
            const dy = Math.max(0, Math.max(a.yMin, b.yMin) - Math.min(a.yMax, b.yMax));
            if (dx < 10 && dy < 8) overlaps.push(a.text + '<->' + b.text);
          }
        }
        return { count: boxes.length, overlaps };
      `)
      expect(turfOverlap.count).toBe(13)
      expect(turfOverlap.overlaps).toEqual([])

      // 2. Behind-target sightline: hides pin sticks in behind, restores in side, frames launcher & full pin ring
      const checkPinRingInView = async (preset: string) => {
        await app.selectOption('#camera', preset)
        await app.evalExpr(`return await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))`)
        return app.evalExpr<{
          pinSticksVisible: boolean
          ok: boolean
          reason: string
        }>(`
          const simCam = window.__simCamera;
          const topR = document.querySelector('.game-topbar').getBoundingClientRect();
          const ctrlR = document.querySelector('.game-controls-bar').getBoundingClientRect();
          const [px, py, pz] = simCam.pinCenterWorld;
          const r = simCam.pinRadiusM;
          const pts = [
            window.__projectWorldPoint(px, 0, pz),
            window.__projectWorldPoint(px - r, 0, pz),
            window.__projectWorldPoint(px + r, 0, pz),
            window.__projectWorldPoint(px, 0, pz - r),
            window.__projectWorldPoint(px, 0, pz + r),
          ];
          const minY = topR.bottom + 2;
          const maxY = ctrlR.top - 2;
          const bad = pts.find((p) => p.z > 1 || p.x < 2 || p.x > window.innerWidth - 2 || p.y < minY || p.y > maxY);
          return {
            pinSticksVisible: Boolean(simCam.pinSticksVisible),
            ok: !bad,
            reason: bad ? JSON.stringify({ preset, bad, minY, maxY, w: window.innerWidth, h: window.innerHeight }) : '',
          };
        `)
      }

      for (const [w, h] of [[1440, 900], [390, 844]] as const) {
        await app.send('Emulation.setDeviceMetricsOverride', {
          width: w, height: h, deviceScaleFactor: 1, mobile: w < 640,
        })
        await app.evalExpr(`return await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))`)
        const behindChk = await checkPinRingInView('behind')
        expect(behindChk.pinSticksVisible).toBe(false)
        expect(behindChk.ok, behindChk.reason).toBe(true)

        const launcherPtsOk = await app.evalExpr<boolean>(`
          const topR = document.querySelector('.game-topbar').getBoundingClientRect();
          const ctrlR = document.querySelector('.game-controls-bar').getBoundingClientRect();
          const lPt = window.__projectWorldPoint(0, 0.12, 0);
          return lPt.z <= 1 && lPt.y >= topR.bottom + 2 && lPt.y <= ctrlR.top - 2;
        `)
        expect(launcherPtsOk).toBe(true)

        const sideChk = await checkPinRingInView('side')
        expect(sideChk.pinSticksVisible).toBe(true)
        expect(sideChk.ok, sideChk.reason).toBe(true)

        for (const preset of ['downrange', 'overhead', 'orbit', 'pin'] as const) {
          const chk = await checkPinRingInView(preset)
          expect(chk.ok, chk.reason).toBe(true)
        }
      }

      // 3. Phone (390x844): Engineering drawer is fully opaque & occludes underlying UI
      await app.click('#eng-toggle')
      await app.waitForFunction(`document.querySelector('#engineering-drawer').getBoundingClientRect().left <= 1`, 3_000)
      const drawerOpaque = await app.evalExpr<{ bg: string; hitsInside: boolean }>(`
        const drawer = document.querySelector('#engineering-drawer');
        const bg = getComputedStyle(drawer).backgroundColor;
        const ys = [60, 200, 420, 760];
        const hitsInside = ys.every((y) => {
          const el = document.elementFromPoint(195, y);
          return Boolean(el && (el === drawer || drawer.contains(el)));
        });
        return { bg, hitsInside };
      `)
      expect(drawerOpaque.bg).toBe('rgb(13, 21, 31)')
      expect(drawerOpaque.hitsInside).toBe(true)
      await app.click('#eng-close')

      // 4. Phone: Help panel sits strictly above controls and shows Reset without clipping; scrolls on shorter screens
      await app.click('#help-toggle')
      const helpFit = await app.evalExpr<{ topGap: number; bottomGap: number; overflowY: string; lastBottomDiff: number }>(`
        const topR = document.querySelector('.game-topbar').getBoundingClientRect();
        const ctrlR = document.querySelector('.game-controls-bar').getBoundingClientRect();
        const panel = document.querySelector('#help-panel');
        const pR = panel.getBoundingClientRect();
        const lastLi = panel.querySelector('.help-list li:last-child');
        const liR = lastLi.getBoundingClientRect();
        return {
          topGap: pR.top - topR.bottom,
          bottomGap: ctrlR.top - pR.bottom,
          overflowY: getComputedStyle(panel).overflowY,
          lastBottomDiff: liR.bottom - pR.bottom,
        };
      `)
      expect(helpFit.topGap).toBeGreaterThanOrEqual(4)
      expect(helpFit.bottomGap).toBeGreaterThanOrEqual(4)
      expect(helpFit.overflowY).toBe('auto')
      expect(helpFit.lastBottomDiff).toBeLessThanOrEqual(1)
      await app.send('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 1, mobile: true })
      await app.evalExpr(`return await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))`)
      const shortHelpOk = await app.evalExpr<boolean>(`
        const panel = document.querySelector('#help-panel');
        const ctrlR = document.querySelector('.game-controls-bar').getBoundingClientRect();
        const pR = panel.getBoundingClientRect();
        panel.scrollTop = panel.scrollHeight;
        const lastLi = panel.querySelector('.help-list li:last-child').getBoundingClientRect();
        return pR.bottom <= ctrlR.top - 4 && lastLi.bottom <= pR.bottom + 2;
      `)
      expect(shortHelpOk).toBe(true)
      await app.click('#help-close')

      // 5. Phone (390x844) screen budget & zero horizontal overflow across all 3 modes
      await app.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true })
      await app.evalExpr(`return await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))`)
      const budget = await app.evalExpr<{ topBottom: number; groupHeights: number[]; ctrlHeight: number; fieldGap: number }>(`
        const topR = document.querySelector('.game-topbar').getBoundingClientRect();
        const ctrlR = document.querySelector('.game-controls-bar').getBoundingClientRect();
        const groupHeights = Array.from(document.querySelectorAll('.topbar-group')).map((g) => g.getBoundingClientRect().height);
        return {
          topBottom: topR.bottom,
          groupHeights,
          ctrlHeight: ctrlR.height,
          fieldGap: ctrlR.top - topR.bottom,
        };
      `)
      expect(budget.topBottom).toBeLessThanOrEqual(100)
      for (const gh of budget.groupHeights) expect(gh).toBeLessThanOrEqual(42)
      expect(budget.ctrlHeight).toBeLessThanOrEqual(205)
      expect(budget.fieldGap).toBeGreaterThanOrEqual(530)

      const chipsUnclipped = await app.evalExpr<boolean>(`
        return ['#game-mode-btn', '#game-target-pill', '#next-target-topbar', '#game-score-pill'].every((sel) => {
          const el = document.querySelector(sel);
          return Boolean(el) && el.scrollWidth <= el.clientWidth + 1;
        });
      `)
      expect(chipsUnclipped).toBe(true)

      for (let m = 0; m < 3; m++) {
        const noOverflow = await app.evalExpr<boolean>(`return document.documentElement.scrollWidth <= window.innerWidth`)
        expect(noOverflow).toBe(true)
        await app.click('#game-mode-btn')
      }

      expect(app.getPageErrors()).toEqual([])
      expect(app.getConsoleErrors()).toEqual([])
    })
  }, 60_000)
})
