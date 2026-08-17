import {
  GLYPH,
  PRECISION,
  extrusionArea,
  geometry,
  paLabel,
  rotate,
  roundTo,
  toRadians,
  type Geometry,
} from "./geometry"
import { firmware, type Settings } from "./model"

/* -------------------------------------------------------------------------- *
 * Emitted path
 *
 * The generator produces a structured move list and serialises *that* to
 * G-code, so the on-screen preview and the file people print are the same
 * object rendered two ways. A preview built by re-parsing the text (which is
 * what bolting a viewer onto a string generator forces you into) can drift
 * from the text without anyone noticing.
 * -------------------------------------------------------------------------- */

export interface Segment {
  readonly kind: "extrude" | "travel"
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
  readonly z: number
  /** 0-based layer index. */
  readonly layer: number
  /** Extrusion width in mm; 0 for travels. */
  readonly width: number
  /** Index of the pattern this belongs to, or `null` for anchor and numbering. */
  readonly pattern: number | null
  /** Printable object this belongs to; `null` between objects. */
  readonly object: string | null
  readonly length: number
  /** Filament consumed, in mm. */
  readonly e: number
  /** Commanded feedrate, in mm/s. */
  readonly feed: number
}

export interface Stats {
  /** Filament length consumed by extrusions, in mm. */
  readonly filamentLength: number
  /** Filament volume, in mm³. */
  readonly filamentVolume: number
  /** Rough print time in seconds. */
  readonly seconds: number
  readonly extrudeDistance: number
  readonly travelDistance: number
  readonly layerCount: number
  readonly lineCount: number
}

export interface Generated {
  readonly gcode: string
  readonly segments: ReadonlyArray<Segment>
  readonly stats: Stats
  readonly geometry: Geometry
}

/**
 * A preview image embedded in the file for the printer's web interface to
 * show. `data` is the raw base64 PNG payload, without the data URL prefix.
 */
export interface Thumbnail {
  readonly width: number
  readonly height: number
  readonly data: string
}

/** Base64 characters per comment line, matching what PrusaSlicer emits. */
const THUMBNAIL_LINE_LENGTH = 78

/**
 * The PrusaSlicer-style thumbnail block, which is what Mainsail, Fluidd,
 * PrusaLink, OctoPrint's preview plugins and most printer LCDs all parse.
 * The trailing number is the length of the base64 payload, not the decoded
 * image. Readers use it to know when the block ends.
 */
export const thumbnailBlock = (thumbnails: ReadonlyArray<Thumbnail>): ReadonlyArray<string> => {
  if (thumbnails.length === 0) return []
  const lines: Array<string> = [";"]
  for (const thumbnail of thumbnails) {
    lines.push(`; thumbnail begin ${thumbnail.width}x${thumbnail.height} ${thumbnail.data.length}`)
    for (let i = 0; i < thumbnail.data.length; i += THUMBNAIL_LINE_LENGTH) {
      lines.push(`; ${thumbnail.data.slice(i, i + THUMBNAIL_LINE_LENGTH)}`)
    }
    lines.push("; thumbnail end", ";")
  }
  return lines
}

/**
 * Object definitions for cancel-object support: Klipper wants a polygon per
 * object up front, Marlin and RepRapFirmware just want to know how many there
 * are. Extents come from the emitted extrusions, so they describe what is
 * actually printed rather than what the geometry intended.
 */
const objectDefinitions = (
  s: Settings,
  segments: ReadonlyArray<Segment>,
  names: ReadonlyArray<string>,
): ReadonlyArray<string> => {
  if (!s.labelObjects || names.length === 0) return []

  const bounds = new Map<string, { minX: number; minY: number; maxX: number; maxY: number }>()
  for (const segment of segments) {
    if (segment.kind !== "extrude" || segment.object === null) continue
    const box = bounds.get(segment.object) ?? {
      minX: Infinity,
      minY: Infinity,
      maxX: -Infinity,
      maxY: -Infinity,
    }
    // Coordinates are centrelines; the printed material spills half a line
    // width either side, and the polygon has to contain the material.
    const half = segment.width / 2
    box.minX = Math.min(box.minX, segment.x0 - half, segment.x1 - half)
    box.maxX = Math.max(box.maxX, segment.x0 + half, segment.x1 + half)
    box.minY = Math.min(box.minY, segment.y0 - half, segment.y1 - half)
    box.maxY = Math.max(box.maxY, segment.y0 + half, segment.y1 + half)
    bounds.set(segment.object, box)
  }

  if (s.firmware !== "klipper") {
    return [`M486 T${names.length} ; ${names.length} cancellable objects`]
  }

  const lines: Array<string> = ["; Cancellable objects (requires [exclude_object] in printer.cfg)"]
  for (const name of names) {
    const box = bounds.get(name)
    if (box === undefined) continue
    const corners: ReadonlyArray<readonly [number, number]> = [
      [box.minX, box.minY],
      [box.maxX, box.minY],
      [box.maxX, box.maxY],
      [box.minX, box.maxY],
    ]
    const polygon = corners
      .map(([x, y]) => `[${f(x, PRECISION.xy)},${f(y, PRECISION.xy)}]`)
      .join(",")
    lines.push(
      `EXCLUDE_OBJECT_DEFINE NAME=${name}` +
        ` CENTER=${f((box.minX + box.maxX) / 2, PRECISION.xy)},${f((box.minY + box.maxY) / 2, PRECISION.xy)}` +
        ` POLYGON=[${polygon}]`,
    )
  }
  return lines
}

