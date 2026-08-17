import { Atom } from "@effect-atom/atom-react"
import { persistedAtom } from "~/lib/persisted-atom"
import { generate, type Generated } from "./gcode"
import { geometry, PRECISION, roundTo, type Geometry } from "./geometry"
import { DEFAULTS, SettingsSchema, firmware, type Settings, type StoredSettings } from "./model"
import { validate, type Issue } from "./validate"

/**
 * Only the settings that differ from the defaults are stored, so a new option
 * added later inherits its default rather than invalidating what is saved.
 */
const storedAtom = persistedAtom<StoredSettings, StoredSettings>(
  "pa/settings",
  SettingsSchema,
  {},
)

/**
 * Stored values are merged over the defaults. `undefined` entries are dropped
 * rather than spread, so a key present-but-empty in storage cannot punch a
 * hole in a required setting.
 */
const merge = (stored: StoredSettings): Settings => {
  const result: Record<string, unknown> = { ...DEFAULTS }
  for (const [key, value] of Object.entries(stored)) {
    if (value !== undefined) result[key] = value
  }
  return result as unknown as Settings
}

export const settingsAtom = Atom.writable<Settings, Partial<Settings>>(
  (get) => merge(get(storedAtom)),
  (ctx, patch) => {
    ctx.set(storedAtom, { ...ctx.get(storedAtom), ...patch })
  },
)

export const resetAtom = Atom.writable<Settings, void>(
  (get) => get(settingsAtom),
  (ctx) => {
    ctx.set(storedAtom, {})
  },
)

/**
 * Switching firmware also swaps the sweep and the start/end scripts, because a
 * Klipper range of 0-0.08 is meaningless as a Marlin 1.1.8 K factor. Anything
 * the user typed by hand into the scripts is kept.
 */
export const setFirmwareAtom = Atom.writable<Settings, Settings["firmware"]>(
  (get) => get(settingsAtom),
  (ctx, id) => {
    const current = ctx.get(settingsAtom)
    if (current.firmware === id) return
    const previous = firmware(current.firmware)
    const next = firmware(id)
    const wasDirectDrive = current.paEnd === previous.directDrive.end
    const sweep = wasDirectDrive ? next.directDrive : next.bowden
    ctx.set(settingsAtom, {
      firmware: id,
      ...(current.startGcode.trim() === "" || current.startGcode === previous.startGcode
        ? { startGcode: "" }
        : {}),
      ...(current.endGcode.trim() === "" || current.endGcode === previous.endGcode
        ? { endGcode: "" }
        : {}),
      paStart: sweep.start,
      paEnd: sweep.end,
      paStep: sweep.step,
    })
  },
)

export const applySweepAtom = Atom.writable<Settings, "directDrive" | "bowden">(
  (get) => get(settingsAtom),
  (ctx, kind) => {
    const current = ctx.get(settingsAtom)
    const sweep = firmware(current.firmware)[kind]
    ctx.set(settingsAtom, { paStart: sweep.start, paEnd: sweep.end, paStep: sweep.step })
  },
)

/**
 * Narrow the sweep around a value that already looks good, keeping the same
 * number of patterns. This is the second half of the calibration: a coarse
 * pass finds the neighbourhood, a fine pass finds the value.
 */
export const refineAroundAtom = Atom.writable<Settings, number>(
  (get) => get(settingsAtom),
  (ctx, value) => {
    const s = ctx.get(settingsAtom)
    const span = (s.paEnd - s.paStart) / 5
    const step = roundTo(span / 10, PRECISION.advance)
    if (step <= 0) return
    const start = Math.max(0, roundTo(Math.round((value - span / 2) / step) * step, PRECISION.advance))
    ctx.set(settingsAtom, {
      paStart: start,
      paEnd: roundTo(start + step * 10, PRECISION.advance),
      paStep: step,
    })
  },
)

export const geometryAtom = Atom.readable<Geometry>((get) => geometry(get(settingsAtom)))

export const issuesAtom = Atom.readable<ReadonlyArray<Issue>>((get) =>
  validate(get(settingsAtom), get(geometryAtom)),
)

export const hasErrorsAtom = Atom.readable<boolean>((get) =>
  get(issuesAtom).some((issue) => issue.level === "error"),
)

/**
 * The generated file. Guarded on validation because an invalid configuration
 * can produce a pattern with hundreds of thousands of segments (or none at
 * all), and there is no point rendering a preview of something unprintable.
 */
export const generatedAtom = Atom.readable<Generated | null>((get) =>
  get(hasErrorsAtom) ? null : generate(get(settingsAtom)),
)
