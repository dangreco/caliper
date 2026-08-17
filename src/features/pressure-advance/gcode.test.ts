import { describe, expect, it } from "vitest"
import { generate, resolveStartGcode } from "./gcode"
import { extrusionArea, geometry } from "./geometry"
import { DEFAULTS, type Settings } from "./model"

const withSettings = (patch: Partial<Settings>): Settings => ({ ...DEFAULTS, ...patch })

const lines = (gcode: string): ReadonlyArray<string> => gcode.split("\n")

const commands = (gcode: string, prefix: string): ReadonlyArray<string> =>
  lines(gcode).filter((line) => line.startsWith(prefix))

describe("generate", () => {
  it("declares the motion modes the rest of the file depends on", () => {
    const { gcode } = generate(DEFAULTS)
    expect(gcode).toContain("G90 ; Absolute XYZ")
    expect(gcode).toContain("M83 ; Relative E")
    expect(gcode).toContain("G21 ; Millimetre units")
  })

  it("sets the advance value once per pattern per pattern layer", () => {
    const s = withSettings({ paStart: 0, paEnd: 0.02, paStep: 0.005, layerCount: 3 })
    const g = geometry(s)
    const advance = commands(generate(s).gcode, "SET_PRESSURE_ADVANCE")

    // 5 patterns on each of 3 layers, plus the initial set, the numbering
    // reset before the tab, and the restore at the end.
    expect(advance).toHaveLength(g.patternCount * s.layerCount + 3)
    expect(advance[0]).toContain("ADVANCE=0")
    expect(advance.at(-1)).toContain("ADVANCE=0")
    expect(advance.filter((line) => line.includes("ADVANCE=0.02"))).toHaveLength(s.layerCount)
  })

  it("emits each firmware's own advance command", () => {
    expect(generate(withSettings({ firmware: "klipper" })).gcode).toContain(
      "SET_PRESSURE_ADVANCE ADVANCE=",
    )
    expect(generate(withSettings({ firmware: "marlin" })).gcode).toContain("M900 K")
    expect(generate(withSettings({ firmware: "rrf3" })).gcode).toContain("M572 S")
  })

  it("steps Klipper's smooth time instead of the advance value when asked", () => {
    const gcode = generate(withSettings({ paSmooth: true, paEnd: 0.05 })).gcode
    expect(gcode).toContain("SET_PRESSURE_ADVANCE SMOOTH_TIME=")
    expect(gcode).not.toContain("ADVANCE=")
  })

  it("targets the selected tool on index-based firmware", () => {
    const gcode = generate(withSettings({ firmware: "marlin", toolIndex: 2 })).gcode
    expect(gcode).toContain("T2 ; Select tool")
    expect(commands(gcode, "M900").every((line) => line.includes("T2"))).toBe(true)
  })

  it("names the extruder on Klipper when one is given", () => {
    const gcode = generate(withSettings({ extruderName: " extruder1 " })).gcode
    expect(gcode).toContain("ACTIVATE_EXTRUDER EXTRUDER=extruder1")
    expect(
      commands(gcode, "SET_PRESSURE_ADVANCE").every((line) => line.includes("EXTRUDER=extruder1")),
    ).toBe(true)
  })

  it("keeps every commanded coordinate on the bed", () => {
    const s = withSettings({ bedX: 250, bedY: 210 })
    for (const segment of generate(s).segments) {
      for (const x of [segment.x0, segment.x1]) {
        expect(x).toBeGreaterThanOrEqual(0)
        expect(x).toBeLessThanOrEqual(s.bedX)
      }
      for (const y of [segment.y0, segment.y1]) {
        expect(y).toBeGreaterThanOrEqual(0)
        expect(y).toBeLessThanOrEqual(s.bedY)
      }
    }
  })

  it("keeps a rotated print on the bed too", () => {
    const s = withSettings({ printDirection: 45, bedX: 250, bedY: 250 })
    for (const segment of generate(s).segments) {
      expect(Math.min(segment.x0, segment.x1)).toBeGreaterThanOrEqual(0)
      expect(Math.max(segment.y0, segment.y1)).toBeLessThanOrEqual(s.bedY)
    }
  })

  it("extrudes the volume the flow model asks for", () => {
    const s = withSettings({ extrusionMultiplier: 1 })
    const { segments } = generate(s)
    const filamentArea = Math.PI * (s.filamentDiameter / 2) ** 2

    const wall = segments.find(
      (segment) => segment.kind === "extrude" && segment.pattern !== null && segment.layer === 1,
    )
    expect(wall).toBeDefined()
    if (wall === undefined) return

    const expected = (wall.length * extrusionArea(wall.width, s.layerHeight)) / filamentArea
    expect(wall.e).toBeCloseTo(expected, 4)
  })

  it("scales extrusion with the multiplier", () => {
    const base = generate(withSettings({ extrusionMultiplier: 1 })).stats.filamentLength
    const rich = generate(withSettings({ extrusionMultiplier: 1.1 })).stats.filamentLength
    expect(rich / base).toBeCloseTo(1.1, 3)
  })

  it("pairs every retract with an unretract", () => {
    const gcode = generate(withSettings({ firmwareRetraction: true })).gcode
    const retracts = commands(gcode, "G10").length
    const unretracts = commands(gcode, "G11").length
    // The final retract before the end script is deliberately left standing.
    expect(retracts - unretracts).toBe(1)
  })

  it("does not retract for the short hop between adjacent walls", () => {
    const { gcode } = generate(withSettings({ patternSpacing: 2 }))
    const index = lines(gcode).findIndex((line) => line.includes("; Next wall"))
    expect(index).toBeGreaterThan(0)
    expect(lines(gcode)[index - 1]).not.toContain("Retract")
  })

  it("skips the first layer of patterns when an anchor layer takes it", () => {
    const solid = generate(withSettings({ anchorOption: "layer" }))
    const frame = generate(withSettings({ anchorOption: "frame" }))
    expect(solid.segments.some((s) => s.layer === 0 && s.pattern !== null)).toBe(false)
    expect(frame.segments.some((s) => s.layer === 0 && s.pattern !== null)).toBe(true)
  })

  it("prints nothing but patterns when the anchor is turned off", () => {
    const { segments } = generate(withSettings({ anchorOption: "none", numberTab: false }))
    expect(segments.every((s) => s.kind === "travel" || s.pattern !== null)).toBe(true)
  })

  it("labels every other pattern on the number tab", () => {
    const s = withSettings({ paStart: 0, paEnd: 0.02, paStep: 0.005 })
    const glyphLines = commands(generate(s).gcode, "G1").filter((line) =>
      line.includes("Glyph"),
    )
    // 0, 0.01 and 0.02 are stamped; 0.005 and 0.015 are not.
    expect(glyphLines.length).toBeGreaterThan(0)
    expect(generate({ ...s, numberTab: false }).gcode).not.toContain("Glyph")
  })

  it("echoes the value to the display only when asked", () => {
    expect(generate(withSettings({ showOnLcd: true })).gcode).toContain("M117 PA ")
    expect(generate(withSettings({ showOnLcd: false })).gcode).not.toContain("M117")
  })

  it("estimates a longer print for more patterns", () => {
    const short = generate(withSettings({ paEnd: 0.04 })).stats
    const long = generate(withSettings({ paEnd: 0.16 })).stats
    expect(long.seconds).toBeGreaterThan(short.seconds)
    expect(long.filamentLength).toBeGreaterThan(short.filamentLength)
  })
  it("leaves object markers out unless labelling is on", () => {
    const plain = generate(DEFAULTS).gcode
    expect(plain).not.toContain("EXCLUDE_OBJECT")
    expect(plain).not.toContain("M486")
  })

  it("defines and brackets one Klipper object per pattern plus the anchor", () => {
    const s = withSettings({ labelObjects: true, paStart: 0, paEnd: 0.01, paStep: 0.005 })
    const gcode = generate(s).gcode
    const defines = commands(gcode, "EXCLUDE_OBJECT_DEFINE")

    expect(defines).toHaveLength(4)
    expect(defines.some((line) => line.includes("NAME=anchor"))).toBe(true)
    for (const value of [0, 0.005, 0.01]) {
      expect(defines.some((line) => line.includes(`NAME=pa_${value} `))).toBe(true)
    }
    expect(commands(gcode, "EXCLUDE_OBJECT_START")).toHaveLength(
      commands(gcode, "EXCLUDE_OBJECT_END").length,
    )
  })

  it("gives every Klipper object a polygon enclosing its own extrusions", () => {
    const s = withSettings({ labelObjects: true, paStart: 0, paEnd: 0.01, paStep: 0.005 })
    const { gcode, segments } = generate(s)
    const define = commands(gcode, "EXCLUDE_OBJECT_DEFINE").find((line) =>
      line.includes("NAME=pa_0.005 "),
    )
    expect(define).toBeDefined()

    const xs = [...(define ?? "").matchAll(/\[(-?[\d.]+),(-?[\d.]+)\]/g)].map(([, x]) => Number(x))
    const own = segments.filter((seg) => seg.object === "pa_0.005" && seg.kind === "extrude")
    expect(own.length).toBeGreaterThan(0)
    expect(Math.min(...xs)).toBeLessThanOrEqual(Math.min(...own.map((seg) => seg.x0)))
    expect(Math.max(...xs)).toBeGreaterThanOrEqual(Math.max(...own.map((seg) => seg.x1)))
  })

  it("counts objects for M486 firmware and closes them between patterns", () => {
    const s = withSettings({
      firmware: "marlin",
      labelObjects: true,
      paStart: 0,
      paEnd: 0.01,
      paStep: 0.005,
    })
    const gcode = generate(s).gcode
    expect(gcode).toContain("M486 T4")
    expect(gcode).toContain("M486 S0")
    expect(commands(gcode, "M486 S-1").length).toBeGreaterThan(0)
    expect(gcode).not.toContain("EXCLUDE_OBJECT")
  })

  it("names objects inline on RepRapFirmware, which supports it", () => {
    const gcode = generate(withSettings({ firmware: "rrf3", labelObjects: true })).gcode
    expect(gcode).toMatch(/M486 S\d+ A"pa_0"/)
  })

  it("embeds thumbnails as a parseable comment block", () => {
    const data = "QUJD".repeat(50)
    const gcode = generate(DEFAULTS, [{ width: 32, height: 32, data }]).gcode
    expect(gcode).toContain(`; thumbnail begin 32x32 ${data.length}`)
    expect(gcode).toContain("; thumbnail end")

    const body = gcode
      .split("; thumbnail begin 32x32 ")[1]
      ?.split("; thumbnail end")[0]
      ?.split("\n")
      .slice(1)
      .map((line) => line.replace(/^; ?/, ""))
      .join("")
    expect(body).toBe(data)
  })

  it("emits no thumbnail block when there are no images", () => {
    expect(generate(DEFAULTS).gcode).not.toContain("thumbnail begin")
  })
})

