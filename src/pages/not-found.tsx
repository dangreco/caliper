import { Link } from "@tanstack/react-router"
import { Page } from "~/components/layout/page"
import { buttonStyles } from "~/components/ui/button"
import { READY_TOOLS } from "~/data/tools"
import { SITE_NAME } from "~/data/site"
import { useDocumentTitle } from "~/lib/use-document-title"

/**
 * Doubles as the router's `notFoundComponent` and as the fallback
 * `ToolRoutePage` renders for an unrecognised tool slug — so it must never
 * assume it was reached through a matched route.
 */
export const NotFoundPage = () => {
  useDocumentTitle(`Not found — ${SITE_NAME}`, "This page doesn't exist.")

  return (
    <Page>
      <div className="mb-8 flex flex-col-reverse gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-2xs uppercase tracking-widest text-amber-400">[ 404 ]</p>
          <h1 className="text-balance text-xl font-semibold tracking-tight text-fg sm:text-2xl">
            No page at this address
          </h1>
          <p className="mt-3 max-w-prose text-pretty text-sm leading-relaxed text-fg-muted">
            The link is out of date, or the page never existed. Nothing was measured, nothing was
            lost.
          </p>
        </div>
        <p className="w-fit border border-line bg-surface px-2.5 py-1.5 text-2xs uppercase tracking-widest text-fg-subtle">
          err: page_not_found
        </p>
      </div>

      <nav aria-label="Suggested pages">
        <ul className="mb-8 space-y-1.5 text-sm">
          <li>
            <Link
              to="/"
              className="text-amber-300 underline decoration-amber-700 underline-offset-2 hover:decoration-amber-300"
            >
              Home
            </Link>
          </li>
          <li>
            <Link
              to="/tools"
              className="text-amber-300 underline decoration-amber-700 underline-offset-2 hover:decoration-amber-300"
            >
              All tools
            </Link>
          </li>
          {READY_TOOLS.map((tool) => (
            <li key={tool.slug}>
              <Link
                to="/tools/$slug"
                params={{ slug: tool.slug }}
                className="text-amber-300 underline decoration-amber-700 underline-offset-2 hover:decoration-amber-300"
              >
                {tool.name}
              </Link>
              <span className="text-fg-subtle"> — {tool.blurb}</span>
            </li>
          ))}
        </ul>
      </nav>

      <Link to="/" className={buttonStyles({ variant: "solid", size: "sm", caps: true })}>
        Back to home
      </Link>
    </Page>
  )
}
