import { Callout } from "~/components/ui/callout"
import type { Diagnostic, DiagnosticLevel } from "../analyze"

const LEVEL_ORDER: Record<DiagnosticLevel, number> = { error: 0, warn: 1, info: 2 }

/** Analyser findings, worst first, announced live as readings change. */
export const DiagnosticsList = ({
  diagnostics,
}: {
  readonly diagnostics: ReadonlyArray<Diagnostic>
}) => {
  if (diagnostics.length === 0) return null
  const ordered = [...diagnostics].sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level])

  return (
    <div aria-live="polite" className="flex flex-col gap-2">
      {ordered.map((diagnostic) => (
        <Callout key={diagnostic.code} level={diagnostic.level} title={diagnostic.title}>
          {diagnostic.detail}
        </Callout>
      ))}
    </div>
  )
}
