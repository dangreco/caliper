import { Schema } from "effect"

/* -------------------------------------------------------------------------- *
 * Firmware
 *
 * The only thing that genuinely differs between firmwares is the command used
 * to change the advance factor mid-print, what that factor is called, and what
 * a sane range for it looks like. Everything else in the generator is plain
 * G0/G1, so firmware lives here as data rather than as branches downstream.
 * -------------------------------------------------------------------------- */

export type FirmwareId = "klipper" | "marlin" | "marlin_legacy" | "rrf3"

export interface Firmware {
  readonly id: FirmwareId
  readonly label: string
  /** "Pressure advance" or "Linear advance": used in every user-facing string. */
  readonly term: string
  /** Short form for tight spaces and G-code comments. */
  readonly abbr: string
  /** What the number itself is called in that firmware's docs. */
  readonly valueName: string
  /** How a second toolhead is selected: Klipper names extruders, the rest index them. */
  readonly toolSelector: "name" | "index"
  /** Klipper alone can step smooth time instead of the advance value. */
  readonly supportsSmoothTime: boolean
  /** Default sweep for a direct-drive extruder on this firmware. */
  readonly directDrive: Sweep
  /** Default sweep for a bowden setup on this firmware. */
  readonly bowden: Sweep
  readonly startGcode: string
  readonly endGcode: string
}

export interface Sweep {
  readonly start: number
  readonly end: number
  readonly step: number
}

/**
 * Marlin 1.1.8 and older used a different definition of K, roughly two orders
 * of magnitude larger than the 1.1.9+ / 2.x one, hence the separate sweeps.
 */
export const FIRMWARES: ReadonlyArray<Firmware> = [
  {
    id: "klipper",
    label: "Klipper",
    term: "Pressure advance",
    abbr: "PA",
    valueName: "PA value",
    toolSelector: "name",
    supportsSmoothTime: true,
    directDrive: { start: 0, end: 0.08, step: 0.005 },
    bowden: { start: 0, end: 1, step: 0.05 },
    startGcode: "PRINT_START ; Start macro\n; START_PRINT ; Alternate start macro name",
    endGcode: "PRINT_END ; End macro. Change name to match yours",
  },
  {
    id: "marlin",
    label: "Marlin 1.1.9+ / 2.x",
    term: "Linear advance",
    abbr: "LA",
    valueName: "K factor",
    toolSelector: "index",
    supportsSmoothTime: false,
    directDrive: { start: 0, end: 0.08, step: 0.005 },
    bowden: { start: 0, end: 1, step: 0.05 },
    startGcode: [
      "G28                 ; Home all axes",
      "G90                 ; Absolute XYZ",
      "G1 Z5 F100          ; Z raise",
      "M190 S[BED_TEMP]    ; Set & wait for bed temp",
      "M109 S[HOTEND_TEMP] ; Set & wait for hotend temp",
      ";G29                ; Auto bed levelling",
    ].join("\n"),
    endGcode: "M501 ; Load settings from EEPROM (restores your previous K factor)",
  },
  {
    id: "marlin_legacy",
    label: "Marlin 1.1.8 and older",
    term: "Linear advance",
    abbr: "LA",
    valueName: "K factor",
    toolSelector: "index",
    supportsSmoothTime: false,
    directDrive: { start: 0, end: 4, step: 0.2 },
    bowden: { start: 0, end: 100, step: 5 },
    startGcode: [
      "G28                 ; Home all axes",
      "G90                 ; Absolute XYZ",
      "G1 Z5 F100          ; Z raise",
      "M190 S[BED_TEMP]    ; Set & wait for bed temp",
      "M109 S[HOTEND_TEMP] ; Set & wait for hotend temp",
      ";G29                ; Auto bed levelling",
    ].join("\n"),
    endGcode: "M501 ; Load settings from EEPROM (restores your previous K factor)",
  },
  {
    id: "rrf3",
    label: "RepRapFirmware 3+",
    term: "Pressure advance",
    abbr: "PA",
    valueName: "PA value",
    toolSelector: "index",
    supportsSmoothTime: false,
    directDrive: { start: 0, end: 0.08, step: 0.005 },
    bowden: { start: 0, end: 1, step: 0.05 },
    startGcode: [
      "G28                 ; Home all axes",
      "G90                 ; Absolute XYZ",
      "G1 Z5 F100          ; Z raise",
      "M190 S[BED_TEMP]    ; Set & wait for bed temp",
      "M109 S[HOTEND_TEMP] ; Set & wait for hotend temp",
      "G32                 ; Run bed.g macro",
      "G28 Z               ; Home Z",
    ].join("\n"),
    endGcode: "M0 ; Stop",
  },
]