/**
 * Acceleration assumed for the time estimate when the user has not pinned one.
 * Deliberately on the fast side of typical: an underestimate that says "12 min"
 * for a 20 minute print is more annoying than the reverse.
 */
const ASSUMED_ACCELERATION = 3000

/** How far the infill of an anchor layer runs under its own perimeters. */
const ENCROACHMENT = 1 / 3

/** Travels shorter than this are not worth a retract/unretract pair. */
const RETRACT_THRESHOLD = 2

const f = (value: number, decimals: number): string => String(roundTo(value, decimals))

/* -------------------------------------------------------------------------- *
 * Builder
 * -------------------------------------------------------------------------- */

interface DrawOptions {
  readonly height?: number
  readonly width?: number
  /** mm/s. */
  readonly speed?: number
  readonly comment?: string
}

class Builder {
  private readonly out: Array<string> = []
  readonly segments: Array<Segment> = []

  private x = 0
  private y = 0
  private z = 0
  /** False until the first travel pins the head to a known point. */
  private positioned = false
  private retracted = false
  private hopped = false

  layer = 0
  pattern: number | null = null
  private object: string | null = null
  private readonly objects: Array<string> = []

  private readonly filamentArea: number

  constructor(
    private readonly s: Settings,
    private readonly g: Geometry,
  ) {
    this.filamentArea = Math.PI * (s.filamentDiameter / 2) ** 2
  }

  get position(): readonly [number, number, number] {
    return [this.x, this.y, this.z]
  }

  raw(line: string): void {
    this.out.push(line)
  }

  comment(text: string): void {
    this.out.push(`; ${text}`)
  }

  blank(): void {
    this.out.push("")
  }

  /**
   * Holds a slot open for lines that are only knowable once the whole print
   * has been walked. Object definitions need every object's extent, which is
   * not settled until the last pattern is drawn.
   */
  reserve(): number {
    return this.out.push("") - 1
  }

  fill(slot: number, lines: ReadonlyArray<string>): void {
    this.out.splice(slot, 1, ...lines)
  }

  /**
   * Enters a named printable object, closing the previous one first.
   *
   * The name is always tracked so emitted segments know which object they
   * belong to; the markers themselves are only written when the user asked
   * for them. Marlin and RepRapFirmware track objects by index and need an
   * explicit "no object" state between them, Klipper tracks them by name and
   * has no such concept, so the two paths differ more than one shared
   * command would suggest.
   */
  setObject(name: string | null): void {
    if (name === this.object) return

    if (this.s.labelObjects && this.object !== null && this.s.firmware === "klipper") {
      this.out.push(`EXCLUDE_OBJECT_END NAME=${this.object}`)
    }
    this.object = name

    if (name === null) {
      if (this.s.labelObjects && this.s.firmware !== "klipper") {
        this.out.push("M486 S-1 ; Not part of an object")
      }
      return
    }

    // Indices are assigned on first entry either way, so the header's object
    // count matches the markers whichever firmware is selected.
    let index = this.objects.indexOf(name)
    if (index === -1) index = this.objects.push(name) - 1
    if (!this.s.labelObjects) return

    switch (this.s.firmware) {
      case "klipper":
        this.out.push(`EXCLUDE_OBJECT_START NAME=${name}`)
        break
      case "rrf3":
        this.out.push(`M486 S${index} A"${name}"`)
        break
      case "marlin":
      case "marlin_legacy":
        this.out.push(`M486 S${index} ; ${name}`)
        break
    }
  }

  get objectNames(): ReadonlyArray<string> {
    return this.objects
  }

  text(): string {
    return `${this.out.join("\n")}\n`
  }

  /** Bed coordinates for a point in pattern space, after print rotation. */
  private place(x: number, y: number): readonly [number, number] {
    return rotate(x, y, this.g.centerX, this.g.centerY, this.s.printDirection)
  }

  drawLine(toX: number, toY: number, options: DrawOptions = {}): void {
    const height = options.height ?? this.s.layerHeight
    const width = options.width ?? this.g.lineWidth
    const speed = options.speed ?? this.s.printSpeed
    const length = Math.hypot(toX - this.x, toY - this.y)
    const e = roundTo(
      ((length * extrusionArea(width, height)) / this.filamentArea) * this.s.extrusionMultiplier,
      PRECISION.extrusion,
    )

    const [fromBedX, fromBedY] = this.place(this.x, this.y)
    const [bedX, bedY] = this.place(toX, toY)

    this.out.push(
      `G1 X${f(bedX, PRECISION.xy)} Y${f(bedY, PRECISION.xy)} E${e} F${roundTo(speed * 60, 0)}` +
        (options.comment === undefined ? "" : ` ; ${options.comment}`),
    )
    this.segments.push({
      kind: "extrude",
      x0: fromBedX,
      y0: fromBedY,
      x1: bedX,
      y1: bedY,
      z: this.z,
      layer: this.layer,
      width,
      pattern: this.pattern,
      object: this.object,
      length,
      e,
      feed: speed,
    })

    this.x = toX
    this.y = toY
  }

