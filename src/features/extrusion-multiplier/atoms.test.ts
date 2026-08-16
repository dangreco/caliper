import { describe, expect, it } from "vitest"
import { parseReadings } from "./atoms"

describe("parseReadings — mm (default)", () => {
  it("splits on space, comma, semicolon, and newline", () => {
    expect(parseReadings("0.44 0.441, 0.437; 0.44\n0.442")).toEqual([
      0.44, 0.441, 0.437, 0.44, 0.442,
    ])
  })

  it("strips a trailing mm unit suffix", () => {
    expect(parseReadings("0.44mm 0.441 mm")).toEqual([0.44, 0.441])
  })

  it("drops anything outside 0–10 mm or unparseable", () => {
    expect(parseReadings("0.44 -1 abc 12 0")).toEqual([0.44])
  })
})

describe("parseReadings — inches", () => {
  it("converts parsed values to canonical mm", () => {
    const [value] = parseReadings("0.01732", "in")
    expect(value).toBeCloseTo(0.01732 * 25.4, 10)
  })

  it("strips a trailing in or bare-quote unit suffix", () => {
    const parsed = parseReadings('0.0173in 0.0174 in 0.0172"', "in")
    expect(parsed).toHaveLength(3)
    for (const v of parsed) expect(v).toBeGreaterThan(0.4) // ~0.43-0.44 mm range
  })

  it("applies the 0–10 mm plausibility bound after conversion, not before", () => {
    // 0.5 in converts to 12.7 mm — clearly not a single vase wall — while a
    // value that would exceed 10 mm only when misread as mm must still pass.
    expect(parseReadings("0.5", "in")).toEqual([])
    expect(parseReadings("0.017", "in")).toHaveLength(1)
  })
})
