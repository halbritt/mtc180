import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three'
import {
  clearGroupWithMeshes,
  cloneCadPart,
  isCadPartsLoaded,
  onCadPartsReady,
} from './cad_parts'
import type { AdjustmentValues, LauncherModel } from './models'
import { bailSide, camSide, hornSide } from './physics/linkage'

const DEG_TO_RAD = Math.PI / 180
const UP_Y = new Vector3(0, 1, 0)
let cachedBallTexture: CanvasTexture | undefined

function getGolfBallDimpleTexture(): CanvasTexture | undefined {
  if (cachedBallTexture) return cachedBallTexture
  if (typeof document === 'undefined') return undefined
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (!ctx) return undefined
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  for (let row = 0; row < 10; row++) {
    const y = ((row + 0.5) / 10) * canvas.height
    const cols = Math.max(8, Math.round(20 * Math.sin(((row + 0.5) / 10) * Math.PI)))
    for (let col = 0; col < cols; col++) {
      const x = ((col + (row % 2) * 0.5) / cols) * canvas.width
      const g = ctx.createRadialGradient(x, y, 0.5, x, y, 4.2)
      g.addColorStop(0, '#cfd8d4')
      g.addColorStop(0.7, '#eef3f1')
      g.addColorStop(1, '#ffffff')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(x, y, 4.2, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  cachedBallTexture = new CanvasTexture(canvas)
  return cachedBallTexture
}

export function createGolfBallMesh(radiusM = 0.021335): Mesh {
  const tex = getGolfBallDimpleTexture()
  const mat = new MeshStandardMaterial({
    color: 0xfcfcf8,
    roughness: 0.28,
    metalness: 0.04,
    bumpMap: tex,
    bumpScale: 0.0012,
    map: tex,
  })
  const mesh = new Mesh(new SphereGeometry(radiusM, 24, 18), mat)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

export interface LauncherRig {
  group: Group
  setPose: (
    psiDeg: number,
    thDeg: number,
    progress01: number,
    searProgress01?: number
  ) => void
  setYaw: (yawDeg: number) => void
  setPositionFromRelease: (releasePosM: readonly [number, number, number]) => void
  getRigCenterLocal: () => Vector3
  dispose: () => void
}

export interface CreateLauncherRigOptions {
  trapCount?: number
  onAssetReady?: () => void
}

interface TopologyAnimState {
  setPose: (
    psiDeg: number,
    thDeg: number,
    progress01: number,
    searProgress01: number
  ) => void
}

function makeMat(
  color: number,
  roughness = 0.55,
  metalness = 0.1
): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, roughness, metalness })
}

function makeBox(
  w: number,
  h: number,
  d: number,
  mat: MeshStandardMaterial
): Mesh {
  const m = new Mesh(new BoxGeometry(w, h, d), mat)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

function makeCordSegment(radiusM: number, color: number): Mesh {
  const mat = makeMat(color, 0.4, 0.05)
  const m = new Mesh(new CylinderGeometry(radiusM, radiusM, 1, 10), mat)
  m.castShadow = true
  return m
}

function updateCordSegment(seg: Mesh, a: Vector3, b: Vector3): void {
  const delta = new Vector3().subVectors(b, a)
  const len = delta.length()
  if (len < 1e-5) {
    seg.visible = false
    return
  }
  seg.visible = true
  seg.position.copy(a).addScaledVector(delta, 0.5)
  seg.scale.set(1, len, 1)
  seg.quaternion.setFromUnitVectors(UP_Y, delta.normalize())
}

function createTrapBankMeshes(
  parent: Group,
  model: LauncherModel,
  count: number,
  baseTopY: number,
  woodMat: MeshStandardMaterial,
  metalMat: MeshStandardMaterial,
  couplerMat: MeshStandardMaterial,
  hingeOverrideM?: [number, number],
  useCadCoupler = false
): { bailsPivot: Group; hingeM: [number, number]; rPullM: number } {
  const hingeMm = model.trapBank.hingePosMm ?? [0, 29.5]
  const hingeM: [number, number] = hingeOverrideM ?? [
    hingeMm[0] * 1e-3,
    hingeMm[1] * 1e-3,
  ]
  const pitchM = (model.trapBank.trapPitchMm ?? 46.15) * 1e-3
  const lk = model.linkage as { rPullMm?: number }
  const rPullM = (lk.rPullMm ?? 50.8) * 1e-3
  const bailsPivot = new Group()
  bailsPivot.position.set(hingeM[0], hingeM[1], 0)
  parent.add(bailsPivot)
  if (count <= 0) return { bailsPivot, hingeM, rPullM }

  const trapH = Math.max(0.008, hingeM[1] - baseTopY - 0.0035)
  const hasCad = isCadPartsLoaded()

  for (let i = 0; i < count; i++) {
    const zOff = (i - (count - 1) / 2) * pitchM
    const wood = hasCad ? cloneCadPart('victor_wood_single') : undefined
    if (wood) {
      wood.position.set(hingeM[0], baseTopY, zOff)
      parent.add(wood)
    } else {
      const tb = makeBox(0.0984, trapH, 0.0461, woodMat)
      tb.position.set(hingeM[0], baseTopY + trapH / 2, zOff)
      parent.add(tb)
    }

    const coil = hasCad ? cloneCadPart('victor_coil_single') : undefined
    if (coil) {
      coil.position.set(hingeM[0], baseTopY, zOff)
      parent.add(coil)
    }

    const bail = hasCad ? cloneCadPart('victor_bail_single') : undefined
    const leg = hasCad ? cloneCadPart('victor_spring_leg') : undefined
    if (bail && leg) {
      bail.position.set(0, 0, zOff)
      leg.position.set(0, 0, zOff)
      bailsPivot.add(bail, leg)
    } else {
      const sideA = makeBox(0.044, 0.0022, 0.0022, metalMat)
      sideA.position.set(0.022, 0, zOff - 0.019)
      const sideB = makeBox(0.044, 0.0022, 0.0022, metalMat)
      sideB.position.set(0.022, 0, zOff + 0.019)
      const cross = makeBox(0.0022, 0.0022, 0.0387, metalMat)
      cross.position.set(0.044, 0, zOff)
      bailsPivot.add(sideA, sideB, cross)
    }
  }

  const cadCouplerName = count === 3 ? 'bail_coupler' : count === 4 ? 'bail_coupler_4' : undefined
  const cadCoupler =
    useCadCoupler && cadCouplerName && hasCad ? cloneCadPart(cadCouplerName) : undefined
  if (cadCoupler) {
    bailsPivot.add(cadCoupler)
  } else if (count >= 1) {
    const spanZ = Math.max(0.044, (count - 1) * pitchM + 0.044)
    const coupler = makeBox(0.016, 0.006, spanZ, couplerMat)
    coupler.position.set(rPullM - 0.005, 0.002, 0)
    bailsPivot.add(coupler)
  }

  return { bailsPivot, hingeM, rPullM }
}

function buildCordOrCamTopology(
  body: Group,
  model: LauncherModel,
  adjustments: AdjustmentValues,
  effCount: number,
  baseT: number,
  trapW: number,
  seatedBall: Mesh,
  mats: {
    wood: MeshStandardMaterial
    trapWood: MeshStandardMaterial
    arm: MeshStandardMaterial
    metal: MeshStandardMaterial
    coupler: MeshStandardMaterial
    dark: MeshStandardMaterial
    stanchion: MeshStandardMaterial
    sear: MeshStandardMaterial
  }
): TopologyAnimState {
  const hasCad = isCadPartsLoaded()
  const isV51 = model.id === 'v51_cord_horn'
  const pivotMm = model.arm.pivotPosMm ?? [-96, 72]
  const px = pivotMm[0] * 1e-3
  const py = pivotMm[1] * 1e-3
  const ox = (model.arm.ballOffsetArmMm?.[0] ?? -171.3) * 1e-3
  const oy = (model.arm.ballOffsetArmMm?.[1] ?? 1.3) * 1e-3
  const lk = model.linkage as {
    rollerPosMm: readonly [number, number]
    rRollEffMm: number
    rPullMm: number
    hornRMm?: number
    hornADeg?: number
    rCamMm?: number
    rCamEffMm?: number
    camKnotDeg?: number
    stopHolesMm?: Record<number, readonly [number, number]>
  }

  if (isV51 && hasCad) {
    const stR = cloneCadPart('v51_stanchion_r')
    const stL = cloneCadPart('v51_stanchion_l')
    if (stR && stL) body.add(stR, stL)
  } else {
    for (const zSide of [-0.015, 0.015]) {
      const post = makeBox(0.028, py + 0.02, 0.009, mats.stanchion)
      post.position.set(px, baseT + (py + 0.02 - baseT) / 2, zSide)
      body.add(post)
    }
  }

  const stopKey = adjustments.stopDeg ?? adjustments.launchDeg ?? 56
  const stopHole = lk.stopHolesMm?.[stopKey]
  if (stopHole) {
    const sx = stopHole[0] * 1e-3
    const sy = baseT + stopHole[1] * 1e-3
    const sl = isV51 && hasCad ? cloneCadPart('v51_stop_sleeve') : undefined
    const rb = isV51 && hasCad ? cloneCadPart('v51_stop_rubber') : undefined
    if (sl && rb) {
      sl.position.set(sx, sy, 0)
      rb.position.set(sx, sy, 0)
      body.add(sl, rb)
    } else {
      const pin = new Mesh(new CylinderGeometry(0.009, 0.009, 0.022, 14), mats.dark)
      pin.rotation.x = Math.PI / 2
      pin.position.set(sx, sy, 0)
      body.add(pin)
    }
  }

  const rx = lk.rollerPosMm[0] * 1e-3
  const ry = lk.rollerPosMm[1] * 1e-3
  const rRoll = lk.rRollEffMm * 1e-3
  const cadRoller = isV51 && hasCad ? cloneCadPart('v51_roller') : undefined
  if (cadRoller) {
    cadRoller.position.set(rx, ry, 0)
    body.add(cadRoller)
  } else {
    const roller = new Mesh(new CylinderGeometry(rRoll, rRoll, 0.02, 16), mats.sear)
    roller.rotation.x = Math.PI / 2
    roller.position.set(rx, ry, 0)
    body.add(roller)
  }

  const frontPad = makeBox(0.018, 0.0022, Math.max(0.144, trapW * 0.7), mats.dark)
  frontPad.position.set((model.trapBank.hingePosMm[0] + 40) * 1e-3, baseT + 0.0091, 0)
  body.add(frontPad)

  const { bailsPivot, hingeM, rPullM } = createTrapBankMeshes(
    body, model, effCount, baseT, mats.trapWood, mats.metal, mats.coupler, undefined, true
  )

  const armPivot = new Group()
  armPivot.position.set(px, py, 0)
  body.add(armPivot)
  if (model.topology === 'cord_horn' && hasCad) {
    const armCad = cloneCadPart('v51_arm_body')
    const screwCad = cloneCadPart('v51_post_screw')
    if (armCad && screwCad) armPivot.add(armCad, screwCad)
  } else {
    const armBeam = makeBox(Math.hypot(ox, oy) + 0.025, 0.014, 0.012, mats.arm)
    armBeam.position.set(ox / 2, oy / 2, 0)
    armPivot.add(armBeam)
    if (model.topology === 'circular_cam') {
      const rCam = (lk.rCamMm ?? 98) * 1e-3
      const cam = new Mesh(new CylinderGeometry(rCam, rCam, 0.012, 24, 1, false, 0, Math.PI), mats.dark)
      cam.rotation.x = Math.PI / 2
      armPivot.add(cam)
    }
  }
  seatedBall.position.set(ox, oy, 0)
  armPivot.add(seatedBall)

  const searPivot = new Group()
  searPivot.position.set(-0.116, 0.033, 0)
  body.add(searPivot)
  const pawlCad = isV51 && hasCad ? cloneCadPart('v51_sear_pawl') : undefined
  if (pawlCad) {
    searPivot.add(pawlCad)
  } else {
    const pawl = makeBox(0.052, 0.012, 0.014, mats.sear)
    pawl.position.set(-0.006, -0.003, 0)
    searPivot.add(pawl)
  }

  const cordLower = makeCordSegment(0.0014, 0x00cec9)
  const cordUpper = makeCordSegment(0.0014, 0x00cec9)
  const trigInner = makeCordSegment(0.0011, 0xff5252)
  const trigOuter = makeCordSegment(0.0011, 0xff5252)
  const pullHandle = new Mesh(new CylinderGeometry(0.0042, 0.0042, 0.032, 12), makeMat(0xd6001c, 0.35))
  pullHandle.rotation.x = Math.PI / 2
  body.add(cordLower, cordUpper, trigInner, trigOuter, pullHandle)

  return {
    setPose(psiDeg, thDeg, progress01, searProgress01) {
      armPivot.rotation.z = -psiDeg * DEG_TO_RAD
      bailsPivot.rotation.z = thDeg * DEG_TO_RAD
      seatedBall.visible = progress01 < 0.995
      const pawlDeg = searProgress01 * 21.0
      searPivot.rotation.z = -pawlDeg * DEG_TO_RAD

      const bs = bailSide(thDeg, model.trapBank.hingePosMm, lk.rollerPosMm, lk.rPullMm, lk.rRollEffMm)
      const hs =
        model.topology === 'cord_horn'
          ? hornSide(psiDeg, lk.hornRMm, lk.hornADeg, pivotMm, lk.rollerPosMm, lk.rRollEffMm)
          : camSide(psiDeg, lk.rCamEffMm, lk.camKnotDeg, pivotMm, lk.rollerPosMm, lk.rRollEffMm)

      const thRad = thDeg * DEG_TO_RAD
      const bEye = new Vector3(hingeM[0] + rPullM * Math.cos(thRad), hingeM[1] + rPullM * Math.sin(thRad), 0)
      const rT1 = new Vector3(rx + rRoll * Math.cos(bs.touchAngleRad), ry + rRoll * Math.sin(bs.touchAngleRad), 0)
      const rT2 = new Vector3(rx + rRoll * Math.cos(hs.touchAngleRad), ry + rRoll * Math.sin(hs.touchAngleRad), 0)
      const hAng =
        model.topology === 'cord_horn'
          ? ((lk.hornADeg ?? 39) - psiDeg) * DEG_TO_RAD
          : ((lk.camKnotDeg ?? 123) - psiDeg) * DEG_TO_RAD
      const hRadM = (model.topology === 'cord_horn' ? (lk.hornRMm ?? 108) : (lk.rCamEffMm ?? 96.5)) * 1e-3
      const hPost = new Vector3(px + hRadM * Math.cos(hAng), py + hRadM * Math.sin(hAng), 0)

      updateCordSegment(cordLower, bEye, rT1)
      updateCordSegment(cordUpper, rT2, hPost)

      const pawlRad = pawlDeg * DEG_TO_RAD
      const pTail = new Vector3(
        -0.116 - 0.0285 * Math.cos(pawlRad) - 0.0075 * Math.sin(pawlRad),
        0.033 + 0.0285 * Math.sin(pawlRad) - 0.0075 * Math.cos(pawlRad),
        0
      )
      const guide = new Vector3(-0.15, baseT + 0.027, 0)
      const handlePos = new Vector3(-0.28 - searProgress01 * 0.022, baseT + 0.027, 0)
      updateCordSegment(trigInner, pTail, guide)
      updateCordSegment(trigOuter, guide, handlePos)
      pullHandle.position.copy(handlePos)
    },
  }
}

function buildDirectRailTopology(
  body: Group,
  model: LauncherModel,
  adjustments: AdjustmentValues,
  effCount: number,
  baseT: number,
  seatedBall: Mesh,
  mats: {
    trapWood: MeshStandardMaterial
    arm: MeshStandardMaterial
    metal: MeshStandardMaterial
    coupler: MeshStandardMaterial
    dark: MeshStandardMaterial
    stanchion: MeshStandardMaterial
    sear: MeshStandardMaterial
  }
): TopologyAnimState {
  const hasCad = isCadPartsLoaded()
  const rail = model.cradle.railGeometry
  const zHingeM = (model.trapBank.hingePosMm?.[1] ?? 29.5) * 1e-3
  const { bailsPivot } = createTrapBankMeshes(
    body, model, effCount, baseT, mats.trapWood, mats.metal, mats.coupler, undefined, true
  )

  const armPivot = new Group()
  armPivot.position.set(0, zHingeM, 0)
  body.add(armPivot)
  const lTipM = (rail?.lTipMm ?? 200) * 1e-3
  const xRise1 = (rail?.xRise1Mm ?? 57) * 1e-3
  const hzRoot = (rail?.hzRootMm ?? 16) * 1e-3
  const hzTip = (rail?.hzTipMm ?? 6) * 1e-3
  const gamma = rail?.gammaRad ?? Math.atan((hzRoot - hzTip) / (lTipM - xRise1))

  const cadArm = hasCad ? cloneCadPart('direct_arm_body') : undefined
  if (cadArm) {
    armPivot.add(cadArm)
    const screws = cloneCadPart('direct_coupler_screws')
    if (screws) armPivot.add(screws)
  } else {
    const armBeam = makeBox(lTipM, 0.012, 0.016, mats.arm)
    armBeam.position.set(lTipM / 2, 0, 0)
    armPivot.add(armBeam)
  }

  const peg = Math.max(1, Math.round(adjustments.peg ?? 1))
  const flip = (adjustments.flip ?? 0) === 1 ? 1 : 0
  const pegXM = ((rail?.pegX0Mm ?? 61) + (peg - 1) * (rail?.pegPitchMm ?? 10)) * 1e-3
  const backstopCad = hasCad ? cloneCadPart('direct_backstop_body') : undefined
  if (backstopCad) {
    backstopCad.position.set(pegXM, 0, 0)
    backstopCad.rotation.y = flip === 0 ? Math.PI : 0
    armPivot.add(backstopCad)
  } else {
    const bs = makeBox(0.012, 0.018, 0.02, mats.coupler)
    bs.position.set(pegXM, -0.012, 0)
    armPivot.add(bs)
  }

  const faceOffsetM = (flip ? (rail?.blockLenMm ?? 12) - (rail?.blockHoleOffMm ?? 3.5) : (rail?.blockHoleOffMm ?? 3.5)) * 1e-3
  const xStartM = pegXM + faceOffsetM + 0.015
  const yStartM = hzRoot - (xStartM - xRise1) * Math.tan(gamma) + 0.021
  seatedBall.position.set(xStartM, -yStartM, 0)
  armPivot.add(seatedBall)

  // Hook sear + clevis bracket + foam stop wedge (coordinates from launchers/direct_arm_rail/cad/direct_trigger.star)
  const searPivotX = -0.2054
  const searPivotY = 0.0504
  const bracketCad = hasCad ? cloneCadPart('direct_sear_bracket') : undefined
  if (bracketCad) {
    bracketCad.position.set(searPivotX, baseT + 0.0001, 0)
    body.add(bracketCad)
  }
  const hookPivot = new Group()
  hookPivot.position.set(searPivotX, searPivotY, 0)
  body.add(hookPivot)
  const hookCad = hasCad ? cloneCadPart('direct_sear_hook') : undefined
  if (hookCad) {
    hookPivot.add(hookCad)
  } else {
    const hookBox = makeBox(0.014, 0.044, 0.007, mats.sear)
    hookBox.position.set(0, 0.014, 0)
    hookPivot.add(hookBox)
  }

  const wedgeCad = hasCad ? cloneCadPart('direct_stop_wedge') : undefined
  const padCad = hasCad ? cloneCadPart('direct_stop_pad') : undefined
  if (wedgeCad && padCad) {
    wedgeCad.position.set(0.0975, baseT + 0.0001, 0)
    padCad.position.set(0.0975, baseT + 0.0001, 0)
    body.add(wedgeCad, padCad)
  } else {
    const stopPost = makeBox(0.022, 0.026, 0.04, mats.dark)
    stopPost.position.set(0.108, baseT + 0.013, 0)
    body.add(stopPost)
  }

  const trigString = makeCordSegment(0.001, 0xff5252)
  const pullHandle = new Mesh(new CylinderGeometry(0.0042, 0.0042, 0.032, 12), makeMat(0xd6001c, 0.35))
  pullHandle.rotation.x = Math.PI / 2
  body.add(trigString, pullHandle)

  return {
    setPose(_psiDeg, thDeg, progress01, searProgress01) {
      armPivot.rotation.z = thDeg * DEG_TO_RAD
      bailsPivot.rotation.z = thDeg * DEG_TO_RAD
      const searOpenDeg = 24.0 * searProgress01
      hookPivot.rotation.z = searOpenDeg * DEG_TO_RAD

      const soRad = searOpenDeg * DEG_TO_RAD
      const hookTip = new Vector3(
        searPivotX - 0.007 * Math.cos(soRad) - 0.034 * Math.sin(soRad),
        searPivotY - 0.007 * Math.sin(soRad) + 0.034 * Math.cos(soRad),
        0
      )
      const handlePos = new Vector3(-0.262 - searProgress01 * 0.016, 0.044, 0)
      updateCordSegment(trigString, hookTip, handlePos)
      pullHandle.position.copy(handlePos)

      const slideT = Math.max(0, Math.min(1, (progress01 - 0.28) / 0.72))
      const curX = xStartM + slideT * Math.max(0.02, lTipM - xStartM)
      const curY = hzRoot - (curX - xRise1) * Math.tan(gamma) + 0.021
      seatedBall.position.set(curX, -curY, 0)
      seatedBall.visible = progress01 < 0.995
    },
  }
}

function buildOtherTopologies(
  body: Group,
  model: LauncherModel,
  adjustments: AdjustmentValues,
  effCount: number,
  baseT: number,
  baseL: number,
  baseW: number,
  seatedBall: Mesh,
  mats: {
    wood: MeshStandardMaterial
    trapWood: MeshStandardMaterial
    arm: MeshStandardMaterial
    metal: MeshStandardMaterial
    coupler: MeshStandardMaterial
    dark: MeshStandardMaterial
    stanchion: MeshStandardMaterial
    sear: MeshStandardMaterial
  }
): TopologyAnimState {
  const rBall = model.projectile?.radiusM ?? 0.021335

  if (model.topology === 'tilted_cradle') {
    const zPivot = ((model.linkage as { zPivotMm?: number }).zPivotMm ?? 225) * 1e-3
    for (const zSide of [-0.075, 0.075]) {
      const tower = makeBox(0.04, zPivot, 0.014, mats.dark)
      tower.position.set(0, baseT + zPivot / 2, zSide)
      body.add(tower)
    }
    const boardGroup = new Group()
    boardGroup.position.set(0, zPivot, 0)
    body.add(boardGroup)
    const board = makeBox(baseL, 0.012, baseW, mats.wood)
    board.position.set(0, -0.008, 0)
    boardGroup.add(board)

    const { bailsPivot } = createTrapBankMeshes(
      boardGroup, model, effCount, 0, mats.trapWood, mats.metal, mats.coupler, [0, 0]
    )
    const armPivot = new Group()
    boardGroup.add(armPivot)
    const ox = (model.arm.ballOffsetArmMm?.[0] ?? 140) * 1e-3
    const oy = (model.arm.ballOffsetArmMm?.[1] ?? 23) * 1e-3
    const armBeam = makeBox(ox, 0.012, 0.022, mats.arm)
    armBeam.position.set(ox / 2, 0, 0)
    armPivot.add(armBeam)
    const cradle = makeBox(0.028, 0.016, 0.028, mats.coupler)
    cradle.position.set(ox, -oy + 0.01, 0)
    armPivot.add(cradle)
    seatedBall.position.set(ox, -oy, 0)
    armPivot.add(seatedBall)

    return {
      setPose(psiDeg, thDeg, progress01) {
        boardGroup.rotation.z = (psiDeg - thDeg) * DEG_TO_RAD
        armPivot.rotation.z = thDeg * DEG_TO_RAD
        bailsPivot.rotation.z = thDeg * DEG_TO_RAD
        seatedBall.visible = progress01 < 0.995
      },
    }
  }

  if (model.topology === 'direct_cup') {
    const zHingeM = (model.trapBank.hingePosMm?.[1] ?? 29.5) * 1e-3
    const { bailsPivot } = createTrapBankMeshes(
      body, model, effCount, baseT, mats.trapWood, mats.metal, mats.coupler
    )
    const armPivot = new Group()
    armPivot.position.set(0, zHingeM, 0)
    body.add(armPivot)
    const ox = (model.arm.ballOffsetArmMm?.[0] ?? 160) * 1e-3
    const oy = (model.arm.ballOffsetArmMm?.[1] ?? 18) * 1e-3
    const armBeam = makeBox(ox, 0.012, 0.022, mats.arm)
    armBeam.position.set(ox / 2, 0, 0)
    armPivot.add(armBeam)
    const cup = makeBox(0.024, 0.012, 0.024, mats.coupler)
    cup.position.set(ox, -oy + 0.01, 0)
    armPivot.add(cup)
    seatedBall.position.set(ox, -oy, 0)
    armPivot.add(seatedBall)

    const stopRad = (adjustments.stopAngleDeg ?? 132) * DEG_TO_RAD
    const stopBar = makeBox(0.012, 0.14, 0.05, mats.dark)
    stopBar.position.set(0.07 * Math.cos(stopRad), zHingeM + 0.07 * Math.sin(stopRad), 0)
    stopBar.rotation.z = stopRad - Math.PI / 2
    body.add(stopBar)

    return {
      setPose(_psiDeg, thDeg, progress01) {
        armPivot.rotation.z = thDeg * DEG_TO_RAD
        bailsPivot.rotation.z = thDeg * DEG_TO_RAD
        seatedBall.visible = progress01 < 0.995
      },
    }
  }

  if (model.topology === 'inclined_ramp') {
    const lk = model.linkage as {
      rollerPosMm: readonly [number, number]
      rRollEffMm: number
      rampLengthMm: number
      rampStartZMm: number
    }
    const { bailsPivot, hingeM, rPullM } = createTrapBankMeshes(
      body, model, effCount, baseT, mats.trapWood, mats.metal, mats.coupler
    )
    const rx = lk.rollerPosMm[0] * 1e-3
    const ry = lk.rollerPosMm[1] * 1e-3
    const rRoll = lk.rRollEffMm * 1e-3
    const roller = new Mesh(new CylinderGeometry(rRoll, rRoll, 0.06, 14), mats.metal)
    roller.rotation.x = Math.PI / 2
    roller.position.set(rx, ry, 0)
    body.add(roller)

    const rampStartX = (model.arm.pivotPosMm?.[0] ?? -120) * 1e-3
    const rampStartZ = lk.rampStartZMm * 1e-3
    const rampLen = lk.rampLengthMm * 1e-3
    const rampGroup = new Group()
    rampGroup.position.set(rampStartX, rampStartZ, 0)
    body.add(rampGroup)
    const chuteFloor = makeBox(rampLen, 0.008, 0.044, mats.arm)
    chuteFloor.position.set(rampLen / 2, -0.004, 0)
    rampGroup.add(chuteFloor)
    const sled = makeBox(0.026, 0.02, 0.032, mats.coupler)
    rampGroup.add(sled, seatedBall)

    const cordSeg1 = makeCordSegment(0.0014, 0x00cec9)
    const cordSeg2 = makeCordSegment(0.0014, 0x00cec9)
    body.add(cordSeg1, cordSeg2)
    const thCockRef = adjustments.cockAngleDeg ?? model.trapBank.thCockMaxDeg
    const c0 = bailSide(thCockRef, model.trapBank.hingePosMm ?? [160, 29.5], lk.rollerPosMm, rPullM * 1e3, lk.rRollEffMm).spanMm

    return {
      setPose(psiDeg, thDeg, progress01) {
        const rampRad = psiDeg * DEG_TO_RAD
        rampGroup.rotation.z = rampRad
        bailsPivot.rotation.z = thDeg * DEG_TO_RAD
        const cNow = bailSide(thDeg, model.trapBank.hingePosMm ?? [160, 29.5], lk.rollerPosMm, rPullM * 1e3, lk.rRollEffMm).spanMm
        const frac = Math.max(0, Math.min(1, (c0 - cNow) / Math.max(20, c0 * 0.45)))
        const s = Math.max(0, Math.min(rampLen, frac * rampLen))
        sled.position.set(s, 0.012, 0)
        seatedBall.position.set(s + 0.024, rBall, 0)
        seatedBall.visible = progress01 < 0.995
        const thRad = thDeg * DEG_TO_RAD
        const bEye = new Vector3(hingeM[0] + rPullM * Math.cos(thRad), hingeM[1] + rPullM * Math.sin(thRad), 0)
        const rTop = new Vector3(rx, ry + rRoll, 0)
        const sledPt = new Vector3(rampStartX + s * Math.cos(rampRad), rampStartZ + s * Math.sin(rampRad), 0)
        updateCordSegment(cordSeg1, bEye, rTop)
        updateCordSegment(cordSeg2, rTop, sledPt)
      },
    }
  }

  // gravity_trebuchet
  const lk = model.linkage as {
    counterweightArmM: number
    throwingArmM: number
    slingLengthM: number
    pivotHeightM: number
    troughBottomZMm: number
  }
  const zPiv = lk.pivotHeightM
  const la = lk.throwingArmM
  const lCw = lk.counterweightArmM
  const ls = adjustments.slingLengthM ?? lk.slingLengthM
  for (const zSide of [-0.08, 0.08]) {
    for (const tilt of [-0.22, 0.22]) {
      const leg = makeBox(0.02, Math.hypot(0.11, zPiv), 0.016, mats.wood)
      leg.position.set(tilt * 0.5, baseT + zPiv / 2, zSide)
      leg.rotation.z = tilt
      body.add(leg)
    }
  }
  const trough = makeBox(0.36, 0.008, 0.056, mats.dark)
  trough.position.set(0, lk.troughBottomZMm * 1e-3 - 0.004, 0)
  body.add(trough)
  const armPivot = new Group()
  armPivot.position.set(0, zPiv, 0)
  body.add(armPivot)
  const beam = makeBox(la + lCw, 0.018, 0.024, mats.arm)
  beam.position.set((lCw - la) / 2, 0, 0)
  armPivot.add(beam)
  const cwBox = makeBox(0.065, 0.075, 0.065, mats.coupler)
  const slingSeg = makeCordSegment(0.0014, 0xffe39e)
  body.add(cwBox, slingSeg, seatedBall)

  return {
    setPose(psiDeg, thDeg, progress01) {
      const thRad = thDeg * DEG_TO_RAD
      const betaRad = psiDeg * DEG_TO_RAD
      armPivot.rotation.z = -thRad
      cwBox.position.set(lCw * Math.cos(thRad), zPiv - lCw * Math.sin(thRad) - 0.045, 0)
      const tip = new Vector3(-la * Math.cos(thRad), zPiv + la * Math.sin(thRad), 0)
      const pouch = new Vector3(tip.x + ls * Math.cos(betaRad), tip.y - ls * Math.sin(betaRad), 0)
      updateCordSegment(slingSeg, tip, pouch)
      seatedBall.position.copy(pouch)
      seatedBall.visible = progress01 < 0.995
    },
  }
}

export function createLauncherRig(
  model: LauncherModel,
  adjustments: AdjustmentValues,
  options: CreateLauncherRigOptions = {}
): LauncherRig {
  const group = new Group()
  const body = new Group()
  group.add(body)

  const effCount =
    model.topology === 'gravity_trebuchet' || model.trapBank.count <= 0
      ? 0
      : Math.max(0, Math.round(options.trapCount ?? model.trapBank.count))

  const mats = {
    wood: makeMat(0xc79c6b, 0.55, 0.05),
    trapWood: makeMat(0xe0bc87, 0.6, 0.05),
    arm: makeMat(0x009639, 0.35, 0.12),
    metal: makeMat(0xc8d2d0, 0.35, 0.7),
    coupler: makeMat(0xff671f, 0.35, 0.12),
    dark: makeMat(0x2d3436, 0.8, 0.1),
    stanchion: makeMat(0x0086d6, 0.35, 0.12),
    sear: makeMat(0xfce300, 0.35, 0.12),
  }

  const baseDims = model.rubricCompliance.baseDimensionsMm ?? [400, 204, 18]
  const baseL = baseDims[0] * 1e-3
  const pitchM = (model.trapBank.trapPitchMm ?? 46.15) * 1e-3
  const trapSpanW = Math.max(0.14, effCount * pitchM + 0.065)
  const baseW = Math.max(baseDims[1] * 1e-3, trapSpanW)
  const baseT = baseDims[2] * 1e-3
  const baseCenterX =
    model.topology === 'cord_horn' || model.topology === 'circular_cam'
      ? -0.057
      : model.topology === 'direct_rail'
        ? -0.045
        : 0

  const rBall = model.projectile?.radiusM ?? 0.021335

  let lastPose: [number, number, number, number] = [0, 0, 0, 0]
  let anim: TopologyAnimState = { setPose: () => {} }
  let disposed = false

  function buildBody() {
    clearGroupWithMeshes(body)
    const seatedBall = createGolfBallMesh(rBall)
    const baseMesh = makeBox(baseL, baseT, baseW, mats.wood)
    baseMesh.position.set(baseCenterX, baseT / 2, 0)
    body.add(baseMesh)

    if (model.topology === 'cord_horn' || model.topology === 'circular_cam') {
      anim = buildCordOrCamTopology(
        body, model, adjustments, effCount, baseT, baseW, seatedBall, mats
      )
    } else if (model.topology === 'direct_rail') {
      anim = buildDirectRailTopology(
        body, model, adjustments, effCount, baseT, seatedBall, mats
      )
    } else {
      anim = buildOtherTopologies(
        body, model, adjustments, effCount, baseT, baseL, baseW, seatedBall, mats
      )
    }
    anim.setPose(...lastPose)
  }

  buildBody()
  const unsubCad = onCadPartsReady(() => {
    if (disposed) return
    buildBody()
    options.onAssetReady?.()
  })

  return {
    group,
    setPose(psiDeg, thDeg, progress01, searProgress01 = 1) {
      lastPose = [psiDeg, thDeg, progress01, searProgress01]
      anim.setPose(psiDeg, thDeg, progress01, searProgress01)
    },
    setYaw(yawDeg: number) {
      group.rotation.y = yawDeg * DEG_TO_RAD
    },
    setPositionFromRelease(releasePosM: readonly [number, number, number]) {
      group.position.set(-releasePosM[0], 0, releasePosM[1])
    },
    getRigCenterLocal() {
      return new Vector3(
        baseCenterX,
        model.topology === 'gravity_trebuchet' || model.topology === 'tilted_cradle'
          ? 0.2
          : 0.085,
        0
      )
    },
    dispose() {
      disposed = true
      unsubCad()
      clearGroupWithMeshes(group)
      for (const m of Object.values(mats)) m.dispose()
    },
  }
}