  moveTo(
    toX: number,
    toY: number,
    options: { readonly retract?: boolean; readonly hop?: boolean; readonly comment?: string } = {},
  ): void {
    // Where the head sits before the first move is whatever the start script
    // left behind, so the first travel is emitted but not recorded: drawing a
    // line from an assumed origin would put a stray stroke across the preview
    // and skew the time estimate.
    if (!this.positioned) {
      const [firstX, firstY] = this.place(toX, toY)
      this.out.push(
        `G0 X${f(firstX, PRECISION.xy)} Y${f(firstY, PRECISION.xy)} F${roundTo(this.s.travelSpeed * 60, 0)}` +
          (options.comment === undefined ? "" : ` ; ${options.comment}`),
      )
      this.x = toX
      this.y = toY
      this.positioned = true
      return
    }

    if (toX === this.x && toY === this.y) return

    const distance = Math.hypot(toX - this.x, toY - this.y)
    const wantsRetract = (options.retract ?? true) && distance > RETRACT_THRESHOLD
    const hop = options.hop ?? this.s.zhopEnabled

    if (wantsRetract) this.retract({ hop })

    const [fromBedX, fromBedY] = this.place(this.x, this.y)
    const [bedX, bedY] = this.place(toX, toY)

    this.out.push(
      `G0 X${f(bedX, PRECISION.xy)} Y${f(bedY, PRECISION.xy)} F${roundTo(this.s.travelSpeed * 60, 0)}` +
        (options.comment === undefined ? "" : ` ; ${options.comment}`),
    )
    this.segments.push({
      kind: "travel",
      x0: fromBedX,
      y0: fromBedY,
      x1: bedX,
      y1: bedY,
      z: this.z,
      layer: this.layer,
      width: 0,
      pattern: this.pattern,
      object: this.object,
      length: distance,
      e: 0,
      feed: this.s.travelSpeed,
    })

    this.x = toX
    this.y = toY

    if (wantsRetract) this.unretract({ hop })
  }

  moveToZ(toZ: number, comment: string): void {
    this.out.push(
      `G0 Z${f(toZ, PRECISION.z)} F${roundTo(this.s.travelSpeed * 60, 0)} ; ${comment}`,
    )
    this.z = toZ
  }

  retract(options: { readonly hop?: boolean } = {}): void {
    const hop = options.hop ?? this.s.zhopEnabled
    if (!this.retracted) {
      this.out.push(
        this.s.firmwareRetraction
          ? "G10 ; Retract"
          : `G1 E-${f(this.s.retractDistance, PRECISION.extrusion)} F${roundTo(this.s.retractSpeed * 60, 0)} ; Retract`,
      )
      this.retracted = true
    }
    if (hop && !this.hopped) {
      this.out.push(
        `G1 Z${f(this.z + this.s.zhopHeight, PRECISION.z)} F${roundTo(this.s.travelSpeed * 60, 0)} ; Z hop`,
      )
      this.hopped = true
    }
  }

  unretract(options: { readonly hop?: boolean } = {}): void {
    void options
    if (this.hopped) {
      this.out.push(
        `G1 Z${f(this.z, PRECISION.z)} F${roundTo(this.s.travelSpeed * 60, 0)} ; Z hop return`,
      )
      this.hopped = false
    }
    if (this.retracted) {
      this.out.push(
        this.s.firmwareRetraction
          ? "G11 ; Un-retract"
          : `G1 E${f(this.s.retractDistance, PRECISION.extrusion)} F${roundTo(this.s.unretractSpeed * 60, 0)} ; Un-retract`,
      )
      this.retracted = false
    }
  }

  /** Emit the firmware's advance-setting command, plus an LCD echo if asked. */
  setAdvance(value: number, comment: string): void {
    const s = this.s
    const rounded = f(value, PRECISION.advance)
    const fw = firmware(s.firmware)
    const name = s.extruderName.trim()

    switch (s.firmware) {
      case "klipper": {
        const key = s.paSmooth ? "SMOOTH_TIME" : "ADVANCE"
        const extruder = name === "" ? "" : ` EXTRUDER=${name}`
        this.out.push(`SET_PRESSURE_ADVANCE ${key}=${rounded}${extruder} ; ${comment}`)
        break
      }
      case "marlin":
      case "marlin_legacy": {
        const tool = s.toolIndex === 0 ? "" : ` T${s.toolIndex}`
        this.out.push(`M900 K${rounded}${tool} ; ${comment}`)
        break
      }
      case "rrf3": {
        const tool = s.toolIndex === 0 ? "" : ` D${s.toolIndex}`
        this.out.push(`M572 S${rounded}${tool} ; ${comment}`)
        break
      }
    }

    if (s.showOnLcd) this.out.push(`M117 ${fw.abbr} ${rounded}`)
  }
}

