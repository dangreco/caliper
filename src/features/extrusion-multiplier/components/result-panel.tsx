import { useAtomSet, useAtomValue } from "@effect-atom/atom-react"
import { Button } from "~/components/ui/button"
import { Panel, PanelBody, PanelHeader } from "~/components/ui/panel"
import { analysisAtom, hasReadingsAtom, loadSampleAtom, measurementUnitAtom } from "../atoms"
import { AnswerCard } from "./answer-card"
import { AxisComparison } from "./axis-comparison"
import { DiagnosticsList } from "./diagnostics-list"
import { StatsDetail } from "./stats-detail"
import { WallTable } from "./wall-table"

export const ResultPanel = () => {
  const analysis = useAtomValue(analysisAtom)
  const hasReadings = useAtomValue(hasReadingsAtom)
  const unit = useAtomValue(measurementUnitAtom)
  const loadSample = useAtomSet(loadSampleAtom)

  return (
    <Panel as="section" aria-labelledby="em-result-heading" className="flex flex-col">
      <PanelHeader title="Result" titleId="em-result-heading" />
      <PanelBody className="flex flex-col gap-4">
        {hasReadings && analysis.wall !== null && analysis.multiplier !== null ? (
          <>
            <AnswerCard multiplier={analysis.multiplier} wall={analysis.wall} unit={unit} />
            <AxisComparison axis={analysis.axis} unit={unit} />
            <StatsDetail wall={analysis.wall} unit={unit} />
            <WallTable sides={analysis.sides} unit={unit} />
          </>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-xs leading-relaxed text-fg-muted">
              Once you enter at least one wall reading, this panel fills in with the suggested
              extrusion multiplier, its 95% confidence interval, a per-wall breakdown, and any
              measurement problems worth knowing about before you trust the number.
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => loadSample()}
              className="self-start"
            >
              Load sample data
            </Button>
          </div>
        )}
        <DiagnosticsList diagnostics={analysis.diagnostics} />
      </PanelBody>
    </Panel>
  )
}
