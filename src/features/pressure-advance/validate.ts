import { PRECISION, geometry, roundTo, type Geometry } from "./geometry"
import { firmware, type Settings } from "./model"

export type IssueLevel = "error" | "warn"

export interface Issue {
  readonly id: string
  readonly level: IssueLevel
  /** Which setting to point the user at, when there is a single obvious one. */
  readonly field?: keyof Settings
  readonly message: string
}

/** Clearance kept between the pattern's footprint and the edge of the bed. */
const BED_MARGIN = 5

/** Klipper rejects a smooth time above this. */
const MAX_SMOOTH_TIME = 0.2

/** Cap on how many patterns a suggested step may produce. */
const MAX_SUGGESTED_STEPS = 400

/**
 * The step closest to `wanted` that divides `span` into a whole number of
 * patterns *and* survives being written out at four decimal places.
 *
 * Suggesting `span / round(span / wanted)` is the obvious move and is wrong:
 * rounding it for display usually breaks the very divisibility it promised.
 * Returns `null` when no clean step exists, so the caller can suggest moving
 * the end value instead.
 */
const nearestCleanStep = (span: number, wanted: number): number | null => {
  let best: number | null = null
  for (let n = 1; n <= MAX_SUGGESTED_STEPS; n++) {
    const candidate = roundTo(span / n, PRECISION.advance)
    if (candidate <= 0) break
    if (roundTo(candidate * n, PRECISION.advance + 2) !== roundTo(span, PRECISION.advance + 2)) {
      continue
    }
    if (best === null || Math.abs(candidate - wanted) < Math.abs(best - wanted)) best = candidate
  }
  return best
}

/**
 * Everything wrong with a configuration, worst first.
 *
 * Errors mean the generated file would not print correctly and downloading is
 * blocked; warnings mean it will print but probably will not tell you much.
 * The distinction matters. A tool that refuses to generate over a stylistic
 * quibble just teaches people to ignore it.
 */
