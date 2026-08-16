import { cva, type VariantProps } from "class-variance-authority"
import type { HTMLAttributes } from "react"
import { cn } from "~/lib/cn"

const badgeStyles = cva(
  "inline-flex items-center gap-1 border px-1.5 py-0.5 text-2xs uppercase leading-none tracking-widest rounded-xs",
  {
    variants: {
      tone: {
        neutral: "border-line-strong text-fg-subtle",
        accent: "border-amber-600 bg-amber-900/40 text-amber-200",
        live: "border-ok/40 bg-ok/10 text-ok",
        warn: "border-warn/40 bg-warn/10 text-warn",
        danger: "border-danger/40 bg-danger/10 text-danger",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
)

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeStyles> {}

export const Badge = ({ className, tone, ...props }: BadgeProps) => (
  <span className={cn(badgeStyles({ tone }), className)} {...props} />
)