/* -------------------------------------------------------------------------- *
 * Shapes
 * -------------------------------------------------------------------------- */

interface BoxOptions {
  readonly fill: boolean
  readonly perimeters: number
}

/**
 * Concentric perimeters, optionally with 45° diagonal infill that runs a third
 * of a line width under the innermost perimeter so the two bond.
 */
const drawBox = (
  b: Builder,
  s: Settings,
  g: Geometry,
  minX: number,
  minY: number,
  sizeX: number,
  sizeY: number,
  options: BoxOptions,
): void => {
  const height = s.firstLayerHeight
  const width = g.anchorLineWidth
  const speed = s.firstLayerSpeed
  const spacing = g.anchorLineSpacing
  const draw = { height, width, speed }

  // A box narrower than the requested perimeters would collapse into itself.
  const maxPerimeters = Math.min(
    Math.floor((sizeX * Math.sin(toRadians(45))) / (spacing / Math.sin(toRadians(45)))),
    Math.floor((sizeY * Math.sin(toRadians(45))) / (spacing / Math.sin(toRadians(45)))),
  )
  const perimeters = Math.max(1, Math.min(options.perimeters, maxPerimeters))

  let x = minX
  let y = minY
  const maxX = minX + sizeX
  const maxY = minY + sizeY

  b.moveTo(minX, minY, { comment: "Move to anchor start" })

  for (let i = 0; i < perimeters; i++) {
    if (i !== 0) {
      x += spacing
      y += spacing
      b.moveTo(x, y, { comment: "Step inwards for next perimeter" })
    }
    y += sizeY - i * spacing * 2
    b.drawLine(x, y, { ...draw, comment: "Anchor perimeter" })
    x += sizeX - i * spacing * 2
    b.drawLine(x, y, { ...draw, comment: "Anchor perimeter" })
    y -= sizeY - i * spacing * 2
    b.drawLine(x, y, { ...draw, comment: "Anchor perimeter" })
    x -= sizeX - i * spacing * 2
    b.drawLine(x, y, { ...draw, comment: "Anchor perimeter" })
  }

  if (!options.fill) return

  const diagonal = spacing / Math.sin(toRadians(45))
  const inset = spacing * (perimeters - 1) + width * (1 - ENCROACHMENT)
  const xMin = minX + inset
  const xMax = maxX - inset
  const yMin = minY + inset
  const yMax = maxY - inset
  if (xMax <= xMin || yMax <= yMin) return

  const xCount = Math.floor((xMax - xMin) / diagonal)
  const yCount = Math.floor((yMax - yMin) / diagonal)
  let xRemainder = (xMax - xMin) % diagonal
  let yRemainder = (yMax - yMin) % diagonal

  x = xMin
  y = yMin
  b.moveTo(x, y, { comment: "Move to anchor infill start" })

  // Sweeping a 45° line across the rectangle: it starts as a growing triangle
  // in the near corner, becomes a constant-length band, then shrinks into the
  // far corner. Cheaper than intersecting each line with the box.
  const total = yCount + xCount + (xRemainder + yRemainder >= diagonal ? 1 : 0)
  for (let i = 0; i < total; i++) {
    if (i < Math.min(yCount, xCount)) {
      if (i % 2 === 0) {
        x += diagonal
        y = yMin
        b.moveTo(x, y)
        y += x - xMin
        x = xMin
        b.drawLine(x, y, { ...draw, comment: "Anchor infill" })
      } else {
        y += diagonal
        x = xMin
        b.moveTo(x, y)
        x += y - yMin
        y = yMin
        b.drawLine(x, y, { ...draw, comment: "Anchor infill" })
      }
    } else if (i < Math.max(xCount, yCount)) {
      if (xCount > yCount) {
        if (i % 2 === 0) {
          x += diagonal
          y = yMin
          b.moveTo(x, y)
          x -= yMax - yMin
          y = yMax
          b.drawLine(x, y, { ...draw, comment: "Anchor infill" })
        } else {
          if (i === yCount) {
            x += diagonal - yRemainder
            yRemainder = 0
          } else {
            x += diagonal
          }
          y = yMax
          b.moveTo(x, y)
          x += yMax - yMin
          y = yMin
          b.drawLine(x, y, { ...draw, comment: "Anchor infill" })
        }
      } else {
        if (i % 2 === 0) {
          x = xMax
          if (i === xCount) {
            y += diagonal - xRemainder
            xRemainder = 0
          } else {
            y += diagonal
          }
          b.moveTo(x, y)
          x = xMin
          y += xMax - xMin
          b.drawLine(x, y, { ...draw, comment: "Anchor infill" })
        } else {
          x = xMin
          y += diagonal
          b.moveTo(x, y)
          x = xMax
          y -= xMax - xMin
          b.drawLine(x, y, { ...draw, comment: "Anchor infill" })
        }
      }
    } else if (i % 2 === 0) {
      x = xMax
      y += i === xCount ? diagonal - xRemainder : diagonal
      b.moveTo(x, y)
      x -= yMax - y
      y = yMax
      b.drawLine(x, y, { ...draw, comment: "Anchor infill" })
    } else {
      x += i === yCount ? diagonal - yRemainder : diagonal
      y = yMax
      b.moveTo(x, y)
      y -= xMax - x
      x = xMax
      b.drawLine(x, y, { ...draw, comment: "Anchor infill" })
    }
  }
}

