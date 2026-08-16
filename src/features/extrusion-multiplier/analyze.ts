import {
  mean,
  median,
  modifiedZScores,
  resolutionUncertainty,
  screenOutliers,
  stdDev,
  tCritical95,
} from "~/lib/stats"
import { SIDES, type MeasurementInput, type SideAxis, type SideId } from "./model"

/* -------------------------------------------------------------------------- *
 * Result types
 * -------------------------------------------------------------------------- */

export interface SideAnalysis {
  readonly id: SideId
  readonly label: string
  readonly axis: SideAxis
  readonly readings: ReadonlyArray<number>
  /** Index-aligned with `readings`; true where outlier screening dropped it. */
  readonly rejectedMask: ReadonlyArray<boolean>
  /** False when the sample was too small for screening to be trustworthy. */
  readonly screened: boolean
  readonly count: number
  readonly keptCount: number
  readonly mean: number | null
  readonly median: number | null
  readonly stdDev: number | null
  readonly range: number | null
  /** Signed distance of this wall's mean from the pooled estimate, in mm. */
  readonly deviation: number | null
  /** Wall sits further from the pooled estimate than the other walls justify. */
  readonly isOutlying: boolean
}

export interface WallEstimate {
  /** Pooled wall thickness, in mm. */
  readonly value: number
  /** Type A: spread between wall means, the dominant term in practice. */
  readonly statisticalUncertainty: number
  /** Type B: quantisation floor imposed by the instrument's resolution. */
  readonly resolutionUncertainty: number
  /** Type A and Type B combined in quadrature (GUM combined uncertainty). */
  readonly combinedUncertainty: number
  /** Welch–Satterthwaite effective degrees of freedom. */
  readonly effectiveDf: number
  readonly ci95: readonly [number, number]
  /** Half-width of the 95% interval as a fraction of the estimate. */
  readonly relativePrecision: number
  readonly wallsUsed: number
  readonly readingsUsed: number
}

export interface MultiplierResult {
  readonly current: number
  readonly next: number
  /** Interval induced by the wall interval; inverted, since EM ∝ 1/width. */
  readonly ci95: readonly [number, number]
  /** Fractional change, e.g. -0.032 for a 3.2% reduction. */
  readonly change: number
  readonly targetWidth: number
}

export interface AxisComparison {
  /** Mean of the two walls laid down while moving along X. */
  readonly x: number | null
  /** Mean of the two walls laid down while moving along Y. */
  readonly y: number | null
  readonly difference: number | null
  readonly significant: boolean
}

export type DiagnosticLevel = "info" | "warn" | "error"

export interface Diagnostic {
  readonly level: DiagnosticLevel
  readonly code: string
  readonly title: string
  readonly detail: string
}

export interface Analysis {
  readonly sides: ReadonlyArray<SideAnalysis>
  readonly wall: WallEstimate | null
  readonly multiplier: MultiplierResult | null
  readonly axis: AxisComparison
  readonly diagnostics: ReadonlyArray<Diagnostic>
}

/* -------------------------------------------------------------------------- *
 * Thresholds
 *
 * Named, in one place, so the reasoning is auditable rather than sprinkled
 * through the logic as magic numbers.
 * -------------------------------------------------------------------------- */

const THRESHOLDS = {
  /** Relative CI half-width above which we ask for more readings. */
  precisionTarget: 0.0075,
  /** Absolute floor for calling an axis difference real, in mm. */
  axisFloorMm: 0.012,
  /** Fractional multiplier change beyond which a setup error is more likely. */
  largeCorrection: 0.1,
  /** Plausible multiplier band for a well-behaved printer/filament pair. */
  plausibleMultiplier: [0.85, 1.15] as const,
  /** measured/target ratio outside this means the test itself is wrong. */
  plausibleWidthRatio: [0.75, 1.3] as const,
  /**
   * Modified z-score above which a wall mean is called out as standing apart.
   *
   * Judged against the MAD of the four wall means, not their SD: with only
   * four walls a single outlier drags the mean toward itself and inflates the
   * SD so much that its own deviation can never exceed 1.5 SD — an SD-based
   * rule is mathematically incapable of firing here.
   */
  wallOutlierZ: 3.5,
  /**
   * ...and it must also be a difference worth acting on. 0.004 mm is roughly
   * 1% of a 0.42 mm wall and comfortably above hand-micrometer repeatability,
   * so smaller gaps stay quiet however clean the other three walls look.
   */
  wallOutlierFloorMm: 0.004,
} as const

