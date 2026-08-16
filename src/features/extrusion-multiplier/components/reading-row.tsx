import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { IconClose } from "~/components/ui/icons"
import { NumberInput } from "~/components/ui/number-input"
import type { ReadingRow as ReadingRowValue } from "../atoms"
import { DISPLAY_DECIMALS, type LengthUnit } from "../units"

const UNIT_NAME: Record<LengthUnit, string> = { mm: "millimetres", in: "inches" }

/**
 * Step/bounds in the display unit. A 0–10 mm wall becomes 0–~0.4 in, and an
 * inch instrument's finer step (0.0001 in vs 0.001 mm) needs its own scale —
 * these are not just the mm values divided through, they're what feels right
 * to nudge with the stepper buttons in each unit.
 */
const BOUNDS: Record<LengthUnit, { readonly step: number; readonly min: number; readonly max: number }> = {
  mm: { step: 0.001, min: 0.01, max: 10 },
  in: { step: 0.0001, min: 0.0004, max: 0.4 },
}

/**
 * One reading in a wall's list. Rendered as a list item so the wall's
 * readings form a real `<ul>`, and identified by position — the underlying
 * data model is positional (`ReadingsBySide[side][index]`), not entity-based.
 * `value` and `onChange` are already in the display unit; the parent
 * converts to and from canonical mm at the boundary.
 */
export const ReadingRow = ({
  id,
  wallLabel,
  index,
  value,
  unit,
  rejected,
  onChange,
  onRemove,
  onEnter,
}: {
  readonly id: string
  readonly wallLabel: string
  readonly index: number
  readonly value: ReadingRowValue
  readonly unit: LengthUnit
  readonly rejected: boolean
  readonly onChange: (value: ReadingRowValue) => void
  readonly onRemove: () => void
  readonly onEnter: () => void
}) => (
  <li className="flex items-center gap-1.5">
    <NumberInput
      id={id}
      label={`${wallLabel} wall, reading ${index + 1}, ${UNIT_NAME[unit]}`}
      hideLabel
      value={value}
      onValueChange={onChange}
      step={BOUNDS[unit].step}
      min={BOUNDS[unit].min}
      max={BOUNDS[unit].max}
      decimals={DISPLAY_DECIMALS[unit]}
      {...(rejected
        ? {
            description: "Flagged as an outlier by the analyser and left out of the average.",
            inputClassName: "line-through opacity-50",
          }
        : {})}
      onKeyDown={(event) => {
        if (event.key === "Enter") onEnter()
      }}
      className="flex-1"
    />
    {rejected ? (
      <Badge tone="warn" className="shrink-0">
        excluded
      </Badge>
    ) : null}
    <Button
      variant="ghost"
      size="icon"
      aria-label={`Remove reading ${index + 1}`}
      onClick={onRemove}
      className="shrink-0"
    >
      <IconClose />
    </Button>
  </li>
)
