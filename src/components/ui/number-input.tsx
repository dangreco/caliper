import { Field } from "@base-ui/react/field"
import { NumberField } from "@base-ui/react/number-field"
import type { ReactNode } from "react"
import { cn } from "~/lib/cn"
import { IconMinus, IconPlus } from "./icons"

const controlStyles =
  "flex size-9 shrink-0 items-center justify-center border-line text-fg-subtle transition-colors hover:bg-ink-750 hover:text-fg disabled:pointer-events-none disabled:opacity-30 max-md:size-11"

export interface NumberInputProps {
  readonly label: ReactNode
  readonly value: number | null
  readonly onValueChange: (value: number | null) => void
  readonly step?: number
  readonly smallStep?: number
  readonly largeStep?: number
  readonly min?: number
  readonly max?: number
  readonly unit?: string
  readonly description?: ReactNode
  readonly placeholder?: string
  readonly id?: string
  readonly name?: string
  readonly disabled?: boolean
  readonly required?: boolean
  /** Digits shown once the field loses focus. Typing is never reformatted. */
  readonly decimals?: number
  readonly className?: string
  readonly inputClassName?: string
  /** Hides the label visually but keeps it for assistive tech. */
  readonly hideLabel?: boolean
  readonly autoFocus?: boolean
  readonly onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void
}

/**
 * A labelled numeric input.
 *
 * Wraps Base UI's `NumberField` inside a `Field` so the label, description and
 * validity message are associated with the control automatically — no manual
 * `htmlFor`/`aria-describedby` bookkeeping to get out of sync.
 *
 * The stepper buttons stay visible rather than appearing on hover: they are the
 * only affordance on touch, where there is no hover to reveal them.
 */
export const NumberInput = ({
  label,
  value,
  onValueChange,
  step = 0.01,
  smallStep,
  largeStep,
  min,
  max,
  unit,
  description,
  placeholder,
  id,
  name,
  disabled,
  required,
  decimals = 3,
  className,
  inputClassName,
  hideLabel = false,
  autoFocus,
  onKeyDown,
}: NumberInputProps) => (
  <Field.Root className={cn("flex flex-col gap-1.5", className)} disabled={disabled}>
    <Field.Label
      className={cn(
        "text-2xs uppercase tracking-widest text-fg-muted",
        hideLabel && "sr-only",
      )}
    >
      {label}
      {unit === undefined ? null : (
        <span className="ml-1.5 normal-case tracking-normal text-fg-subtle">
          {" "}
          (in {unit})
        </span>
      )}
    </Field.Label>

    <NumberField.Root
      value={value}
      onValueChange={onValueChange}
      step={step}
      {...(smallStep === undefined ? {} : { smallStep })}
      {...(largeStep === undefined ? {} : { largeStep })}
      {...(min === undefined ? {} : { min })}
      {...(max === undefined ? {} : { max })}
      {...(id === undefined ? {} : { id })}
      {...(name === undefined ? {} : { name })}
      disabled={disabled ?? false}
      required={required ?? false}
      format={{ maximumFractionDigits: decimals }}
      className="w-full"
    >
      <NumberField.Group className="flex w-full items-stretch border border-line bg-ink-900 transition-colors focus-within:border-amber-500 has-disabled:opacity-40">
        <NumberField.Decrement
          className={cn(controlStyles, "border-r")}
          aria-label="Decrease"
        >
          <IconMinus />
        </NumberField.Decrement>
        <NumberField.Input
          placeholder={placeholder ?? ""}
          autoFocus={autoFocus ?? false}
          {...(onKeyDown === undefined ? {} : { onKeyDown })}
          size={1}
          className={cn(
            "min-w-0 flex-1 bg-transparent px-2 py-1.5 text-center text-sm text-fg tabular-nums",
            "outline-none placeholder:text-ink-400",
            inputClassName,
          )}
        />
        <NumberField.Increment
          className={cn(controlStyles, "border-l")}
          aria-label="Increase"
        >
          <IconPlus />
        </NumberField.Increment>
      </NumberField.Group>
    </NumberField.Root>

    {description === undefined ? null : (
      <Field.Description className="text-2xs leading-snug text-fg-subtle">
        {description}
      </Field.Description>
    )}
  </Field.Root>
)
