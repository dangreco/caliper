import { cva, type VariantProps } from "class-variance-authority"
import type { ReactNode } from "react"
import { cn } from "~/lib/cn"
import { IconError, IconInfo, IconWarning } from "./icons"

const calloutStyles = cva("flex gap-2.5 border-l-2 py-2 pl-2.5 pr-3", {
  variants: {
    level: {
      info: "border-l-ink-500 bg-ink-850",
      warn: "border-l-warn bg-warn/[0.07]",
      error: "border-l-danger bg-danger/[0.07]",
    },
  },
  defaultVariants: { level: "info" },
})

const ICONS = { info: IconInfo, warn: IconWarning, error: IconError } as const
const ICON_TONE = {
  info: "text-fg-subtle",
  warn: "text-warn",
  error: "text-danger",
} as const

/** Screen-reader prefix, so severity is not conveyed by colour alone. */
const PREFIX = { info: "Note", warn: "Warning", error: "Problem" } as const

export interface CalloutProps extends VariantProps<typeof calloutStyles> {
  readonly title: ReactNode
  readonly children?: ReactNode
  readonly className?: string
}

export const Callout = ({ level = "info", title, children, className }: CalloutProps) => {
  const resolved = level ?? "info"
  const Glyph = ICONS[resolved]
  return (
    <div className={cn(calloutStyles({ level }), className)}>
      <Glyph className={cn("mt-0.5 shrink-0 text-base", ICON_TONE[resolved])} />
      <div className="min-w-0 space-y-1">
        <p className="text-xs font-medium text-fg">
          <span className="sr-only">{PREFIX[resolved]}: </span>
          {title}
        </p>
        {children === undefined ? null : (
          <div className="text-2xs leading-relaxed text-fg-muted">{children}</div>
        )}
      </div>
    </div>
  )
}
