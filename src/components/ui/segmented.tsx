import { Radio } from "@base-ui/react/radio"
import { RadioGroup } from "@base-ui/react/radio-group"
import type { ReactNode } from "react"
import { cn } from "~/lib/cn"

export interface SegmentedOption<T extends string> {
  readonly value: T
  readonly label: ReactNode
}

export interface SegmentedProps<T extends string> {
  readonly label: string
  readonly value: T
  readonly onValueChange: (value: T) => void
  readonly options: ReadonlyArray<SegmentedOption<T>>
  readonly description?: ReactNode
  readonly className?: string
  /** Wrap into a grid instead of one row, for eight-way direction pickers. */
  readonly wrap?: boolean
}

/**
 * A radio group drawn as a row of joined buttons.
 *
 * Radios rather than buttons because these are single-choice settings: arrow
 * keys move between them, the group is announced once, and the selected option
 * is exposed as such instead of as "pressed".
 */
export const Segmented = <T extends string>({
  label,
  value,
  onValueChange,
  options,
  description,
  className,
  wrap = false,
}: SegmentedProps<T>) => (
  <div className={cn("flex flex-col gap-1.5", className)}>
    <span className="text-2xs uppercase tracking-widest text-fg-muted" id={`${label}-label`}>
      {label}
    </span>
    <RadioGroup
      aria-labelledby={`${label}-label`}
      value={value}
      onValueChange={(next) => onValueChange(next as T)}
      className={cn(
        "border border-line bg-ink-900",
        wrap ? "grid grid-cols-4" : "flex w-full",
      )}
    >
      {options.map((option, index) => (
        <Radio.Root
          key={option.value}
          value={option.value}
          className={cn(
            "flex min-w-0 flex-1 items-center justify-center px-2 py-1.5 text-xs text-fg-muted",
            "transition-colors select-none hover:bg-ink-800 hover:text-fg max-md:min-h-11",
            "data-[checked]:bg-amber-400 data-[checked]:text-ink-950 data-[checked]:font-medium",
            wrap
              ? index % 4 !== 0 && "border-l border-line"
              : index !== 0 && "border-l border-line",
            wrap && index >= 4 && "border-t border-line",
          )}
        >
          {option.label}
        </Radio.Root>
      ))}
    </RadioGroup>
    {description === undefined ? null : (
      <p className="text-2xs leading-snug text-fg-subtle">{description}</p>
    )}
  </div>
)