describe("resolveStartGcode", () => {
  it("substitutes the tool's own placeholders", () => {
    const gcode = resolveStartGcode(
      withSettings({
        startGcode: "G28\nM104 S[HOTEND_TEMP]\nM140 S[BED_TEMP]",
        hotendTemp: 215,
        bedTemp: 65,
      }),
    )
    expect(gcode).toContain("M104 S215")
    expect(gcode).toContain("M140 S65")
  })

  it("substitutes slicer placeholders so a pasted script still heats up", () => {
    const gcode = resolveStartGcode(
      withSettings({
        startGcode: "G28\nM109 S[first_layer_temperature[initial_extruder]]\nM190 S{first_layer_bed_temperature[0]}",
        hotendTemp: 230,
        bedTemp: 80,
      }),
    )
    expect(gcode).toContain("M109 S230")
    expect(gcode).toContain("M190 S80")
  })

  it("drops the zero-temperature commands a slicer leaves behind", () => {
    const gcode = resolveStartGcode(withSettings({ startGcode: "G28\nM104 S0\nM140 S0\nG1 Z5" }))
    expect(gcode).not.toContain("M104 S0")
    expect(gcode).not.toContain("M140 S0")
    expect(gcode).toContain("G1 Z5")
  })

  it("adds heating after homing rather than before it", () => {
    const gcode = resolveStartGcode(withSettings({ startGcode: "G28\nG1 Z5" }))
    const order = gcode.split("\n")
    expect(order.findIndex((line) => line.startsWith("G28"))).toBeLessThan(
      order.findIndex((line) => line.startsWith("M109")),
    )
  })

  it("adds homing when the script does not home", () => {
    expect(resolveStartGcode(withSettings({ startGcode: "G1 Z5" }))).toContain("G28 ; Home all axes")
    expect(resolveStartGcode(withSettings({ startGcode: "G1 Z5", noHoming: true }))).not.toContain(
      "G28",
    )
  })

  it("treats a Z-only home as not homing all axes", () => {
    expect(resolveStartGcode(withSettings({ startGcode: "G28 Z" }))).toContain("G28 ; Home all axes")
  })

  it("leaves heating out when the user opts out", () => {
    const gcode = resolveStartGcode(withSettings({ startGcode: "G28", noHeating: true }))
    expect(gcode).not.toContain("M109")
    expect(gcode).not.toContain("M190")
  })
})