/**
 * Stroke order for each glyph, reading as a seven-segment display rotated
 * a quarter turn: numbers run bottom-to-top up the tab so they sit beside the
 * pattern they label.
 */
const GLYPH_STROKES: Readonly<Record<string, ReadonlyArray<string>>> = {
  "1": ["bl", "right", "right"],
  "2": ["bl", "up", "right", "down", "right", "up"],
  "3": ["bl", "up", "right", "down", "mup", "right", "down"],
  "4": ["ul", "right", "right", "mleft", "down", "left"],
  "5": ["ul", "down", "right", "up", "right", "down"],
  "6": ["ul", "down", "right", "right", "up", "left", "down"],
  "7": ["bl", "up", "right", "right"],
  "8": ["bl", "right", "right", "up", "left", "left", "down", "mright", "up"],
  "9": ["br", "up", "left", "left", "down", "right", "up"],
  "0": ["bl", "right", "right", "up", "left", "left", "down"],
  ".": ["br", "dot"],
}

const drawNumber = (b: Builder, s: Settings, startX: number, startY: number, label: string): void => {
  const seg = GLYPH.segment
  let advance = 0

  for (const char of label) {
    const strokes = GLYPH_STROKES[char]
    if (strokes === undefined) continue

    for (const stroke of strokes) {
      const [x, y] = b.position
      const draw = { speed: s.firstLayerSpeed, comment: `Glyph ${char}` }
      switch (stroke) {
        case "bl":
          b.moveTo(startX, startY + advance)
          break
        case "br":
          b.moveTo(startX + seg * 2, startY + advance)
          break
        case "ul":
          b.moveTo(startX, startY + advance + seg)
          break
        case "up":
          b.drawLine(x, y + seg, draw)
          break
        case "down":
          b.drawLine(x, y - seg, draw)
          break
        case "right":
          b.drawLine(x + seg, y, draw)
          break
        case "left":
          b.drawLine(x - seg, y, draw)
          break
        case "mup":
          b.moveTo(x, y + seg)
          break
        case "mright":
          b.moveTo(x + seg, y)
          break
        case "mleft":
          b.moveTo(x - seg, y)
          break
        case "dot":
          b.drawLine(x - GLYPH.dot, y, draw)
          break
      }
    }

    advance += char === "1" || char === "." ? GLYPH.narrowSpacing : GLYPH.spacing
  }
}

/* -------------------------------------------------------------------------- *
 * Start / end G-code
 * -------------------------------------------------------------------------- */

const dedent = (text: string): string => {
  const body = text.replace(/^\n/, "")
  const indent = /^[ \t]+/.exec(body)
  return indent === null ? body : body.replace(new RegExp(`^${indent[0]}`, "gm"), "")
}

/** The start G-code as typed, before placeholder substitution. */
export const startTemplate = (s: Settings): string =>
  dedent(s.startGcode.trim() === "" ? firmware(s.firmware).startGcode : s.startGcode)

export const endTemplate = (s: Settings): string =>
  dedent(s.endGcode.trim() === "" ? firmware(s.firmware).endGcode : s.endGcode).trim()

/** True when the script homes all axes (`G28 Z` alone does not count). */
const homesAllAxes = (gcode: string): boolean => /^\s*G28(?! *Z)/m.test(gcode)

/**
 * Resolve the start G-code actually written into the file: slicer placeholders
 * substituted, zero-temperature commands dropped, and heating and homing
 * inserted if the script does not do it itself.
 */
export const resolveStartGcode = (s: Settings): string => {
  let gcode = startTemplate(s)

  // A start script copied from a slicer often sets temperatures to 0 because
  // the slicer would have preheated already. Here that would print cold.
  gcode = gcode.replace(/^[ \t]*M(?:104|140|109|190) S0\b.*\n?/gm, "")

  if (!s.noHeating) {
    const homed = homesAllAxes(gcode)
    if (!/\[HOTEND_TEMP\]/.test(gcode)) {
      const line = "M109 S[HOTEND_TEMP] ; Set & wait for hotend temp"
      gcode = homed
        ? gcode.replace(/^\s*G28(?! *Z).*$/m, `$&\n${line}`)
        : `${line}\n${gcode}`
    }
    if (!/\[BED_TEMP\]/.test(gcode)) {
      const line = "M190 S[BED_TEMP] ; Set & wait for bed temp"
      gcode = homed
        ? gcode.replace(/^\s*G28(?! *Z).*$/m, `$&\n${line}`)
        : `${line}\n${gcode}`
    }
  }

  if (!s.noHoming && !homesAllAxes(gcode)) {
    gcode = `G28 ; Home all axes\n${gcode}`
  }

  return gcode
    .replace(/\[HOTEND_TEMP\]/g, String(s.hotendTemp))
    .replace(/\[BED_TEMP\]/g, String(s.bedTemp))
    .replace(/\[EXTRUDER_NAME\]/g, s.extruderName.trim())
    .replace(/\[TOOL_INDEX\]/g, String(s.toolIndex))
    // PrusaSlicer / SuperSlicer / OrcaSlicer / Cura native placeholders, so a
    // start script can be pasted straight out of a slicer profile.
    .replace(/\{first_layer_temperature.*?\}/g, String(s.hotendTemp))
    .replace(/\[first_layer_temperature.*?\]+/g, String(s.hotendTemp))
    .replace(/\{first_layer_bed_temperature.*?\}/g, String(s.bedTemp))
    .replace(/\[first_layer_bed_temperature.*?\]+/g, String(s.bedTemp))
    .replace(/\{nozzle_temperature_initial_layer.*?\}/g, String(s.hotendTemp))
    .replace(/\[nozzle_temperature_initial_layer.*?\]+/g, String(s.hotendTemp))
    .replace(/\{bed_temperature_initial_layer_single.*?\}/g, String(s.bedTemp))
    .replace(/\[bed_temperature_initial_layer_single.*?\]+/g, String(s.bedTemp))
    .replace(/\{material_print_temperature.*?\}/g, String(s.hotendTemp))
    .replace(/\{material_bed_temperature.*?\}/g, String(s.bedTemp))
    .replace(/\{chamber_temperature.*?\}/g, "0")
    .replace(/\[chamber_temperature.*?\]+/g, "0")
    .replace(/\{build_volume_temperature.*?\}/g, "0")
    .trim()
}

