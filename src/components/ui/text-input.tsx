import { Field } from "@base-ui/react/field"
import { Input } from "@base-ui/react/input"
import type { ReactNode } from "react"
import { cn } from "~/lib/cn"

export interface TextInputProps {
  readonly label: ReactNode
  readonly value: string
  readonly onValueChange: (value: string) => void
  readonly placeholder?: string
  readonly description?: ReactNode
  readonly disabled?: boolean
  readonly className?: string
  readonly hideLabel?: boolean
  /** Trailing adornment, e.g. a file extension. */
  readonly suffix?: ReactNode
}

export const TextInput = ({
  label,
  value,
  onValueChange,
  placeholder,
  description,
  disabled = false,
  className,
  hideLabel = false,
  suffix,
}: TextInputProps) => (
  <Field.Root className={cn("flex flex-col gap-1.5", className)} disabled={disabled}>
    <Field.Label
      className={cn("text-2xs uppercase tracking-widest text-fg-muted", hideLabel && "sr-only")}
    >
      {label}
    </Field.Label>
    <div className="flex items-stretch border border-line bg-ink-900 transition-colors focus-within:border-amber-500 has-disabled:opacity-40">
      <Input
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        placeholder={placeholder ?? ""}
        className="h-9 min-w-0 flex-1 bg-transparent px-2 text-sm text-fg outline-none placeholder:text-ink-400 max-md:h-11"
      />
      {suffix === undefined ? null : (
        <span className="flex shrink-0 items-center border-l border-line px-2 text-2xs text-fg-subtle">
          {suffix}
        </span>
      )}
    </div>
    {description === undefined ? null : (
      <Field.Description className="text-2xs leading-snug text-fg-subtle">
        {description}
      </Field.Description>
    )}
  </Field.Root>
)

export interface TextAreaInputProps extends Omit<TextInputProps, "suffix"> {
  readonly rows?: number
  readonly spellCheck?: boolean
}

/** Multi-line variant, used for pasted start and end scripts. */
export const TextAreaInput = ({
  label,
  value,
  onValueChange,
  placeholder,
  description,
  disabled = false,
  className,
  hideLabel = false,
  rows = 8,
  spellCheck = false,
}: TextAreaInputProps) => (
  <Field.Root className={cn("flex min-w-0 flex-col gap-1.5", className)} disabled={disabled}>
    <Field.Label
      className={cn("text-2xs uppercase tracking-widest text-fg-muted", hideLabel && "sr-only")}
    >
      {label}
    </Field.Label>
    <textarea
      value={value}
      onChange={(event) => onValueChange(event.target.value)}
      placeholder={placeholder ?? ""}
      rows={rows}
      spellCheck={spellCheck}
      disabled={disabled}
      className="w-full resize-y border border-line bg-ink-900 px-2 py-1.5 text-xs leading-relaxed text-fg outline-none transition-colors focus:border-amber-500 placeholder:text-ink-400 disabled:opacity-40"
    />
    {description === undefined ? null : (
      <Field.Description className="text-2xs leading-snug text-fg-subtle">
        {description}
      </Field.Description>
    )}
  </Field.Root>
)