export const firmware = (id: FirmwareId): Firmware => {
  const found = FIRMWARES.find((f) => f.id === id)
  if (found === undefined) throw new Error(`unknown firmware: ${id}`)
  return found
}

/* -------------------------------------------------------------------------- *
 * Settings
 * -------------------------------------------------------------------------- */

export type BedShape = "rect" | "round"
export type AnchorOption = "frame" | "layer" | "none"

export const ANCHOR_OPTIONS: ReadonlyArray<{
  readonly id: AnchorOption
  readonly label: string
  readonly detail: string
}> = [
  {
    id: "frame",
    label: "Anchor frame",
    detail:
      "A hollow rectangle around the patterns. Holds the test down without hiding the first layer, and is the option to use unless you have a reason not to.",
  },
  {
    id: "layer",
    label: "Anchor layer",
    detail:
      "A solid infilled first layer under the whole test. Sticks best on difficult surfaces, but the first pattern layer is printed on plastic rather than the bed.",
  },
  {
    id: "none",
    label: "No anchor",
    detail:
      "Patterns printed straight onto the bed. Uses the least filament; the thin walls can curl or come loose on a marginal first layer.",
  },
]

/** Printing direction, in degrees clockwise. */
export const PRINT_DIRECTIONS: ReadonlyArray<number> = [0, 45, 90, 135, 180, 225, 270, 315]

/* -------------------------------------------------------------------------- *
 * Embedded thumbnails
 *
 * Every printer interface reads the same PrusaSlicer comment block but wants a
 * different size, and all of them want a tiny one for list views. Each preset
 * therefore emits a small image plus the one its target actually displays.
 * -------------------------------------------------------------------------- */

export type ThumbnailSize = "small" | "medium" | "large"

export interface ThumbnailPreset {
  readonly id: ThumbnailSize
  readonly label: string
  readonly detail: string
  readonly sizes: ReadonlyArray<readonly [number, number]>
}

export const THUMBNAIL_PRESETS: ReadonlyArray<ThumbnailPreset> = [
  {
    id: "small",
    label: "Small",
    detail: "16×16 and 220×124. OrcaSlicer's sizes, and the lightest on file size.",
    sizes: [
      [16, 16],
      [220, 124],
    ],
  },
  {
    id: "medium",
    label: "Standard",
    detail: "32×32 and 300×300. What Mainsail and Fluidd show.",
    sizes: [
      [32, 32],
      [300, 300],
    ],
  },
  {
    id: "large",
    label: "Large",
    detail: "32×32 and 400×300. For PrusaLink and larger printer displays.",
    sizes: [
      [32, 32],
      [400, 300],
    ],
  },
]

export const thumbnailSizes = (id: ThumbnailSize): ReadonlyArray<readonly [number, number]> =>
  (THUMBNAIL_PRESETS.find((preset) => preset.id === id) ?? THUMBNAIL_PRESETS[1])?.sizes ?? []

export interface Settings {
  /* Printer */
  readonly firmware: FirmwareId
  readonly bedShape: BedShape
  readonly bedX: number
  readonly bedY: number
  readonly originCenter: boolean
  readonly nozzleDiameter: number
  readonly filamentDiameter: number
  readonly extrusionMultiplier: number
  readonly travelSpeed: number
  readonly extruderName: string
  readonly toolIndex: number

  /* Retraction */
  readonly retractDistance: number
  readonly retractSpeed: number
  readonly unretractSpeed: number
  readonly firmwareRetraction: boolean
  readonly zhopEnabled: boolean
  readonly zhopHeight: number

  /* First layer */
  readonly firstLayerHeight: number
  readonly firstLayerSpeed: number
  readonly firstLayerFanSpeed: number
  readonly anchorOption: AnchorOption
  readonly anchorLineRatio: number
  readonly anchorPerimeters: number

  /* Print */
  readonly lineRatio: number
  readonly layerCount: number
  readonly printSpeed: number
  readonly layerHeight: number
  readonly accelerationEnabled: boolean
  readonly acceleration: number
  readonly fanSpeed: number

  /* Pattern */
  readonly wallCount: number
  readonly cornerAngle: number
  readonly sideLength: number
  readonly patternSpacing: number
  readonly printDirection: number

  /* Stepping */
  readonly paStart: number
  readonly paEnd: number
  readonly paStep: number
  readonly paSmooth: boolean
  readonly numberTab: boolean
  readonly noLeadingZero: boolean
  readonly showOnLcd: boolean

  /* Start / end G-code */
  readonly bedTemp: number
  readonly hotendTemp: number
  readonly noHoming: boolean
  readonly noHeating: boolean
  /** Empty means "use the firmware default", so switching firmware still works. */
  readonly startGcode: string
  readonly endGcode: string

