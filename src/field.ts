import {
  AmbientLight,
  Box3,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Fog,
  Group,
  HemisphereLight,
  Line,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Raycaster,
  RingGeometry,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {
  CSS2DObject,
  CSS2DRenderer,
} from 'three/addons/renderers/CSS2DRenderer.js'
import { Line2 } from 'three/addons/lines/Line2.js'
import { LineGeometry } from 'three/addons/lines/LineGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import {
  createGolfBallMesh,
  createLauncherRig,
  type LauncherRig,
} from './launcher_mesh'
import type { AdjustmentValues, LauncherModel } from './models'
import type { MonteCarloDesignSummary } from './physics/montecarlo'
import type { PracticeTarget } from './physics/practice'
import { positionAt } from './physics/replay'
import type { FullSimulationResult } from './physics/simulate'
import type { Sample, Target } from './physics/telemetry'
import { playBounceThump, playReleaseSnap, playSearClick } from './sound'

export interface ArmFrame {
  t: number
  psiDeg: number
  thDeg: number
}

export type View =
  | 'closeup'
  | 'behind'
  | 'follow'
  | 'pin'
  | 'orbit'
  | 'side'
  | 'overhead'
  | 'downrange'
type Position = Pick<Sample, 'x' | 'y' | 'z'>

function fieldPosition(point: Position, origin: Target, out = new Vector3()) {
  return out.set(point.x - origin.x, point.z, origin.y - point.y)
}

const carryColor = 0x7effb2
const rollColor = 0xffbd59
const CEP_PALETTE = [0x7ce8ff, 0xffd166, 0xff7eb6, 0xa8ff78, 0xc3a6ff] as const
const CEP_CSS_PALETTE = ['#8ceeff', '#ffe082', '#ff9ec7', '#bfff99', '#d4bfff'] as const

function createTurfTexture(): CanvasTexture | undefined {
  if (typeof document === 'undefined') return undefined
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  if (!ctx) return undefined
  // Field spans x = -2..30 m (32 m total), z = -4..4 m (8 m wide)
  const pxPerM = canvas.width / 32
  for (let m = 0; m < 32; m++) {
    ctx.fillStyle = m % 2 === 0 ? '#2f6d3f' : '#367a47'
    ctx.fillRect(m * pxPerM, 0, pxPerM + 1, canvas.height)
  }
  // Darker rough outside +/- 3 m sidelines
  const roughPx = (1 / 8) * canvas.height
  ctx.fillStyle = 'rgba(20, 48, 28, 0.52)'
  ctx.fillRect(0, 0, canvas.width, roughPx)
  ctx.fillRect(0, canvas.height - roughPx, canvas.width, roughPx)

  // Sidelines at +/- 3 m
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(0, roughPx)
  ctx.lineTo(canvas.width, roughPx)
  ctx.moveTo(0, canvas.height - roughPx)
  ctx.lineTo(canvas.width, canvas.height - roughPx)
  ctx.stroke()

  // Painted 1m yardage lines (x = 0..25 m)
  const turfLabels: Array<{ text: string; xMin: number; xMax: number; yMin: number; yMax: number }> = []
  const recordTurfLabel = (text: string, cx: number, baselineY: number, fontPx: number) => {
    const m = ctx.measureText(text)
    const halfW = m.width / 2
    const asc = m.actualBoundingBoxAscent || fontPx * 0.78
    const desc = m.actualBoundingBoxDescent || fontPx * 0.22
    turfLabels.push({
      text,
      xMin: cx - halfW,
      xMax: cx + halfW,
      yMin: baselineY - asc,
      yMax: baselineY + desc,
    })
  }
  const yYardage = canvas.height - roughPx - 14
  const yScoreBadge = canvas.height - roughPx - 52
  ctx.textAlign = 'center'
  for (let xm = 0; xm <= 25; xm++) {
    const px = (xm + 2) * pxPerM
    const is5 = xm === 5
    ctx.strokeStyle = is5 ? 'rgba(255, 224, 102, 0.92)' : 'rgba(255,255,255,0.35)'
    ctx.lineWidth = is5 ? 5 : 2
    ctx.beginPath()
    ctx.moveTo(px, roughPx)
    ctx.lineTo(px, canvas.height - roughPx)
    ctx.stroke()
    if (xm >= 1 && xm <= 12) {
      ctx.font = 'bold 20px system-ui, sans-serif'
      ctx.fillStyle = is5 ? '#ffe066' : 'rgba(255,255,255,0.85)'
      const yardTxt = `${xm}m`
      ctx.fillText(yardTxt, px, yYardage)
      recordTurfLabel(yardTxt, px, yYardage, 20)
      if (is5) {
        ctx.font = 'bold 17px system-ui, sans-serif'
        ctx.fillStyle = '#ffe066'
        const badgeTxt = '10 pts'
        ctx.fillText(badgeTxt, px, yScoreBadge)
        recordTurfLabel(badgeTxt, px, yScoreBadge, 17)
      }
    }
  }
  if (typeof window !== 'undefined') {
    ;(window as unknown as { __turfLabelBounds?: unknown }).__turfLabelBounds = turfLabels
  }
  const tex = new CanvasTexture(canvas)
  tex.anisotropy = 4
  return tex
}

function ribbon(
  group: Group,
  points: Vector3[],
  color: number,
  width: number,
  opacity = 1
) {
  if (points.length < 2) return
  const geometry = new LineGeometry()
  geometry.setPositions(points.flatMap((p) => p.toArray()))
  const material = new LineMaterial({
    color,
    depthTest: false,
    transparent: opacity < 1,
    opacity,
  })
  material.linewidth = width
  const line = new Line2(geometry, material)
  line.renderOrder = 2
  group.add(line)
}

function dot(group: Group, point: Vector3, color: number, size: number) {
  const geometry = new BufferGeometry().setFromPoints([point])
  const material = new PointsMaterial({
    color,
    size,
    sizeAttenuation: false,
    depthTest: false,
  })
  const marker = new Points(geometry, material)
  marker.renderOrder = 3
  group.add(marker)
}

function label(group: Group, point: Vector3, text: string, color: string) {
  const element = document.createElement('div')
  element.className = 'field-label'
  const caption = document.createElement('span')
  caption.textContent = text
  Object.assign(caption.style, {
    display: 'block',
    padding: '3px 7px',
    borderRadius: '4px',
    background: 'rgba(13, 32, 26, 0.88)',
    border: '1px solid rgba(255,255,255,0.18)',
    color,
    whiteSpace: 'nowrap',
    font: '600 11px/1.35 system-ui, sans-serif',
    fontVariantNumeric: 'tabular-nums',
  })
  element.append(caption)
  const anchor = new CSS2DObject(element)
  anchor.position.copy(point)
  group.add(anchor)
  return { anchor, caption }
}

function getSafeInsets(vh: number): { top: number; bottom: number } {
  if (typeof document === 'undefined') return { top: 56, bottom: 110 }
  const topbar = document.querySelector('.game-topbar')
  const controlsBar = document.querySelector('.game-controls-bar')
  const topRect = topbar?.getBoundingClientRect()
  const ctrlRect = controlsBar?.getBoundingClientRect()
  const top = topRect && topRect.height > 0 ? Math.min(vh * 0.38, Math.ceil(topRect.bottom + 6)) : 56
  const bottom =
    ctrlRect && ctrlRect.height > 0 ? Math.min(vh * 0.42, Math.ceil(vh - ctrlRect.top + 6)) : 110
  return { top, bottom }
}

