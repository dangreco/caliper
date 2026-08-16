import { Link } from "@tanstack/react-router"
import { Page, PageHeader, Prose } from "~/components/layout/page"
import { REPO_URL, SITE_NAME } from "~/data/site"
import { useDocumentTitle } from "~/lib/use-document-title"

export const AboutPage = () => {
  useDocumentTitle(
    `About — ${SITE_NAME}`,
    "Why Caliper exists: measurement and statistics instead of eyeballed test cubes and forum folklore.",
  )

  return (
    <Page>
      <PageHeader eyebrow="About" title={`About ${SITE_NAME}`} />
      <Prose>
        <h2>Why this exists</h2>
        <p>
          3D printer calibration advice online is mostly folklore: forum threads telling you to
          "just eyeball it", a blurry photo of someone's test cube captioned "does this look
          okay?", rules of thumb copied from one printer to the next regardless of nozzle,
          filament, or how worn the nozzle actually is. None of that is measurement. Caliper
          starts from the idea that if you already own a caliper or a micrometer, you can get a
          real number instead of a vibe: measure a few walls, and let statistics tell you not
          just what to change, but how much to trust that answer.
        </p>

        <h2>What it deliberately doesn't do</h2>
        <p>
          No accounts, because there's nothing to save server-side. No cloud sync, because your
          printer and your calipers both live on your desk — the numbers should stay there too.
          No telemetry, no analytics, no tracking of any kind. See the{" "}
          <Link to="/privacy">privacy policy</Link> for the specifics.
        </p>

        <h2>How the math works, roughly</h2>
        <p>
          Take the extrusion multiplier tool as an example: you measure each of the four walls of
          a small vase-mode cube and enter the readings. Caliper screens each wall's readings for
          outliers and takes a robust per-wall average rather than trusting any single reading,
          then weights all four walls equally so no one side of the cube can dominate the result.
          From there it builds a 95% confidence interval around the corrected multiplier — one
          that widens with how much your readings actually varied, and that never claims more
          precision than your measuring instrument's own resolution supports. The result is a
          number plus an honest sense of how tight that number really is, not a false promise of
          exactness.
        </p>

        <h2>Contribute</h2>
        <p>
          Caliper is free software. Read the source, file an issue, or send a pull request at{" "}
          <a href={REPO_URL}>{REPO_URL}</a>. New calibration tools, bug fixes, and clearer
          explanations of the math are all welcome.
        </p>

        <h2>Try it</h2>
        <p>
          <Link to="/tools">See every tool in the index</Link>.
        </p>
      </Prose>
    </Page>
  )
}