  /* File */
  /** Wrap each pattern in exclude-object / M486 markers. */
  readonly labelObjects: boolean
  /** Embed preview images the printer's web interface can show. */
  readonly thumbnails: boolean
  readonly thumbnailSize: ThumbnailSize
  readonly filename: string
}

export const DEFAULTS: Settings = {
  firmware: "klipper",
  bedShape: "rect",
  bedX: 250,
  bedY: 250,
  originCenter: false,
  nozzleDiameter: 0.4,
  filamentDiameter: 1.75,
  extrusionMultiplier: 0.98,
  travelSpeed: 120,
  extruderName: "",
  toolIndex: 0,

  retractDistance: 0.5,
  retractSpeed: 35,
  unretractSpeed: 35,
  firmwareRetraction: false,
  zhopEnabled: true,
  zhopHeight: 0.1,

  firstLayerHeight: 0.25,
  firstLayerSpeed: 30,
  firstLayerFanSpeed: 0,
  anchorOption: "frame",
  anchorLineRatio: 140,
  anchorPerimeters: 4,

  lineRatio: 112.5,
  layerCount: 4,
  printSpeed: 100,
  layerHeight: 0.2,
  accelerationEnabled: false,
  acceleration: 750,
  fanSpeed: 100,

  wallCount: 3,
  cornerAngle: 90,
  sideLength: 30,
  patternSpacing: 2,
  printDirection: 0,

  paStart: 0,
  paEnd: 0.08,
  paStep: 0.005,
  paSmooth: false,
  numberTab: true,
  noLeadingZero: false,
  showOnLcd: true,

  bedTemp: 60,
  hotendTemp: 200,
  noHoming: false,
  noHeating: false,
  startGcode: "",
  endGcode: "",

  labelObjects: false,
  thumbnails: true,
  thumbnailSize: "medium",
  filename: "pa_pattern",
}

/**
 * Persistence schema. Every field is optional on decode and merged over
 * `DEFAULTS`, so adding a setting never invalidates a saved configuration.
 * The version bump dance in the original tool exists only because it stored an
 * all-or-nothing blob.
 */
export const SettingsSchema = Schema.partial(
  Schema.Struct({
    firmware: Schema.Literal("klipper", "marlin", "marlin_legacy", "rrf3"),
    bedShape: Schema.Literal("rect", "round"),
    bedX: Schema.Number,
    bedY: Schema.Number,
    originCenter: Schema.Boolean,
    nozzleDiameter: Schema.Number,
    filamentDiameter: Schema.Number,
    extrusionMultiplier: Schema.Number,
    travelSpeed: Schema.Number,
    extruderName: Schema.String,
    toolIndex: Schema.Number,

    retractDistance: Schema.Number,
    retractSpeed: Schema.Number,
    unretractSpeed: Schema.Number,
    firmwareRetraction: Schema.Boolean,
    zhopEnabled: Schema.Boolean,
    zhopHeight: Schema.Number,

    firstLayerHeight: Schema.Number,
    firstLayerSpeed: Schema.Number,
    firstLayerFanSpeed: Schema.Number,
    anchorOption: Schema.Literal("frame", "layer", "none"),
    anchorLineRatio: Schema.Number,
    anchorPerimeters: Schema.Number,

    lineRatio: Schema.Number,
    layerCount: Schema.Number,
    printSpeed: Schema.Number,
    layerHeight: Schema.Number,
    accelerationEnabled: Schema.Boolean,
    acceleration: Schema.Number,
    fanSpeed: Schema.Number,

    wallCount: Schema.Number,
    cornerAngle: Schema.Number,
    sideLength: Schema.Number,
    patternSpacing: Schema.Number,
    printDirection: Schema.Number,

    paStart: Schema.Number,
    paEnd: Schema.Number,
    paStep: Schema.Number,
    paSmooth: Schema.Boolean,
    numberTab: Schema.Boolean,
    noLeadingZero: Schema.Boolean,
    showOnLcd: Schema.Boolean,

    bedTemp: Schema.Number,
    hotendTemp: Schema.Number,
    noHoming: Schema.Boolean,
    noHeating: Schema.Boolean,
    startGcode: Schema.String,
    endGcode: Schema.String,

    labelObjects: Schema.Boolean,
    thumbnails: Schema.Boolean,
    thumbnailSize: Schema.Literal("small", "medium", "large"),
    filename: Schema.String,
  }),
)

export type StoredSettings = Schema.Schema.Type<typeof SettingsSchema>

/** Common nozzle sizes and the line width most slicers default to for each. */
export const NOZZLE_PRESETS: ReadonlyArray<number> = [0.25, 0.4, 0.6, 0.8]