function arrangeLabels(
  labels: ReturnType<typeof label>[],
  camera: PerspectiveCamera,
  w: number,
  h: number,
  safeTop = 2,
  safeBottom = 2
) {
  const placed: { x: number; y: number; width: number; height: number }[] = []
  for (const { anchor, caption } of labels) {
    const p = anchor.getWorldPosition(new Vector3()).project(camera)
    const px = ((1 + p.x) * w) / 2
    const py = ((1 - p.y) * h) / 2
    const width = caption.offsetWidth
    const height = caption.offsetHeight
    caption.style.visibility = 'hidden'
    if (px < 0 || px > w || py < 0 || py > h || p.z < -1 || p.z > 1) continue
    const gap = height + 6
    const offsets = [-height - 8, 8]
    for (let level = 1; level <= 3; level++) {
      offsets.push(-height - 8 - level * gap, 8 + level * gap)
    }
    const minY = Math.min(h - height - 4, Math.max(2, safeTop + 4))
    const maxY = Math.max(minY + height, h - Math.max(2, safeBottom + 4))
    const bands: Array<[number, number]> = [
      [minY, maxY],
      [2, h - 2],
    ]
    let placedOk = false
    for (const [bandTop, bandBottom] of bands) {
      for (const dy of offsets) {
        const x = Math.max(4, Math.min(px - width / 2, w - width - 4))
        const y = py + dy
        if (y < bandTop || y + height > bandBottom) continue
        if (
          placed.some(
            (r) =>
              x < r.x + r.width + 3 &&
              x + width + 3 > r.x &&
              y < r.y + r.height + 3 &&
              y + height + 3 > r.y
          )
        ) {
          continue
        }
        caption.style.transform = `translate(${x - px + width / 2}px,${dy + height / 2}px)`
        caption.style.visibility = 'visible'
        placed.push({ x, y, width, height })
        placedOk = true
        break
      }
      if (placedOk) break
    }
  }
}

function disposeContents(group: Group) {
  group.traverse((obj) => {
    if (obj instanceof CSS2DObject) obj.element.remove()
    if (obj instanceof Mesh || obj instanceof Points || obj instanceof Line) {
      obj.geometry.dispose()
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material]
      for (const material of materials) material.dispose()
    }
  })
  group.clear()
}

function drawDivotMarker(group: Group, pos: Vector3) {
  const ring = new Mesh(
    new RingGeometry(0.032, 0.068, 24),
    new MeshBasicMaterial({ color: carryColor, transparent: true, opacity: 0.85, depthWrite: false })
  )
  ring.rotation.x = -Math.PI / 2
  ring.position.set(pos.x, 0.003, pos.z)
  group.add(ring)
}

function drawRestRing(group: Group, pos: Vector3) {
  const outer = new Mesh(
    new RingGeometry(0.048, 0.088, 28),
    new MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.9, depthWrite: false })
  )
  outer.rotation.x = -Math.PI / 2
  outer.position.set(pos.x, 0.003, pos.z)
  const inner = new Mesh(
    new CircleGeometry(0.036, 24),
    new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false })
  )
  inner.rotation.x = -Math.PI / 2
  inner.position.set(pos.x, 0.0035, pos.z)
  group.add(outer, inner)
}

function drawTargetPin(
  group: Group,
  center: Vector3,
  radiusM = 0.5,
  secondary = false
) {
  const outer = new Mesh(
    new RingGeometry(Math.max(0.03, radiusM - 0.045), radiusM, 48),
    new MeshBasicMaterial({
      color: secondary ? 0xffd166 : 0xff5a5f,
      transparent: true,
      opacity: secondary ? 0.35 : 0.72,
      depthWrite: false,
    })
  )
  outer.rotation.x = -Math.PI / 2
  outer.position.set(center.x, 0.003, center.z)
  const inner = new Mesh(
    new RingGeometry(0.04, Math.max(0.08, radiusM * 0.45), 36),
    new MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: secondary ? 0.25 : 0.55,
      depthWrite: false,
    })
  )
  inner.rotation.x = -Math.PI / 2
  inner.position.set(center.x, 0.0035, center.z)
  const bull = new Mesh(
    new CircleGeometry(0.055, 24),
    new MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: secondary ? 0.45 : 0.9,
      depthWrite: false,
    })
  )
  bull.rotation.x = -Math.PI / 2
  bull.position.set(center.x, 0.004, center.z)
  const poleH = secondary ? 0.32 : 0.52
  const pinPole = new Mesh(
    new CylinderGeometry(0.006, 0.006, poleH, 10),
    new MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })
  )
  pinPole.castShadow = true
  pinPole.position.set(center.x, poleH / 2, center.z)
  pinPole.userData.isPinStick = true
  const flagHalf = secondary ? 0.06 : 0.08
  const flagAngle = Math.PI / 6
  const pennant = new Mesh(
    new PlaneGeometry(secondary ? 0.12 : 0.16, secondary ? 0.07 : 0.095),
    new MeshBasicMaterial({
      color: secondary ? 0xffd166 : 0xff5a5f,
      transparent: secondary,
      opacity: secondary ? 0.78 : 1,
      side: DoubleSide,
    })
  )
  pennant.rotation.y = flagAngle
  pennant.position.set(
    center.x + flagHalf * Math.cos(flagAngle),
    poleH - 0.05,
    center.z + flagHalf * Math.sin(flagAngle)
  )
  pennant.userData.isPinStick = true
  group.add(outer, inner, bull, pinPole, pennant)
}

function drawCepEllipse(
  group: Group,
  summary: MonteCarloDesignSummary,
  origin: Target,
  colorIdx: number,
  displayName: string,
  bounds: Box3
) {
  const { centerX, centerY, semiMajorM, semiMinorM, angleRad } = summary.cep95Ellipse
  if (!Number.isFinite(centerX) || !Number.isFinite(centerY)) return
  const color = CEP_PALETTE[colorIdx % CEP_PALETTE.length]
  const cssColor = CEP_CSS_PALETTE[colorIdx % CEP_CSS_PALETTE.length]
  const a = Math.max(0.03, semiMajorM)
  const b = Math.max(0.03, semiMinorM)
  const cosA = Math.cos(angleRad)
  const sinA = Math.sin(angleRad)
  const cx = centerX - origin.x
  const cz = origin.y - centerY

  const outline: Vector3[] = Array.from({ length: 64 }, (_, i) => {
    const t = (2 * Math.PI * i) / 64
    const u = a * Math.cos(t)
    const v = b * Math.sin(t)
    const pt = new Vector3(cx + u * cosA - v * sinA, 0.005, cz - (u * sinA + v * cosA))
    bounds.expandByPoint(pt)
    return pt
  })
  const fillGeo = new BufferGeometry().setFromPoints(outline)
  const tris: number[] = []
  for (let i = 1; i < outline.length - 1; i++) tris.push(0, i, i + 1)
  fillGeo.setIndex(tris)
  group.add(new Mesh(fillGeo, new MeshBasicMaterial({ color, transparent: true, opacity: 0.22, depthWrite: false })))
  ribbon(group, [...outline, outline[0]], color, 2.5)
  const centerPt = new Vector3(cx, 0.006, cz)
  bounds.expandByPoint(centerPt)
  dot(group, centerPt, color, 6)
  if (summary.landings.length > 0) {
    const pts = summary.landings.map((l) => new Vector3(l.restX - origin.x, 0.004, origin.y - l.restY))
    group.add(new Points(new BufferGeometry().setFromPoints(pts), new PointsMaterial({ color, size: 3.5, sizeAttenuation: false, transparent: true, opacity: 0.6, depthTest: false })))
  }
  return label(group, centerPt, `95% CEP · ${displayName} (${semiMajorM.toFixed(2)}×${semiMinorM.toFixed(2)} m)`, cssColor)
}

function drawFootprint(group: Group, practice: PracticeTarget, bounds: Box3) {
  const point = (dx: number, dy: number) => new Vector3(practice.x + dx, 0, -(practice.y + dy))
  let outline: Vector3[]
  if (practice.shape === 'circle') {
    outline = Array.from({ length: 64 }, (_, i) => {
      const angle = (2 * Math.PI * i) / 64
      return point(practice.radius * Math.cos(angle), practice.radius * Math.sin(angle))
    })
  } else {
    const x = practice.length / 2
    const y = practice.width / 2
    outline = [point(-x, -y), point(x, -y), point(x, y), point(-x, y)]
  }
  for (const vertex of outline) bounds.expandByPoint(vertex)
  const geometry = new BufferGeometry().setFromPoints(outline)
  const triangles: number[] = []
  for (let i = 1; i < outline.length - 1; i++) triangles.push(0, i, i + 1)
  geometry.setIndex(triangles)
  group.add(
    new Mesh(
      geometry,
      new MeshBasicMaterial({ color: 0x7ce8ff, transparent: true, opacity: 0.22, depthWrite: false })
    )
  )
  ribbon(group, [...outline, outline[0]], 0x7ce8ff, 2.5)
}