/* -------------------------------------------------------------------------- *
 * Generator
 * -------------------------------------------------------------------------- */

const header = (s: Settings, g: Geometry): ReadonlyArray<string> => {
  const fw = firmware(s.firmware)
  const lines: Array<string> = [
    "; Pressure / linear advance calibration pattern",
    "; Generated by Caliper: https://github.com/dangreco/caliper",
    ";",
    "; Pattern geometry derived from Ellis' Pressure/Linear Advance Tool (GPL-3.0),",
    "; itself based on Sineos' Marlin linear advance calibration tool.",
    ";",
    `; Printer`,
    `;   Firmware ............. ${fw.label}`,
    s.bedShape === "round"
      ? `;   Bed .................. round, ${s.bedX} mm diameter`
      : `;   Bed .................. ${s.bedX} x ${s.bedY} mm`,
    `;   Origin ............... ${g.centerX === 0 ? "bed centre" : "front-left corner"}`,
    `;   Nozzle ............... ${s.nozzleDiameter} mm`,
    `;   Filament ............. ${s.filamentDiameter} mm`,
    `;   Extrusion multiplier . ${s.extrusionMultiplier}`,
    `;   Travel speed ......... ${s.travelSpeed} mm/s`,
  ]

  if (s.firmware === "klipper" && s.extruderName.trim() !== "") {
    lines.push(`;   Extruder ............. ${s.extruderName.trim()}`)
  }
  if (s.firmware !== "klipper" && s.toolIndex !== 0) {
    lines.push(`;   Tool index ........... ${s.toolIndex}`)
  }

  lines.push(
    ";",
    "; Retraction",
    `;   Firmware retraction .. ${s.firmwareRetraction ? "yes" : "no"}`,
  )
  if (!s.firmwareRetraction) {
    lines.push(
      `;   Distance ............. ${s.retractDistance} mm`,
      `;   Retract speed ........ ${s.retractSpeed} mm/s`,
      `;   Unretract speed ...... ${s.unretractSpeed} mm/s`,
    )
  }
  lines.push(`;   Z hop ................ ${s.zhopEnabled ? `${s.zhopHeight} mm` : "off"}`)

  lines.push(
    ";",
    "; Print",
    `;   First layer .......... ${s.firstLayerHeight} mm at ${s.firstLayerSpeed} mm/s, fan ${s.firstLayerFanSpeed}%`,
    `;   Layers ............... ${s.layerHeight} mm x ${s.layerCount} at ${s.printSpeed} mm/s, fan ${s.fanSpeed}%`,
    `;   Line width ........... ${s.lineRatio}% (${roundTo(g.lineWidth, 3)} mm)`,
    `;   Acceleration ......... ${s.accelerationEnabled ? `${s.acceleration} mm/s^2` : "not set (printer default)"}`,
    `;   Anchor ............... ${s.anchorOption}${s.anchorOption === "none" ? "" : `, ${s.anchorLineRatio}% line width`}`,
    `;   Hotend / bed ......... ${s.hotendTemp} C / ${s.bedTemp} C`,
    ";",
    "; Pattern",
    `;   Walls ................ ${s.wallCount}`,
    `;   Side length .......... ${s.sideLength} mm`,
    `;   Corner angle ......... ${s.cornerAngle} deg`,
    `;   Spacing .............. ${s.patternSpacing} mm`,
    `;   Print direction ...... ${s.printDirection} deg`,
    `;   Footprint ............ ${roundTo(g.fitWidth, 2)} x ${roundTo(g.fitHeight, 2)} mm`,
    ";",
    `; ${fw.term} sweep`,
    `;   Start ................ ${roundTo(s.paStart, PRECISION.advance)}`,
    `;   End .................. ${roundTo(s.paEnd, PRECISION.advance)}`,
    `;   Step ................. ${s.paStep}`,
    `;   Patterns ............. ${g.patternCount}`,
  )
  if (s.firmware === "klipper" && s.paSmooth) {
    lines.push(";   Stepping smooth time instead of advance value")
  }
  lines.push(`;   Values ............... ${g.paValues.join(", ")}`)
  lines.push(
    ";",
    "; File",
    `;   Cancellable objects .. ${s.labelObjects ? "yes" : "no"}`,
    `;   Thumbnails ........... ${s.thumbnails ? s.thumbnailSize : "no"}`,
    ";",
  )

  return lines
}

