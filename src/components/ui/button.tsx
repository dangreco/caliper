import { cva, type VariantProps } from "class-variance-authority"
import type { ButtonHTMLAttributes, Ref } from "react"
import { cn } from "~/lib/cn"

export const buttonStyles = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap",
    "border font-medium select-none",
    "transition-[background-color,border-color,color] duration-100 ease-out-quint",
    "disabled:pointer-events-none disabled:opacity-40",
    // Touch targets stay finger-sized on coarse pointers without bloating the
    // dense desktop layout.
    "max-md:min-h-11",
  ],
  {
    variants: {
      variant: {
        solid:
          "border-amber-400 bg-amber-400 text-ink-950 hover:border-amber-300 hover:bg-amber-300 active:bg-amber-500",
        outline:
          "border-line bg-transparent text-fg hover:border-line-strong hover:bg-ink-800 active:bg-ink-750",
        ghost:
          "border-transparent bg-transparent text-fg-muted hover:bg-ink-800 hover:text-fg active:bg-ink-750",
        danger:
          "border-danger/35 bg-transparent text-danger hover:border-danger/60 hover:bg-danger/10",
      },
      size: {
        xs: "h-7 rounded-xs px-2 text-2xs",
        sm: "h-8 rounded-sm px-3 text-xs",
        md: "h-10 rounded-sm px-4 text-sm",
        icon: "size-8 rounded-xs p-0",
      },
      caps: {
        true: "uppercase tracking-widest",
        false: "",
      },
    },
    defaultVariants: { variant: "outline", size: "sm", caps: false },
  },
)

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonStyles> {
  readonly ref?: Ref<HTMLButtonElement>
}

export const Button = ({
  className,
  variant,
  size,
  caps,
  type = "button",
  ...props
}: ButtonProps) => (
  <button
    type={type}
    className={cn(buttonStyles({ variant, size, caps }), className)}
    {...props}
  />
)
