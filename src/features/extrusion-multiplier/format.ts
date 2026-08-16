/**
 * Presentation-only number formatting for the extrusion-multiplier tool.
 *
 * The analyser deals in exact floats; nothing here should ever reach the DOM
 * un-rounded (`0.42000000000000004` is not a result, it's a bug report).
 */

export const fmtMm = (x: number, digits = 4): string => `${x.toFixed(digits)} mm`

export const fmtSignedMm = (x: number, digits = 4): string =>
  `${x >= 0 ? "+" : "\u2212"}${Math.abs(x).toFixed(digits)} mm`

export const fmtMultiplier = (x: number, digits = 3): string => x.toFixed(digits)

export const fmtPercent = (x: number, digits = 1): string => `${(x * 100).toFixed(digits)}%`

export const fmtSignedPercent = (x: number, digits = 1): string =>
  `${x >= 0 ? "+" : "\u2212"}${Math.abs(x * 100).toFixed(digits)}%`
