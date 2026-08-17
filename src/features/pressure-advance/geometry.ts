import type { Settings } from "./model"

/* -------------------------------------------------------------------------- *
 * Rounding
 *
 * G-code is text, and text made from raw binary floats is full of things like
 * `X104.30000000000001`. Every coordinate, extrusion and advance value is
 * rounded through here on the way out.
 * -------------------------------------------------------------------------- */

/** Decimal places used for each kind of emitted number. */
export const PRECISION = { xy: 4, z: 3, extrusion: 5, advance: 4 } as const

/**
 * Round half away from zero at a fixed number of decimals, via exponent
 * shifting rather than `value * 10 ** d`, so `roundTo(1.005, 2)` is `1.01`
 * instead of `1`. The multiply-and-divide version loses to binary
 * representation on exactly the values people type into calibration forms.
 */
export const roundTo = (value: number, decimals: number): number => {
  if (!Number.isFinite(value)) return value
  if (value < 0) return -roundTo(-value, decimals)
  const [mantissa, exponent = "0"] = value.toExponential().split("e")
  const shifted = Math.round(Number(`${mantissa}e${Number(exponent) + decimals}`))
  return Number(`${shifted}e${-decimals}`)
}

export const toRadians = (degrees: number): number => (degrees * Math.PI) / 180

/* -------------------------------------------------------------------------- *
 * Glyph metrics
 *
 * Numbers on the tab are drawn as seven-segment style strokes reading bottom
 * to top, so a digit's *height* is the tab's horizontal budget and its advance
 * accumulates along Y.
 * -------------------------------------------------------------------------- */

export const GLYPH = {
  segment: 2,
  dot: 0.75,
  spacing: 3,
  /** `1` and `.` are narrow strokes and advance by less than a full digit. */
  narrowSpacing: 1,
  paddingX: 1,
  paddingY: 1,
} as const

const isNarrow = (char: string): boolean => char === "1" || char === "."

/** Vertical extent of a rendered number, in mm. */
export const glyphHeight = (label: string): number =>
  [...label].reduce((sum, char) => sum + (isNarrow(char) ? GLYPH.narrowSpacing : GLYPH.spacing), 0)

/** Strip the leading zero from values like `0.045`, leaving `.045`. */
export const stripLeadingZero = (label: string): string => label.replace(/^0+\./, ".")

/**
 * The advance value printed under pattern `index`, formatted the way it is
 * both stamped on the tab and written into the G-code comment header.
 */
export const paLabel = (value: number, noLeadingZero: boolean): string => {
  const label = String(roundTo(value, PRECISION.advance))
  return noLeadingZero ? stripLeadingZero(label) : label
}

/* -------------------------------------------------------------------------- *
 * Derived dimensions
 * -------------------------------------------------------------------------- */

export interface Geometry {
  /** How many test patterns the sweep produces, including both endpoints. */
  readonly patternCount: number
  /** Advance value for each pattern, in print order. */
  readonly paValues: ReadonlyArray<number>

  readonly lineWidth: number
  readonly anchorLineWidth: number
  readonly lineSpacing: number
  readonly anchorLineSpacing: number
  /** Perimeter-to-perimeter step measured along X for the angled walls. */
  readonly lineSpacingAngle: number

  readonly centerX: number
  readonly centerY: number

  readonly objectSizeX: number
  readonly objectSizeY: number
  /** Height of the pattern area alone, excluding the numbering tab. */
  readonly frameSizeY: number
  /** Extra X offset that keeps the leftmost glyph on the bed. */
  readonly patternShift: number
  readonly patternStartX: number
  readonly patternStartY: number
  readonly printSizeX: number
  readonly printSizeY: number

  /** Axis-aligned footprint after `printDirection` rotation. */
  readonly fitWidth: number
  readonly fitHeight: number

  readonly glyphStartX: number
  readonly glyphTabMaxX: number
  /** Tallest number on the tab, which sets the tab's height. */
  readonly numberingHeight: number
}

/**
 * Slic3r-family flow model, matching PrusaSlicer / SuperSlicer / OrcaSlicer:
 * an extrusion is a rectangle with semicircular caps, so its centre-to-centre
 * spacing is narrower than its width by the area the caps give up.
 */
const spacingFor = (width: number, height: number): number =>
  width - height * (1 - Math.PI / 4)

/** Cross-sectional area of one extrusion, in mm². */
export const extrusionArea = (width: number, height: number): number =>
  (width - height) * height + Math.PI * (height / 2) ** 2

