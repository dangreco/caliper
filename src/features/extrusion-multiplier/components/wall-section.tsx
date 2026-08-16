import { useAtomSet, useAtomValue } from "@effect-atom/atom-react"
import { useMemo } from "react"
import { Button } from "~/components/ui/button"
import { IconPlus } from "~/components/ui/icons"
import { Panel, PanelBody, PanelHeader } from "~/components/ui/panel"
import { cn } from "~/lib/cn"
import type { SideAnalysis } from "../analyze"
import {
  addReadingAtom,
  measurementUnitAtom,
  readingsAtom,
  removeReadingAtom,
  setReadingAtom,
} from "../atoms"
import { fmtLength } from "../format"
import type { SideAxis, SideId } from "../model"
import { fromMm, toMm } from "../units"
import { PasteReadings } from "./paste-readings"
import { ReadingRow } from "./reading-row"

interface WallMeta {
  readonly id: SideId
  readonly label: string
  readonly axis: SideAxis
  readonly hint: string
}

/**
 * A row's DOM id, shared between the row that owns it and the focus lookup
 * that runs after Enter appends a new one — the two MUST stay in lockstep.
 */
const readingInputId = (side: SideId, index: number): string => `em-reading-${side}-${index}`

export const WallSection = ({
  meta,
  analysis,
  active,
  onActivate,
  onDeactivate,
}: {
  readonly meta: WallMeta
  readonly analysis: SideAnalysis
  readonly active: boolean
  readonly onActivate: () => void
  readonly onDeactivate: () => void
}) => {
  const rows = useAtomValue(readingsAtom, (r) => r[meta.id] ?? [])
  const unit = useAtomValue(measurementUnitAtom)
  const setReading = useAtomSet(setReadingAtom)
  const addReading = useAtomSet(addReadingAtom)
  const removeReading = useAtomSet(removeReadingAtom)

  const rejectedByRow = useMemo(() => {
    let filteredIndex = 0
    return rows.map((value) => {
      if (value === null || !Number.isFinite(value) || value <= 0 || value > 10) return false
      const rejected = analysis.rejectedMask[filteredIndex] ?? false
      filteredIndex += 1
      return rejected
    })
  }, [rows, analysis.rejectedMask])

  const focusRow = (index: number) => {
    requestAnimationFrame(() => {
      document.getElementById(readingInputId(meta.id, index))?.focus()
    })
  }

  const handleAdd = () => {
    const nextIndex = rows.length
    addReading(meta.id)
    focusRow(nextIndex)
  }

  const headingId = `em-wall-${meta.id}-heading`

  return (
    <Panel
      as="section"
      aria-labelledby={headingId}
      onPointerEnter={onActivate}
      onPointerLeave={onDeactivate}
      onFocusCapture={onActivate}
      onBlurCapture={onDeactivate}
      className={cn("flex flex-col transition-colors", active && "border-amber-600/70")}
    >
      <PanelHeader title={meta.label} titleId={headingId} meta={meta.hint} />
      <PanelBody className="flex flex-col gap-3">
        <dl className="flex flex-wrap gap-x-4 gap-y-1 text-2xs text-fg-subtle">
          <div className="flex gap-1">
            <dt className="text-fg-muted">n</dt>
            <dd className="tabular-nums">
              {analysis.keptCount}
              {analysis.count > analysis.keptCount ? (
                <span className="ml-1 text-fg-subtle line-through">
                  +{analysis.count - analysis.keptCount}
                </span>
              ) : null}
            </dd>
          </div>
          <div className="flex gap-1">
            <dt className="text-fg-muted">mean</dt>
            <dd className="tabular-nums">
              {analysis.mean === null ? "\u2014" : fmtLength(analysis.mean, unit)}
            </dd>
          </div>
          <div className="flex gap-1">
            <dt className="text-fg-muted">range</dt>
            <dd className="tabular-nums">
              {analysis.range === null ? "\u2014" : fmtLength(analysis.range, unit)}
            </dd>
          </div>
        </dl>

        <ul className="flex flex-col gap-1.5">
          {rows.map((value, index) => (
            <ReadingRow
              key={index}
              id={readingInputId(meta.id, index)}
              wallLabel={meta.label}
              index={index}
              unit={unit}
              value={value === null ? null : fromMm(value, unit)}
              rejected={rejectedByRow[index] ?? false}
              onChange={(next) =>
                setReading({ side: meta.id, index, value: next === null ? null : toMm(next, unit) })
              }
              onRemove={() => removeReading({ side: meta.id, index })}
              onEnter={() => {
                if (index === rows.length - 1 && value !== null) handleAdd()
              }}
            />
          ))}
        </ul>

        <div className="flex flex-wrap items-center gap-3">
          <Button size="xs" variant="outline" onClick={handleAdd}>
            <IconPlus />
            Add reading
          </Button>
          <PasteReadings side={meta.id} unit={unit} />
        </div>
      </PanelBody>
    </Panel>
  )
}
