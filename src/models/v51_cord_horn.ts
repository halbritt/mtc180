import {
  NOMINAL_ENERGY_PER_TRAP_J,
  REGULATION_GOLF_BALL,
  type FreeCupProfile,
  type LauncherModel,
} from './types'

export const V51_TH_COCK_FULL_DEG = 171.0

export const V51_NOTCH_PSIS_DEG = [
  34.5, 25.5, 16.5, 7.8, -0.2, -8.2,
] as const

export const V51_STOP_HOLES_MM = {
  56: [-109.5, 136.8],
  48: [-120.9, 134.1],
  40: [-131.8, 129.8],
  32: [-142.0, 124.1],
} as const

export const V51_STOP_ARM_DEG = {
  56: 56.4,
  48: 48.36,
  40: 40.34,
  32: 32.42,
} as const

// The cup of the arm printed after 2026-12-02, with the 3 mm taller outer lip (cad/throwing_arm.star LIP_TOP_X/Y,
// drawn at (-19.4, -11.0)). The lip top here is where the printed lip acts, 1.5 mm lower along its face, as fitted
// to the filmed shots (horn_ball_sim.py LIP_DROP). The first arm's lip was (-18.8, -14.0) as drawn.
export const V51_FREE_CUP_PROFILE: FreeCupProfile = {
  grooveHalfWidthMm: 2.6,
  floorDepthMm: 20.3,
  lBallMm: 170.0,
  wallTopMm: 17.0,
  lipFootXMm: -16.5,
  lipTopXMm: -18.94,
  lipTopYMm: -12.5,
  armEndXMm: -21.0,
  armBottomMm: -23.8,
  muCup: 0.3,
  contactStiffnessNpm: 2.5e5,
  contactDampingRatio: 0.3,
  hornTipRadiusMm: 8.8,
  baseThicknessMm: 18.0,
}

