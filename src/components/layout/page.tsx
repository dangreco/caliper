import type { ReactNode } from "react"
import { cn } from "~/lib/cn"

/**
 * Standard page frame: a bounded reading column with consistent gutters.
 * `wide` is for tool pages that carry a two-column working area.
 */
export const Page = ({
  children,
  wide = false,
  className,
}: {
  readonly children: ReactNode
  readonly wide?: boolean
  readonly className?: string
}) => (
  <div
    className={cn(
      "mx-auto w-full px-4 py-8 sm:px-6 sm:py-10 lg:py-12",
      wide ? "max-w-6xl" : "max-w-3xl",
      className,
    )}
  >
    {children}
  </div>
)

export const PageHeader = ({
  eyebrow,
  title,
  lede,
  actions,
  className,
}: {
  readonly eyebrow?: ReactNode
  readonly title: ReactNode
  readonly lede?: ReactNode
  readonly actions?: ReactNode
  readonly className?: string
}) => (
  <header className={cn("mb-8", className)}>
    {eyebrow === undefined ? null : (
      <p className="mb-2 text-2xs uppercase tracking-widest text-amber-400">{eyebrow}</p>
    )}
    <div className="flex flex-wrap items-end justify-between gap-4">
      <h1 className="text-balance text-xl font-semibold tracking-tight text-fg sm:text-2xl">
        {title}
      </h1>
      {actions === undefined ? null : <div className="flex gap-2">{actions}</div>}
    </div>
    {lede === undefined ? null : (
      <p className="mt-3 max-w-prose text-pretty text-sm leading-relaxed text-fg-muted">
        {lede}
      </p>
    )}
  </header>
)

/**
 * Long-form typography for legal and reference pages.
 *
 * Deliberately hand-rolled rather than pulled from a plugin: the monospace
 * type scale needs tighter measure and looser leading than a prose plugin's
 * defaults, and there are only a handful of elements to cover.
 */
export const Prose = ({
  children,
  className,
}: {
  readonly children: ReactNode
  readonly className?: string
}) => (
  <div
    className={cn(
      "max-w-prose text-sm leading-relaxed text-fg-muted",
      "[&_h2]:mb-2 [&_h2]:mt-9 [&_h2]:text-sm [&_h2]:font-semibold [&_h2]:uppercase [&_h2]:tracking-widest [&_h2]:text-fg",
      "[&_h3]:mb-2 [&_h3]:mt-6 [&_h3]:text-xs [&_h3]:font-semibold [&_h3]:uppercase [&_h3]:tracking-widest [&_h3]:text-fg-muted",
      "[&_p]:my-3",
      "[&_ul]:my-3 [&_ul]:list-none [&_ul]:space-y-1.5 [&_ul]:pl-0",
      "[&_ul>li]:relative [&_ul>li]:pl-4 [&_ul>li]:before:absolute [&_ul>li]:before:left-0 [&_ul>li]:before:text-amber-500 [&_ul>li]:before:content-['—']",
      "[&_ol]:my-3 [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-5 [&_ol]:marker:text-amber-500",
      "[&_a]:text-amber-300 [&_a]:underline [&_a]:decoration-amber-700 [&_a]:underline-offset-2 hover:[&_a]:decoration-amber-300",
      "[&_strong]:font-semibold [&_strong]:text-fg",
      "[&_code]:border [&_code]:border-line [&_code]:bg-ink-850 [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-xs [&_code]:text-amber-200",
      "[&_dl]:my-3 [&_dt]:mt-3 [&_dt]:font-semibold [&_dt]:text-fg [&_dd]:ml-0",
      className,
    )}
  >
    {children}
  </div>
)

/** Last-updated stamp for policy documents. */
export const DocumentMeta = ({ updated }: { readonly updated: string }) => (
  <p className="mb-8 border-y border-line py-2 text-2xs uppercase tracking-widest text-fg-subtle">
    Last updated{" "}
    <time dateTime={updated} className="text-fg-muted">
      {new Date(`${updated}T00:00:00Z`).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      })}
    </time>
  </p>
)
