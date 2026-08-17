/**
 * The tool catalogue. Single source of truth for sidebar order, route
 * generation, the home page index, and the "coming soon" placeholders. A tool
 * exists here or it does not exist at all.
 */

export type ToolStatus = "ready" | "planned"

export interface Tool {
  readonly slug: string
  readonly name: string
  /** Sidebar label; kept short enough not to wrap at 240px. */
  readonly short: string
  readonly status: ToolStatus
  readonly group: ToolGroup
  /** One line, sentence case, no trailing period: used in lists and meta tags. */
  readonly blurb: string
  /** What the tool will ask for and what it gives back. Shown on placeholders. */
  readonly detail: string
  readonly keywords: ReadonlyArray<string>
}

export type ToolGroup = "flow" | "motion" | "thermal" | "geometry"

export const TOOL_GROUPS: ReadonlyArray<{ id: ToolGroup; label: string }> = [
  { id: "flow", label: "Flow" },
  { id: "motion", label: "Motion" },
  { id: "thermal", label: "Thermal" },
  { id: "geometry", label: "Geometry" },
]

export const TOOLS: ReadonlyArray<Tool> = [
  {
    slug: "extrusion-multiplier",
    name: "Extrusion multiplier",
    short: "Extrusion multiplier",
    status: "ready",
    group: "flow",
    blurb: "Correct flow from micrometer readings of a vase-mode cube",
    detail:
      "Measure the four walls of a 40 mm vase-mode cube and get a corrected multiplier with a real confidence interval.",
    keywords: ["extrusion multiplier", "flow ratio", "flow rate", "vase mode", "wall thickness"],
  },
  {
    slug: "max-volumetric-flow",
    name: "Maximum volumetric flow",
    short: "Volumetric flow",
    status: "planned",
    group: "flow",
    blurb: "Find where your hotend stops keeping up",
    detail:
      "Step the flow rate through a ramp print and read off the mm³/s where extrusion starts to fall behind the commanded rate.",
    keywords: ["volumetric flow", "mm3/s", "hotend limit"],
  },
  {
    slug: "pressure-advance",
    name: "Pressure advance",
    short: "Pressure advance",
    status: "ready",
    group: "motion",
    blurb: "Generate a pattern that sweeps advance across sharp corners",
    detail:
      "Generate G-code that steps pressure advance (or linear advance) across a row of corner patterns, with the values printed on the part, then read the best one off it.",
    keywords: [
      "pressure advance",
      "linear advance",
      "klipper",
      "marlin",
      "reprapfirmware",
      "k factor",
    ],
  },
  {
    slug: "retraction",
    name: "Retraction",
    short: "Retraction",
    status: "planned",
    group: "motion",
    blurb: "Trade stringing against blobs without guessing",
    detail:
      "Work through a retraction tower and land on the shortest distance that clears stringing at your temperature.",
    keywords: ["retraction", "stringing", "oozing"],
  },
  {
    slug: "input-shaping",
    name: "Input shaping",
    short: "Input shaping",
    status: "planned",
    group: "motion",
    blurb: "Turn ringing spacing into a resonance frequency",
    detail:
      "Measure the spacing of ghosting artefacts on a ringing tower and convert it to a per-axis resonance frequency.",
    keywords: ["input shaping", "resonance", "ringing", "ghosting"],
  },
  {
    slug: "temperature-tower",
    name: "Temperature tower",
    short: "Temperature",
    status: "planned",
    group: "thermal",
    blurb: "Score each band instead of eyeballing the whole tower",
    detail:
      "Rate bridging, stringing, layer adhesion and surface finish per band and get a weighted best temperature.",
    keywords: ["temperature tower", "hotend temperature", "layer adhesion"],
  },
  {
    slug: "first-layer",
    name: "First layer and Z offset",
    short: "First layer",
    status: "planned",
    group: "thermal",
    blurb: "Convert squish measurements into a Z offset",
    detail:
      "Measure a printed first-layer patch and get the Z offset correction that puts the squish back where it belongs.",
    keywords: ["first layer", "z offset", "babystepping", "squish"],
  },
  {
    slug: "dimensional-accuracy",
    name: "Dimensional accuracy",
    short: "Dimensional accuracy",
    status: "planned",
    group: "geometry",
    blurb: "Separate shrinkage from XY compensation",
    detail:
      "Compare measured to nominal on a calibration part and split the error into scale (shrinkage) and offset (hole and slot compensation).",
    keywords: ["dimensional accuracy", "xy compensation", "shrinkage", "tolerance"],
  },
  {
    slug: "skew",
    name: "Skew correction",
    short: "Skew",
    status: "planned",
    group: "geometry",
    blurb: "Turn diagonal measurements into a skew matrix",
    detail:
      "Measure the diagonals of a skew calibration part and get the correction factors for each plane.",
    keywords: ["skew", "squareness", "orthogonality", "skew correction"],
  },
]

export const toolBySlug = (slug: string): Tool | undefined =>
  TOOLS.find((t) => t.slug === slug)

export const READY_TOOLS: ReadonlyArray<Tool> = TOOLS.filter((t) => t.status === "ready")