/** Object name for the anchor frame, number tab, and everything not a pattern. */
const ANCHOR_OBJECT = "anchor"

export const generate = (
  s: Settings,
  thumbnails: ReadonlyArray<Thumbnail> = [],
): Generated => {
  const g = geometry(s)
  const fw = firmware(s.firmware)
  const b = new Builder(s, g)

  for (const line of header(s, g)) b.raw(line)
  for (const line of thumbnailBlock(thumbnails)) b.raw(line)

  // Definitions need every object's extent, which is not known until the last
  // pattern has been walked, but they have to appear before the first move.
  const objectSlot = b.reserve()

  b.comment("Prepare")
  if (s.firmware === "klipper" && s.extruderName.trim() !== "") {
    b.raw(`ACTIVATE_EXTRUDER EXTRUDER=${s.extruderName.trim()} ; Select extruder`)
  }
  if (s.firmware !== "klipper" && s.toolIndex !== 0) {
    b.raw(`T${s.toolIndex} ; Select tool`)
  }
  for (const line of resolveStartGcode(s).split("\n")) b.raw(line)
  b.raw("G21 ; Millimetre units")
  b.raw("G90 ; Absolute XYZ")
  b.raw("M83 ; Relative E")
  b.raw("G92 E0 ; Reset extruder distance")

  const fanTool = s.firmware.startsWith("marlin") && s.toolIndex !== 0 ? ` P${s.toolIndex}` : ""
  b.raw(`M106 S${Math.round(s.firstLayerFanSpeed * 2.55)}${fanTool} ; First layer fan speed`)

  if (s.accelerationEnabled) {
    b.raw(
      s.firmware === "klipper"
        ? `SET_VELOCITY_LIMIT ACCEL=${s.acceleration} ; Set printing acceleration`
        : `M204 P${s.acceleration} ; Set printing acceleration`,
    )
  }

  b.blank()
  b.comment("Move into position")
  b.retract({ hop: false })
  b.moveToZ(5, "Z raise")
  b.moveTo(g.patternStartX, g.patternStartY, {
    retract: false,
    hop: false,
    comment: "Move to start position",
  })
  b.moveToZ(s.firstLayerHeight, "Move to first layer height")
  b.unretract({ hop: false })
  b.setAdvance(s.paStart, `Set ${fw.abbr} to start value`)

  /* ---- Anchor ---------------------------------------------------------- */

  const tabHeight = g.numberingHeight + g.anchorLineSpacing + GLYPH.paddingY * 2
  const tabY = g.patternStartY + g.frameSizeY + g.anchorLineSpacing
  const tabWidth = g.glyphTabMaxX - g.patternStartX

  if (s.anchorOption !== "none") {
    b.blank()
    b.comment(s.anchorOption === "frame" ? "Anchor frame" : "Anchor layer")
    b.setObject(ANCHOR_OBJECT)
    drawBox(b, s, g, g.patternStartX, g.patternStartY, g.printSizeX, g.frameSizeY, {
      fill: s.anchorOption === "layer",
      perimeters: s.anchorPerimeters,
    })
    if (s.numberTab) {
      drawBox(b, s, g, g.patternStartX, tabY, tabWidth, tabHeight, {
        fill: true,
        perimeters: s.anchorPerimeters,
      })
    }
    b.setObject(null)
  }

  /* ---- Pattern layers -------------------------------------------------- */

  const halfAngle = toRadians(s.cornerAngle) / 2
  const firstPatternLayer = s.anchorOption === "layer" ? 1 : 0

  for (let layer = firstPatternLayer; layer < s.layerCount; layer++) {
    b.layer = layer
    b.blank()
    b.comment(`Layer ${layer + 1} of ${s.layerCount}`)

    if (layer === 1) {
      b.raw(`M106 S${Math.round(s.fanSpeed * 2.55)}${fanTool} ; Set fan speed`)
    }

    b.moveToZ(layer * s.layerHeight + s.firstLayerHeight, "Move to layer height")

    // Numbering goes on the first layer printed above the anchor, so the
    // glyphs bond to something and stay legible.
    const numberingLayer = s.anchorOption === "none" ? 0 : 1
    if (s.numberTab && layer === numberingLayer) {
      b.comment("Number tab")
      b.pattern = null
      b.setObject(ANCHOR_OBJECT)
      b.setAdvance(s.paStart, `Set ${fw.abbr} to start value for numbering`)
      for (let i = 0; i < g.patternCount; i++) {
        if (i % 2 !== 0) continue
        const value = g.paValues[i]
        if (value === undefined) continue
        const glyphX =
          g.patternStartX +
          i * (s.patternSpacing + g.lineWidth) +
          i * ((s.wallCount - 1) * g.lineSpacingAngle) +
          ((s.wallCount - 1) / 2) * g.lineSpacingAngle -
          GLYPH.segment +
          g.patternShift
        drawNumber(
          b,
          s,
          glyphX,
          g.patternStartY + g.frameSizeY + GLYPH.paddingY + g.lineWidth,
          paLabel(value, s.noLeadingZero),
        )
      }
      b.setObject(null)
    }

    let toX = g.patternStartX + g.patternShift
    let toY = g.patternStartY
    let sideLength = s.sideLength

    // On the frame's own layer the patterns have to fit inside it.
    if (layer === 0 && s.anchorOption === "frame") {
      const shrink =
        (g.anchorLineSpacing * (s.anchorPerimeters - 1) +
          g.anchorLineWidth * (1 - ENCROACHMENT)) /
        Math.sin(halfAngle)
      sideLength -= shrink
      toX += shrink * Math.sin(Math.PI / 2 - halfAngle)
      toY += g.anchorLineSpacing * (s.anchorPerimeters - 1) + g.anchorLineWidth * (1 - ENCROACHMENT)
    }

    const initialX = toX
    const initialY = toY
    const height = layer === 0 ? s.firstLayerHeight : s.layerHeight
    const speed = layer === 0 ? s.firstLayerSpeed : s.printSpeed

    b.pattern = null
    b.moveTo(toX, toY, { comment: "Move to pattern start" })

    for (let p = 0; p < g.patternCount; p++) {
      const value = g.paValues[p]
      if (value === undefined) continue
      b.pattern = p
      b.setObject(`pa_${value}`)
      b.setAdvance(value, `Pattern ${p + 1}: ${fw.abbr} ${value}`)

      for (let wall = 0; wall < s.wallCount; wall++) {
        toX += Math.cos(halfAngle) * sideLength
        toY += Math.sin(halfAngle) * sideLength
        b.drawLine(toX, toY, { height, speed, comment: "Pattern wall" })

        toX -= Math.cos(halfAngle) * sideLength
        toY += Math.sin(halfAngle) * sideLength
        b.drawLine(toX, toY, { height, speed, comment: "Pattern wall" })

        toY = initialY
        if (wall !== s.wallCount - 1) {
          toX += g.lineSpacingAngle
          b.moveTo(toX, toY, { comment: "Next wall" })
        } else if (p !== g.patternCount - 1) {
          toX += s.patternSpacing + g.lineWidth
          b.moveTo(toX, toY, { comment: "Next pattern" })
        } else if (layer !== s.layerCount - 1) {
          toX = initialX
          b.moveTo(toX, toY, { comment: "Back to pattern start" })
        }
      }
    }
    b.pattern = null
    b.setObject(null)
  }

  /* ---- Finish ---------------------------------------------------------- */

  b.blank()
  b.comment("Finish")
  b.setAdvance(s.paStart, `Restore ${fw.abbr} to start value`)
  b.retract()
  const [, , z] = b.position
  b.moveToZ(z + 5, "Z raise")
  b.raw("M104 S0 ; Turn off hotend")
  b.raw("M140 S0 ; Turn off bed")
  b.raw("M107 ; Turn off fan")
  for (const line of endTemplate(s).split("\n")) b.raw(line)

  b.fill(objectSlot, objectDefinitions(s, b.segments, b.objectNames))

  return {
    gcode: b.text(),
    segments: b.segments,
    stats: summarise(b.segments, s),
    geometry: g,
  }
}

