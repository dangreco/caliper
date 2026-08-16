import { Page, PageHeader, Prose } from "~/components/layout/page"
import { INCEPTION_YEAR, REPO_URL, SITE_NAME } from "~/data/site"
import { useDocumentTitle } from "~/lib/use-document-title"

const GPL_NOTICE = `This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <https://www.gnu.org/licenses/>.`

export const LicensePage = () => {
  useDocumentTitle(
    `License — ${SITE_NAME}`,
    "Caliper is free software under the GNU GPL v3.0 or later: use it, self-host it, fork it, keep it open.",
  )

  return (
    <Page>
      <PageHeader
        eyebrow="Legal"
        title="License"
        lede="Caliper is free software. This page explains what that means in plain English, then gives you the legal text that makes it so."
      />
      <Prose>
        <p>
          Caliper is licensed under the{" "}
          <strong>GNU General Public License, version 3 or later (GPL-3.0-or-later)</strong>.
          That means anyone can use it, read how it works, change it, and redistribute their
          changes — with one condition: a distributed modified version has to stay under the same
          licence, with its source made available to whoever receives it.
        </p>

        <h2>What this means for you</h2>
        <ul>
          <li>Use it freely — run the tools here for any purpose, personal or commercial, at no cost.</li>
          <li>Self-host it — clone the repository and run your own copy, on your own domain.</li>
          <li>Fork it — build your own calibration tools on top of this codebase.</li>
          <li>
            Keep it open — if you distribute a modified version, it must stay under
            GPL-3.0-or-later with source available to recipients.
          </li>
        </ul>

        <h2>Copyright</h2>
        <p>Copyright (C) {INCEPTION_YEAR} Caliper contributors.</p>

        <h2>License notice</h2>
        <p>
          The standard GPL notice that applies to every source file in this project reads as
          follows:
        </p>
        <pre
          tabIndex={0}
          aria-label="GPL program notice"
          className="mt-2 overflow-x-auto whitespace-pre border border-line bg-ink-900 p-3 text-2xs leading-relaxed text-fg-muted"
        >
          {GPL_NOTICE}
        </pre>

        <h2>Full text and source</h2>
        <ul>
          <li>
            <a href={REPO_URL}>Source code on GitHub</a>
          </li>
          <li>
            <a href="https://www.gnu.org/licenses/gpl-3.0.html">
              Full GPL-3.0 license text on gnu.org
            </a>
          </li>
          <li>
            <a href="/LICENSE.txt">Plain-text copy of the license bundled with this site</a>
          </li>
        </ul>

        <h2>Third-party licences</h2>
        <p>
          Caliper is built on open-source libraries, nearly all of them under permissive licences
          compatible with the GPL: React, TanStack Router, Effect, Base UI, three.js, and Tailwind
          CSS are each released under the MIT license. This isn't a full manifest of every
          dependency and its exact licence — check the repository's <code>package.json</code> and
          each package's own licence file for that — but nothing in the dependency tree is used
          under terms that conflict with distributing Caliper's own code under the GPL.
        </p>
      </Prose>
    </Page>
  )
}
