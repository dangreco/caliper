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
  instrumentIdAtom,
  loadSampleAtom,
  targetWidthAtom,
} from "../atoms"
import { fmtLength } from "../format"
import { INSTRUMENT_PRESETS, NOZZLE_PRESETS } from "../model"
import { fromMm } from "../units"

/** How long a first "Clear" press stays armed before it silently disarms. */
const CLEAR_CONFIRM_MS = 4000

export const SetupPanel = () => {
  const [currentMultiplier, setCurrentMultiplier] = useAtom(currentMultiplierAtom)
  const [targetWidth, setTargetWidth] = useAtom(targetWidthAtom)
  const [instrumentId, setInstrumentId] = useAtom(instrumentIdAtom)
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
    INSTRUMENT_PRESETS.find((preset) => preset.id === instrumentId) ?? INSTRUMENT_PRESETS[0]
  const isCaliper = activeInstrument.id.startsWith("caliper")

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
              Measuring instrument
            </span>
            <InfoTip label="measuring instrument">
              Picks both the precision floor built into the result and the unit wall readings
              below are entered in — nothing measured with this instrument can be trusted below
              its smallest division.
            </InfoTip>
          </div>
          <SelectInput
            label="Measuring instrument"
            hideLabel
            value={activeInstrument.id}
            onValueChange={setInstrumentId}
            options={INSTRUMENT_PRESETS.map((preset) => ({
              value: preset.id,
              label: `${preset.label} (${preset.unit})`,
              hint: `${preset.resolution} ${preset.unit}`,
            }))}
          />
          {isCaliper ? (
            <Callout level="warn" title="A digital caliper is marginal for this measurement">
              A {fmtLength(targetWidth, activeInstrument.unit)} wall is only around{" "}
              {Math.round(fromMm(targetWidth, activeInstrument.unit) / activeInstrument.resolution)}{" "}
              divisions wide on this caliper. A micrometer is strongly preferred — treat
              caliper-derived results as a rough estimate rather than a precise correction.
            </Callout>
          ) : null}
        </div>
      </PanelBody>
    </Panel>
  )
}