export const V51_CORD_HORN: LauncherModel = {
  id: 'v51_cord_horn',
  name: 'MTC-180 v5.1 Cord-and-Horn',
  version: '5.1',
  description:
    'Floor-flush 4-trap catapult with M4 through-bolted cord horn (dead centre at 54.2 deg arm angle), 4-hole arm stop (56/48/40/32 deg), 6-notch gravity sear, and open 45 deg V-cup with the raised 9.3 mm lip. Calibrated to the measured 5.4 m (past the board front edge) at notch 6, hole 56.',
  isActiveRepoDesign: true,
  topology: 'cord_horn',
  projectile: REGULATION_GOLF_BALL,
  rubricCompliance: {
    baseFits2ft: true,
    baseFlushOnFloor: true,
    baseDimensionsMm: [470, 204, 18],
    diameterMm: Math.hypot(470, 204),
    ballUnder3In: true,
    usesTrigger: true,
    trapsFlatOnBase: true,
    equipmentBonus: 'ball',
    notes:
      'Active repo design (cad/installed_floorflush.star -p traps=4). Base 470x204x18 mm flush on floor, 4 Victor M040 traps flat on the four-trap coupler, zero rubber bands. Notches 4-6 start < 3.00 in (2.96, 2.02, 1.08 in); Notches 1-3 start > 3.00 in (3.96, 4.94, 5.86 in).',
  },
  // Four traps (2026-12-02). Bail inertia, bail mass moment and hinge friction are the three-trap figures scaled
  // as scaleModelTrapBank scales them (x4/3; friction x(0.4 + 0.6 x 4/3)).
  trapBank: {
    count: 4,
    nominalEnergyPerTrapJ: NOMINAL_ENERGY_PER_TRAP_J,
    energyVarianceJ: 0.1,
    torqueRatio: 0.5,
    thCockMaxDeg: 173.0,
    thRestDeg: 7.0,
    springZeroOffsetDeg: 0.0,
    bailInertiaKgM2: 0.772e-4,
    bailMassXKgM: 1.316e-3,
    hingePosMm: [124.0, 29.5],
    trapPitchMm: 46.15,
    bearingFrictionNm: 0.0144,
    // The owner's shots (2026-12-03): six clicks, hole 56, cord at its length, 5.4 m past the board's front edge
    // every shot. horn_ball_sim.py fits that at 76% of the measured spring energy; this solver also models hinge
    // friction (bearingFrictionNm) and its own golf-ball drag, and needs 77% for the same throw (5.42 m, 7.6 m/s
    // at 37 deg).
    driveEfficiency: 0.77,
    // One shot at each click, hole 56 (2026-12-03): 0.94, 1.72, 2.60, 3.60, 4.20 and 5.2 m past the front edge for
    // Notches 1 to 6 (the last with the drive cord's knot slipped; 5.4 m before). Clicks 4 to 6 fit 77% within
    // 0.12 m; clicks 1 to 3 need less, 63, 68 and 72% (horn_ball_sim.py: 63, 67, 71% against its 76%).
    driveEfficiencyByNotch: [0.63, 0.68, 0.72, 0.77, 0.77, 0.77],
  },
  arm: {
    massKg: 0.0594,
    inertiaKgM2: 4.447e-4,
    cgArmMm: [-22.0, 6.0],
    lengthBallM: Math.hypot(171.3, 1.3) * 1e-3,
    ballOffsetArmMm: [-171.3, 1.3],
    pivotPosMm: [-96.0, 72.0],
    stopInertiaKgM2: 0,
    widthMm: 12.0,
  },
  cradle: {
    type: 'zero_lip_vcup',
    retentionForceN: 0,
    snapEnergyJ: 0,
  },
  linkage: {
    kind: 'cord_horn',
    rPullMm: 50.8,
    rollerPosMm: [48.0, 40.0], // third-version stanchions: bolt B 22 mm above the board
    rRollEffMm: 6.85,
    hornRMm: 108.0,
    hornADeg: 39.0,
    notchPsisDeg: V51_NOTCH_PSIS_DEG,
    stopAnglesDeg: [32, 40, 48, 56],
    stopHolesMm: V51_STOP_HOLES_MM,
    cordTieNotchIndex: 5,
    cordTieThCockDeg: V51_TH_COCK_FULL_DEG,
    stopAnglesArePsiDeg: true,
    stopArmDegMap: V51_STOP_ARM_DEG,
    freeCupProfile: V51_FREE_CUP_PROFILE,
  },
  adjustments: [
    {
      id: 'notch',
      label: 'Ratchet Sear Notch',
      unit: 'notch',
      kind: 'discrete',
      options: [1, 2, 3, 4, 5, 6],
      optionLabels: [
        '1 (34.5 deg)',
        '2 (25.5 deg)',
        '3 (16.5 deg)',
        '4 (7.8 deg)',
        '5 (-0.2 deg)',
        '6 (-8.2 deg, max)',
      ],
      min: 1,
      max: 6,
      step: 1,
      defaultValue: 6,
    },
    {
      id: 'stopDeg',
      label: 'Arm Stop Hole',
      unit: 'deg',
      kind: 'discrete',
      options: [32, 40, 48, 56],
      optionLabels: [
        'Hole 32 (32.4 deg)',
        'Hole 40 (40.3 deg)',
        'Hole 48 (48.4 deg)',
        'Hole 56 (56.4 deg, max)',
      ],
      min: 32,
      max: 56,
      step: 8,
      defaultValue: 56,
    },
    {
      id: 'yawDeg',
      label: 'Base Yaw Aim',
      unit: 'deg',
      kind: 'continuous',
      min: -15,
      max: 15,
      step: 0.1,
      defaultValue: 0,
    },
  ],
  cycleTiming: {
    cockPerTrapS: 2.2,
    loadS: 0.5,
    aimAdjustS: 1.5,
    humanSigmaS: 0.8,
  },
  tolerances: {
    cockAngleSigmaDeg: 0.5,
    seatingOffsetSigmaM: 0.0008,
    yawSigmaDeg: 0.6,
    stopAngleSigmaDeg: 0.4,
  },
}
