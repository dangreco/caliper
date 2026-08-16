import { Field } from "@base-ui/react/field"
import { Select } from "@base-ui/react/select"
import type { ReactNode } from "react"
import { cn } from "~/lib/cn"
import { IconCheck, IconChevronDown } from "./icons"

export interface SelectOption<T extends string> {
  readonly value: T
  readonly label: ReactNode
  readonly hint?: ReactNode
}

export interface SelectInputProps<T extends string> {
  readonly label: ReactNode
  readonly value: T
  readonly onValueChange: (value: T) => void
  readonly options: ReadonlyArray<SelectOption<T>>
  readonly description?: ReactNode
  readonly className?: string
  readonly hideLabel?: boolean
}

export const SelectInput = <T extends string>({
  label,
  value,
  onValueChange,
  options,
  description,
  className,
  hideLabel = false,
}: SelectInputProps<T>) => (
  <Field.Root className={cn("flex flex-col gap-1.5", className)}>
    <Field.Label
      className={cn("text-2xs uppercase tracking-widest text-fg-muted", hideLabel && "sr-only")}
    >
      {label}
    </Field.Label>

    <Select.Root
      value={value}
      onValueChange={(next) => onValueChange(next as T)}
      items={options.map((opt) => ({ value: opt.value, label: opt.label }))}
    >
      <Select.Trigger className="flex h-9 w-full items-center justify-between gap-2 border border-line bg-ink-900 px-2 text-sm text-fg transition-colors hover:border-line-strong data-[popup-open]:border-amber-500 max-md:h-11">
        <Select.Value />
        <Select.Icon className="text-fg-subtle">
          <IconChevronDown />
        </Select.Icon>
      </Select.Trigger>

      <Select.Portal>
        <Select.Positioner sideOffset={4} alignItemWithTrigger={false} className="z-50">
          <Select.Popup className="min-w-[var(--anchor-width)] border border-line-strong bg-ink-850 py-1 shadow-[0_8px_24px_rgba(0,0,0,0.6)] data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 transition-opacity duration-100">
            {options.map((opt) => (
              <Select.Item
                key={opt.value}
                value={opt.value}
                className="flex cursor-default items-center gap-2 px-2 py-1.5 text-sm text-fg-muted outline-none data-highlighted:bg-ink-750 data-highlighted:text-fg data-selected:text-amber-300"
              >
                <span className="flex w-4 shrink-0 justify-center text-amber-300">
                  <Select.ItemIndicator>
                    <IconCheck />
                  </Select.ItemIndicator>
                </span>
                <Select.ItemText>{opt.label}</Select.ItemText>
                {opt.hint === undefined ? null : (
                  <span className="ml-auto pl-3 text-2xs text-fg-subtle">{opt.hint}</span>
                )}
              </Select.Item>
            ))}
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>

    {description === undefined ? null : (
      <Field.Description className="text-2xs leading-snug text-fg-subtle">
        {description}
      </Field.Description>
    )}
  </Field.Root>
)
