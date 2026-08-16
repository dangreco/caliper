import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { IconClose } from "~/components/ui/icons"
import { NumberInput } from "~/components/ui/number-input"
import type { ReadingRow as ReadingRowValue } from "../atoms"

/**
 * One reading in a wall's list. Rendered as a list item so the wall's
 * readings form a real `<ul>`, and identified by position — the underlying
 * data model is positional (`ReadingsBySide[side][index]`), not entity-based.
 */
export const ReadingRow = ({
  id,
  wallLabel,
  index,
  value,
  rejected,
  onChange,
  onRemove,
  onEnter,
}: {
  readonly id: string
  readonly wallLabel: string
  readonly index: number
  readonly value: ReadingRowValue
  readonly rejected: boolean
  readonly onChange: (value: ReadingRowValue) => void
  readonly onRemove: () => void
  readonly onEnter: () => void
}) => (
  <li className="flex items-center gap-1.5">
    <NumberInput
      id={id}
      label={`${wallLabel} wall, reading ${index + 1}, millimetres`}
      hideLabel
      value={value}
      onValueChange={onChange}
      step={0.001}
      min={0.01}
      max={10}
      decimals={4}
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
