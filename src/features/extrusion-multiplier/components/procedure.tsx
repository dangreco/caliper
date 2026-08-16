import { Suspense, lazy } from "react"
import type { SideId } from "../model"
import { CUBE_SIZE_MM } from "../model"

// three.js is ~130 kB gzipped and only this diagram needs it, so it stays out
// of the initial bundle and loads when the tool page renders.
const MeasurementScene = lazy(() =>
  import("~/components/measurement-scene").then((m) => ({ default: m.MeasurementScene })),
)

/** How to produce and measure the calibration cube, next to the live 3D scene. */
export const Procedure = ({ activeSide }: { readonly activeSide: SideId | null }) => (
  <section
    aria-labelledby="em-procedure-heading"
    className="flex flex-col gap-4 border-t border-line pt-6"
  >
    <h2 id="em-procedure-heading" className="text-2xs uppercase tracking-widest text-fg-muted">
      Procedure
    </h2>
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <ol className="flex flex-col gap-3 text-sm leading-relaxed text-fg-muted">
        <li>
          <strong className="text-fg">Slice a {CUBE_SIZE_MM} mm cube</strong> in vase mode
          (spiralise the outer contour): single wall, 0 top layers, 0% infill, and no brim
          overlapping the walls. Write down the extrusion multiplier you sliced it at — the
          correction below is relative to that number.
        </li>
        <li>
          <strong className="text-fg">Print it and let it cool</strong> fully to room temperature
          before measuring. A wall measured while still warm reads larger than its cold, settled
          size.
        </li>
        <li>
          <strong className="text-fg">Measure each wall with a micrometer</strong>, away from the
          seam and avoiding the bottom few layers and the very top layer. Take three to five
          readings per wall, spread over its height.
        </li>
        <li>
          <strong className="text-fg">Enter the readings</strong> above, apply the suggested
          multiplier in your slicer, and print the cube again to confirm the wall now lands on
          target.
        </li>
      </ol>
      <Suspense
        fallback={
          <div
            aria-hidden="true"
            className="flex aspect-square min-h-[16rem] items-center justify-center border border-line text-2xs uppercase tracking-widest text-fg-subtle"
          >
            loading diagram…
          </div>
        }
      >
        <MeasurementScene activeSide={activeSide} className="min-h-[16rem] border border-line" />
      </Suspense>
    </div>
    <div className="border border-line bg-ink-900 px-3 py-2 text-xs text-fg-muted">
      EM_new = EM_old × W_target / W_measured
    </div>
  </section>
)
