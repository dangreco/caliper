import { Link } from "@tanstack/react-router"
import { cn } from "~/lib/cn"
import { Page, PageHeader } from "~/components/layout/page"
import { Badge } from "~/components/ui/badge"
import { buttonStyles } from "~/components/ui/button"
import { IconGitHub } from "~/components/ui/icons"
import { Panel, PanelBody, PanelHeader } from "~/components/ui/panel"
import { LICENSE, REPO_URL, SITE_NAME } from "~/data/site"
import { TOOL_GROUPS, type Tool } from "~/data/tools"
import { useDocumentTitle } from "~/lib/use-document-title"

/**
 * What each planned tool will ask the user to go and measure. Kept out of
 * `src/data/tools.ts` because it is presentation copy for this one page, not
 * catalogue metadata used by routing or the sidebar.
 */
const needsFor = (slug: string): ReadonlyArray<string> => {
  switch (slug) {
    case "max-volumetric-flow":
      return [
        "A flow-rate ramp print — a single wall that speeds up steadily over its height.",
        "The nozzle diameter and layer height you sliced it with.",
        "The height (or time into the print) where the wall starts thinning, skipping, or ticking.",
      ]
    case "pressure-advance":
      return [
        "A printed pressure advance (or linear advance) tower.",
        "The band spacing the tower was sliced with.",
        "The height, in mm, of the band where corners look sharpest with the least bulging.",
      ]
    case "retraction":
      return [
        "A retraction test tower that sweeps distance and speed across its bands.",
        "Your print temperature and filament.",
        "The band where stringing stops without leaving blobs at the retract point.",
      ]
    case "input-shaping":
      return [
        "A ringing tower printed at a fixed speed with a single sharp direction change.",
        "The print speed used, and which axis you are shaping.",
        "The spacing between ghosting artefacts, measured with calipers.",
      ]
    case "temperature-tower":
      return [
        "A printed temperature tower spanning your filament's rated range.",
        "A 1–5 score per band for bridging, stringing, layer adhesion, and surface finish.",
        "The temperature step size the tower was sliced with.",
      ]
    case "first-layer":
      return [
        "A first-layer test patch — a thin single- or few-layer square is enough.",
        "Measured squish (actual extruded height) at several points across the patch.",
        "The first-layer height you sliced for, as a target to compare against.",
      ]
    case "dimensional-accuracy":
      return [
        "A dimensional calibration part with known nominal X/Y/Z dimensions and at least one hole or slot.",
        "Calipers to measure the printed part against its nominal dimensions.",
        "Measurements of any holes or slots, separately from the outer dimensions.",
      ]
    case "skew":
      return [
        "A skew calibration part — a part with a long diagonal in each plane you want to correct.",
        "A caliper to measure each diagonal, plus the part's nominal dimensions.",
        "Which planes (XY, XZ, YZ) your printer actually exhibits skew on.",
      ]
    default:
      return ["A printed calibration part and the measurements this tool's description asks for."]
  }
}

export const ComingSoon = ({ tool }: { readonly tool: Tool }) => {
  useDocumentTitle(`${tool.name} — ${SITE_NAME}`, tool.blurb)

  const group = TOOL_GROUPS.find((g) => g.id === tool.group)
  const needs = needsFor(tool.slug)

  return (
    <Page>
      <PageHeader
        eyebrow={group?.label ?? tool.group}
        title={tool.name}
        actions={<Badge tone="neutral">soon</Badge>}
        lede={tool.detail}
      />

      <Panel as="article" className="mb-8">
        <PanelHeader titleId="what-it-does-heading" title="What this tool will do" />
        <PanelBody className="space-y-5">
          <p className="text-pretty text-sm leading-relaxed text-fg-muted">
            {tool.blurb}. Like every tool here, it will not ask for anything exotic: you print
            one small part, take a handful of measurements with tools you probably already own,
            and type the numbers in. What comes back is a specific value to change in your
            slicer or firmware, not a vague suggestion.
          </p>
          <div>
            <h3 className="mb-2 text-2xs font-medium uppercase tracking-widest text-fg-muted">
              What you will need
            </h3>
            <ul className="flex flex-col gap-2 text-sm leading-relaxed text-fg-muted">
              {needs.map((need) => (
                <li key={need} className="flex gap-2">
                  <span aria-hidden="true" className="mt-0.5 shrink-0 text-amber-400">
                    –
                  </span>
                  <span>{need}</span>
                </li>
              ))}
            </ul>
          </div>
        </PanelBody>
      </Panel>

      <p className="mb-4 text-pretty text-sm leading-relaxed text-fg-muted">
        {SITE_NAME} is {LICENSE} — nothing here ships on a schedule, and the fastest way to
        move this tool up the list is a pull request, not a wait.
      </p>

      <div className="flex flex-col flex-wrap items-start gap-3 sm:flex-row sm:items-center">
        <Link
          to="/tools/$slug"
          params={{ slug: "extrusion-multiplier" }}
          className={cn(
            buttonStyles({ variant: "solid", size: "md", caps: true }),
            "whitespace-normal text-center",
          )}
        >
          Try extrusion multiplier — the one that&rsquo;s finished
        </Link>
        <a
          href={REPO_URL}
          target="_blank"
          rel="noreferrer noopener"
          className={cn(buttonStyles({ variant: "outline", size: "md", caps: true }))}>
          <IconGitHub aria-hidden="true" />
          Contribute on GitHub
        </a>
      </div>
    </Page>
  )
}
