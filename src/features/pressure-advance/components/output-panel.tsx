import { useAtomSet, useAtomValue } from "@effect-atom/atom-react"
import { useEffect, useMemo, useState } from "react"
import { Button } from "~/components/ui/button"
import { Callout } from "~/components/ui/callout"
import { CheckboxInput } from "~/components/ui/checkbox"
import { Panel, PanelBody, PanelHeader } from "~/components/ui/panel"
import { SelectInput } from "~/components/ui/select-input"
import { TextInput } from "~/components/ui/text-input"
import { generatedAtom, issuesAtom, resetAtom, settingsAtom } from "../atoms"
import { generate, type Thumbnail } from "../gcode"
import { THUMBNAIL_PRESETS, thumbnailSizes, type ThumbnailSize } from "../model"
import { renderThumbnails } from "../thumbnail"

const COPY_FEEDBACK_MS = 2000

/** Debounce before re-rendering thumbnails: they cost a WebGL context each. */
const THUMBNAIL_DELAY_MS = 400

export const OutputPanel = () => {
  const s = useAtomValue(settingsAtom)
  const set = useAtomSet(settingsAtom)
  const reset = useAtomSet(resetAtom)
  const generated = useAtomValue(generatedAtom)
  const issues = useAtomValue(issuesAtom)

  const [copied, setCopied] = useState(false)
  const [showSource, setShowSource] = useState(false)
  const [thumbnails, setThumbnails] = useState<ReadonlyArray<Thumbnail>>([])

  useEffect(() => {
    if (!copied) return
    const id = window.setTimeout(() => setCopied(false), COPY_FEEDBACK_MS)
    return () => window.clearTimeout(id)
  }, [copied])

  useEffect(() => {
    if (!s.thumbnails || generated === null) {
      setThumbnails([])
      return
    }
    const id = window.setTimeout(() => {
      setThumbnails(renderThumbnails(generated, s, thumbnailSizes(s.thumbnailSize)))
    }, THUMBNAIL_DELAY_MS)
    return () => window.clearTimeout(id)
  }, [s, generated])

  // Regenerating with the images embedded is cheaper than splicing them into
  // the finished text and guessing where the header ends.
  const gcode = useMemo(() => {
    if (generated === null) return null
    return thumbnails.length === 0 ? generated.gcode : generate(s, thumbnails).gcode
  }, [generated, thumbnails, s])

  const errors = issues.filter((issue) => issue.level === "error")
  const warnings = issues.filter((issue) => issue.level === "warn")
  const filename = `${s.filename.trim() === "" ? "pa_pattern" : s.filename.trim()}.gcode`
  const preview = thumbnails[thumbnails.length - 1]

  const download = (): void => {
    if (gcode === null) return
    const blob = new Blob([gcode], { type: "text/plain;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = filename
    anchor.click()
    // Revoked on the next tick: Safari needs the URL to survive the click.
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  const copy = (): void => {
    if (gcode === null) return
    void navigator.clipboard.writeText(gcode).then(() => setCopied(true))
  }

  return (
    <Panel aria-labelledby="pa-output-heading">
      <PanelHeader
        title="G-code"
        titleId="pa-output-heading"
        meta={gcode === null ? undefined : `${Math.max(1, Math.round(gcode.length / 1024))} KB`}
        actions={
          <Button size="xs" caps variant="ghost" onClick={() => reset()}>
            Reset all settings
          </Button>
        }
      />
      <PanelBody className="space-y-4">
        {errors.length > 0 ? (
          <Callout
            level="error"
            title={`${errors.length} problem${errors.length === 1 ? "" : "s"} to fix before printing`}
          >
            <ul className="space-y-1">
              {errors.map((issue) => (
                <li key={issue.id}>{issue.message}</li>
              ))}
            </ul>
          </Callout>
        ) : null}

        {warnings.map((issue) => (
          <Callout key={issue.id} level="warn" title={issue.message} />
        ))}

        <div className="space-y-3 border-t border-line pt-4">
          <h3 className="text-2xs font-medium uppercase tracking-widest text-fg-subtle">
            File options
          </h3>

          <CheckboxInput
            label="Label objects"
            checked={s.labelObjects}
            onCheckedChange={(labelObjects) => set({ labelObjects })}
            description={
              s.firmware === "klipper"
                ? "Wraps each pattern in exclude-object markers, so you can cancel individual patterns from Mainsail or Fluidd mid-print. Needs [exclude_object] in printer.cfg."
                : "Wraps each pattern in M486 markers, so a pattern that fails can be cancelled without stopping the print."
            }
          />

          <CheckboxInput
            label="Embed thumbnails"
            checked={s.thumbnails}
            onCheckedChange={(value) => set({ thumbnails: value })}
            description="Adds preview images the printer's web interface and display can show, rendered from the same geometry as the preview above."
          />

          {s.thumbnails ? (
            <div className="flex items-start gap-3">
              <SelectInput
                label="Thumbnail size"
                className="flex-1"
                value={s.thumbnailSize}
                onValueChange={(thumbnailSize: ThumbnailSize) => set({ thumbnailSize })}
                options={THUMBNAIL_PRESETS.map((entry) => ({
                  value: entry.id,
                  label: entry.label,
                  hint: entry.sizes.map(([w, h]) => `${w}×${h}`).join(" + "),
                }))}
                description={
                  THUMBNAIL_PRESETS.find((entry) => entry.id === s.thumbnailSize)?.detail
                }
              />
              <div className="flex size-20 shrink-0 items-center justify-center border border-line bg-ink-950">
                {preview === undefined ? (
                  <span className="text-2xs text-fg-subtle">…</span>
                ) : (
                  <img
                    src={`data:image/png;base64,${preview.data}`}
                    alt={`Embedded preview, ${preview.width} by ${preview.height} pixels`}
                    className="max-h-full max-w-full"
                  />
                )}
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-end">
          <TextInput
            label="File name"
            className="flex-1"
            value={s.filename}
            onValueChange={(filename) => set({ filename })}
            placeholder="pa_pattern"
            suffix=".gcode"
          />
          <div className="flex gap-2">
            <Button size="md" caps variant="solid" onClick={download} disabled={gcode === null}>
              Download
            </Button>
            <Button size="md" caps onClick={copy} disabled={gcode === null}>
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
        </div>

        <div>
          <Button size="xs" caps variant="ghost" onClick={() => setShowSource((v) => !v)}>
            {showSource ? "Hide" : "Show"} G-code
          </Button>
          {showSource && gcode !== null ? (
            <pre className="mt-2 max-h-96 overflow-auto border border-line bg-ink-950 p-2.5 text-2xs leading-relaxed text-fg-muted">
              {gcode}
            </pre>
          ) : null}
        </div>

        <p className="text-2xs leading-relaxed text-fg-subtle">
          Everything is generated in your browser; nothing is uploaded. Settings are kept in
          local storage so the form is still here next time.
        </p>
      </PanelBody>
    </Panel>
  )
}
