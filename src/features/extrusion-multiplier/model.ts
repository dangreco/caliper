import { Schema } from "effect"
import { toMm } from "./units"

/**
 * The four vertical walls of the calibration cube, named from the printer's
 * point of view with the bed in front of you.
 *
 * The axis tag matters: opposite wall pairs are extruded during motion along
 * a *single* axis, so a systematic difference between the pairs points at the
 * machine (belt tension, squareness, a dragging axis) rather than at flow.
 */
export const SIDES = [
  { id: "front", label: "Front", axis: "x", hint: "Y−, printed moving along X" },
  { id: "right", label: "Right", axis: "y", hint: "X+, printed moving along Y" },
  { id: "back", label: "Back", axis: "x", hint: "Y+, printed moving along X" },
  { id: "left", label: "Left", axis: "y", hint: "X−, printed moving along Y" },
] as const

export type SideId = (typeof SIDES)[number]["id"]
export type SideAxis = (typeof SIDES)[number]["axis"]

export const SIDE_IDS: ReadonlyArray<SideId> = SIDES.map((s) => s.id)

export const sideMeta = (id: SideId): (typeof SIDES)[number] => {
  const found = SIDES.find((s) => s.id === id)
  if (found === undefined) throw new Error(`unknown side: ${id}`)
  return found
}

/* -------------------------------------------------------------------------- *
 * Input schema
 *
 * Bounds are physical sanity rails, not style preferences: a wall reading of
 * 12 mm or a multiplier of 40 is a typo or a unit mix-up, and it is cheaper to
 * reject it here than to render a confident nonsense answer downstream.
 * -------------------------------------------------------------------------- */

export const SideIdSchema = Schema.Literal("front", "right", "back", "left")

/** A single micrometer reading of wall thickness, in millimetres. */
export const Reading = Schema.Number.pipe(
  Schema.finite(),
  Schema.greaterThan(0, {
    message: () => "a wall thickness reading must be greater than 0 mm",
  }),
  Schema.lessThanOrEqualTo(10, {
    message: () => "readings above 10 mm are not a single vase-mode wall — check your units",
  }),
)

export const MeasurementInput = Schema.Struct({
  /** The extrusion multiplier / flow ratio the test cube was printed at. */
  currentMultiplier: Schema.Number.pipe(
    Schema.finite(),
    Schema.between(0.1, 3, {
      message: () => "extrusion multiplier must be between 0.1 and 3",
    }),
  ),
  /** The extrusion width the slicer was told to use for the vase wall, in mm. */
  targetWidth: Schema.Number.pipe(
    Schema.finite(),
    Schema.between(0.05, 5, {
      message: () => "target extrusion width must be between 0.05 mm and 5 mm",
    }),
  ),
  /** Smallest division the measuring instrument resolves, in mm. */
  resolution: Schema.Number.pipe(
    Schema.finite(),
    Schema.between(0, 0.1, {
      message: () => "instrument resolution must be between 0 mm and 0.1 mm",
    }),
  ),
  sides: Schema.Record({ key: SideIdSchema, value: Schema.Array(Reading) }),
})

export type MeasurementInput = Schema.Schema.Type<typeof MeasurementInput>

export const decodeMeasurementInput = Schema.decodeUnknown(MeasurementInput)

/* -------------------------------------------------------------------------- *
 * Presets
 * -------------------------------------------------------------------------- */

export const NOZZLE_PRESETS = [
  { nozzle: 0.25, width: 0.28 },
  { nozzle: 0.4, width: 0.42 },
  { nozzle: 0.6, width: 0.64 },
  { nozzle: 0.8, width: 0.86 },
] as const

/**
 * Instrument choices, one per (kind, unit) combination. `resolution` is the
 * value shown to the user in their instrument's native unit; `resolutionMm`
 * is the same value pre-converted to the canonical mm the analyser expects —
 * computed once here so nothing downstream has to know a unit toggle exists.
 */
export const INSTRUMENT_PRESETS = [
  { id: "micrometer-mm", label: "Micrometer", unit: "mm", resolution: 0.001, resolutionMm: 0.001 },
  { id: "caliper-mm", label: "Digital caliper", unit: "mm", resolution: 0.01, resolutionMm: 0.01 },
  {
    id: "micrometer-in",
    label: "Micrometer",
    unit: "in",
    resolution: 0.0001,
    resolutionMm: toMm(0.0001, "in"),
  },
  {
    id: "caliper-in",
    label: "Digital caliper",
    unit: "in",
    resolution: 0.001,
    resolutionMm: toMm(0.001, "in"),
  },
] as const

export type InstrumentId = (typeof INSTRUMENT_PRESETS)[number]["id"]
export const INSTRUMENT_IDS: ReadonlyArray<InstrumentId> = INSTRUMENT_PRESETS.map((p) => p.id)
export const DEFAULT_INSTRUMENT_ID: InstrumentId = "micrometer-mm"

export const DEFAULT_INPUT = {
  currentMultiplier: 1,
  targetWidth: 0.42,
  resolution: 0.001,
} as const

/** Cube the tool is written around. Referenced in copy and in the 3D scene. */
export const CUBE_SIZE_MM = 40
