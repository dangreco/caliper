import { Link } from "@tanstack/react-router"
import { Page, PageHeader } from "~/components/layout/page"
import { Badge } from "~/components/ui/badge"
import { IconChevronRight, IconFlow, IconGeometry, IconMotion, IconThermal } from "~/components/ui/icons"
import { SITE_NAME } from "~/data/site"
import { TOOL_GROUPS, TOOLS, type ToolGroup } from "~/data/tools"
import { useDocumentTitle } from "~/lib/use-document-title"

const GROUP_ICON = {
  flow: IconFlow,
  motion: IconMotion,
  thermal: IconThermal,
  geometry: IconGeometry,
} as const satisfies Record<ToolGroup, unknown>

export const ToolsIndexPage = () => {
  useDocumentTitle(
    `Tools — ${SITE_NAME}`,
    "Every calibration tool in caliper, grouped by what it tunes: flow, motion, thermal, and geometry.",
  )

  return (
    <Page wide>
      <PageHeader
        eyebrow="catalogue"
        title="All tools"
        lede="One tool is finished; the rest have a page describing exactly what they will ask for and what they will return. Every slug below is a real destination, not a dead link."
      />

      {TOOL_GROUPS.map((group) => {
        const tools = TOOLS.filter((tool) => tool.group === group.id)
        if (tools.length === 0) return null
        const Glyph = GROUP_ICON[group.id]

        return (
          <section key={group.id} aria-labelledby={`group-${group.id}-heading`} className="mb-10">
            <h2
              id={`group-${group.id}-heading`}
              className="mb-4 flex items-center gap-2 text-2xs font-medium uppercase tracking-widest text-fg-muted"
            >
              <Glyph aria-hidden="true" className="text-amber-400" />
              {group.label}
            </h2>
            <ul className="divide-y divide-line border-y border-line">
              {tools.map((tool) => (
                <li key={tool.slug}>
                  <Link
                    to="/tools/$slug"
                    params={{ slug: tool.slug }}
                    className="group flex flex-col gap-2 py-4 transition-colors hover:bg-ink-850 sm:flex-row sm:items-start sm:justify-between sm:gap-6 sm:px-2"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-fg">{tool.name}</span>
                        {tool.status === "ready" ? (
                          <Badge tone="live">ready</Badge>
                        ) : (
                          <Badge tone="neutral">soon</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-pretty text-sm text-fg-muted">{tool.blurb}</p>
                      {tool.status === "planned" ? (
                        <p className="mt-1 text-pretty text-xs text-fg-subtle">{tool.detail}</p>
                      ) : null}
                    </div>
                    <IconChevronRight
                      aria-hidden="true"
                      className="mt-1 shrink-0 self-start text-fg-subtle transition-colors group-hover:text-amber-400 sm:self-center"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </Page>
  )
}
