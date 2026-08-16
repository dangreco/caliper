import { describe, expect, it } from "vitest"
import { fromMm, MM_PER_INCH, toMm } from "./units"

describe("unit conversion", () => {
  it("uses the exact international inch", () => {
    expect(MM_PER_INCH).toBe(25.4)
  })

  it("passes mm through unchanged", () => {
    expect(toMm(0.44, "mm")).toBe(0.44)
    expect(fromMm(0.44, "mm")).toBe(0.44)
  })

  it("converts inches to mm and back", () => {
    // A 0.4 mm wall is a real vase-mode extrusion width — the canonical round
    // number to check the conversion doesn't drift.
    expect(toMm(1, "in")).toBeCloseTo(25.4, 10)
    expect(fromMm(25.4, "in")).toBeCloseTo(1, 10)
  })

  it("round-trips without accumulating error", () => {
    for (const mm of [0.001, 0.42, 0.4394, 9.999]) {
      expect(fromMm(toMm(mm, "in"), "in")).toBeCloseTo(mm, 12)
    }
  })
})
