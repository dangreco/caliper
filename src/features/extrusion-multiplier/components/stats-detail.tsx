import { Collapsible } from "@base-ui/react/collapsible"
import { IconChevronRight } from "~/components/ui/icons"
import type { WallEstimate } from "../analyze"
import { fmtLength, fmtPercent } from "../format"
import type { LengthUnit } from "../units"

const Stat = ({ label, value }: { readonly label: string; readonly value: string }) => (
  <div>
    <dt className="text-2xs uppercase tracking-widest text-fg-subtle">{label}</dt>
    <dd className="tabular-nums text-fg">{value}</dd>
  </div>
)

/** The uncertainty budget behind the headline number, for anyone who wants to audit it. */
export const StatsDetail = ({
  wall,
  unit,
}: {
  readonly wall: WallEstimate
  readonly unit: LengthUnit
}) => (
  <Collapsible.Root className="border-b border-line pb-4">
    <Collapsible.Trigger className="group flex w-full items-center gap-1.5 text-2xs uppercase tracking-widest text-fg-muted transition-colors hover:text-fg">
      <IconChevronRight className="shrink-0 transition-transform group-data-[panel-open]:rotate-90" />
      Statistics detail
    </Collapsible.Trigger>
    <Collapsible.Panel className="pt-3">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3">
        <Stat label="Walls used" value={`${wall.wallsUsed} of 4`} />
        <Stat label="Readings used" value={String(wall.readingsUsed)} />
        <Stat label="Between-wall uncertainty" value={fmtLength(wall.statisticalUncertainty, unit)} />
        <Stat label="Resolution uncertainty" value={fmtLength(wall.resolutionUncertainty, unit)} />
        <Stat label="Combined uncertainty" value={fmtLength(wall.combinedUncertainty, unit)} />
        <Stat
          label="Effective degrees of freedom"
          value={wall.effectiveDf >= 1000 ? "\u2265 1000" : String(wall.effectiveDf)}
        />
        <Stat label="Relative precision" value={`\u00b1${fmtPercent(wall.relativePrecision, 2)}`} />
      </dl>
    </Collapsible.Panel>
  </Collapsible.Root>
)
