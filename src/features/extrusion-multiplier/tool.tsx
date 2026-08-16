import { useAtomValue } from "@effect-atom/atom-react"
import { useState } from "react"
import { Page, PageHeader } from "~/components/layout/page"
import { analysisAtom, hasReadingsAtom } from "./atoms"
import { SetupPanel } from "./components/setup-panel"
import { WallInputs } from "./components/wall-inputs"
import { ResultPanel } from "./components/result-panel"
import { Procedure } from "./components/procedure"
import { fmtMultiplier, fmtSignedPercent } from "./format"
import type { SideId } from "./model"

/**
 * The extrusion-multiplier calculator.
 *
 * Layout: a two-column working area at `lg` (inputs left, a sticky result
 * panel right); a single stacked column below that, with the result panel
 * sitting directly after the wall readings so the answer is never far below
 * the fold. A compact sticky summary keeps the headline number visible on
 * mobile even once you have scrolled past the result panel into the
 * procedure section.
 */
export const ExtrusionMultiplierTool = () => {
  const [activeSide, setActiveSide] = useState<SideId | null>(null)
  const analysis = useAtomValue(analysisAtom)
  const hasReadings = useAtomValue(hasReadingsAtom)

  const activate = (side: SideId) => setActiveSide(side)
  const deactivate = (side: SideId) =>
    setActiveSide((current) => (current === side ? null : current))

  return (
    <Page wide>
      <PageHeader
        eyebrow="Flow"
        title="Extrusion multiplier"
        lede="Print a single-wall calibration cube, measure its four walls with a micrometer, and get back the extrusion multiplier that would have hit your target wall width — with an honest confidence interval, not false precision."
      />

      {hasReadings && analysis.multiplier !== null ? (
        <div className="sticky top-14 z-30 -mx-4 mb-4 flex items-center justify-between gap-3 border-b border-line bg-ink-950/95 px-4 py-2 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:hidden">
          <span className="text-2xs uppercase tracking-widest text-fg-subtle">Suggested EM</span>
          <span className="text-sm font-semibold tabular-nums text-amber-300">
            {fmtMultiplier(analysis.multiplier.next)}
            <span className="ml-2 text-2xs font-normal text-fg-muted">
              {fmtSignedPercent(analysis.multiplier.change)}
            </span>
          </span>
        </div>
      ) : null}

      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="min-w-0">
          <SetupPanel />
        </div>
        <div className="min-w-0">
          <WallInputs activeSide={activeSide} onActivate={activate} onDeactivate={deactivate} />
        </div>
        <div className="min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-3 lg:self-start lg:sticky lg:top-6">
          <ResultPanel />
        </div>
        <div className="min-w-0">
          <Procedure activeSide={activeSide} />
        </div>
      </div>
    </Page>
  )
}
