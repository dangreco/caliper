import { Slider } from "@base-ui/react/slider"
import type { ReactNode } from "react"
import { cn } from "~/lib/cn"

export interface SliderInputProps {
  readonly label: string
  readonly value: number
  readonly onValueChange: (value: number) => void
  readonly min: number
  readonly max: number
  readonly step?: number
  /** Rendered next to the label: the current value in human terms. */
  readonly readout?: ReactNode
  readonly disabled?: boolean
  readonly className?: string
}

export const SliderInput = ({
  label,
  value,
  onValueChange,
  min,
  max,
  step = 1,
  readout,
  disabled = false,
  className,
}: SliderInputProps) => (
  <Slider.Root
    value={value}
    onValueChange={(next) => onValueChange(Array.isArray(next) ? (next[0] ?? min) : next)}
    min={min}
    max={max}
    step={step}
    disabled={disabled}
    className={cn("flex min-w-0 flex-col gap-1.5", className)}
  >
    <div className="flex items-baseline justify-between gap-3">
      <Slider.Value className="sr-only" />
      <span className="text-2xs uppercase tracking-widest text-fg-muted">{label}</span>
      {readout === undefined ? null : (
        <span className="text-2xs tabular-nums text-amber-300">{readout}</span>
      )}
    </div>
    <Slider.Control className="flex h-6 w-full touch-none items-center select-none">
      <Slider.Track className="h-0.5 w-full bg-ink-700">
        <Slider.Indicator className="bg-amber-500" />
        <Slider.Thumb
          className={cn(
            "size-3.5 border border-amber-300 bg-ink-900 transition-colors",
            "hover:bg-amber-900 data-[dragging]:bg-amber-400",
            disabled && "opacity-40",
          )}
          aria-label={label}
        />
      </Slider.Track>
    </Slider.Control>
  </Slider.Root>
)
