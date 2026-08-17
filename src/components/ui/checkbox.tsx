import { Checkbox } from "@base-ui/react/checkbox"
import { useId, type ReactNode } from "react"
import { cn } from "~/lib/cn"
import { IconCheck } from "./icons"

export interface CheckboxInputProps {
  readonly label: ReactNode
  readonly checked: boolean
  readonly onCheckedChange: (checked: boolean) => void
  readonly description?: ReactNode
  readonly disabled?: boolean
  readonly className?: string
}

/**
 * A checkbox with its label as the click target.
 *
 * The row is padded to a finger-sized hit area on coarse pointers without
 * changing the visual box, which stays 16px so a column of them still reads as
 * a dense settings list.
 */
export const CheckboxInput = ({
  label,
  checked,
  onCheckedChange,
  description,
  disabled = false,
  className,
}: CheckboxInputProps) => {
  const id = useId()
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <div className="flex items-center gap-2 max-md:min-h-11">
        <Checkbox.Root
          id={id}
          checked={checked}
          onCheckedChange={onCheckedChange}
          disabled={disabled}
          className={cn(
            "flex size-4 shrink-0 items-center justify-center border border-line-strong bg-ink-900 transition-colors",
            "hover:border-amber-500 data-[checked]:border-amber-400 data-[checked]:bg-amber-400",
            "disabled:pointer-events-none disabled:opacity-40",
          )}
        >
          <Checkbox.Indicator className="text-ink-950">
            <IconCheck className="text-[10px]" />
          </Checkbox.Indicator>
        </Checkbox.Root>
        <label
          htmlFor={id}
          className={cn(
            "cursor-pointer text-2xs uppercase leading-snug tracking-widest text-fg-muted select-none",
            disabled && "opacity-40",
          )}
        >
          {label}
        </label>
      </div>
      {description === undefined ? null : (
        <p className="text-2xs leading-snug text-fg-subtle">{description}</p>
      )}
    </div>
  )
}