function buildStaticWorld(scene: Scene): Group {
  scene.background = new Color(0x8bc7f0)
  scene.fog = new Fog(0xc8e7f8, 16, 62)

  scene.add(new AmbientLight(0xffffff, 0.62))
  scene.add(new HemisphereLight(0xdff4ff, 0x264c2e, 0.72))

  const sun = new DirectionalLight(0xfff7e2, 1.35)
  sun.position.set(4.5, 9.5, 5.5)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.camera.near = 0.5
  sun.shadow.camera.far = 35
  sun.shadow.camera.left = -4
  sun.shadow.camera.right = 14
  sun.shadow.camera.top = 6
  sun.shadow.camera.bottom = -6
  sun.shadow.bias = -0.0004
  scene.add(sun)

  // Surrounding meadow & distant treeline silhouettes
  const meadow = new Mesh(
    new PlaneGeometry(160, 160),
    new MeshStandardMaterial({ color: 0x265232, roughness: 0.96 })
  )
  meadow.rotation.x = -Math.PI / 2
  meadow.position.set(14, -0.01, 0)
  meadow.receiveShadow = true
  scene.add(meadow)

  const turfTex = createTurfTexture()
  const fairway = new Mesh(
    new PlaneGeometry(32, 8),
    new MeshStandardMaterial({
      map: turfTex,
      color: turfTex ? 0xffffff : 0x327344,
      roughness: 0.9,
      metalness: 0.02,
    })
  )
  fairway.rotation.x = -Math.PI / 2
  fairway.position.set(14, 0, 0)
  fairway.receiveShadow = true
  scene.add(fairway)

  // Competition 2 ft x 2 ft floor launch box outline flush with ground
  const boxPad = new Mesh(
    new PlaneGeometry(0.6096, 0.6096),
    new MeshStandardMaterial({ color: 0x4b554e, roughness: 0.9, transparent: true, opacity: 0.55 })
  )
  boxPad.rotation.x = -Math.PI / 2
  boxPad.position.set(-0.08, 0.001, 0)
  boxPad.receiveShadow = true
  scene.add(boxPad)

  // Distant low hills & trees kept exclusively on far -Z backdrop & far downrange so no camera preset is blocked
  const sceneryGroup = new Group()
  const treeMat = new MeshStandardMaterial({ color: 0x1d472b, roughness: 0.95 })
  for (let i = 0; i < 18; i++) {
    const x = -10 + i * 2.8
    const h = 1.4 + ((i * 37) % 10) * 0.16
    const crown = new Mesh(new SphereGeometry(h * 0.55, 8, 6), treeMat)
    crown.userData.isTree = true
    crown.position.set(x, h * 0.65, -17.5 - (i % 3) * 1.4)
    sceneryGroup.add(crown)
  }
  for (let j = 0; j < 7; j++) {
    const z = -12 + j * 4.0
    const h = 1.5 + ((j * 29) % 8) * 0.14
    const crown = new Mesh(new SphereGeometry(h * 0.55, 8, 6), treeMat)
    crown.userData.isTree = true
    crown.position.set(37 + (j % 2) * 1.6, h * 0.65, z)
    sceneryGroup.add(crown)
  }
  scene.add(sceneryGroup)
  return sceneryGroup
}

function updateSimStateGlobal(state: {
  phase: 'aiming' | 'sear' | 'release' | 'flight' | 'rest'
  elapsedS: number
  durationS: number
  progress01: number
  psiDeg: number
  thDeg: number
  cameraPreset: View
  ballInCup: boolean
  ballInFlight: boolean
}) {
  if (typeof window !== 'undefined') {
    ;(window as unknown as { __simState?: unknown }).__simState = state
  }
}

