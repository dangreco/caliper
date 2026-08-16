import { describe, expect, it } from "vitest"
import {
  meanAbsoluteDeviation,
  median,
  medianAbsoluteDeviation,
  modifiedZScores,
  resolutionUncertainty,
  screenOutliers,
  stdDev,
  tCritical95,
} from "./stats"

describe("central tendency", () => {
  it("averages the middle pair for even-length samples", () => {
    expect(median([4, 1, 3, 2])).toBe(2.5)
    expect(median([3, 1, 2])).toBe(2)
  })

  it("refuses to invent a spread for a single reading", () => {
    // Returning 0 here would claim perfect precision from one measurement.
    expect(stdDev([0.44])).toBeNull()
    expect(stdDev([])).toBeNull()
    expect(median([])).toBeNull()
  })

  it("uses the Bessel-corrected divisor", () => {
    // n-1 gives sqrt(2.5); n would give sqrt(2).
    expect(stdDev([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.13809, 5)
  })
})

describe("robust scale", () => {
  it("measures spread about the median, not the mean", () => {
    expect(medianAbsoluteDeviation([1, 2, 3, 4, 100])).toBe(1)
    expect(meanAbsoluteDeviation([1, 2, 3, 4, 5])).toBe(1.2)
  })
})

describe("modifiedZScores", () => {
  it("does not let an outlier inflate the scale it is judged against", () => {
    const scores = modifiedZScores([10, 10.1, 9.9, 10.05, 30])
    expect(Math.abs(scores[4]!)).toBeGreaterThan(3.5)
    for (const i of [0, 1, 2, 3]) expect(Math.abs(scores[i]!)).toBeLessThan(3.5)
  })

  it("falls back to the mean absolute deviation when the MAD collapses", () => {
    // Tie-heavy sample: MAD is 0, so a naive implementation divides by zero.
    const scores = modifiedZScores([5, 5, 5, 5, 6])
    expect(scores.every(Number.isFinite)).toBe(true)
    expect(Math.abs(scores[4]!)).toBeGreaterThan(0)
  })

  it("scores an entirely tied sample as flat zero rather than NaN", () => {
    expect(modifiedZScores([5, 5, 5, 5])).toEqual([0, 0, 0, 0])
    expect(modifiedZScores([])).toEqual([])
  })
})

describe("screenOutliers", () => {
  it("stays inert below the minimum sample size", () => {
    const screen = screenOutliers([0.44, 0.441, 0.9])
    expect(screen.screened).toBe(false)
    expect(screen.kept).toHaveLength(3)
    expect(screen.rejected).toHaveLength(0)
  })

  it("drops a clear outlier once the sample can support the judgement", () => {
    const screen = screenOutliers([0.44, 0.441, 0.439, 0.44, 0.442, 0.61])
    expect(screen.screened).toBe(true)
    expect(screen.rejected).toEqual([0.61])
    expect(screen.rejectedMask).toEqual([false, false, false, false, false, true])
  })

  it("leaves a bimodal sample intact instead of deleting half of it", () => {
    // Two clusters is not "good data with outliers" — it is a measurement that
    // went wrong. The MAD's 50% breakdown point means the scale simply grows
    // and nothing is dropped, so the user sees the spread.
    const screen = screenOutliers([1, 1, 1, 9, 9, 9, 9])
    expect(screen.rejected).toHaveLength(0)
    expect(screen.kept).toHaveLength(7)
  })
})

describe("uncertainty helpers", () => {
  it("treats a quantised reading as uniform over one division", () => {
    expect(resolutionUncertainty(0.001)).toBeCloseTo(0.001 / Math.sqrt(12), 12)
    expect(resolutionUncertainty(0)).toBe(0)
  })

  it("returns the two-sided 95% t value and relaxes to normal for large df", () => {
    expect(tCritical95(1)).toBe(12.706)
    expect(tCritical95(3)).toBe(3.182)
    expect(tCritical95(30)).toBe(2.042)
    expect(tCritical95(31)).toBe(1.96)
    expect(tCritical95(0)).toBe(Number.POSITIVE_INFINITY)
  })
})