export const validate = (s: Settings, g: Geometry = geometry(s)): ReadonlyArray<Issue> => {
  const issues: Array<Issue> = []
  const fw = firmware(s.firmware)
  const numbers: ReadonlyArray<readonly [keyof Settings, number]> = [
    ["bedX", s.bedX],
    ["bedY", s.bedY],
    ["nozzleDiameter", s.nozzleDiameter],
    ["filamentDiameter", s.filamentDiameter],
    ["extrusionMultiplier", s.extrusionMultiplier],
    ["travelSpeed", s.travelSpeed],
    ["firstLayerHeight", s.firstLayerHeight],
    ["layerHeight", s.layerHeight],
    ["printSpeed", s.printSpeed],
    ["firstLayerSpeed", s.firstLayerSpeed],
    ["sideLength", s.sideLength],
    ["patternSpacing", s.patternSpacing],
    ["paStart", s.paStart],
    ["paEnd", s.paEnd],
    ["paStep", s.paStep],
  ]

  for (const [field, value] of numbers) {
    if (!Number.isFinite(value) || value <= 0) {
      // Only paStart may legitimately be zero.
      if (field === "paStart" && value === 0) continue
      issues.push({
        id: `not-positive:${field}`,
        level: "error",
        field,
        message: `${field} must be a number greater than zero.`,
      })
    }
  }

  if (s.filename.trim() === "") {
    issues.push({
      id: "filename",
      level: "error",
      field: "filename",
      message: "Give the file a name before downloading it.",
    })
  }

  /* ---- Sweep ----------------------------------------------------------- */

  if (s.paEnd <= s.paStart) {
    issues.push({
      id: "range-inverted",
      level: "error",
      field: "paEnd",
      message: `The end ${fw.valueName.toLowerCase()} must be greater than the start value.`,
    })
  } else if (s.paStep > 0) {
    const span = s.paEnd - s.paStart
    const steps = span / s.paStep
    if (Math.abs(steps - Math.round(steps)) > 1e-6) {
      const suggestion = nearestCleanStep(span, s.paStep)
      const fix =
        suggestion === null
          ? `Set the end value to ${roundTo(s.paStart + s.paStep * Math.round(steps), PRECISION.advance)}.`
          : `Try ${suggestion}.`
      issues.push({
        id: "range-indivisible",
        level: "error",
        field: "paStep",
        message: `A step of ${s.paStep} does not divide the range ${s.paStart}-${s.paEnd} evenly. ${fix}`,
      })
    }
  }

  if (s.firmware === "klipper" && s.paSmooth && s.paEnd > MAX_SMOOTH_TIME) {
    issues.push({
      id: "smooth-time-range",
      level: "error",
      field: "paEnd",
      message: `Klipper caps smooth time at ${MAX_SMOOTH_TIME} s.`,
    })
  }

  if (g.patternCount < 3) {
    issues.push({
      id: "too-few-patterns",
      level: "warn",
      field: "paStep",
      message: `${g.patternCount} pattern${g.patternCount === 1 ? "" : "s"} is not enough to see a trend. Aim for 10 or more.`,
    })
  } else if (g.patternCount > 40) {
    issues.push({
      id: "too-many-patterns",
      level: "warn",
      field: "paStep",
      message: `${g.patternCount} patterns is a long print and a wide part. Sweep coarsely first, then narrow the range.`,
    })
  }

  /* ---- Bed fit --------------------------------------------------------- */

  const width = roundTo(g.fitWidth, 1)
  const height = roundTo(g.fitHeight, 1)
  const footprint = `${width} x ${height} mm`

  if (s.bedShape === "round") {
    const usable = s.bedX - BED_MARGIN
    if (Math.hypot(g.fitWidth, g.fitHeight) > usable) {
      issues.push({
        id: "bed-fit-round",
        level: "error",
        field: "bedX",
        message: `The pattern (${footprint}) does not fit inside a ${s.bedX} mm bed. Reduce the range, the step count, or the side length.`,
      })
    }
  } else {
    if (g.fitWidth > s.bedX - BED_MARGIN) {
      issues.push({
        id: "bed-fit-x",
        level: "error",
        field: "bedX",
        message: `The pattern is ${width} mm wide, which will not fit a ${s.bedX} mm bed. Reduce the number of patterns or the side length.`,
      })
    }
    if (g.fitHeight > s.bedY - BED_MARGIN) {
      issues.push({
        id: "bed-fit-y",
        level: "error",
        field: "bedY",
        message: `The pattern is ${height} mm deep, which will not fit a ${s.bedY} mm bed. Reduce the side length or the corner angle.`,
      })
    }
  }

  /* ---- Pattern --------------------------------------------------------- */

  if (s.patternSpacing < 1) {
    issues.push({
      id: "pattern-spacing",
      level: "error",
      field: "patternSpacing",
      message: "Patterns need at least 1 mm between them, or they fuse together.",
    })
  }

  if (s.cornerAngle <= 0 || s.cornerAngle >= 180) {
    issues.push({
      id: "corner-angle",
      level: "error",
      field: "cornerAngle",
      message: "The corner angle must be between 0 and 180 degrees.",
    })
  }

  if (s.wallCount < 1 || !Number.isInteger(s.wallCount)) {
    issues.push({
      id: "wall-count",
      level: "error",
      field: "wallCount",
      message: "Each pattern needs at least one wall.",
    })
  }

  if (s.layerCount < 2 || !Number.isInteger(s.layerCount)) {
    issues.push({
      id: "layer-count",
      level: "error",
      field: "layerCount",
      message: "Print at least two layers. A single layer is too fragile to read.",
    })
  }

  if (s.anchorOption === "layer" && s.layerCount < 3) {
    issues.push({
      id: "anchor-layer-layers",
      level: "warn",
      field: "layerCount",
      message:
        "An anchor layer consumes the first layer, so only one pattern layer is left. Add a layer or switch to the anchor frame.",
    })
  }

  /* ---- Flow and motion ------------------------------------------------- */

  if (g.lineWidth < s.nozzleDiameter) {
    issues.push({
      id: "line-width-narrow",
      level: "warn",
      field: "lineRatio",
      message: `A ${roundTo(g.lineWidth, 3)} mm line is narrower than the ${s.nozzleDiameter} mm nozzle. Most slicers cannot print that; use 100% or more.`,
    })
  }

  if (s.layerHeight > s.nozzleDiameter * 0.75) {
    issues.push({
      id: "layer-height-tall",
      level: "warn",
      field: "layerHeight",
      message: `A ${s.layerHeight} mm layer is over 75% of the ${s.nozzleDiameter} mm nozzle, which bonds poorly and will muddy the result.`,
    })
  }

  if (s.firstLayerHeight > s.nozzleDiameter) {
    issues.push({
      id: "first-layer-tall",
      level: "warn",
      field: "firstLayerHeight",
      message: "The first layer is taller than the nozzle, which usually will not stick.",
    })
  }

  if (s.printSpeed < 60) {
    issues.push({
      id: "print-speed-slow",
      level: "warn",
      field: "printSpeed",
      message: `${s.printSpeed} mm/s is slow enough that every pattern will look similar. Use your external perimeter speed, ideally above 60 mm/s.`,
    })
  }

  if (!s.accelerationEnabled) {
    issues.push({
      id: "acceleration-unset",
      level: "warn",
      field: "acceleration",
      message:
        "Without a set acceleration the printer uses its maximum, which is rarely what your slicer uses for perimeters. Results will not transfer cleanly to real prints.",
    })
  }

  if (s.extrusionMultiplier < 0.8 || s.extrusionMultiplier > 1.2) {
    issues.push({
      id: "extrusion-multiplier",
      level: "warn",
      field: "extrusionMultiplier",
      message: `An extrusion multiplier of ${s.extrusionMultiplier} is far from 1. Check it is the flow ratio, not a percentage.`,
    })
  }

  /* ---- Start G-code ---------------------------------------------------- */

  const start = s.startGcode
  if (/\{[^}]*\}/.test(start) || /\[(?!BED_TEMP|HOTEND_TEMP|EXTRUDER_NAME|TOOL_INDEX)[^\]]*\]/.test(start)) {
    issues.push({
      id: "start-gcode-placeholders",
      level: "warn",
      field: "startGcode",
      message:
        "Your start G-code still contains slicer placeholders that this tool does not recognise. Replace them with real values, or they will be sent to the printer verbatim.",
    })
  }

  return [...issues].sort((a, bIssue) =>
    a.level === bIssue.level ? 0 : a.level === "error" ? -1 : 1,
  )
}