export function createField(host: HTMLElement, onViewChange?: (view: View) => void) {
  const renderer = new WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  const overlay = new CSS2DRenderer()
  for (const el of [renderer.domElement, overlay.domElement]) {
    Object.assign(el.style, { position: 'absolute', inset: '0' })
  }
  overlay.domElement.style.pointerEvents = 'none'
  renderer.domElement.setAttribute('aria-label', 'MTC-180 3D Launch Field')
  renderer.domElement.setAttribute('role', 'img')

  const ball = document.createElement('div')
  ball.className = 'field-ball'
  ball.setAttribute('aria-hidden', 'true')
  ball.hidden = true
  host.append(renderer.domElement, ball, overlay.domElement)

  const scene = new Scene()
  const sceneryGroup = buildStaticWorld(scene)

  const camera = new PerspectiveCamera(42, 1, 0.015, 160)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = false
  controls.maxPolarAngle = Math.PI / 2 - 0.02
  controls.minDistance = 0.22
  controls.maxDistance = 50

  const content = new Group()
  const aimGuideGroup = new Group()
  const groundAndTarget = new Group()
  const launcherGroup = new Group()
  const cepGroup = new Group()
  const puffGroup = new Group()
  const ballMesh = createGolfBallMesh(0.021335)
  ballMesh.visible = false
  ballMesh.renderOrder = 4
  const ballShadow = new Mesh(
    new CircleGeometry(0.028, 16),
    new MeshBasicMaterial({ color: 0x0b1f12, transparent: true, opacity: 0.45, depthWrite: false })
  )
  ballShadow.rotation.x = -Math.PI / 2
  ballShadow.position.y = 0.0025
  ballShadow.visible = false
  scene.add(
    content,
    aimGuideGroup,
    groundAndTarget,
    launcherGroup,
    cepGroup,
    puffGroup,
    ballMesh,
    ballShadow
  )

  const traceBounds = new Box3()
  const cepBounds = new Box3()
  let hasCepBounds = false
  let cepVisible = true
  let latestCepSummaries: readonly MonteCarloDesignSummary[] = []
  let latestModelNames: Record<string, string> = {}
  let currentPractice: PracticeTarget | undefined
  let traceTarget: Vector3 | undefined
  let secondaryPinState: { pos: Vector3; radiusM: number; label: string } | undefined
  let targetLabel: ReturnType<typeof label> | undefined
  let secondaryTargetLabel: ReturnType<typeof label> | undefined
  let origin: Target | undefined
  const ballPosition = new Vector3()
  const projected = new Vector3()
  let viewportWidth = 1
  let viewportHeight = 1
  const labels: ReturnType<typeof label>[] = []
  const cepLabels: ReturnType<typeof label>[] = []
  const bounds = new Box3().setFromPoints([new Vector3(-0.6, 0, -0.5), new Vector3(4.5, 1.0, 0.5)])
  let gamePinRadiusM: number | undefined
  let gamePinLabel: string | undefined
  let autoCamera = true
  let initializedCamera = false
  let userMovedCamera = false
  let activeView: View = 'closeup'
  let pending = 0
  let launcherRig: LauncherRig | undefined
  let aimLandingReticlePos: [number, number, number] | undefined
  let activeArmFrames: readonly ArmFrame[] = []
  let activeTrace: readonly Sample[] = []
  let activeBounces: readonly { t: number; x: number; y: number; z: number }[] = []
  let armAnimRaf = 0
  let replaySpeed = 1
  let simPhase: 'aiming' | 'sear' | 'release' | 'flight' | 'rest' = 'aiming'
  let lastPoseState: [number, number, number] = [0, 0, 0]

  const activePuffs: Array<{ mesh: Mesh; age: number }> = []
  const occlusionRay = new Raycaster()

  function syncDebugView() {
    if (typeof window === 'undefined') return
    const win = window as unknown as {
      __simCamera?: unknown
      __projectWorldPoint?: (x: number, y: number, z: number) => { x: number; y: number; z: number }
      __checkTreeOcclusion?: () => { treeHits: number; launcherPos: number[]; targetPos: number[] }
    }
    let pinSticksVisible = true
    groundAndTarget.traverse((obj) => {
      if (obj.userData.isPinStick) pinSticksVisible = obj.visible
    })
    win.__simCamera = {
      view: activeView,
      pos: camera.position.toArray(),
      target: controls.target.toArray(),
      yawRad: launcherRig?.group.rotation.y ?? 0,
      aimReticle: aimLandingReticlePos ?? null,
      ballMeshVisible: ballMesh.visible,
      pinSticksVisible,
      pinCenterWorld: traceTarget ? traceTarget.toArray() : null,
      pinRadiusM: currentPractice?.shape === 'circle' ? currentPractice.radius : (gamePinRadiusM ?? 0.5),
    }
    win.__projectWorldPoint = (x: number, y: number, z: number) => {
      camera.updateMatrixWorld(true)
      const p = new Vector3(x, y, z).project(camera)
      return {
        x: ((1 + p.x) * viewportWidth) / 2,
        y: ((1 - p.y) * viewportHeight) / 2,
        z: p.z,
      }
    }
    win.__checkTreeOcclusion = () => {
      const checkSeg = (dest: Vector3) => {
        const dir = dest.clone().sub(camera.position)
        const dist = dir.length()
        if (dist < 1e-4) return 0
        occlusionRay.set(camera.position, dir.normalize())
        occlusionRay.near = 0.01
        occlusionRay.far = dist - 0.05
        return occlusionRay.intersectObjects(sceneryGroup.children, true).filter((h) => h.object.visible).length
      }
      const lx = launcherRig ? launcherRig.group.position.x : 0
      const pinDest = traceTarget ? new Vector3(traceTarget.x, 0.2, traceTarget.z) : new Vector3(4.8, 0.2, 0)
      const hits = checkSeg(new Vector3(lx, 0.1, 0)) + checkSeg(pinDest)
      return { treeHits: hits, launcherPos: [lx, 0.1, 0], targetPos: pinDest.toArray() }
    }
  }

  function projectCursor() {
    if (!origin || !ballMesh.visible) {
      ball.hidden = true
      return
    }
    projected.copy(ballPosition).project(camera)
    ball.hidden = Math.abs(projected.z) > 1
    const x = ((projected.x + 1) * viewportWidth) / 2 - 1
    const y = ((1 - projected.y) * viewportHeight) / 2 - 1
    ball.style.transform = `translate3d(${x}px, ${y}px, 0)`
  }

  function syncOverlay() {
    const insets = getSafeInsets(viewportHeight)
    overlay.render(scene, camera)
    arrangeLabels([...labels, ...cepLabels], camera, viewportWidth, viewportHeight, insets.top, insets.bottom)
  }

  function render() {
    pending = 0
    for (const child of sceneryGroup.children) {
      child.visible = child.position.distanceToSquared(camera.position) > 25
    }
    const showSticks = activeView !== 'behind'
    groundAndTarget.traverse((obj) => {
      if (obj.userData.isPinStick) obj.visible = showSticks
    })
    renderer.render(scene, camera)
    syncOverlay()
    projectCursor()
    syncDebugView()
  }

  function invalidate() {
    if (!pending) pending = requestAnimationFrame(render)
  }
  controls.addEventListener('start', () => {
    autoCamera = false
    userMovedCamera = true
  })
  controls.addEventListener('change', invalidate)

  function spawnPuff(pos: Vector3) {
    const puff = new Mesh(
      new RingGeometry(0.02, 0.09, 20),
      new MeshBasicMaterial({ color: 0xe6f5dc, transparent: true, opacity: 0.85, depthWrite: false })
    )
    puff.rotation.x = -Math.PI / 2
    puff.position.set(pos.x, 0.005, pos.z)
    puffGroup.add(puff)
    activePuffs.push({ mesh: puff, age: 0 })
  }

  function stepPuffs(dtS: number) {
    for (let i = activePuffs.length - 1; i >= 0; i--) {
      const p = activePuffs[i]
      p.age += dtS
      const s = 1 + p.age * 4.5
      p.mesh.scale.set(s, s, 1)
      ;(p.mesh.material as MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - p.age / 0.45))
      if (p.age >= 0.45) {
        puffGroup.remove(p.mesh)
        p.mesh.geometry.dispose()
        ;(p.mesh.material as MeshBasicMaterial).dispose()
        activePuffs.splice(i, 1)
      }
    }
  }

  function applySafeVerticalShift(dist: number, factor = 1) {
    const insets = getSafeInsets(viewportHeight)
    const camUp = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1).normalize()
    const tanV = Math.tan(21 * (Math.PI / 180))
    let shiftWorld = factor * ((insets.bottom - insets.top) / Math.max(1, viewportHeight)) * dist * tanV
    if (camUp.y > 1e-4 && camera.position.y - camUp.y * shiftWorld < 0.14) {
      shiftWorld = Math.max(0, (camera.position.y - 0.14) / camUp.y)
    }
    const delta = camUp.multiplyScalar(shiftWorld)
    camera.position.sub(delta)
    controls.target.sub(delta)
    controls.update()
  }

  function frameCloseupCamera() {
    const aspect = Math.max(0.4, viewportWidth / Math.max(1, viewportHeight))
    const rigLocal = launcherRig ? launcherRig.getRigCenterLocal() : new Vector3(-0.05, 0.09, 0)
    const rigWorld = launcherRig ? rigLocal.clone().applyMatrix4(launcherRig.group.matrixWorld) : new Vector3(-0.18, 0.09, 0)
    const pull = aspect < 0.8 ? 2.25 : 1.0
    controls.target.set(
      rigWorld.x + (aspect < 0.8 ? 0.02 : 0.12),
      rigWorld.y + 0.01,
      rigWorld.z
    )
    camera.position.set(
      rigWorld.x - 0.31 * pull,
      rigWorld.y + 0.21 * pull,
      rigWorld.z + 0.48 * pull
    )
    camera.zoom = 1
    camera.updateProjectionMatrix()
    controls.update()
    applySafeVerticalShift(camera.position.distanceTo(controls.target), 0.7)
  }

  function resize() {
    const width = Math.max(1, host.clientWidth)
    const height = Math.max(1, host.clientHeight)
    viewportWidth = width
    viewportHeight = height
    renderer.setSize(width, height)
    overlay.setSize(width, height)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    if (initializedCamera && simPhase === 'aiming' && !userMovedCamera) {
      view(activeView)
    }
    invalidate()
  }

  function setActiveView(v: View) {
    if (activeView === v) return
    activeView = v
    onViewChange?.(v)
  }

  function framePinAndBallCamera() {
    const insets = getSafeInsets(viewportHeight)
    const pinVec = traceTarget
      ? traceTarget.clone()
      : new Vector3(Math.min(Math.max(2.0, ballPosition.x), 5.0), 0, 0)
    const ringR = Math.max(
      0.25,
      currentPractice?.shape === 'circle' ? currentPractice.radius : (gamePinRadiusM ?? 0.5)
    )
    const ballVec = ballMesh.visible
      ? new Vector3(ballPosition.x, 0, ballPosition.z)
      : pinVec.clone()
    const mid = new Vector3(
      (pinVec.x + ballVec.x) * 0.5,
      0.16,
      (pinVec.z + ballVec.z) * 0.5
    )
    const span = ballMesh.visible
      ? Math.max(1.8, Math.hypot(pinVec.x - ballVec.x, pinVec.z - ballVec.z) + ringR * 2 + 1.0)
      : Math.max(1.8, ringR * 3.2)
    const aspect = Math.max(0.4, viewportWidth / Math.max(1, viewportHeight))
    const tanV = Math.tan(21 * (Math.PI / 180))
    const clearFracY = Math.max(0.45, (viewportHeight - insets.top - insets.bottom) / Math.max(1, viewportHeight))
    const tanMin = Math.min(tanV * clearFracY, tanV * aspect)
    const dist = (span * 0.62) / Math.max(0.15, tanMin)
    controls.target.copy(mid)
    camera.position.set(
      mid.x - dist * 0.52,
      Math.max(0.9, dist * 0.44),
      mid.z + dist * 0.8
    )
    camera.zoom = 1
    camera.updateProjectionMatrix()
    controls.update()
    applySafeVerticalShift(dist)
  }

  function view(mode: View) {
    userMovedCamera = false
    autoCamera = mode === 'closeup' || mode === 'follow' || mode === 'pin'
    setActiveView(mode)
    const aspect = Math.max(0.4, viewportWidth / Math.max(1, viewportHeight))
    const insets = getSafeInsets(viewportHeight)
    const tanHalfV = Math.tan(21 * (Math.PI / 180))
    const ringR = Math.max(
      0.25,
      currentPractice?.shape === 'circle' ? currentPractice.radius : (gamePinRadiusM ?? 0.5)
    )
    if (mode === 'closeup') {
      frameCloseupCamera()
      invalidate()
      return
    }
    if (mode === 'behind') {
      const pinVec = traceTarget ? traceTarget.clone() : new Vector3(4.8, 0, 0)
      const lenXZ = Math.hypot(pinVec.x, pinVec.z)
      const ux = lenXZ > 1e-4 ? pinVec.x / lenXZ : 1
      const uz = lenXZ > 1e-4 ? pinVec.z / lenXZ : 0
      const tanHalfH = tanHalfV * aspect
      const minBackWidth = ringR / 0.7 / Math.max(0.12, tanHalfH)
      const backFromPin = Math.max(aspect < 0.8 ? 3.1 : 2.35, ringR + 1.8, minBackWidth)
      const camY = Math.max(aspect < 0.8 ? 1.58 : 1.24, backFromPin * 0.48)
      camera.position.set(pinVec.x + ux * backFromPin, camY, pinVec.z + uz * backFromPin)
      const betaNear = Math.atan2(camY, Math.max(0.6, backFromPin - ringR))
      const betaLaunch = Math.atan2(Math.max(0.05, camY - 0.24), lenXZ + backFromPin)
      const betaMid = 0.5 * (betaNear + betaLaunch)
      const clearMidPx = 0.5 * (insets.top + 16 + (viewportHeight - insets.bottom - 20))
      const ndcMid = 1 - (2 * clearMidPx) / Math.max(1, viewportHeight)
      let alpha = Math.max(0.06, betaMid - Math.atan(-ndcMid * tanHalfV))
      const maxBottomPx = viewportHeight - insets.bottom - 22
      const pyNear = viewportHeight * (0.5 + Math.tan(betaNear - alpha) / (2 * tanHalfV))
      if (pyNear > maxBottomPx) {
        const ndcBottom = 1 - (2 * maxBottomPx) / Math.max(1, viewportHeight)
        alpha = Math.max(alpha, betaNear - Math.atan(-ndcBottom * tanHalfV))
      }
      const dTarget = lenXZ * 0.45 + backFromPin
      controls.target.set(pinVec.x * 0.55, camY - dTarget * Math.tan(alpha), pinVec.z * 0.55)
      camera.zoom = 1
      camera.updateProjectionMatrix()
      controls.update()
      syncDebugView()
      invalidate()
      return
    }
    if (mode === 'follow') {
      if (ballMesh.visible) {
        controls.target.set(ballPosition.x + 0.35, Math.max(0.06, ballPosition.y), ballPosition.z)
        camera.position.set(ballPosition.x - 1.15, Math.max(0.55, ballPosition.y + 0.55), ballPosition.z + 1.35)
        camera.zoom = 1
        camera.updateProjectionMatrix()
        controls.update()
        applySafeVerticalShift(camera.position.distanceTo(controls.target), 0.8)
      } else {
        frameCloseupCamera()
      }
      syncDebugView()
      invalidate()
      return
    }
    if (mode === 'pin') {
      framePinAndBallCamera()
      syncDebugView()
      invalidate()
      return
    }
    if (mode === 'downrange') {
      const camX = aspect < 0.8 ? -2.05 : -1.75
      const camY = aspect < 0.8 ? 1.24 : 0.96
      const farX = (traceTarget?.x ?? 4.8) + ringR
      camera.position.set(camX, camY, 0)
      const betaNear = Math.atan2(camY, Math.max(0.5, -0.35 - camX))
      const betaFar = Math.atan2(camY, Math.max(1.5, farX - camX))
      const betaMid = 0.5 * (betaNear + betaFar)
      const clearMidPx = 0.5 * (insets.top + 18 + (viewportHeight - insets.bottom - 20))
      const ndcMid = 1 - (2 * clearMidPx) / Math.max(1, viewportHeight)
      let alpha = Math.max(0.06, betaMid - Math.atan(-ndcMid * tanHalfV))
      const maxBottomPx = viewportHeight - insets.bottom - 22
      const pyNear = viewportHeight * (0.5 + Math.tan(betaNear - alpha) / (2 * tanHalfV))
      if (pyNear > maxBottomPx) {
        const ndcBottom = 1 - (2 * maxBottomPx) / Math.max(1, viewportHeight)
        alpha = Math.max(alpha, betaNear - Math.atan(-ndcBottom * tanHalfV))
      }
      const lookX = Math.max(1.4, (traceTarget?.x ?? 4.8) * 0.4)
      controls.target.set(lookX, camY - (lookX - camX) * Math.tan(alpha), 0)
      camera.zoom = 1
      camera.updateProjectionMatrix()
      controls.update()
      syncDebugView()
      invalidate()
      return
    }
    const useBounds = bounds.clone()
    if (traceTarget) {
      useBounds.expandByPoint(new Vector3(traceTarget.x - ringR, 0, traceTarget.z - ringR))
      useBounds.expandByPoint(new Vector3(traceTarget.x + ringR, 0, traceTarget.z + ringR))
    }
    if (mode === 'side') {
      useBounds.expandByPoint(new Vector3(-0.45, 0, 0))
      useBounds.expandByPoint(
        new Vector3(Math.max((traceTarget?.x ?? 4.8) + ringR + 0.4, useBounds.max.x), 1.25, 0)
      )
    }
    const center = useBounds.getCenter(new Vector3())
    const extent = useBounds.getSize(new Vector3())
    const radius = Math.max(extent.length() * 0.55, 0.85)
    const clearFracY = Math.max(0.45, (viewportHeight - insets.top - insets.bottom) / Math.max(1, viewportHeight))
    const tanEff = Math.min(tanHalfV * clearFracY, tanHalfV * aspect * 0.92)
    const dist = (radius / Math.max(0.12, tanEff)) * 1.06
    controls.target.copy(center)
    if (mode === 'orbit') {
      camera.position.copy(center).addScaledVector(new Vector3(-0.42, 0.38, 0.82).normalize(), dist)
    } else if (mode === 'side') {
      camera.position.copy(center).addScaledVector(new Vector3(0, 0.14, 1).normalize(), dist)
    } else {
      camera.position.copy(center).addScaledVector(new Vector3(0, 1, 0.001).normalize(), dist * 1.08)
    }
    camera.zoom = 1
    camera.updateProjectionMatrix()
    controls.update()
    applySafeVerticalShift(mode === 'overhead' ? dist * 1.08 : dist)
    syncDebugView()
    invalidate()
  }

  function clear() {
    disposeContents(content)
    disposeContents(aimGuideGroup)
    disposeContents(groundAndTarget)
    traceTarget = undefined
    targetLabel = undefined
    secondaryTargetLabel = undefined
    aimLandingReticlePos = undefined
    labels.length = 0
    origin = undefined
    ballPosition.set(0, 0, 0)
    ball.hidden = true
    ballMesh.visible = false
    ballShadow.visible = false
  }

  function rebuildCepGroup() {
    disposeContents(cepGroup)
    cepLabels.length = 0
    cepBounds.makeEmpty()
    hasCepBounds = false
    if (!cepVisible || latestCepSummaries.length === 0) return
    const refOrigin = origin ?? { x: 0, y: 0 }
    for (let i = 0; i < latestCepSummaries.length; i++) {
      const s = latestCepSummaries[i]
      const name = latestModelNames[s.modelId] ?? s.modelId
      const lbl = drawCepEllipse(cepGroup, s, refOrigin, i, name, cepBounds)
      if (lbl) {
        cepLabels.push(lbl)
        hasCepBounds = true
      }
    }
  }

  function setPractice(practice?: PracticeTarget, skipView = false) {
    currentPractice = practice
    disposeContents(groundAndTarget)
    for (const prev of [targetLabel, secondaryTargetLabel]) {
      if (prev) {
        const idx = labels.indexOf(prev)
        if (idx >= 0) labels.splice(idx, 1)
      }
    }
    targetLabel = undefined
    secondaryTargetLabel = undefined
    if (origin && !traceBounds.isEmpty()) bounds.copy(traceBounds)
    else bounds.setFromPoints([new Vector3(-0.35, 0, -0.35), new Vector3(4.5, 1.0, 0.35)])
    bounds.expandByPoint(new Vector3(-0.35, 0, -0.25))
    bounds.expandByPoint(new Vector3(0.35, 0.35, 0.25))
    const center = practice ? new Vector3(practice.x, 0, -practice.y) : traceTarget
    if (practice) drawFootprint(groundAndTarget, practice, bounds)
    if (center) {
      const pinR = practice?.shape === 'circle' ? practice.radius : (gamePinRadiusM ?? 0.5)
      bounds.expandByPoint(center)
      bounds.expandByPoint(new Vector3(center.x - pinR, 0, center.z - pinR))
      bounds.expandByPoint(new Vector3(center.x + pinR, 0, center.z + pinR))
      drawTargetPin(
        groundAndTarget,
        center,
        pinR
      )
      targetLabel = label(
        groundAndTarget,
        center,
        practice ? 'Practice target' : (gamePinLabel ?? 'Target'),
        '#ffdf9e'
      )
      labels.push(targetLabel)
    }
    if (!practice && secondaryPinState) {
      bounds.expandByPoint(secondaryPinState.pos)
      drawTargetPin(groundAndTarget, secondaryPinState.pos, secondaryPinState.radiusM, true)
      secondaryTargetLabel = label(groundAndTarget, secondaryPinState.pos, secondaryPinState.label, '#ffe8b5')
      labels.push(secondaryTargetLabel)
    }
    if (hasCepBounds && cepVisible) bounds.union(cepBounds)
    if (!skipView) view(activeView)
    else invalidate()
  }

  function renderTraceUpTo(
    samples: readonly Sample[],
    target: Target | undefined,
    practice: PracticeTarget | undefined,
    elapsedS: number | undefined,
    showBallInFlight: boolean,
    skipView = false,
    traceStyle: 'game' | 'engineering' = 'engineering',
    fieldOrigin?: Target
  ) {
    clear()
    if (!samples.length) {
      invalidate()
      return
    }
    const start = samples[0]
    const refOrigin = fieldOrigin ?? { x: start.x, y: start.y }
    origin = { ...refOrigin }
    const t0 = start.t
    const dur = samples[samples.length - 1].t - t0
    const cutT = elapsedS === undefined ? dur : Math.min(dur, Math.max(0, elapsedS))
    const contactIdx = samples.findIndex((p) => p.event === 'contact')
    const fullPath = samples.map((point) => fieldPosition(point, refOrigin))
    traceTarget = target && fieldPosition({ ...target, z: 0 }, refOrigin)
    traceBounds.setFromPoints(fullPath)
    traceBounds.expandByPoint(new Vector3(0, 0, 0))

    const visiblePts: Vector3[] = []
    let visibleContactIdx = -1
    for (let i = 0; i < samples.length; i++) {
      if (samples[i].t - t0 <= cutT + 1e-6) {
        visiblePts.push(fullPath[i])
        if (i === contactIdx) visibleContactIdx = i
      } else {
        break
      }
    }
    const curSample = elapsedS === undefined ? samples[samples.length - 1] : positionAt(samples, cutT)
    const curPt = fieldPosition(curSample, start)
    if (visiblePts.length === 0 || visiblePts[visiblePts.length - 1].distanceToSquared(curPt) > 1e-8) {
      visiblePts.push(curPt)
    }

    const splitIdx = visibleContactIdx >= 0 ? visibleContactIdx : visiblePts.length - 1
    if (visibleContactIdx < 0) {
      ribbon(content, visiblePts, carryColor, 3.5)
    } else {
      ribbon(content, visiblePts.slice(0, splitIdx + 1), carryColor, 3.5)
      ribbon(content, visiblePts.slice(splitIdx), rollColor, 3.5)
    }

    const distance = (p: Vector3) => Math.hypot(p.x, p.z).toFixed(2) + ' m'
    if (visibleContactIdx >= 0) {
      dot(content, visiblePts[visibleContactIdx], carryColor, 7)
      drawDivotMarker(content, visiblePts[visibleContactIdx])
      labels.push(label(content, visiblePts[visibleContactIdx], 'Carry · ' + distance(visiblePts[visibleContactIdx]), '#ccffdf'))
    }
    if (elapsedS === undefined || cutT >= dur - 1e-4) {
      const last = fullPath[fullPath.length - 1]
      dot(content, last, 0xffdd9e, 8)
      drawRestRing(content, last)
      labels.push(label(content, last, 'Rest · ' + distance(last), '#ffe0a5'))
    }
    let bounces = 0
    samples.forEach((s, i) => {
      if (i > contactIdx && s.event === 'contact' && s.t - t0 <= cutT + 1e-6) {
        dot(content, fullPath[i], rollColor, 6)
        if (traceStyle === 'engineering') {
          labels.push(label(content, fullPath[i], 'Bounce ' + ++bounces, '#ffe0a5'))
        }
      }
    })
    if (traceStyle === 'engineering') {
      dot(content, fullPath[0], carryColor, 5)
      labels.push(label(content, fullPath[0], 'Release', '#ccffdf'))
    }

    if (showBallInFlight) {
      ballPosition.copy(curPt)
      ballMesh.position.copy(curPt)
      ballMesh.visible = true
      ballShadow.position.set(curPt.x, 0.0025, curPt.z)
      ballShadow.visible = true
    } else {
      ballPosition.copy(fullPath[0])
      ballMesh.visible = false
      ballShadow.visible = false
    }
    rebuildCepGroup()
    setPractice(practice, skipView)
    syncOverlay()
  }

  function show(samples: readonly Sample[], target?: Target, practice?: PracticeTarget) {
    stopArmAnimation()
    gamePinRadiusM = undefined
    gamePinLabel = undefined
    secondaryPinState = undefined
    if (
      activeView === 'closeup' ||
      activeView === 'behind' ||
      activeView === 'follow' ||
      activeView === 'pin'
    ) {
      autoCamera = false
      userMovedCamera = false
      setActiveView('orbit')
    }
    activeTrace = samples
    activeBounces = []
    simPhase = 'rest'
    renderTraceUpTo(samples, target, practice, undefined, true, false, 'engineering')
    updateSimStateGlobal({
      phase: 'rest',
      elapsedS: samples.length ? samples[samples.length - 1].t - samples[0].t : 0,
      durationS: samples.length ? samples[samples.length - 1].t - samples[0].t : 0,
      progress01: 1,
      psiDeg: lastPoseState[0],
      thDeg: lastPoseState[1],
      cameraPreset: activeView,
      ballInCup: false,
      ballInFlight: true,
    })
  }

  function stopArmAnimation() {
    if (armAnimRaf) {
      cancelAnimationFrame(armAnimRaf)
      armAnimRaf = 0
    }
  }

  function applyArmFrameAt(progress01: number, searProgress01 = 1) {
    if (!launcherRig || activeArmFrames.length === 0) return
    const p = Math.max(0, Math.min(1, progress01))
    const idxFloat = p * (activeArmFrames.length - 1)
    const i0 = Math.floor(idxFloat)
    const i1 = Math.min(activeArmFrames.length - 1, i0 + 1)
    const frac = idxFloat - i0
    const f0 = activeArmFrames[i0]
    const f1 = activeArmFrames[i1]
    const psiDeg = f0.psiDeg + (f1.psiDeg - f0.psiDeg) * frac
    const thDeg = f0.thDeg + (f1.thDeg - f0.thDeg) * frac
    lastPoseState = [psiDeg, thDeg, p]
    launcherRig.setPose(psiDeg, thDeg, p, searProgress01)
    invalidate()
  }

  function playArmAnimation() {
    stopArmAnimation()
    if (!launcherRig || activeArmFrames.length < 2) return
    const animDurMs = 1100 / Math.max(0.1, replaySpeed)
    const t0 = performance.now()
    applyArmFrameAt(0, 1)
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / animDurMs)
      applyArmFrameAt(p, 1)
      if (p < 1) {
        armAnimRaf = requestAnimationFrame(tick)
      } else {
        armAnimRaf = 0
      }
    }
    armAnimRaf = requestAnimationFrame(tick)
  }

  function mountLauncherMesh(
    model: LauncherModel,
    adjustments: AdjustmentValues,
    trapCount?: number,
    releasePosM: readonly [number, number, number] = [0.15, 0, 0.2],
    teeOriginX?: number
  ) {
    if (launcherRig) {
      launcherGroup.remove(launcherRig.group)
      launcherRig.dispose()
      launcherRig = undefined
    }
    launcherRig = createLauncherRig(model, adjustments, {
      trapCount,
      onAssetReady: () => invalidate(),
    })
    launcherGroup.add(launcherRig.group)
    launcherRig.setYaw(adjustments.yawDeg ?? 0)
    if (teeOriginX !== undefined) {
      launcherRig.setPositionFromRelease([teeOriginX, 0, releasePosM[2]])
    } else {
      launcherRig.setPositionFromRelease(releasePosM)
    }
    launcherRig.group.updateMatrixWorld(true)
  }

  function setLauncher(
    model: LauncherModel,
    adjustments: AdjustmentValues,
    options?: {
      trapCount?: number
      releasePosM?: readonly [number, number, number]
      armFrames?: readonly ArmFrame[]
      animate?: boolean
    }
  ) {
    stopArmAnimation()
    mountLauncherMesh(model, adjustments, options?.trapCount, options?.releasePosM)
    activeArmFrames = options?.armFrames ?? []
    if (activeArmFrames.length > 0) {
      if (options?.animate) playArmAnimation()
      else applyArmFrameAt(1, 1)
    } else if (launcherRig) {
      const cockPsi =
        model.topology === 'gravity_trebuchet'
          ? 150
          : model.topology === 'inclined_ramp'
            ? (adjustments.rampAngleDeg ?? 40)
            : 0
      const cockTh =
        model.topology === 'gravity_trebuchet'
          ? -35
          : (adjustments.cockAngleDeg ?? model.trapBank.thCockMaxDeg)
      lastPoseState = [cockPsi, cockTh, 0]
      launcherRig.setPose(cockPsi, cockTh, 0, 0)
      invalidate()
    }
  }

  function previewRig(
    model: LauncherModel,
    adjustments: AdjustmentValues,
    options: {
      trapCount?: number
      releasePosM?: readonly [number, number, number]
      teeOriginX?: number
      previewTrace?: readonly Sample[]
      cockFrame?: ArmFrame
      target?: Target
      pinRadiusM?: number
      pinLabel?: string
      secondaryPin?: { target: Target; radiusM: number; label: string }
      practice?: PracticeTarget
      reframeIfPreset?: boolean
    } = {}
  ) {
    stopArmAnimation()
    clear()
    activeTrace = []
    activeBounces = []
    simPhase = 'aiming'
    gamePinRadiusM = options.pinRadiusM
    gamePinLabel = options.pinLabel
    const x0 = options.teeOriginX ?? options.releasePosM?.[0] ?? 0
    origin = { x: x0, y: 0 }
    mountLauncherMesh(
      model,
      adjustments,
      options.trapCount,
      options.releasePosM,
      options.teeOriginX
    )
    const cockFrame = options.cockFrame
    if (cockFrame && launcherRig) {
      activeArmFrames = [cockFrame]
      lastPoseState = [cockFrame.psiDeg, cockFrame.thDeg, 0]
      launcherRig.setPose(cockFrame.psiDeg, cockFrame.thDeg, 0, 0)
    }
    if (options.target) {
      traceTarget = fieldPosition({ ...options.target, z: 0 }, origin)
    }
    secondaryPinState = options.secondaryPin
      ? {
          pos: fieldPosition({ ...options.secondaryPin.target, z: 0 }, origin),
          radiusM: options.secondaryPin.radiusM,
          label: options.secondaryPin.label,
        }
      : undefined
    traceBounds.makeEmpty()
    if (options.previewTrace && options.previewTrace.length >= 2) {
      const guidePts = options.previewTrace.map((pt) => fieldPosition(pt, origin!))
      traceBounds.setFromPoints(guidePts)
      traceBounds.expandByPoint(new Vector3(0, 0, 0))
      ribbon(aimGuideGroup, guidePts, 0x7ce8ff, 2.0, 0.52)
      const restPt = guidePts[guidePts.length - 1]
      const reticle = new Mesh(
        new RingGeometry(0.035, 0.068, 24),
        new MeshBasicMaterial({
          color: 0x7ce8ff,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        })
      )
      reticle.rotation.x = -Math.PI / 2
      reticle.position.set(restPt.x, 0.004, restPt.z)
      aimGuideGroup.add(reticle)
      dot(aimGuideGroup, restPt, 0x7ce8ff, 6)
      aimLandingReticlePos = [restPt.x, restPt.y, restPt.z]
    }
    setPractice(options.practice, true)
    if (!initializedCamera) {
      initializedCamera = true
      setActiveView('closeup')
      frameCloseupCamera()
    } else if (options.reframeIfPreset && !userMovedCamera) {
      view(activeView)
    }
    updateSimStateGlobal({
      phase: 'aiming',
      elapsedS: 0,
      durationS: 0,
      progress01: 0,
      psiDeg: lastPoseState[0],
      thDeg: lastPoseState[1],
      cameraPreset: activeView,
      ballInCup: true,
      ballInFlight: false,
    })
    syncOverlay()
    invalidate()
  }
  function playShot(
    shot: FullSimulationResult,
    options: {
      model: LauncherModel
      adjustments: AdjustmentValues
      trapCount?: number
      teeOriginX?: number
      target?: Target
      pinRadiusM?: number
      pinLabel?: string
      secondaryPin?: { target: Target; radiusM: number; label: string }
      practice?: PracticeTarget
      speedScale?: number
      onComplete?: () => void
    }
  ) {
    stopArmAnimation()
    disposeContents(puffGroup)
    activePuffs.length = 0
    clear()
    activeArmFrames = shot.armFrames
    activeTrace = shot.trace
    activeBounces = shot.bouncePoints
    gamePinRadiusM = options.pinRadiusM
    gamePinLabel = options.pinLabel
    const refOrigin: Target =
      options.teeOriginX !== undefined
        ? { x: options.teeOriginX, y: 0 }
        : shot.trace.length
          ? { x: shot.trace[0].x, y: shot.trace[0].y }
          : { x: 0, y: 0 }
    origin = { ...refOrigin }
    traceTarget =
      options.target && shot.trace.length
        ? fieldPosition({ ...options.target, z: 0 }, refOrigin)
        : undefined
    secondaryPinState = options.secondaryPin
      ? {
          pos: fieldPosition({ ...options.secondaryPin.target, z: 0 }, refOrigin),
          radiusM: options.secondaryPin.radiusM,
          label: options.secondaryPin.label,
        }
      : undefined
    mountLauncherMesh(
      options.model,
      options.adjustments,
      options.trapCount,
      shot.release.posM,
      options.teeOriginX
    )
    setPractice(options.practice, true)

    const speed = Math.max(0.1, options.speedScale ?? replaySpeed)
    const searDurS = 0.24 / speed
    const relDurS = 1.1 / speed
    const t0 = shot.trace.length > 0 ? shot.trace[0].t : 0
    const traceDurS =
      shot.trace.length > 1
        ? shot.trace[shot.trace.length - 1].t - t0
        : 0.1
    const totalFlightRealS = traceDurS / speed
    const firedBounces = new Set<number>()
    let searClicked = false
    let releaseSnapped = false
    let prevNow = performance.now()
    const tStart = prevNow
    if (autoCamera) {
      setActiveView('closeup')
      frameCloseupCamera()
    }
    applyArmFrameAt(0, 0)
    updateSimStateGlobal({
      phase: 'sear',
      elapsedS: 0,
      durationS: traceDurS,
      progress01: 0,
      psiDeg: lastPoseState[0],
      thDeg: lastPoseState[1],
      cameraPreset: activeView,
      ballInCup: true,
      ballInFlight: false,
    })
    syncOverlay()

    const tick = (now: number) => {
      const realS = (now - tStart) / 1000
      const dtReal = Math.min(0.05, Math.max(0.001, (now - prevNow) / 1000))
      prevNow = now
      stepPuffs(dtReal)
      if (realS < searDurS) {
        simPhase = 'sear'
        const p = realS / Math.max(0.001, searDurS)
        applyArmFrameAt(0, p)
        updateSimStateGlobal({
          phase: 'sear',
          elapsedS: 0,
          durationS: traceDurS,
          progress01: 0,
          psiDeg: lastPoseState[0],
          thDeg: lastPoseState[1],
          cameraPreset: activeView,
          ballInCup: true,
          ballInFlight: false,
        })
      } else if (realS < searDurS + relDurS) {
        if (!searClicked) {
          searClicked = true
          playSearClick()
        }
        simPhase = 'release'
        const p = Math.min(1, (realS - searDurS) / Math.max(0.001, relDurS))
        if (p >= 0.85 && !releaseSnapped) {
          releaseSnapped = true
          playReleaseSnap()
        }
        applyArmFrameAt(p, 1)
        updateSimStateGlobal({
          phase: 'release',
          elapsedS: 0,
          durationS: traceDurS,
          progress01: 0,
          psiDeg: lastPoseState[0],
          thDeg: lastPoseState[1],
          cameraPreset: activeView,
          ballInCup: p < 0.995,
          ballInFlight: false,
        })
      } else if (realS < searDurS + relDurS + totalFlightRealS) {
        if (!searClicked) {
          searClicked = true
          playSearClick()
        }
        if (!releaseSnapped) {
          releaseSnapped = true
          playReleaseSnap()
        }
        simPhase = 'flight'
        const flightElapsed = Math.min(traceDurS, (realS - searDurS - relDurS) * speed)
        if (autoCamera && activeView !== 'follow') setActiveView('follow')
        applyArmFrameAt(1, 1)
        renderTraceUpTo(shot.trace, options.target, options.practice, flightElapsed, true, true, 'game', refOrigin)
        for (let i = 0; i < activeBounces.length; i++) {
          if (!firedBounces.has(i) && activeBounces[i].t - t0 <= flightElapsed + 1e-4) {
            firedBounces.add(i)
            const bp = activeBounces[i]
            spawnPuff(fieldPosition(bp, refOrigin))
            playBounceThump(Math.max(0.25, 1 - i * 0.25))
          }
        }
        if (autoCamera) {
          const aspect = Math.max(0.4, viewportWidth / Math.max(1, viewportHeight))
          const sidePull = aspect < 0.8 ? 1.8 : 1.35
          const lookTarget = new Vector3(ballPosition.x + 0.15, Math.max(0.06, ballPosition.y), ballPosition.z)
          controls.target.lerp(lookTarget, 0.3)
          const camWant = new Vector3(ballPosition.x - 1.1, Math.max(0.55, ballPosition.y + 0.55), ballPosition.z + sidePull)
          camera.position.lerp(camWant, 0.2)
          controls.update()
        }
        updateSimStateGlobal({
          phase: 'flight',
          elapsedS: flightElapsed,
          durationS: traceDurS,
          progress01: traceDurS > 0 ? flightElapsed / traceDurS : 1,
          psiDeg: lastPoseState[0],
          thDeg: lastPoseState[1],
          cameraPreset: activeView,
          ballInCup: false,
          ballInFlight: true,
        })
      } else {
        if (!searClicked) {
          searClicked = true
          playSearClick()
        }
        if (!releaseSnapped) {
          releaseSnapped = true
          playReleaseSnap()
        }
        simPhase = 'rest'
        armAnimRaf = 0
        applyArmFrameAt(1, 1)
        if (autoCamera) setActiveView('pin')
        renderTraceUpTo(shot.trace, options.target, options.practice, undefined, true, true, 'game', refOrigin)
        if (autoCamera) {
          framePinAndBallCamera()
          syncOverlay()
        }
        updateSimStateGlobal({
          phase: 'rest',
          elapsedS: traceDurS,
          durationS: traceDurS,
          progress01: 1,
          psiDeg: lastPoseState[0],
          thDeg: lastPoseState[1],
          cameraPreset: activeView,
          ballInCup: false,
          ballInFlight: true,
        })
        options.onComplete?.()
        return
      }
      armAnimRaf = requestAnimationFrame(tick)
    }
    armAnimRaf = requestAnimationFrame(tick)
  }
  function finishPlayback() {
    if (armAnimRaf) {
      stopArmAnimation()
      if (activeTrace.length > 0) {
        const tgt = traceTarget
          ? { x: traceTarget.x + (origin?.x ?? 0), y: (origin?.y ?? 0) - traceTarget.z }
          : undefined
        simPhase = 'rest'
        applyArmFrameAt(1, 1)
        renderTraceUpTo(
          activeTrace,
          tgt,
          currentPractice,
          undefined,
          true,
          true,
          'game',
          origin
        )
      }
      syncOverlay()
      invalidate()
    }
  }

  function setCursor(point: Position, _elapsedS?: number) {
    if (!origin || simPhase === 'aiming') return
    fieldPosition(point, origin, ballPosition)
    ballMesh.position.copy(ballPosition)
    ballMesh.visible = true
    ballShadow.position.set(ballPosition.x, 0.0025, ballPosition.z)
    ballShadow.visible = true
    invalidate()
  }

  function setReplaySpeed(speed: number) {
    replaySpeed = Math.max(0.1, Number.isFinite(speed) ? speed : 1)
  }

  function setCepOverlays(
    summaries: readonly MonteCarloDesignSummary[],
    modelNames: Record<string, string>
  ) {
    latestCepSummaries = summaries
    latestModelNames = modelNames
    rebuildCepGroup()
    setPractice(currentPractice)
    syncOverlay()
  }

  function setCepVisible(visible: boolean) {
    cepVisible = visible
    rebuildCepGroup()
    setPractice(currentPractice)
    syncOverlay()
  }

  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()

  return {
    show,
    playShot,
    finishPlayback,
    playArmAnimation,
    stopArmAnimation,
    previewRig,
    setPractice,
    setLauncher,
    setCepOverlays,
    setCepVisible,
    setReplaySpeed,
    view,
    getActiveView: () => activeView,
    clearTransientEffects() {
      stopArmAnimation()
      disposeContents(puffGroup)
      activePuffs.length = 0
    },
    setCursor,
    dispose() {
      stopArmAnimation()
      observer.disconnect()
      cancelAnimationFrame(pending)
      clear()
      disposeContents(cepGroup)
      disposeContents(puffGroup)
      disposeContents(sceneryGroup)
      if (launcherRig) {
        launcherGroup.remove(launcherRig.group)
        launcherRig.dispose()
        launcherRig = undefined
      }
      controls.dispose()
      renderer.dispose()
      renderer.domElement.remove()
      ball.remove()
      overlay.domElement.remove()
    },
  }
}
