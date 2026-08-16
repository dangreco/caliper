import { DocumentMeta, Page, PageHeader, Prose } from "~/components/layout/page"
import { CONTACT_EMAIL, SITE_NAME } from "~/data/site"
import { POLICY_UPDATED, STORAGE_KEY_PREFIX } from "~/data/legal"
import { useDocumentTitle } from "~/lib/use-document-title"

export const PrivacyPage = () => {
  useDocumentTitle(
    `Privacy — ${SITE_NAME}`,
    "Caliper has no backend: no accounts, no analytics, no cookies. Calibration inputs stay in your browser's local storage.",
  )

  return (
    <Page>
      <PageHeader
        eyebrow="Legal"
        title="Privacy policy"
        lede="Caliper doesn't have a backend. This page explains exactly what that means for your data — plainly, without the legalese padding that usually surrounds this topic."
      />
      <DocumentMeta updated={POLICY_UPDATED} />
      <Prose>
        <h2>The short version</h2>
        <ul>
          <li>No accounts, no sign-up, nothing to log into.</li>
          <li>No analytics, no cookies, no third-party trackers or ad networks.</li>
          <li>Calibration numbers you type in stay in your browser and are never sent anywhere.</li>
          <li>Fonts are bundled with the app, not fetched from a third-party font service.</li>
          <li>
            The static host still logs standard request metadata for every page load, the same
            as any web server on the internet — see below.
          </li>
        </ul>

        <h2>What Caliper does not collect</h2>
        <p>
          Caliper is a static, client-side application: a fixed set of HTML, CSS, and JavaScript
          files served from a CDN, with no application server and no database behind them. There
          is no mechanism on our end to receive, store, or view anything you type into a
          calculator, because nothing on our end is listening. No analytics script runs on any
          page, no cookies are set, and no third-party trackers, pixels, or ad networks are
          embedded anywhere in the app.
        </p>

        <h2>Calibration data and local storage</h2>
        <p>
          The values you enter — wall measurements, nozzle diameter, current multiplier, and so
          on — are held only in your browser's <code>localStorage</code>, under keys prefixed{" "}
          <code>{STORAGE_KEY_PREFIX}</code> (for example <code>caliper:extrusion-multiplier</code>
          ). That data:
        </p>
        <ul>
          <li>
            Never leaves your device. Saving or loading it doesn't involve a network request at
            all, so it can't reach us, the hosting provider's application layer, or anyone else.
          </li>
          <li>
            Is per-browser and per-device. Switch browsers, open a private window, or move to a
            different computer or phone, and your saved readings won't follow — you'll need to
            re-enter them there.
          </li>
          <li>Persists until you clear it. Caliper never deletes it automatically.</li>
        </ul>
        <h3>How to clear it</h3>
        <ul>
          <li>
            Open developer tools (F12, or Ctrl/Cmd+Shift+I), go to the Application (or Storage)
            tab, find Local Storage for this site, and delete the <code>caliper:</code> entries —
            or clear all of them.
          </li>
          <li>
            Or use your browser's "Clear browsing data" / site-settings screen, scoped to just
            this site, and clear "Cookies and site data".
          </li>
        </ul>

        <h2>Fonts</h2>
        <p>
          Caliper self-hosts its fonts as part of the app bundle. Loading a page never makes a
          request to Google Fonts, Adobe Fonts, or any other third-party font CDN.
        </p>

        <h2>What the hosting provider necessarily sees</h2>
        <p>
          Static files still have to be served over HTTP, and every web server on the internet
          logs standard request metadata as a matter of course: your IP address, user agent
          string, the path requested, and a timestamp. Caliper's static host is no exception —
          claiming it isn't would be false. We don't control what the hosting provider logs or
          how long it retains those logs, and we don't run analytics on top of that data
          ourselves, but we can't promise the logs don't exist, because on every static site
          everywhere, they do.
        </p>

        <h2>Children's privacy</h2>
        <p>
          Caliper isn't directed at children and doesn't knowingly collect personal information
          from anyone, of any age — because it doesn't collect personal information at all, for
          the reasons above. There's nothing to remove on request, because nothing is submitted
          anywhere in the first place.
        </p>

        <h2>Changes to this policy</h2>
        <p>
          If what the app actually does ever changes — say, an opt-in feature that talks to a
          server gets added — this page will be updated first, and the "last updated" date at the
          top will move. Caliper won't quietly start collecting more than this page describes.
        </p>

        <h2>Contact</h2>
        <p>
          Questions about this policy: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      </Prose>
    </Page>
  )
}
