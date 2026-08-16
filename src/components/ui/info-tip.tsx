import { Tooltip } from "@base-ui/react/tooltip"
import type { ReactNode } from "react"
import { cn } from "~/lib/cn"

/**
 * A help affordance that works without a pointer.
 *
 * Rendered as a real `<button>` so it is reachable by keyboard and announced by
 * screen readers; Base UI opens the tooltip on focus as well as hover, and the
 * same text is exposed as the button's accessible description.
 */
export const InfoTip = ({
  label,
  children,
  className,
}: {
  /** What the tip explains, e.g. "target extrusion width". */
  readonly label: string
  readonly children: ReactNode
  readonly className?: string
}) => (
  <Tooltip.Root>
    <Tooltip.Trigger
      className={cn(
        "inline-flex size-4 shrink-0 items-center justify-center rounded-full border border-line-strong align-middle text-[9px] leading-none text-fg-subtle transition-colors hover:border-amber-500 hover:text-amber-300 data-[popup-open]:border-amber-500 data-[popup-open]:text-amber-300",
        className,
      )}
      aria-label={`About ${label}`}
    >
      ?
    </Tooltip.Trigger>
    <Tooltip.Portal>
      <Tooltip.Positioner side="top" sideOffset={6} className="z-50 max-w-[min(20rem,90vw)]">
        <Tooltip.Popup className="border border-line-strong bg-ink-800 px-2.5 py-1.5 text-2xs leading-relaxed text-fg-muted shadow-[0_8px_24px_rgba(0,0,0,0.6)] transition-opacity duration-100 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0">
          {children}
        </Tooltip.Popup>
      </Tooltip.Positioner>
    </Tooltip.Portal>
  </Tooltip.Root>
)
