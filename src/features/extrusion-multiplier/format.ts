import { DISPLAY_DECIMALS, UNIT_LABEL, fromMm, type LengthUnit } from "./units"

/**
 * Presentation-only number formatting for the extrusion-multiplier tool.
 *
 * The analyser deals in exact floats, always in canonical millimetres —
 * nothing here should ever reach the DOM un-rounded (`0.42000000000000004`
 * is not a result, it's a bug report). The `fmtLength*` helpers additionally
 * convert from that canonical mm into whatever unit the user's instrument
 * reads in, so every call site passes a raw mm value and the current
 * `LengthUnit` rather than converting by hand.
 */

/** A length given in canonical mm, displayed in the instrument's unit. */
export const fmtLength = (mm: number, unit: LengthUnit, digits = DISPLAY_DECIMALS[unit]): string =>
  `${fromMm(mm, unit).toFixed(digits)} ${UNIT_LABEL[unit]}`

export const fmtSignedLength = (
  mm: number,
  unit: LengthUnit,
  digits = DISPLAY_DECIMALS[unit],
): string => {
  const value = fromMm(mm, unit)
  return `${value >= 0 ? "+" : "\u2212"}${Math.abs(value).toFixed(digits)} ${UNIT_LABEL[unit]}`
}

export const fmtMultiplier = (x: number, digits = 3): string => x.toFixed(digits)

export const fmtPercent = (x: number, digits = 1): string => `${(x * 100).toFixed(digits)}%`

export const fmtSignedPercent = (x: number, digits = 1): string =>
  `${x >= 0 ? "+" : "\u2212"}${Math.abs(x * 100).toFixed(digits)}%`
