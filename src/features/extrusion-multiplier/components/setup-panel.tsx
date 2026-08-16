import { useAtom, useAtomSet } from "@effect-atom/atom-react"
import { useEffect, useState } from "react"
import { Button } from "~/components/ui/button"
import { Callout } from "~/components/ui/callout"
import { InfoTip } from "~/components/ui/info-tip"
import { NumberInput } from "~/components/ui/number-input"
import { Panel, PanelBody, PanelHeader } from "~/components/ui/panel"
import { SelectInput } from "~/components/ui/select-input"
import {
  clearAllAtom,
  currentMultiplierAtom,
  loadSampleAtom,
  resolutionAtom,
  targetWidthAtom,
} from "../atoms"
import { INSTRUMENT_PRESETS, NOZZLE_PRESETS } from "../model"

/** How long a first "Clear" press stays armed before it silently disarms. */
const CLEAR_CONFIRM_MS = 4000

export const SetupPanel = () => {
  const [currentMultiplier, setCurrentMultiplier] = useAtom(currentMultiplierAtom)
  const [targetWidth, setTargetWidth] = useAtom(targetWidthAtom)
  const [resolution, setResolution] = useAtom(resolutionAtom)
  const loadSample = useAtomSet(loadSampleAtom)
  const clearAll = useAtomSet(clearAllAtom)

  const [confirmingClear, setConfirmingClear] = useState(false)

  useEffect(() => {
    if (!confirmingClear) return
    const id = window.setTimeout(() => setConfirmingClear(false), CLEAR_CONFIRM_MS)
    return () => window.clearTimeout(id)
  }, [confirmingClear])

  const handleClear = () => {
    if (!confirmingClear) {
      setConfirmingClear(true)
      return
    }
    clearAll()
    setConfirmingClear(false)
  }

  const activeInstrument =
    INSTRUMENT_PRESETS.find((preset) => preset.resolution === resolution) ?? INSTRUMENT_PRESETS[0]
  const isCaliper = activeInstrument.id === "digital-caliper"

  return (
    <Panel as="section" aria-labelledby="em-setup-heading">
      <PanelHeader
        title="Print settings"
        titleId="em-setup-heading"
        actions={
          <>
            <Button size="xs" caps onClick={() => loadSample()}>
              Load sample data
            </Button>
            <Button size="xs" caps variant="danger" onClick={handleClear}>
              {confirmingClear ? "Click again to clear" : "Clear"}
            </Button>
          </>
        }
      />
      <PanelBody className="grid gap-4 sm:grid-cols-2">
        <NumberInput
          label="Current extrusion multiplier"
          value={currentMultiplier}
          onValueChange={(value) => {
            if (value !== null) setCurrentMultiplier(value)
          }}
          step={0.01}
          min={0.1}
          max={3}
          decimals={3}
          description="The flow / extrusion multiplier the test cube was printed at."
        />

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5">
            <span className="text-2xs uppercase tracking-widest text-fg-muted">
              Target extrusion width{" "}
              <span className="normal-case tracking-normal text-fg-subtle">(mm)</span>
            </span>
            <InfoTip label="target extrusion width">
              This must be the wall width the slicer actually used to print the vase-mode cube —
              typically a little above the nozzle diameter, never the nozzle diameter itself.
            </InfoTip>
          </div>
          <NumberInput
            label="Target extrusion width"
            hideLabel
            value={targetWidth}
            onValueChange={(value) => {
              if (value !== null) setTargetWidth(value)
            }}
            step={0.01}
            min={0.05}
            max={5}
            unit="mm"
            decimals={3}
          />
          <div className="flex flex-wrap gap-1.5">
            {NOZZLE_PRESETS.map((preset) => (
              <Button
                key={preset.nozzle}
                size="xs"
                variant="outline"
                onClick={() => setTargetWidth(preset.width)}
              >
                {preset.nozzle} mm {"\u2192"} {preset.width} mm
              </Button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <div className="flex items-center gap-1.5">
            <span className="text-2xs uppercase tracking-widest text-fg-muted">
              Instrument resolution
            </span>
            <InfoTip label="instrument resolution">
              Sets the precision floor built into the result — nothing measured with this
              instrument can be trusted below its smallest division.
            </InfoTip>
          </div>
          <SelectInput
            label="Instrument resolution"
            hideLabel
            value={activeInstrument.id}
            onValueChange={(id) => {
              const preset = INSTRUMENT_PRESETS.find((p) => p.id === id)
              if (preset) setResolution(preset.resolution)
            }}
            options={INSTRUMENT_PRESETS.map((preset) => ({
              value: preset.id,
              label: preset.label,
              hint: `${preset.resolution} mm`,
            }))}
          />
          {isCaliper ? (
            <Callout level="warn" title="A digital caliper is marginal for this measurement">
              A 0.42 mm wall is only around 40 divisions wide on a 0.01 mm caliper. A micrometer
              (0.001 mm) is strongly preferred — treat caliper-derived results as a rough estimate
              rather than a precise correction.
            </Callout>
          ) : null}
        </div>
      </PanelBody>
    </Panel>
  )
}
