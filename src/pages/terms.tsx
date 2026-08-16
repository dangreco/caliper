import { Link } from "@tanstack/react-router"
import { DocumentMeta, Page, PageHeader, Prose } from "~/components/layout/page"
import { LICENSE, SITE_NAME } from "~/data/site"
import { GOVERNING_LAW_NOTE, POLICY_UPDATED } from "~/data/legal"
import { useDocumentTitle } from "~/lib/use-document-title"

export const TermsPage = () => {
  useDocumentTitle(
    `Terms — ${SITE_NAME}`,
    "Terms of use for Caliper: free GPL-licensed tools, provided as-is, with no warranty on the settings they suggest.",
  )

  return (
    <Page>
      <PageHeader
        eyebrow="Legal"
        title="Terms of use"
        lede="Short, headed sections instead of a wall of clauses. Section 3 is the one that actually matters — read that one."
      />
      <DocumentMeta updated={POLICY_UPDATED} />
      <Prose>
        <h2>1. Acceptance</h2>
        <p>
          By using this site, you agree to these terms. If you don't agree with them, don't use
          the site — nothing here requires you to, and the source is available under{" "}
          <Link to="/license">the {LICENSE} licence</Link> if you'd rather run your own copy under
          your own terms.
        </p>

        <h2>2. Free, and provided as-is</h2>
        <p>
          Caliper's tools are free to use, and its source code is released under the GNU General
          Public License v3.0 or later. Per that licence, the software is provided entirely{" "}
          <strong>as-is</strong>, with no warranty of any kind, express or implied — including no
          warranty of merchantability or fitness for a particular purpose. See{" "}
          <Link to="/license">the license page</Link> for the full text and what it means.
        </p>

        <h2>3. Accuracy and safety disclaimer</h2>
        <p>
          This is the important one. Caliper's tools take measurements you supply — wall
          thicknesses read off a caliper or micrometer, dimensions, and similar — and turn them
          into suggested settings, such as a corrected extrusion multiplier. Those outputs are
          only as good as the numbers you put in, and they are <strong>suggestions</strong>, not
          guarantees. Before you apply a suggested value to a real print, especially an
          unattended one, you're responsible for sanity-checking it against your own judgement
          and your printer's documented limits. Caliper and its contributors are not liable for
          wasted filament, damaged nozzles, hotends, or other printer hardware, failed or scrapped
          prints, or any other consequence of applying a value this site suggested.
        </p>

        <h2>4. Limitation of liability</h2>
        <p>
          To the fullest extent permitted by law, Caliper and its contributors are not liable for
          any direct, indirect, incidental, or consequential damages arising from your use of the
          site or its tools, including the outcomes described in section 3.
        </p>

        <h2>5. Your data stays yours</h2>
        <p>
          Any measurement you enter is stored only in your own browser and is never transmitted
          to us or to anyone else. See the <Link to="/privacy">privacy policy</Link> for the
          details.
        </p>

        <h2>6. Acceptable use</h2>
        <p>
          Don't try to disrupt the site, scrape it abusively, or use it to attack the hosting
          infrastructure. Beyond that, do whatever you like with the numbers it gives you.
        </p>

        <h2>7. Two licences, on purpose</h2>
        <p>
          The {LICENSE} licence governs the source code — your right to copy, study, modify, and
          redistribute it. These terms govern your use of the hosted site at this URL. The two are
          independent: you can always take the code, under the licence, and run your own copy
          under whatever terms you choose for that copy.
        </p>

        <h2>8. Changes to these terms</h2>
        <p>
          These terms may be updated as the site grows. The date at the top of this page reflects
          the last change; continuing to use the site after an update means you accept the
          revised terms.
        </p>

        <h2>9. Governing law</h2>
        <p>
          These terms are governed by {GOVERNING_LAW_NOTE}, to the extent any dispute over a free
          static site ever needs one.
        </p>
      </Prose>
    </Page>
  )
}
