import { Atom } from "@effect-atom/atom-react"
import { Schema } from "effect"
import { persistedAtom } from "~/lib/persisted-atom"
import { analyze, type Analysis } from "./analyze"
import {
  DEFAULT_INPUT,
  DEFAULT_INSTRUMENT_ID,
  INSTRUMENT_IDS,
  INSTRUMENT_PRESETS,
  SIDE_IDS,
  type MeasurementInput,
  type SideId,
} from "./model"
import { toMm, type LengthUnit } from "./units"

/**
 * A single row in a wall's reading list. `null` is a row the user has opened
 * but not filled in yet — distinct from "no row", so focus and row order stay
 * stable while typing.
 */
export type ReadingRow = number | null

export type ReadingsBySide = Readonly<Record<SideId, ReadonlyArray<ReadingRow>>>

const ReadingsSchema = Schema.Record({
  key: Schema.Literal(...SIDE_IDS),
  value: Schema.Array(Schema.NullOr(Schema.Number)),
})

const EMPTY_READINGS: ReadingsBySide = {
  front: [null],
  right: [null],
  back: [null],
  left: [null],
}

/* -------------------------------------------------------------------------- *
 * Inputs
 * -------------------------------------------------------------------------- */

export const currentMultiplierAtom = persistedAtom(
  "em/current-multiplier",
  Schema.Number,
  DEFAULT_INPUT.currentMultiplier,
)

export const targetWidthAtom = persistedAtom(
  "em/target-width",
  Schema.Number,
  DEFAULT_INPUT.targetWidth,
)

/**
 * Which physical instrument the readings came from — combines a precision
 * class (micrometer/caliper) with a unit (mm/in) into one choice, since
 * that's how the instrument actually exists in the world: nobody owns a
 * unit-agnostic micrometer. Everything derived from it below stays in sync.
 */
export const instrumentIdAtom = persistedAtom(
  "em/instrument",
  Schema.Literal(...INSTRUMENT_IDS),
  DEFAULT_INSTRUMENT_ID,
)

export const readingsAtom = persistedAtom("em/readings", ReadingsSchema, EMPTY_READINGS)

/* -------------------------------------------------------------------------- *
 * Derived
 * -------------------------------------------------------------------------- */

export const activeInstrumentAtom = Atom.readable<(typeof INSTRUMENT_PRESETS)[number]>((get) => {
  const id = get(instrumentIdAtom)
  return INSTRUMENT_PRESETS.find((preset) => preset.id === id) ?? INSTRUMENT_PRESETS[0]
})

/** The unit readings are entered and displayed in — follows the instrument. */
export const measurementUnitAtom = Atom.readable<LengthUnit>(
  (get) => get(activeInstrumentAtom).unit,
)

/** The active instrument's resolution, pre-converted to canonical mm. */
export const resolutionMmAtom = Atom.readable<number>(
  (get) => get(activeInstrumentAtom).resolutionMm,
)

/**
 * The validated shape handed to the analyser: empty rows dropped, readings
 * outside physical plausibility ignored rather than allowed to poison an
 * average while someone is mid-keystroke. Always in canonical mm — the
 * analyser never sees the unit toggle.
 */
export const measurementInputAtom = Atom.readable<MeasurementInput>((get) => {
  const rows = get(readingsAtom)
  const sides = {} as Record<SideId, ReadonlyArray<number>>
  for (const id of SIDE_IDS) {
    sides[id] = (rows[id] ?? []).filter(
      (r): r is number => r !== null && Number.isFinite(r) && r > 0 && r <= 10,
    )
  }
  return {
    currentMultiplier: get(currentMultiplierAtom),
    targetWidth: get(targetWidthAtom),
    resolution: get(resolutionMmAtom),
    sides,
  }
})

export const analysisAtom = Atom.readable<Analysis>((get) => analyze(get(measurementInputAtom)))

/** True once anything at all has been typed — drives the empty state. */
export const hasReadingsAtom = Atom.readable<boolean>((get) =>
  SIDE_IDS.some((id) => (get(readingsAtom)[id] ?? []).some((r) => r !== null)),
)