export const geometry = (s: Settings): Geometry => {
  const patternCount = Math.max(1, Math.round((s.paEnd - s.paStart) / s.paStep + 1))
  const paValues = Array.from({ length: patternCount }, (_, i) =>
    roundTo(s.paStart + i * s.paStep, PRECISION.advance),
  )

  const lineWidth = (s.nozzleDiameter * s.lineRatio) / 100
  const anchorLineWidth = (s.nozzleDiameter * s.anchorLineRatio) / 100
  const lineSpacing = spacingFor(lineWidth, s.layerHeight)
  const anchorLineSpacing = spacingFor(anchorLineWidth, s.firstLayerHeight)
  const halfAngle = toRadians(s.cornerAngle) / 2
  const lineSpacingAngle = lineSpacing / Math.sin(halfAngle)

  // Round beds are always centre-origin; rectangular ones are corner-origin
  // unless the firmware has been configured otherwise.
  const originCenter = s.bedShape === "round" ? true : s.originCenter
  const bedX = s.bedX
  const bedY = s.bedShape === "round" ? s.bedX : s.bedY
  const centerX = originCenter ? 0 : bedX / 2
  const centerY = originCenter ? 0 : bedY / 2

  const numberingHeight = s.numberTab
    ? paValues.reduce((max, value, index) => {
        if (index % 2 !== 0) return max
        return Math.max(max, glyphHeight(paLabel(value, s.noLeadingZero)))
      }, 0)
    : 0

  const patternPitch = s.patternSpacing + lineWidth
  const wallSpan = (s.wallCount - 1) * lineSpacingAngle

  let objectSizeX = roundTo(
    patternCount * wallSpan +
      (patternCount - 1) * patternPitch +
      Math.cos(halfAngle) * s.sideLength,
    PRECISION.xy,
  )
  // The frame grows rightwards so the last pattern does not run into it.
  if (s.anchorOption === "frame") objectSizeX += anchorLineSpacing * s.anchorPerimeters

  const frameSizeY = 2 * Math.sin(halfAngle) * s.sideLength
  const objectSizeY = s.numberTab
    ? roundTo(frameSizeY, PRECISION.xy) + numberingHeight + GLYPH.paddingY * 2 + anchorLineWidth
    : roundTo(frameSizeY, PRECISION.xy)

  const leftEdge = centerX - objectSizeX / 2
  const glyphStartX = leftEdge + wallSpan / 2 - GLYPH.segment
  const rawShift = leftEdge - glyphStartX + GLYPH.paddingX
  const patternShift = s.numberTab && rawShift > 0 ? rawShift + anchorLineWidth / 2 : 0

  const glyphEndX =
    leftEdge + (patternCount - 1) * (patternPitch + wallSpan) + GLYPH.segment * 2
  const glyphTabMaxX = glyphEndX + GLYPH.paddingX + anchorLineWidth / 2

  const printSizeX = objectSizeX + patternShift
  const printSizeY = objectSizeY

  const dir = toRadians(s.printDirection)
  const fitWidth = Math.abs(printSizeX * Math.cos(dir)) + Math.abs(printSizeY * Math.sin(dir))
  const fitHeight = Math.abs(printSizeX * Math.sin(dir)) + Math.abs(printSizeY * Math.cos(dir))

  return {
    patternCount,
    paValues,
    lineWidth,
    anchorLineWidth,
    lineSpacing,
    anchorLineSpacing,
    lineSpacingAngle,
    centerX,
    centerY,
    objectSizeX,
    objectSizeY,
    frameSizeY,
    patternShift,
    patternStartX: centerX - printSizeX / 2,
    patternStartY: centerY - objectSizeY / 2,
    printSizeX,
    printSizeY,
    fitWidth,
    fitHeight,
    glyphStartX,
    glyphTabMaxX,
    numberingHeight,
  }
}

/** Rotate a point clockwise about the print centre. */
export const rotate = (
  x: number,
  y: number,
  centerX: number,
  centerY: number,
  degrees: number,
): readonly [number, number] => {
  if (degrees === 0) return [x, y]
  const a = toRadians(degrees)
  const cos = Math.cos(a)
  const sin = Math.sin(a)
  const dx = x - centerX
  const dy = y - centerY
  return [cos * dx + sin * dy + centerX, cos * dy - sin * dx + centerY]
}
