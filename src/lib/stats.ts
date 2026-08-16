/**
 * Small, dependency-free statistics kernel.
 *
 * Everything here is pure and total: no throws, no NaN leaking out of a
 * happy path. Callers hand in finite numbers; degenerate inputs (empty
 * samples, zero spread) return explicit `null`/zero rather than NaN, because
 * NaN propagating into a UI is how you end up telling someone their
 * extrusion multiplier is `NaN`.
 */

/** Ascending copy. Never mutates the input. */
export const sorted = (xs: ReadonlyArray<number>): Array<number> =>
  [...xs].sort((a, b) => a - b)

export const mean = (xs: ReadonlyArray<number>): number | null => {
  if (xs.length === 0) return null
  let sum = 0
  for (const x of xs) sum += x
  return sum / xs.length
}

/** Median of an already-sorted array. */
const medianOfSorted = (xs: ReadonlyArray<number>): number | null => {
  const n = xs.length
  if (n === 0) return null
  const mid = n >> 1
  // biome-ignore lint: bounds are guaranteed by the length check above
  return n % 2 === 1 ? xs[mid]! : (xs[mid - 1]! + xs[mid]!) / 2
}

export const median = (xs: ReadonlyArray<number>): number | null =>
  medianOfSorted(sorted(xs))

/**
 * Sample standard deviation (Bessel-corrected, n-1).
 * Returns null for n < 2 — a single reading has no measurable spread, and
 * reporting 0 there would imply a precision we did not earn.
 */
export const stdDev = (xs: ReadonlyArray<number>): number | null => {
  const n = xs.length
  if (n < 2) return null
  const m = mean(xs)
  if (m === null) return null
  let ss = 0
  for (const x of xs) {
    const d = x - m
    ss += d * d
  }
  return Math.sqrt(ss / (n - 1))
}

/** Median absolute deviation, the robust scale estimator. */
export const medianAbsoluteDeviation = (
  xs: ReadonlyArray<number>,
  center?: number,
): number | null => {
  if (xs.length === 0) return null
  const c = center ?? median(xs)
  if (c === null) return null
  return median(xs.map((x) => Math.abs(x - c)))
}

/** Mean absolute deviation about the median — MAD's fallback when MAD is 0. */
export const meanAbsoluteDeviation = (
  xs: ReadonlyArray<number>,
  center?: number,
): number | null => {
  if (xs.length === 0) return null
  const c = center ?? median(xs)
  if (c === null) return null
  return mean(xs.map((x) => Math.abs(x - c)))
}

/**
 * Two-sided 95% Student-t critical values, df 1..30.
 * Beyond df 30 the normal approximation is within ~1%, which is far below
 * the noise floor of a hand-held micrometer.
 */
const T95: ReadonlyArray<number> = [
  12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179,
  2.16, 2.145, 2.131, 2.12, 2.11, 2.101, 2.093, 2.086, 2.08, 2.074, 2.069, 2.064, 2.06,
  2.056, 2.052, 2.048, 2.045, 2.042,
]

export const tCritical95 = (df: number): number => {
  if (df < 1) return Number.POSITIVE_INFINITY
  if (df <= T95.length) return T95[df - 1]!
  return 1.96
}

/**
 * Iglewicz–Hoaglin modified z-score.
 *
 * Uses the median and MAD rather than mean and SD so that the outlier itself
 * cannot inflate the scale it is being judged against — the exact failure mode
 * of a classic z-score when one reading lands on a blob or a seam.
 *
 * Scale selection, in order:
 *   1. 1.4826 * MAD   (consistent with sigma for normal data)
 *   2. 1.2533 * MeanAD (when MAD collapses to 0, e.g. a tie-heavy sample)
 *   3. give up — every score is 0, nothing is an outlier
 */
export const modifiedZScores = (xs: ReadonlyArray<number>): Array<number> => {
  if (xs.length === 0) return []
  const c = median(xs)
  if (c === null) return xs.map(() => 0)

  const mad = medianAbsoluteDeviation(xs, c) ?? 0
  let scale = 1.4826 * mad

  if (scale === 0) {
    const meanAd = meanAbsoluteDeviation(xs, c) ?? 0
    scale = 1.2533 * meanAd
  }
  if (scale === 0) return xs.map(() => 0)

  return xs.map((x) => (x - c) / scale)
}

export interface OutlierScreen {
  readonly kept: Array<number>
  readonly rejected: Array<number>
  /** Index-aligned with the original input: true where the reading was dropped. */
  readonly rejectedMask: Array<boolean>
  /** False when the sample was too small to screen honestly. */
  readonly screened: boolean
}

/**
 * Robust outlier screening.
 *
 * Deliberately inert below `minSample` readings: with 3 or 4 points a MAD-based
 * rule will happily discard a perfectly good measurement, and we would rather
 * show the user a wide confidence interval than a confidently wrong number.
 *
 * @param threshold modified z-score cutoff; 3.5 is the Iglewicz–Hoaglin default.
 */
export const screenOutliers = (
  xs: ReadonlyArray<number>,
  threshold = 3.5,
  minSample = 5,
): OutlierScreen => {
  if (xs.length < minSample) {
    return {
      kept: [...xs],
      rejected: [],
      rejectedMask: xs.map(() => false),
      screened: false,
    }
  }

  // No "too much was rejected" guard is needed. The MAD has a 50% breakdown
  // point, so at most half the sample can score beyond any threshold >= 1 —
  // a genuinely bimodal sample (half the readings in each cluster) simply
  // produces a large scale and no rejections at all, which is the honest
  // outcome: the user sees the spread instead of half their data vanishing.
  const scores = modifiedZScores(xs)
  const rejectedMask = scores.map((z) => Math.abs(z) > threshold)

  const kept: Array<number> = []
  const rejected: Array<number> = []
  xs.forEach((x, i) => (rejectedMask[i] ? rejected : kept).push(x))

  return { kept, rejected, rejectedMask, screened: true }
}

/**
 * Standard uncertainty contributed by a quantised instrument reading.
 *
 * A micrometer that resolves to 0.001 mm gives readings uniformly distributed
 * within ±half a division of the truth; the standard deviation of that uniform
 * distribution is `resolution / sqrt(12)`. Without this floor, four identical
 * readings would report a zero-width confidence interval, which is a lie.
 */
export const resolutionUncertainty = (resolution: number): number =>
  resolution > 0 ? resolution / Math.sqrt(12) : 0

/** Round-half-away-from-zero to `digits` decimals, avoiding float dust. */
export const roundTo = (x: number, digits: number): number => {
  const f = 10 ** digits
  return Math.round((x + Number.EPSILON * Math.sign(x) * Math.abs(x)) * f) / f
}
