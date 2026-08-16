import { cn } from "~/lib/cn"
import { Link } from "@tanstack/react-router"
import { Page, PageHeader } from "~/components/layout/page"
import { Badge } from "~/components/ui/badge"
import { buttonStyles } from "~/components/ui/button"
import { IconChevronRight } from "~/components/ui/icons"
import { Panel, PanelBody } from "~/components/ui/panel"
import { LICENSE, REPO_URL, SITE_NAME, SITE_TAGLINE } from "~/data/site"
import { READY_TOOLS, TOOLS } from "~/data/tools"
import { useDocumentTitle } from "~/lib/use-document-title"

const STEPS: ReadonlyArray<{ readonly title: string; readonly body: string }> = [
  {
    title: "Print",
    body: "Slice and print the small test part the tool asks for — a cube, a tower, a calibration plate. Most take under an hour.",
  },
  {
    title: "Measure",
    body: "Take the readings with calipers or a micrometer and type them in. No spreadsheets, no unit conversions.",
  },
  {
    title: "Apply",
    body: "Get back the setting to change, with an uncertainty range attached, so you know whether the change is worth making.",
  },
]

const PLANNED_TOOLS = TOOLS.filter((tool) => tool.status === "planned")

export const HomePage = () => {
  useDocumentTitle(
    `${SITE_NAME} — ${SITE_TAGLINE}`,
    "Print a test part, measure it, and turn the numbers into the setting to change — with the uncertainty attached so you know whether the change is real.",
  )

  return (
    <Page>
      <PageHeader
        eyebrow="open source · GPL-3.0"
        title="Calibration tools that do the arithmetic for you"
        lede="Print a test part, measure it, and this site turns those measurements into the setting to change — with the uncertainty attached, so you know whether the change is real or just noise."
        actions={
          <Link
            to="/tools/$slug"
            params={{ slug: "extrusion-multiplier" }}
            className={cn(
              buttonStyles({ variant: "solid", size: "md", caps: true }),
              "whitespace-normal text-center",
            )}
          >
            Start with extrusion multiplier
          </Link>
        }
      />

      <section aria-labelledby="how-it-works-heading" className="mb-10">
        <h2
          id="how-it-works-heading"
          className="mb-4 text-2xs font-medium uppercase tracking-widest text-fg-muted"
        >
          How it works
        </h2>
        <ol className="divide-y divide-line border-y border-line">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-4 py-4">
              <span
                aria-hidden="true"
                className="flex size-6 shrink-0 items-center justify-center border border-amber-600 text-2xs font-medium text-amber-400"
              >
                {index + 1}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-fg">{step.title}</p>
                <p className="mt-1 text-pretty text-sm leading-relaxed text-fg-muted">
                  {step.body}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="tools-heading" className="mb-10">
        <h2
          id="tools-heading"
          className="mb-4 text-2xs font-medium uppercase tracking-widest text-fg-muted"
        >
          Tools
        </h2>
        <ul className="flex flex-col gap-3">
          {READY_TOOLS.map((tool) => (
            <li key={tool.slug}>
              <Link to="/tools/$slug" params={{ slug: tool.slug }} className="group block">
                <Panel as="article" tone="accent" className="transition-colors hover:border-amber-500">
                  <PanelBody className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-fg">{tool.name}</p>
                      <p className="mt-1 text-pretty text-sm text-fg-muted">{tool.blurb}</p>
                    </div>
                    <IconChevronRight
                      aria-hidden="true"
                      className="shrink-0 text-amber-400 transition-transform group-hover:translate-x-0.5"
                    />
                  </PanelBody>
                </Panel>
              </Link>
            </li>
          ))}
        </ul>

        <ul className="mt-3 flex flex-col gap-1.5">
          {PLANNED_TOOLS.map((tool) => (
            <li key={tool.slug}>
              <Link to="/tools/$slug" params={{ slug: tool.slug }} className="block">
                <Panel tone="quiet" className="transition-colors hover:border-line-strong">
                  <PanelBody className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm text-fg-muted">{tool.name}</p>
                      <p className="truncate text-xs text-fg-subtle">{tool.blurb}</p>
                    </div>
                    <Badge tone="neutral" className="shrink-0">
                      soon
                    </Badge>
                  </PanelBody>
                </Panel>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="principles-heading">
        <h2
          id="principles-heading"
          className="mb-4 text-2xs font-medium uppercase tracking-widest text-fg-muted"
        >
          Principles
        </h2>
        <ul className="grid gap-2 text-sm leading-relaxed text-fg-muted sm:grid-cols-2">
          <li className="border border-line px-3 py-2.5">
            Runs entirely in your browser — nothing you measure is ever uploaded anywhere.
          </li>
          <li className="border border-line px-3 py-2.5">
            No accounts, no sign-in, nothing to lose if you close the tab.
          </li>
          <li className="border border-line px-3 py-2.5">
            No tracking, no analytics, no cookies. See the{" "}
            <Link to="/privacy" className="text-fg underline decoration-line-strong underline-offset-2 hover:text-amber-300">
              privacy policy
            </Link>
            .
          </li>
          <li className="border border-line px-3 py-2.5">
            Source is{" "}
            <Link to="/license" className="text-fg underline decoration-line-strong underline-offset-2 hover:text-amber-300">
              {LICENSE}
            </Link>
            , hosted on{" "}
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="text-fg underline decoration-line-strong underline-offset-2 hover:text-amber-300"
            >
              GitHub
            </a>
            .
          </li>
        </ul>
      </section>
    </Page>
  )
}
