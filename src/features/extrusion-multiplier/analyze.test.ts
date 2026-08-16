import { describe, expect, it } from "vitest"
import { analyze, type Analysis } from "./analyze"
import type { MeasurementInput, SideId } from "./model"

const input = (
  sides: Partial<Record<SideId, ReadonlyArray<number>>>,
  overrides: Partial<Omit<MeasurementInput, "sides">> = {},
): MeasurementInput => ({
  currentMultiplier: 1,
  targetWidth: 0.42,
  resolution: 0.001,
  ...overrides,
  sides: { front: [], right: [], back: [], left: [], ...sides },
})

const codes = (a: Analysis): Array<string> => a.diagnostics.map((d) => d.code)

describe("analyze — the correction itself", () => {
  it("scales the multiplier by target/measured", () => {
    // Every wall reads 0.44 against a 0.42 target: the printer is over-extruding
    // by exactly 0.44/0.42, so the multiplier must come down by the same ratio.
    const result = analyze(
      input({ front: [0.44], right: [0.44], back: [0.44], left: [0.44] }),
    )

    expect(result.wall?.value).toBeCloseTo(0.44, 10)
    expect(result.multiplier?.next).toBeCloseTo(0.42 / 0.44, 10)
    expect(result.multiplier?.change).toBeCloseTo(0.42 / 0.44 - 1, 10)
  })

  it("carries the previous multiplier through", () => {
    const result = analyze(
      input(
        { front: [0.44], right: [0.44], back: [0.44], left: [0.44] },
        { currentMultiplier: 0.95 },
      ),
    )
    expect(result.multiplier?.next).toBeCloseTo((0.95 * 0.42) / 0.44, 10)
  })

  it("inverts the interval, because the multiplier varies as 1/width", () => {
    const result = analyze(
      input({ front: [0.44], right: [0.45], back: [0.43], left: [0.44] }),
    )
    const wall = result.wall!
    const em = result.multiplier!

    expect(em.ci95[0]).toBeLessThan(em.ci95[1])
    // Low multiplier corresponds to the HIGH wall reading.
    expect(em.ci95[0]).toBeCloseTo(0.42 / wall.ci95[1], 10)
    expect(em.ci95[1]).toBeCloseTo(0.42 / wall.ci95[0], 10)
  })
})

describe("analyze — pooling", () => {
  it("weights each wall equally regardless of how many readings it got", () => {
    // Ten readings on one wall must not outvote the other three. Pooling every
    // reading together would give 0.4092; equal weight per wall gives 0.43.
    const result = analyze(
      input({
        front: Array.from({ length: 10 }, () => 0.4),
        right: [0.44],
        back: [0.44],
        left: [0.44],
      }),
    )
    expect(result.wall?.value).toBeCloseTo(0.43, 10)
  })

  it("never reports a zero-width interval, even for identical readings", () => {
    // Four identical readings carry no statistical spread, but the instrument
    // still only resolves 0.001 mm and the result must say so.
    const result = analyze(
      input({ front: [0.44], right: [0.44], back: [0.44], left: [0.44] }),
    )
    const wall = result.wall!

    expect(wall.statisticalUncertainty).toBe(0)
    expect(wall.resolutionUncertainty).toBeGreaterThan(0)
    expect(wall.ci95[1] - wall.ci95[0]).toBeGreaterThan(0)
  })

  it("widens the interval when the instrument is coarser", () => {
    const fine = analyze(
      input({ front: [0.44], right: [0.44], back: [0.44], left: [0.44] }),
    ).wall!
    const coarse = analyze(
      input(
        { front: [0.44], right: [0.44], back: [0.44], left: [0.44] },
        { resolution: 0.01 },
      ),
    ).wall!

    expect(coarse.combinedUncertainty).toBeGreaterThan(fine.combinedUncertainty)
  })

  it("tightens the interval as readings accumulate", () => {
    const spread = [0.438, 0.442, 0.437, 0.443, 0.44]
    const few = analyze(
      input({
        front: spread.slice(0, 2),
        right: spread.slice(0, 2),
        back: spread.slice(0, 2),
        left: spread.slice(0, 2),
      }),
    ).wall!
    const many = analyze(
      input({ front: spread, right: spread, back: spread, left: spread }),
    ).wall!

    expect(many.readingsUsed).toBeGreaterThan(few.readingsUsed)
    expect(many.combinedUncertainty).toBeLessThanOrEqual(few.combinedUncertainty)
  })
})

