import { Callout } from "~/components/ui/callout"
import type { AxisComparison as AxisComparisonResult } from "../analyze"
import { fmtLength, fmtSignedLength } from "../format"
import type { LengthUnit } from "../units"

/**
 * X-pair vs Y-pair wall means. A real difference here is a mechanical
 * symptom (belt tension, squareness, a dragging axis) that no multiplier
 * can fix, so a significant result is called out with a `Callout`, not
 * just a number in a table.
 */
export const AxisComparison = ({
  axis,
  unit,
}: {
  readonly axis: AxisComparisonResult
  readonly unit: LengthUnit
}) => {
  if (axis.difference === null || axis.x === null || axis.y === null) return null

  return (
    <div className="flex flex-col gap-2 border-b border-line pb-4">
      <h3 className="text-2xs uppercase tracking-widest text-fg-muted">Axis comparison</h3>
      <dl className="grid grid-cols-3 gap-x-3 gap-y-1 text-xs">
        <div>
          <dt className="text-2xs uppercase tracking-widest text-fg-subtle">X pair</dt>
          <dd className="tabular-nums text-fg">{fmtLength(axis.x, unit)}</dd>
        </div>
        <div>
          <dt className="text-2xs uppercase tracking-widest text-fg-subtle">Y pair</dt>
          <dd className="tabular-nums text-fg">{fmtLength(axis.y, unit)}</dd>
        </div>
        <div>
          <dt className="text-2xs uppercase tracking-widest text-fg-subtle">Difference</dt>
          <dd className="tabular-nums text-fg">{fmtSignedLength(axis.difference, unit)}</dd>
        </div>
      </dl>
      {axis.significant ? (
        <Callout level="warn" title="Walls differ by axis, not by flow">
          The X-moving and Y-moving wall pairs disagree by more than measurement noise explains.
          That is a mechanical signature — belt tension, frame squareness, a dragging axis — not
          an extrusion one. A single multiplier cannot correct for it.
        </Callout>
      ) : null}
    </div>
  )
}