/**
 * Time for a single move under a trapezoidal velocity profile that starts and
 * ends at rest. Real firmware carries speed through corners, so this
 * overestimates, which is the right direction for a printer sitting on a desk
 * waiting for you.
 */
const moveSeconds = (distance: number, feed: number, acceleration: number): number => {
  if (distance <= 0 || feed <= 0) return 0
  const rampDistance = (feed * feed) / acceleration
  return distance < rampDistance
    ? 2 * Math.sqrt(distance / acceleration)
    : distance / feed + feed / acceleration
}

const summarise = (segments: ReadonlyArray<Segment>, s: Settings): Stats => {
  const acceleration = s.accelerationEnabled ? s.acceleration : ASSUMED_ACCELERATION
  const filamentArea = Math.PI * (s.filamentDiameter / 2) ** 2

  let filamentLength = 0
  let extrudeDistance = 0
  let travelDistance = 0
  let seconds = 0
  let lineCount = 0
  const layers = new Set<number>()

  for (const segment of segments) {
    seconds += moveSeconds(segment.length, segment.feed, acceleration)
    if (segment.kind === "extrude") {
      filamentLength += segment.e
      extrudeDistance += segment.length
      lineCount += 1
      layers.add(segment.layer)
    } else {
      travelDistance += segment.length
    }
  }

  return {
    filamentLength,
    filamentVolume: filamentLength * filamentArea,
    seconds,
    extrudeDistance,
    travelDistance,
    layerCount: layers.size,
    lineCount,
  }
}