const pct = (x: number, digits = 1): string => `${(x * 100).toFixed(digits)}%`
const mm = (x: number, digits = 4): string => `${x.toFixed(digits)} mm`

/* -------------------------------------------------------------------------- *
 * Analysis
 * -------------------------------------------------------------------------- */

/**
 * Turn raw micrometer readings into a corrected extrusion multiplier.
 *
 * The estimator, and why:
 *
 * 1. **Per wall**, readings are screened for outliers with a MAD-based
 *    modified z-score, then averaged. A blob, a seam, or a slipped micrometer
 *    produces one bad reading; a median-based rule removes it without letting
 *    it inflate the scale it is being judged against.
 *
 * 2. **Across walls**, the wall *means* are averaged with equal weight — not
 *    all readings pooled together. The wall is the sampling unit: taking ten
 *    readings on the front and two on the back should not let the front wall
 *    dominate the answer. Equal weighting keeps the estimate centred on the
 *    part rather than on wherever the user happened to measure most.
 *
 * 3. **Uncertainty** is the spread *between* wall means (which already carries
 *    within-wall noise through into each mean), combined in quadrature with the
 *    instrument's quantisation floor. That floor is what stops four identical
 *    readings from claiming an interval of zero width.
 *
 * 4. **The correction** is `EM_new = EM_old × (W_target / W_measured)`. Flow is
 *    linear in the multiplier, so the ratio is exact; the interval is inverted
 *    because the multiplier varies as the reciprocal of measured width.
 */
