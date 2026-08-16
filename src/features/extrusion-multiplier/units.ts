/**
 * Length-unit conversion for the extrusion-multiplier tool.
 *
 * Every length value is stored and analysed canonically in millimetres —
 * `readingsAtom`, `analyze.ts`, and `stats.ts` never know a unit toggle
 * exists. Conversion happens only at the two edges: instrument presets
 * (resolution) and the reading input/display components. This keeps the
 * tested numeric core untouched and the unit logic in one small module.
 */

export type LengthUnit = "mm" | "in"

/** Exact by definition (1959 international inch). */
export const MM_PER_INCH = 25.4

export const UNIT_LABEL: Record<LengthUnit, string> = {
  mm: "mm",
  in: "in",
}

export const toMm = (value: number, unit: LengthUnit): number =>
  unit === "in" ? value * MM_PER_INCH : value

export const fromMm = (valueMm: number, unit: LengthUnit): number =>
  unit === "in" ? valueMm / MM_PER_INCH : valueMm

/**
 * Decimal places worth showing a reading to, given the unit's typical
 * magnitude for a sub-millimetre wall — an inch reading is ~1/25th the size
 * of its millimetre counterpart, so it needs an extra digit to carry the
 * same physical resolution.
 */
export const DISPLAY_DECIMALS: Record<LengthUnit, number> = {
  mm: 4,
  in: 5,
}