/* -------------------------------------------------------------------------- *
 * Writes
 *
 * Exposed as intent-shaped actions rather than raw setters so that row
 * bookkeeping (never leaving a wall with zero rows, appending a fresh row
 * after a paste) lives in one place instead of in every component.
 * -------------------------------------------------------------------------- */

const withSide = (
  rows: ReadingsBySide,
  side: SideId,
  next: ReadonlyArray<ReadingRow>,
): ReadingsBySide => ({ ...rows, [side]: next.length === 0 ? [null] : next })

export const setReadingAtom = Atom.writable<ReadingsBySide, {
  readonly side: SideId
  readonly index: number
  readonly value: ReadingRow
}>(
  (get) => get(readingsAtom),
  (ctx, { side, index, value }) => {
    const rows = ctx.get(readingsAtom)
    const next = [...(rows[side] ?? [])]
    if (index < 0 || index >= next.length) return
    next[index] = value
    ctx.set(readingsAtom, withSide(rows, side, next))
  },
)

export const addReadingAtom = Atom.writable<ReadingsBySide, SideId>(
  (get) => get(readingsAtom),
  (ctx, side) => {
    const rows = ctx.get(readingsAtom)
    ctx.set(readingsAtom, withSide(rows, side, [...(rows[side] ?? []), null]))
  },
)

export const removeReadingAtom = Atom.writable<ReadingsBySide, {
  readonly side: SideId
  readonly index: number
}>(
  (get) => get(readingsAtom),
  (ctx, { side, index }) => {
    const rows = ctx.get(readingsAtom)
    const next = (rows[side] ?? []).filter((_, i) => i !== index)
    ctx.set(readingsAtom, withSide(rows, side, next))
  },
)

/**
 * Accepts whatever a user pastes out of a spreadsheet or a notes app:
 * comma, tab, space, semicolon or newline separated, with or without a
 * trailing unit suffix (`mm`, `in`, or a bare `"`). Values are interpreted
 * in `unit` and converted to canonical mm before the plausibility filter —
 * the 0–10 mm bound applies regardless of what the user typed in. Anything
 * unparseable is dropped silently: the values that did land are visible in
 * the list, which is better feedback than an error.
 */
export const parseReadings = (text: string, unit: LengthUnit = "mm"): Array<number> =>
  text
    .split(/[\s,;]+/)
    .map((t) => Number.parseFloat(t.replace(/mm$|in$|"$/i, "")))
    .filter((n) => Number.isFinite(n) && n > 0)
    .map((n) => toMm(n, unit))
    .filter((n) => n <= 10)

export const pasteReadingsAtom = Atom.writable<ReadingsBySide, {
  readonly side: SideId
  readonly text: string
}>(
  (get) => get(readingsAtom),
  (ctx, { side, text }) => {
    const parsed = parseReadings(text, ctx.get(measurementUnitAtom))
    if (parsed.length === 0) return
    const rows = ctx.get(readingsAtom)
    const existing = (rows[side] ?? []).filter((r): r is number => r !== null)
    ctx.set(readingsAtom, withSide(rows, side, [...existing, ...parsed, null]))
  },
)

export const clearAllAtom = Atom.writable<ReadingsBySide, void>(
  (get) => get(readingsAtom),
  (ctx) => {
    ctx.set(readingsAtom, EMPTY_READINGS)
  },
)

/** Sample data, so the tool is explorable without a printed cube to hand. */
export const loadSampleAtom = Atom.writable<ReadingsBySide, void>(
  (get) => get(readingsAtom),
  (ctx) => {
    ctx.set(currentMultiplierAtom, 1)
    ctx.set(targetWidthAtom, 0.42)
    ctx.set(instrumentIdAtom, DEFAULT_INSTRUMENT_ID)
    ctx.set(readingsAtom, {
      front: [0.438, 0.441, 0.437, 0.44],
      right: [0.444, 0.446, 0.443],
      back: [0.439, 0.436, 0.44, 0.438],
      left: [0.445, 0.447, 0.444],
    })
  },
)