describe("analyze — outlier screening", () => {
  it("drops a single wild reading once the sample is big enough to judge it", () => {
    const result = analyze(
      input({
        front: [0.44, 0.441, 0.439, 0.44, 0.442, 0.61],
        right: [0.44],
        back: [0.44],
        left: [0.44],
      }),
    )
    const front = result.sides.find((s) => s.id === "front")!

    expect(front.count).toBe(6)
    expect(front.keptCount).toBe(5)
    expect(front.rejectedMask[5]).toBe(true)
    expect(front.mean).toBeCloseTo(0.4404, 6)
    expect(codes(result)).toContain("outliers-rejected")
  })

  it("refuses to screen samples too small to screen honestly", () => {
    // With three readings a MAD rule will happily delete a good one. Better a
    // visibly wide interval than a confidently wrong number.
    const result = analyze(
      input({ front: [0.44, 0.441, 0.52], right: [0.44], back: [0.44], left: [0.44] }),
    )
    const front = result.sides.find((s) => s.id === "front")!

    expect(front.screened).toBe(false)
    expect(front.keptCount).toBe(3)
  })
})

describe("analyze — diagnostics", () => {
  it("says nothing is there yet when nothing is there yet", () => {
    const result = analyze(input({}))
    expect(result.wall).toBeNull()
    expect(result.multiplier).toBeNull()
    expect(codes(result)).toEqual(["no-data"])
  })

  it("flags a partial set of walls", () => {
    const result = analyze(input({ front: [0.44], right: [0.44] }))
    expect(codes(result)).toContain("partial-walls")
  })

  it("flags an axis difference the multiplier cannot fix", () => {
    // front/back are laid down moving along X, right/left along Y.
    const result = analyze(
      input({ front: [0.46], right: [0.42], back: [0.46], left: [0.42] }),
    )

    expect(result.axis.x).toBeCloseTo(0.46, 10)
    expect(result.axis.y).toBeCloseTo(0.42, 10)
    expect(result.axis.significant).toBe(true)
    expect(codes(result)).toContain("axis-asymmetry")
  })

  it("does not cry wolf when the walls agree", () => {
    const result = analyze(
      input({ front: [0.4405], right: [0.44], back: [0.4402], left: [0.4398] }),
    )
    expect(result.axis.significant).toBe(false)
    expect(codes(result)).not.toContain("axis-asymmetry")
  })

  it("calls out a measurement nowhere near the configured width", () => {
    // A 0.9 mm wall against a 0.42 mm target is a two-wall print or a unit
    // mix-up, not a flow error worth 2x correction.
    const result = analyze(
      input({ front: [0.9], right: [0.9], back: [0.9], left: [0.9] }),
    )
    const codeList = codes(result)

    expect(codeList).toContain("width-mismatch")
    expect(result.diagnostics.find((d) => d.code === "width-mismatch")?.level).toBe("error")
    // The nonsense correction is reported but not also flagged as merely "large".
    expect(codeList).not.toContain("large-correction")
  })

  it("questions an implausible multiplier", () => {
    const result = analyze(
      input({ front: [0.5], right: [0.5], back: [0.5], left: [0.5] }),
    )
    expect(codes(result)).toContain("implausible-multiplier")
  })

  it("singles out a wall that stands apart from the rest", () => {
    const result = analyze(
      input({ front: [0.44], right: [0.4405], back: [0.4395], left: [0.47] }),
    )
    const left = result.sides.find((s) => s.id === "left")!

    expect(left.isOutlying).toBe(true)
    expect(codes(result)).toContain("wall-outlier")
  })

  it("confirms a clean measurement instead of staying silent", () => {
    const result = analyze(
      input({
        front: [0.4201, 0.4199, 0.42],
        right: [0.42, 0.4201, 0.4199],
        back: [0.4199, 0.42, 0.4201],
        left: [0.42, 0.4199, 0.4201],
      }),
    )
    expect(codes(result)).toEqual(["clean"])
  })
})

describe("analyze — totality", () => {
  it("produces finite numbers for every field on a realistic input", () => {
    const result = analyze(
      input({
        front: [0.438, 0.441, 0.437, 0.44],
        right: [0.444, 0.446, 0.443],
        back: [0.439, 0.436, 0.44, 0.438],
        left: [0.445, 0.447, 0.444],
      }),
    )
    const wall = result.wall!

    for (const n of [
      wall.value,
      wall.statisticalUncertainty,
      wall.resolutionUncertainty,
      wall.combinedUncertainty,
      wall.relativePrecision,
      ...wall.ci95,
      result.multiplier!.next,
      ...result.multiplier!.ci95,
    ]) {
      expect(Number.isFinite(n)).toBe(true)
    }

    expect(wall.wallsUsed).toBe(4)
    expect(wall.readingsUsed).toBe(14)
    expect(wall.effectiveDf).toBeGreaterThanOrEqual(3)
  })

  it("survives a single reading on a single wall", () => {
    const result = analyze(input({ front: [0.44] }))
    expect(Number.isFinite(result.wall!.value)).toBe(true)
    expect(Number.isFinite(result.multiplier!.next)).toBe(true)
    expect(Number.isFinite(result.wall!.ci95[0])).toBe(true)
  })
})
