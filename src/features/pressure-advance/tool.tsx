import { useAtomValue } from "@effect-atom/atom-react"
import { useState } from "react"
import { Page, PageHeader } from "~/components/layout/page"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { SITE_NAME } from "~/data/site"
import { useDocumentTitle } from "~/lib/use-document-title"
import { geometryAtom, hasErrorsAtom, settingsAtom } from "./atoms"
import { OutputPanel } from "./components/output-panel"
import { PreviewPanel } from "./components/preview-panel"
import { PrinterPanel } from "./components/printer-panel"
import { PrintPanel } from "./components/print-panel"
import { ResultPanel } from "./components/result-panel"
import { ScriptsPanel } from "./components/scripts-panel"
import { SweepPanel } from "./components/sweep-panel"
import { fmtMm } from "./format"
import { firmware } from "./model"

/**
 * The pressure / linear advance pattern generator.
 *
 * Layout mirrors the extrusion multiplier tool: a settings column on the left
 * and a sticky preview on the right at `lg`, collapsing to a single stack
 * below that with the preview directly under the sweep: the two things people
 * actually change and check in a loop.
 */
export const PressureAdvanceTool = () => {
  const [advanced, setAdvanced] = useState(false)
  const s = useAtomValue(settingsAtom)
  const g = useAtomValue(geometryAtom)
  const hasErrors = useAtomValue(hasErrorsAtom)
  const fw = firmware(s.firmware)

  useDocumentTitle(
    `Pressure advance - ${SITE_NAME}`,
    "Generate a pressure advance / linear advance calibration pattern for Klipper, Marlin or RepRapFirmware, with a live 3D preview.",
  )

  return (
    <Page wide>
      <PageHeader
        eyebrow="Motion"
        title={fw.term}
        actions={
          <Button
            size="sm"
            caps
            variant={advanced ? "solid" : "outline"}
            aria-pressed={advanced}
            onClick={() => setAdvanced((current) => !current)}
          >
            {advanced ? "Advanced on" : "Advanced"}
          </Button>
        }
        lede={`Print one part that sweeps ${fw.term.toLowerCase()} across a row of sharp corners, then read the best value straight off the number tab. The pattern is generated here as G-code. No slicer involved, so nothing between the setting and the print can quietly change it.`}
      />

      <div className="sticky top-14 z-30 -mx-4 mb-4 flex items-center justify-between gap-3 border-b border-line bg-ink-950/95 px-4 py-2 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:hidden">
        <span className="text-2xs uppercase tracking-widest text-fg-subtle">
          {g.patternCount} patterns · {fmtMm(g.fitWidth)} × {fmtMm(g.fitHeight)}
        </span>
        {hasErrors ? (
          <Badge tone="danger">check settings</Badge>
        ) : (
          <Badge tone="accent">
            {fw.abbr} {g.paValues[0]} - {g.paValues[g.paValues.length - 1]}
          </Badge>
        )}
      </div>

      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
        <div className="min-w-0 space-y-6">
          <PrinterPanel advanced={advanced} />
          <SweepPanel advanced={advanced} />
          <PrintPanel advanced={advanced} />
          <ScriptsPanel />
          <ResultPanel />
        </div>

        <div className="min-w-0 space-y-6 lg:sticky lg:top-6">
          <PreviewPanel />
          <OutputPanel />
        </div>
      </div>
    </Page>
  )
}
