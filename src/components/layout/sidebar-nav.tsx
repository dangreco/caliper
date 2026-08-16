import { Link } from "@tanstack/react-router"
import { TOOL_GROUPS, TOOLS, type ToolGroup } from "~/data/tools"
import { cn } from "~/lib/cn"
import { IconFlow, IconGeometry, IconMotion, IconThermal } from "~/components/ui/icons"

const GROUP_ICON = {
  flow: IconFlow,
  motion: IconMotion,
  thermal: IconThermal,
  geometry: IconGeometry,
} as const satisfies Record<ToolGroup, unknown>

/**
 * The tool index, rendered as a real list of links inside a landmark.
 *
 * Planned tools are rendered as links too, not disabled buttons: each has a
 * page describing what it will do, which is more useful than a dead item and
 * keeps every entry keyboard-reachable.
 */
export const SidebarNav = ({ onNavigate }: { readonly onNavigate?: () => void }) => (
  <nav aria-label="Calibration tools" className="flex flex-col gap-5">
    {TOOL_GROUPS.map((group) => {
      const tools = TOOLS.filter((t) => t.group === group.id)
      if (tools.length === 0) return null
      const Glyph = GROUP_ICON[group.id]

      return (
        <section key={group.id}>
          <h2 className="mb-1.5 flex items-center gap-1.5 px-2 text-2xs uppercase tracking-widest text-fg-subtle">
            <Glyph className="text-[13px]" />
            {group.label}
          </h2>
          <ul className="flex flex-col">
            {tools.map((tool) => (
              <li key={tool.slug}>
                <Link
                  to="/tools/$slug"
                  params={{ slug: tool.slug }}
                  onClick={onNavigate}
                  className={cn(
                    "group flex items-center gap-2 border-l-2 border-transparent py-1.5 pl-2 pr-2 text-xs transition-colors max-md:min-h-11",
                    "text-fg-muted hover:bg-ink-850 hover:text-fg",
                    "aria-[current=page]:border-l-amber-400 aria-[current=page]:bg-amber-900/25 aria-[current=page]:text-amber-100",
                  )}
                >
                  <span className="truncate">{tool.short}</span>
                  {tool.status === "planned" ? (
                    <span className="ml-auto shrink-0 text-[9px] uppercase tracking-widest text-fg-subtle">
                      soon
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )
    })}
  </nav>
)
