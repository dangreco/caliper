import { useEffect, useRef, useState } from "react"
import { Button } from "~/components/ui/button"
import type { MultiplierResult, WallEstimate } from "../analyze"
import { fmtLength, fmtMultiplier, fmtSignedPercent } from "../format"
import type { LengthUnit } from "../units"

/** The headline answer: the corrected multiplier and the intervals behind it. */
export const AnswerCard = ({
  multiplier,
  wall,
  unit,
}: {
  readonly multiplier: MultiplierResult
  readonly wall: WallEstimate
  readonly unit: LengthUnit
}) => {
  const [copied, setCopied] = useState(false)
  const timeoutRef = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current)
    },
    [],
  )

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fmtMultiplier(multiplier.next))
      setCopied(true)
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current)
      timeoutRef.current = window.setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard access denied — the value is still readable on screen */
    }
  }

  const wallHalfWidth = (wall.ci95[1] - wall.ci95[0]) / 2

  return (
    <div className="flex flex-col gap-3 border-b border-line pb-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-baseline gap-2">
          <span className="text-4xl font-semibold tabular-nums text-amber-300">
            {fmtMultiplier(multiplier.next)}
          </span>
          <span className="text-sm font-medium tabular-nums text-fg-muted">
            {fmtSignedPercent(multiplier.change)}
          </span>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={handleCopy}
          aria-label="Copy suggested multiplier to clipboard"
        >
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <p aria-live="polite" className="sr-only">
        {copied ? `Copied ${fmtMultiplier(multiplier.next)} to clipboard` : ""}
      </p>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
        <div>
          <dt className="text-2xs uppercase tracking-widest text-fg-subtle">95% CI, multiplier</dt>
          <dd className="tabular-nums text-fg">
            {fmtMultiplier(multiplier.ci95[0])} – {fmtMultiplier(multiplier.ci95[1])}
          </dd>
        </div>
        <div>
          <dt className="text-2xs uppercase tracking-widest text-fg-subtle">Measured wall</dt>
          <dd className="tabular-nums text-fg">
            {fmtLength(wall.value, unit)} ± {fmtLength(wallHalfWidth, unit)}
          </dd>
        </div>
      </dl>
    </div>
  )
}
