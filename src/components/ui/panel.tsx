import { cva, type VariantProps } from "class-variance-authority"
import type { HTMLAttributes, ReactNode } from "react"
import { cn } from "~/lib/cn"

const panelStyles = cva("min-w-0 border bg-surface", {
  variants: {
    tone: {
      default: "border-line",
      accent: "border-amber-700/60 bg-amber-900/20",
      quiet: "border-line/60 bg-transparent",
    },
    radius: { none: "rounded-none", sm: "rounded-sm" },
  },
  defaultVariants: { tone: "default", radius: "sm" },
})

export interface PanelProps
  extends HTMLAttributes<HTMLElement>,
    VariantProps<typeof panelStyles> {
  /** Defaults to `section`; pass `article`/`div` when the semantics differ. */
  readonly as?: "section" | "article" | "div" | "aside"
}

export const Panel = ({ as: Tag = "section", className, tone, radius, ...props }: PanelProps) => (
  <Tag className={cn(panelStyles({ tone, radius }), className)} {...props} />
)

/**
 * A panel's title bar. `id` is wired to the panel's `aria-labelledby` by the
 * caller — the header renders the heading element itself so the document
 * outline stays correct.
 */
export const PanelHeader = ({
  title,
  titleId,
  level = 2,
  meta,
  actions,
  className,
}: {
  readonly title: ReactNode
  readonly titleId?: string
  readonly level?: 2 | 3
  readonly meta?: ReactNode
  readonly actions?: ReactNode
  readonly className?: string
}) => {
  const Heading = level === 2 ? "h2" : "h3"
  return (
    <div
      className={cn(
        "flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-3 py-2",
        className,
      )}
    >
      <Heading
        id={titleId}
        className="text-2xs font-medium uppercase tracking-widest text-fg-muted"
      >
        {title}
      </Heading>
      {meta ? <span className="text-2xs text-fg-subtle">{meta}</span> : null}
      {actions ? <div className="ml-auto flex items-center gap-1">{actions}</div> : null}
    </div>
  )
}

export const PanelBody = ({ className, ...props }: HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("p-3 sm:p-4", className)} {...props} />
)
