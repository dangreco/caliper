import { useAtomValue } from "@effect-atom/atom-react"
import { useCallback, useMemo, useState } from "react"
import { Button } from "~/components/ui/button"
import { Panel, PanelBody, PanelHeader } from "~/components/ui/panel"
import { SliderInput } from "~/components/ui/slider"
import { cn } from "~/lib/cn"
import { generatedAtom, geometryAtom, settingsAtom } from "../atoms"
import { fmtDuration, fmtFilament, fmtMass, fmtMm } from "../format"
import { firmware } from "../model"
import { PreviewScene, type HoverInfo, type PreviewView } from "./preview-scene"

const VIEWS: ReadonlyArray<{ readonly id: PreviewView; readonly label: string }> = [
  { id: "iso", label: "Iso" },
  { id: "top", label: "Top" },
  { id: "front", label: "Front" },
]

const Stat = ({ label, value }: { readonly label: string; readonly value: string }) => (
  <div className="min-w-0">
    <dt className="text-2xs uppercase tracking-widest text-fg-subtle">{label}</dt>
    <dd className="truncate text-xs tabular-nums text-fg">{value}</dd>
  </div>
)

export const PreviewPanel = () => {
  const s = useAtomValue(settingsAtom)
  const g = useAtomValue(geometryAtom)
  const generated = useAtomValue(generatedAtom)
  const fw = firmware(s.firmware)

  const [view, setView] = useState<PreviewView>("iso")
  const [showTravels, setShowTravels] = useState(false)
  const [topLayer, setTopLayer] = useState<number | null>(null)
  const [hover, setHover] = useState<HoverInfo | null>(null)

  const layerCount = useMemo(() => {
    if (generated === null) return 0
    return new Set(generated.segments.map((segment) => segment.layer)).size
  }, [generated])

  // Clamp rather than reset: nudging the layer count should not throw away
  // where the user was looking.
  const maxLayer = Math.max(0, layerCount - 1)
  const activeLayer = topLayer === null ? null : Math.min(topLayer, maxLayer)

  const handleHover = useCallback((info: HoverInfo | null) => setHover(info), [])

  return (
    <Panel aria-labelledby="pa-preview-heading">
      <PanelHeader
        title="Preview"
        titleId="pa-preview-heading"
        meta={`${fmtMm(g.fitWidth)} × ${fmtMm(g.fitHeight)}`}
        actions={
          <>
            {VIEWS.map((entry) => (
              <Button
                key={entry.id}
                size="xs"
                caps
                variant={view === entry.id ? "solid" : "ghost"}
                onClick={() => setView(entry.id)}
              >
                {entry.label}
              </Button>
            ))}
          </>
        }
      />

      <div className="relative aspect-[4/3] w-full border-b border-line bg-ink-950">
        <PreviewScene
          generated={generated}
          settings={s}
          layer={activeLayer}
          showTravels={showTravels}
          view={view}
          onHover={handleHover}
        />

        {generated === null ? (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-2xs leading-relaxed text-fg-subtle">
            Fix the problems listed below and the preview will come back.
          </div>
        ) : null}

        <div
          className={cn(
            "pointer-events-none absolute left-2 top-2 border border-line-strong bg-ink-900/90 px-2 py-1 text-2xs tabular-nums transition-opacity",
            hover === null ? "opacity-0" : "opacity-100",
          )}
          aria-hidden="true"
        >
          {hover === null ? (
            "n/a"
          ) : (
            <>
              <span className="text-fg-subtle">Pattern {hover.pattern + 1} · </span>
              <span className="text-amber-300">
                {fw.abbr} {hover.value}
              </span>
            </>
          )}
        </div>

        <p className="pointer-events-none absolute bottom-2 right-2 text-2xs text-fg-subtle/70">
          drag to orbit · scroll to zoom
        </p>
      </div>

      <PanelBody className="space-y-4">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <SliderInput
            label="Layers shown"
            className="min-w-40 flex-1"
            value={activeLayer ?? maxLayer}
            onValueChange={setTopLayer}
            min={0}
            max={maxLayer}
            disabled={layerCount <= 1}
            readout={
              activeLayer === null
                ? `all ${layerCount}`
                : `1-${activeLayer + 1} of ${layerCount}`
            }
          />
          <div className="flex gap-1.5">
            <Button
              size="xs"
              caps
              variant={activeLayer === null ? "solid" : "outline"}
              onClick={() => setTopLayer(activeLayer === null ? maxLayer : null)}
            >
              All layers
            </Button>
            <Button
              size="xs"
              caps
              variant={showTravels ? "solid" : "outline"}
              onClick={() => setShowTravels((current) => !current)}
              aria-pressed={showTravels}
            >
              Travels
            </Button>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3 border-t border-line pt-3 sm:grid-cols-4">
          <Stat label="Patterns" value={String(g.patternCount)} />
          <Stat
            label="Print time"
            value={generated === null ? "n/a" : fmtDuration(generated.stats.seconds)}
          />
          <Stat
            label="Filament"
            value={generated === null ? "n/a" : fmtFilament(generated.stats.filamentLength)}
          />
          <Stat
            label="Mass"
            value={generated === null ? "n/a" : fmtMass(generated.stats.filamentVolume)}
          />
        </dl>

        <p className="text-2xs leading-relaxed text-fg-subtle">
          Every extrusion is drawn at its real width and height with its edges picked out, so
          you can see where lines meet before you print. The dimmer amber is the anchor and the
          number tab; hover a pattern to read its {fw.abbr} value. Print time assumes every move
          starts and stops at rest, so treat it as an upper bound.
        </p>
      </PanelBody>
    </Panel>
  )
}