export const analyze = (input: MeasurementInput): Analysis => {
  const diagnostics: Array<Diagnostic> = []

  /* ---- 1. per-wall reduction ------------------------------------------- */

  const sides: Array<SideAnalysis> = SIDES.map((meta) => {
    const readings = input.sides[meta.id] ?? []
    const screen = screenOutliers(readings)
    const kept = screen.kept

    return {
      id: meta.id,
      label: meta.label,
      axis: meta.axis,
      readings,
      rejectedMask: screen.rejectedMask,
      screened: screen.screened,
      count: readings.length,
      keptCount: kept.length,
      mean: mean(kept),
      median: median(kept),
      stdDev: stdDev(kept),
      range: kept.length > 1 ? Math.max(...kept) - Math.min(...kept) : null,
      deviation: null,
      isOutlying: false,
    }
  })

  const measured = sides.filter(
    (s): s is SideAnalysis & { mean: number } => s.mean !== null,
  )

  const rejectedTotal = sides.reduce((n, s) => n + (s.count - s.keptCount), 0)
  if (rejectedTotal > 0) {
    const where = sides
      .filter((s) => s.count > s.keptCount)
      .map((s) => `${s.label} (${s.count - s.keptCount})`)
      .join(", ")
    diagnostics.push({
      level: "info",
      code: "outliers-rejected",
      title: `${rejectedTotal} reading${rejectedTotal === 1 ? "" : "s"} excluded`,
      detail: `Flagged as outliers by a median-based test and left out of the average: ${where}. They are still shown, struck through, if you want to put them back by re-measuring.`,
    })
  }

  if (measured.length === 0) {
    diagnostics.push({
      level: "info",
      code: "no-data",
      title: "Waiting on measurements",
      detail:
        "Enter at least one micrometer reading. Three or more readings per wall, on all four walls, gives a result you can trust.",
    })
    return {
      sides,
      wall: null,
      multiplier: null,
      axis: { x: null, y: null, difference: null, significant: false },
      diagnostics,
    }
  }

  /* ---- 2. pooled estimate ---------------------------------------------- */

  const wallMeans = measured.map((s) => s.mean)
  const value = mean(wallMeans)!
  const wallsUsed = measured.length
  const readingsUsed = measured.reduce((n, s) => n + s.keptCount, 0)

  const betweenWallSd = stdDev(wallMeans)
  const statisticalUncertainty =
    betweenWallSd === null ? 0 : betweenWallSd / Math.sqrt(wallsUsed)
  const statisticalDf = wallsUsed - 1

  // Quantisation propagates through the equally-weighted wall means as
  // u_res * sqrt(Σ 1/n_i) / k.
  const uRes = resolutionUncertainty(input.resolution)
  const invN = measured.reduce((acc, s) => acc + 1 / s.keptCount, 0)
  const resUncertainty = (uRes * Math.sqrt(invN)) / wallsUsed

  const combined = Math.hypot(statisticalUncertainty, resUncertainty)

  // Welch–Satterthwaite. The Type B term carries infinite df, so as resolution
  // starts to dominate the interval, t relaxes from 3.18 toward 1.96 instead of
  // staying pinned at the tiny-sample value.
  const effectiveDf =
    statisticalUncertainty > 0 && statisticalDf > 0
      ? Math.min(
          (combined ** 4 / (statisticalUncertainty ** 4 / statisticalDf)) | 0 ||
            statisticalDf,
          1_000,
        )
      : 1_000

  const half = tCritical95(effectiveDf) * combined
  const ci95: readonly [number, number] = [value - half, value + half]

  const wall: WallEstimate = {
    value,
    statisticalUncertainty,
    resolutionUncertainty: resUncertainty,
    combinedUncertainty: combined,
    effectiveDf,
    ci95,
    relativePrecision: half / value,
    wallsUsed,
    readingsUsed,
  }

  /* ---- 3. per-wall deviations ------------------------------------------ */

  const sigma = betweenWallSd ?? 0

  // Score wall means against their own median/MAD. `measured` and the scores
  // share an index, so the lookup below is by position in `measured`.
  const wallScores = modifiedZScores(wallMeans)
  const outlierFloor = Math.max(THRESHOLDS.wallOutlierFloorMm, 4 * input.resolution)

  const withDeviation: Array<SideAnalysis> = sides.map((s) => {
    if (s.mean === null) return s
    const deviation = s.mean - value
    const z = wallScores[measured.findIndex((m) => m.id === s.id)] ?? 0
    return {
      ...s,
      deviation,
      isOutlying:
        wallsUsed >= 4 &&
        Math.abs(z) > THRESHOLDS.wallOutlierZ &&
        Math.abs(deviation) > outlierFloor,
    }
  })

  /* ---- 4. axis comparison ----------------------------------------------- */

  const axisMean = (axis: SideAxis): number | null =>
    mean(measured.filter((s) => s.axis === axis).map((s) => s.mean))

  const xMean = axisMean("x")
  const yMean = axisMean("y")
  const difference = xMean !== null && yMean !== null ? xMean - yMean : null
  const axisThreshold = Math.max(THRESHOLDS.axisFloorMm, 2 * combined)
  const axisSignificant = difference !== null && Math.abs(difference) > axisThreshold

  /* ---- 5. the correction ----------------------------------------------- */

  const next = input.currentMultiplier * (input.targetWidth / value)
  const multiplier: MultiplierResult = {
    current: input.currentMultiplier,
    next,
    // EM ∝ 1/width, so the interval endpoints swap.
    ci95: [
      (input.currentMultiplier * input.targetWidth) / ci95[1],
      (input.currentMultiplier * input.targetWidth) / ci95[0],
    ],
    change: next / input.currentMultiplier - 1,
    targetWidth: input.targetWidth,
  }

  /* ---- 6. diagnostics --------------------------------------------------- */

  if (wallsUsed < SIDES.length) {
    const missing = sides
      .filter((s) => s.mean === null)
      .map((s) => s.label)
      .join(", ")
    diagnostics.push({
      level: "warn",
      code: "partial-walls",
      title: `Only ${wallsUsed} of 4 walls measured`,
      detail: `No readings yet for: ${missing}. Extrusion width varies around the perimeter, so a partial set biases the result toward whichever walls you happened to measure.`,
    })
  }

  const thin = withDeviation.filter((s) => s.count > 0 && s.count < 3)
  if (thin.length > 0) {
    diagnostics.push({
      level: "info",
      code: "sparse-readings",
      title: "Some walls have very few readings",
      detail: `${thin.map((s) => s.label).join(", ")} ${thin.length === 1 ? "has" : "have"} fewer than 3 readings. Aim for 3–5 spread over the wall's height, avoiding the seam and the top two layers.`,
    })
  }

  const widthRatio = value / input.targetWidth
  const [ratioLo, ratioHi] = THRESHOLDS.plausibleWidthRatio
  if (widthRatio < ratioLo || widthRatio > ratioHi) {
    diagnostics.push({
      level: "error",
      code: "width-mismatch",
      title: "Measured wall is nowhere near the target width",
      detail: `The walls average ${mm(value)}, which is ${pct(widthRatio, 0)} of the ${mm(input.targetWidth, 2)} you entered. Almost always this means the target width does not match what the slicer actually used, the print was not single-wall vase mode, or the readings are in the wrong units. Fix that before trusting the multiplier.`,
    })
  } else if (Math.abs(multiplier.change) > THRESHOLDS.largeCorrection) {
    diagnostics.push({
      level: "warn",
      code: "large-correction",
      title: `Correction is large (${pct(multiplier.change)})`,
      detail:
        "A genuine flow error above 10% is unusual. Double-check the target extrusion width against your slicer, confirm the multiplier you printed at, and re-measure a couple of walls before committing.",
    })
  }

  const [emLo, emHi] = THRESHOLDS.plausibleMultiplier
  if (next < emLo || next > emHi) {
    diagnostics.push({
      level: "warn",
      code: "implausible-multiplier",
      title: `Suggested multiplier ${next.toFixed(3)} is outside the usual band`,
      detail: `Most filament lands between ${emLo} and ${emHi}. Outside that, suspect a partially clogged or worn nozzle, a mis-set filament diameter, or an extruder that needs its e-steps / rotation distance calibrated first — the multiplier should not be used to paper over those.`,
    })
  }

  if (axisSignificant && difference !== null) {
    const thicker = difference > 0 ? "X" : "Y"
    diagnostics.push({
      level: "warn",
      code: "axis-asymmetry",
      title: `Walls differ by axis (${mm(Math.abs(difference), 3)})`,
      detail: `Walls extruded along ${thicker} are consistently thicker than the other pair. That is a mechanical signature, not a flow one — check belt tension, frame squareness, and that nothing is dragging. A single multiplier cannot correct it.`,
    })
  }

  const outlying = withDeviation.filter((s) => s.isOutlying)
  if (outlying.length > 0) {
    diagnostics.push({
      level: "warn",
      code: "wall-outlier",
      title: `${outlying.map((s) => s.label).join(" and ")} ${outlying.length === 1 ? "stands" : "stand"} apart`,
      detail:
        "One wall sitting well off the others usually means the seam was included in the measurement, or there is a defect at that spot. Re-measure it away from the seam.",
    })
  }

  if (wall.relativePrecision > THRESHOLDS.precisionTarget) {
    diagnostics.push({
      level: "info",
      code: "low-precision",
      title: `Result is ±${pct(wall.relativePrecision, 2)} at 95% confidence`,
      detail:
        "That is wider than the ±0.75% worth acting on. More readings per wall will tighten it — the interval shrinks roughly with the square root of the count.",
    })
  }

  if (diagnostics.length === 0) {
    diagnostics.push({
      level: "info",
      code: "clean",
      title: "Measurements look consistent",
      detail: `All four walls agree to within ${mm(sigma, 4)}. Apply the multiplier and re-print the cube to confirm.`,
    })
  }

  return {
    sides: withDeviation,
    wall,
    multiplier,
    axis: { x: xMean, y: yMean, difference, significant: axisSignificant },
    diagnostics,
  }
}
