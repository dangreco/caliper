import { describe, expect, it } from "vitest"
import { DEFAULTS, type Settings } from "./model"
import { validate } from "./validate"

const withSettings = (patch: Partial<Settings>): Settings => ({ ...DEFAULTS, ...patch })

const ids = (s: Settings): ReadonlyArray<string> => validate(s).map((issue) => issue.id)

const errors = (s: Settings): ReadonlyArray<string> =>
  validate(s)
    .filter((issue) => issue.level === "error")
    .map((issue) => issue.id)

describe("validate", () => {
  it("passes the defaults, bar the acceleration nudge", () => {
    expect(errors(DEFAULTS)).toEqual([])
    expect(ids(DEFAULTS)).toContain("acceleration-unset")
  })

  it("rejects a step that does not divide the range", () => {
    const issues = validate(withSettings({ paStart: 0, paEnd: 0.08, paStep: 0.003 }))
    const issue = issues.find((entry) => entry.id === "range-indivisible")
    expect(issue?.level).toBe("error")
    // The suggestion has to actually divide the range it is offered for.
    const suggested = Number(/Try ([\d.]+)\./.exec(issue?.message ?? "")?.[1])
    expect(suggested).toBeGreaterThan(0)
    expect((0.08 / suggested) % 1).toBeCloseTo(0, 6)
  })

  it("accepts a step that divides the range despite float error", () => {
    expect(errors(withSettings({ paStart: 0, paEnd: 0.1, paStep: 0.005 }))).toEqual([])
    expect(errors(withSettings({ paStart: 0.02, paEnd: 0.08, paStep: 0.002 }))).toEqual([])
  })

  it("rejects an inverted or empty range", () => {
    expect(errors(withSettings({ paStart: 0.08, paEnd: 0.02 }))).toContain("range-inverted")
    expect(errors(withSettings({ paStart: 0.05, paEnd: 0.05 }))).toContain("range-inverted")
  })

  it("caps Klipper's smooth time", () => {
    expect(errors(withSettings({ paSmooth: true, paEnd: 0.5, paStep: 0.05 }))).toContain(
      "smooth-time-range",
    )
    expect(errors(withSettings({ paSmooth: true, paEnd: 0.1, paStep: 0.01 }))).not.toContain(
      "smooth-time-range",
    )
  })

  it("does not cap smooth time on firmware that has none", () => {
    expect(
      errors(withSettings({ firmware: "marlin", paSmooth: true, paEnd: 4, paStep: 0.2 })),
    ).not.toContain("smooth-time-range")
  })

  it("catches a pattern that overhangs the bed", () => {
    // The default sweep is roughly 85 x 55 mm.
    expect(errors(withSettings({ bedX: 80, bedY: 200 }))).toContain("bed-fit-x")
    expect(errors(withSettings({ bedY: 40 }))).toContain("bed-fit-y")
    expect(errors(withSettings({ bedX: 250, bedY: 250 }))).toEqual([])
  })

  it("measures a round bed against its diameter", () => {
    // 85 x 55 needs a circle at least as wide as its 101 mm diagonal.
    const round = withSettings({ bedShape: "round", bedX: 90 })
    expect(errors(round)).toContain("bed-fit-round")
    expect(errors({ ...round, bedX: 200 })).not.toContain("bed-fit-round")
  })

  it("lets a rotated print fit where an unrotated one would not", () => {
    const tight = withSettings({ bedX: 250, bedY: 44, sideLength: 20, paEnd: 0.04 })
    expect(errors(tight)).toContain("bed-fit-y")
    expect(errors({ ...tight, printDirection: 90, bedX: 60, bedY: 250 })).not.toContain(
      "bed-fit-y",
    )
  })

  it("blocks patterns that would fuse together", () => {
    expect(errors(withSettings({ patternSpacing: 0.4 }))).toContain("pattern-spacing")
  })

  it("warns about settings that print but read poorly", () => {
    expect(ids(withSettings({ printSpeed: 30 }))).toContain("print-speed-slow")
    expect(ids(withSettings({ layerHeight: 0.35 }))).toContain("layer-height-tall")
    expect(ids(withSettings({ lineRatio: 80 }))).toContain("line-width-narrow")
    expect(ids(withSettings({ extrusionMultiplier: 100 }))).toContain("extrusion-multiplier")
  })

  it("warns when an unrecognised slicer placeholder would reach the printer", () => {
    expect(ids(withSettings({ startGcode: "G28\nM104 S{print_temp}" }))).toContain(
      "start-gcode-placeholders",
    )
    expect(ids(withSettings({ startGcode: "G28\nM104 S[HOTEND_TEMP]" }))).not.toContain(
      "start-gcode-placeholders",
    )
  })

  it("sorts errors ahead of warnings", () => {
    const issues = validate(withSettings({ bedX: 100, printSpeed: 20 }))
    const firstWarning = issues.findIndex((issue) => issue.level === "warn")
    expect(issues.slice(0, firstWarning).every((issue) => issue.level === "error")).toBe(true)
  })
})
