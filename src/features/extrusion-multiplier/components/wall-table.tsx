import { Badge } from "~/components/ui/badge"
import type { SideAnalysis } from "../analyze"
import { fmtLength, fmtSignedLength } from "../format"
import { UNIT_LABEL, type LengthUnit } from "../units"

const th = "px-2 py-1.5 text-2xs uppercase tracking-widest text-fg-muted"
const td = "px-2 py-1.5 tabular-nums text-fg-muted"

/** Per-wall breakdown. Horizontally scrollable so it survives a 320px viewport. */
export const WallTable = ({
  sides,
  unit,
}: {
  readonly sides: ReadonlyArray<SideAnalysis>
  readonly unit: LengthUnit
}) => (
  <div tabIndex={0} aria-label="Per-wall measurement table, scrollable" className="overflow-x-auto border border-line">
    <table className="w-full min-w-[28rem] border-collapse text-xs">
      <caption className="sr-only">Per-wall measurement summary</caption>
      <thead>
        <tr className="border-b border-line text-left">
          <th scope="col" className={`sticky left-0 bg-surface text-left ${th}`}>
            Wall
          </th>
          <th scope="col" className={th}>
            n
          </th>
          <th scope="col" className={th}>
            Mean ({UNIT_LABEL[unit]})
          </th>
          <th scope="col" className={th}>
            SD ({UNIT_LABEL[unit]})
          </th>
          <th scope="col" className={th}>
            Deviation ({UNIT_LABEL[unit]})
          </th>
        </tr>
      </thead>
      <tbody>
        {sides.map((side) => (
          <tr key={side.id} className="border-b border-line/60 last:border-b-0">
            <th scope="row" className="sticky left-0 bg-surface px-2 py-1.5 text-left font-normal text-fg">
              <span className="flex items-center gap-1.5">
                {side.label}
                {side.isOutlying ? <Badge tone="warn">outlier</Badge> : null}
              </span>
            </th>
            <td className={td}>{side.keptCount}</td>
            <td className={td}>{side.mean === null ? "\u2014" : fmtLength(side.mean, unit)}</td>
            <td className={td}>{side.stdDev === null ? "\u2014" : fmtLength(side.stdDev, unit)}</td>
            <td className={td}>
              {side.deviation === null ? "\u2014" : fmtSignedLength(side.deviation, unit)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)
