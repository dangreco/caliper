import type { ReactNode } from "react"
import { InfoTip } from "~/components/ui/info-tip"
import { NumberInput, type NumberInputProps } from "~/components/ui/number-input"
import { cn } from "~/lib/cn"

export interface SettingProps extends Omit<NumberInputProps, "value" | "onValueChange" | "label"> {
  readonly label: string
  readonly value: number
  readonly onChange: (value: number) => void
  /** Help text shown behind a `?` next to the label. */
  readonly tip?: ReactNode
}

/**
 * A numeric setting: label, optional help affordance, stepper.
 *
 * Nulls coming out of the stepper are dropped rather than propagated. These
 * are printer parameters with no meaningful empty state. Clearing the field
 * mid-edit should not blank a setting that the generator has to have.
 */
export const Setting = ({ label, value, onChange, tip, className, ...rest }: SettingProps) => (
  <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
    {tip === undefined ? null : (
      <div className="flex items-center gap-1.5">
        <span className="text-2xs uppercase tracking-widest text-fg-muted">
          {label}
          {rest.unit === undefined ? null : (
            <span className="ml-1.5 normal-case tracking-normal text-fg-subtle">
              ({rest.unit})
            </span>
          )}
        </span>
        <InfoTip label={label.toLowerCase()}>{tip}</InfoTip>
      </div>
    )}
    <NumberInput
      {...rest}
      label={label}
      hideLabel={tip !== undefined}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChange(next)
      }}
    />
  </div>
)

/** A titled group of settings inside a panel body. */
export const FieldGroup = ({
  title,
  children,
  className,
}: {
  readonly title?: ReactNode
  readonly children: ReactNode
  readonly className?: string
}) => (
  <div className={cn("min-w-0", className)}>
    {title === undefined ? null : (
      <h3 className="mb-2 text-2xs font-medium uppercase tracking-widest text-fg-subtle">
        {title}
      </h3>
    )}
    <div className="grid min-w-0 gap-4 sm:grid-cols-2">{children}</div>
  </div>
)
