import { describe, expect, it } from "vitest"
import { geometry, glyphHeight, paLabel, roundTo, rotate } from "./geometry"
import { DEFAULTS, type Settings } from "./model"

const withSettings = (patch: Partial<Settings>): Settings => ({ ...DEFAULTS, ...patch })

describe("roundTo", () => {
  it("rounds halves away from zero rather than to the nearest float", () => {
    expect(roundTo(1.005, 2)).toBe(1.01)
    expect(roundTo(-1.005, 2)).toBe(-1.01)
    expect(roundTo(2.675, 2)).toBe(2.68)
  })

  it("leaves representable values alone", () => {
    expect(roundTo(0.045, 4)).toBe(0.045)
    expect(roundTo(104.3, 4)).toBe(104.3)
  })
})

describe("rotate", () => {
  it("turns clockwise about the given centre", () => {
    const [x, y] = rotate(10, 0, 0, 0, 90)
    expect(roundTo(x, 6)).toBe(0)
    expect(roundTo(y, 6)).toBe(-10)
  })

  it("is the identity at zero degrees", () => {
    expect(rotate(3, 7, 1, 1, 0)).toEqual([3, 7])
  })
})

describe("glyph metrics", () => {
  it("advances less for narrow strokes than for full digits", () => {
    expect(glyphHeight("0.045")).toBe(3 + 1 + 3 + 3 + 3)
    expect(glyphHeight("1")).toBe(1)
  })

  it("strips the leading zero only when asked", () => {
    expect(paLabel(0.045, false)).toBe("0.045")
    expect(paLabel(0.045, true)).toBe(".045")
    expect(paLabel(1.2, true)).toBe("1.2")
  })
})

describe("geometry", () => {
  it("counts patterns inclusively at both ends of the sweep", () => {
    const g = geometry(withSettings({ paStart: 0, paEnd: 0.08, paStep: 0.005 }))
    expect(g.patternCount).toBe(17)
    expect(g.paValues[0]).toBe(0)
    expect(g.paValues[16]).toBe(0.08)
  })

  it("does not accumulate floating point error across the sweep", () => {
    const g = geometry(withSettings({ paStart: 0, paEnd: 1, paStep: 0.05 }))
    expect(g.paValues).toContain(0.35)
    expect(g.paValues.every((value) => String(value).length <= 6)).toBe(true)
  })

  it("centres the print on a corner-origin bed", () => {
    const g = geometry(withSettings({ bedX: 250, bedY: 250 }))
    expect(g.centerX).toBe(125)
    expect(g.centerY).toBe(125)
    expect(roundTo(g.patternStartX + g.printSizeX / 2, 6)).toBe(125)
  })

  it("treats a round bed as centre-origin regardless of the origin setting", () => {
    const g = geometry(withSettings({ bedShape: "round", bedX: 300, originCenter: false }))
    expect(g.centerX).toBe(0)
    expect(g.centerY).toBe(0)
  })

  it("swaps the footprint's axes when rotated a quarter turn", () => {
    const flat = geometry(withSettings({ printDirection: 0 }))
    const turned = geometry(withSettings({ printDirection: 90 }))
    expect(roundTo(turned.fitWidth, 4)).toBe(roundTo(flat.fitHeight, 4))
    expect(roundTo(turned.fitHeight, 4)).toBe(roundTo(flat.fitWidth, 4))
  })

  it("reserves height for the number tab only when it is printed", () => {
    const withTab = geometry(withSettings({ numberTab: true }))
    const without = geometry(withSettings({ numberTab: false }))
    expect(withTab.objectSizeY).toBeGreaterThan(without.objectSizeY)
    expect(without.numberingHeight).toBe(0)
  })

  it("grows with the sweep, because each pattern needs its own column", () => {
    const short = geometry(withSettings({ paEnd: 0.04 }))
    const long = geometry(withSettings({ paEnd: 0.16 }))
    expect(long.printSizeX).toBeGreaterThan(short.printSizeX)
    expect(long.printSizeY).toBeCloseTo(short.printSizeY, 4)
  })

  it("spaces perimeters wider than the line width as the corner sharpens", () => {
    const square = geometry(withSettings({ cornerAngle: 90 }))
    const sharp = geometry(withSettings({ cornerAngle: 30 }))
    expect(sharp.lineSpacingAngle).toBeGreaterThan(square.lineSpacingAngle)
    expect(square.lineSpacingAngle).toBeGreaterThan(square.lineSpacing)
  })
})
