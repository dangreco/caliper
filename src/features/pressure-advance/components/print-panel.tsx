import { useAtomSet, useAtomValue } from "@effect-atom/atom-react"
import { CheckboxInput } from "~/components/ui/checkbox"
import { Panel, PanelBody, PanelHeader } from "~/components/ui/panel"
import { SelectInput } from "~/components/ui/select-input"
import { settingsAtom } from "../atoms"
import { ANCHOR_OPTIONS, type AnchorOption } from "../model"
import { FieldGroup, Setting } from "./field"

export const PrintPanel = ({ advanced }: { readonly advanced: boolean }) => {
  const s = useAtomValue(settingsAtom)
  const set = useAtomSet(settingsAtom)
  const anchor = ANCHOR_OPTIONS.find((a) => a.id === s.anchorOption)

  return (
    <Panel aria-labelledby="pa-print-heading">
      <PanelHeader title="Print settings" titleId="pa-print-heading" />
      <PanelBody className="space-y-5">
        <FieldGroup>
          <Setting
            label="Line width"
            unit="%"
            value={s.lineRatio}
            onChange={(lineRatio) => set({ lineRatio })}
            step={2.5}
            min={50}
            max={300}
            decimals={1}
            tip="Percentage of nozzle diameter. Match the thickest perimeter width in your slicer profile, so the test extrudes the same volume per millimetre that a real print does."
          />
          <Setting
            label="Layer height"
            unit="mm"
            value={s.layerHeight}
            onChange={(layerHeight) => set({ layerHeight })}
            step={0.02}
            min={0.02}
            max={1}
            decimals={2}
          />
          <Setting
            label="Print speed"
            unit="mm/s"
            value={s.printSpeed}
            onChange={(printSpeed) => set({ printSpeed })}
            step={5}
            min={5}
            max={1000}
            decimals={0}
            tip="Use your external perimeter speed. Pressure advance shows up in how quickly flow settles after a corner, so a slow test hides the very effect you are measuring."
          />
          <Setting
            label="Layer count"
            value={s.layerCount}
            onChange={(layerCount) => set({ layerCount })}
            step={1}
            min={2}
            max={30}
            decimals={0}
            tip="Includes the first layer. More layers make the corners easier to judge by eye and by fingertip."
          />
          <Setting
            label="Fan speed"
            unit="%"
            value={s.fanSpeed}
            onChange={(fanSpeed) => set({ fanSpeed })}
            step={5}
            min={0}
            max={100}
            decimals={0}
          />
          <div className="flex min-w-0 flex-col gap-1.5">
            <Setting
              label="Acceleration"
              unit="mm/s²"
              value={s.acceleration}
              onChange={(acceleration) => set({ acceleration, accelerationEnabled: true })}
              step={100}
              min={100}
              max={100000}
              decimals={0}
              disabled={!s.accelerationEnabled}
              tip="Set this to the external perimeter acceleration from your slicer. Left off, the printer uses its maximum, and the value you tune here will not match what your real prints do."
            />
            <CheckboxInput
              label="Set acceleration"
              checked={s.accelerationEnabled}
              onCheckedChange={(accelerationEnabled) => set({ accelerationEnabled })}
            />
          </div>
        </FieldGroup>

        <FieldGroup title="First layer">
          <Setting
            label="First layer height"
            unit="mm"
            value={s.firstLayerHeight}
            onChange={(firstLayerHeight) => set({ firstLayerHeight })}
            step={0.05}
            min={0.02}
            max={1}
            decimals={2}
          />
          <Setting
            label="First layer speed"
            unit="mm/s"
            value={s.firstLayerSpeed}
            onChange={(firstLayerSpeed) => set({ firstLayerSpeed })}
            step={5}
            min={1}
            max={500}
            decimals={0}
          />
          <Setting
            label="First layer fan"
            unit="%"
            value={s.firstLayerFanSpeed}
            onChange={(firstLayerFanSpeed) => set({ firstLayerFanSpeed })}
            step={5}
            min={0}
            max={100}
            decimals={0}
          />
          <SelectInput
            label="Anchor"
            value={s.anchorOption}
            onValueChange={(anchorOption: AnchorOption) => set({ anchorOption })}
            options={ANCHOR_OPTIONS.map((option) => ({ value: option.id, label: option.label }))}
            description={anchor?.detail}
          />
          {advanced && s.anchorOption !== "none" ? (
            <Setting
              label="Anchor line width"
              unit="%"
              value={s.anchorLineRatio}
              onChange={(anchorLineRatio) => set({ anchorLineRatio })}
              step={5}
              min={50}
              max={300}
              decimals={0}
              tip="Percentage of nozzle diameter. A wide anchor line sticks better and prints faster."
            />
          ) : null}
          {advanced && s.anchorOption === "frame" ? (
            <Setting
              label="Frame perimeters"
              value={s.anchorPerimeters}
              onChange={(anchorPerimeters) => set({ anchorPerimeters })}
              step={1}
              min={1}
              max={10}
              decimals={0}
            />
          ) : null}
        </FieldGroup>

        <FieldGroup title="Retraction and Z hop">
          <Setting
            label="Retract distance"
            unit="mm"
            value={s.retractDistance}
            onChange={(retractDistance) => set({ retractDistance })}
            step={0.1}
            min={0}
            max={20}
            decimals={2}
            disabled={s.firmwareRetraction}
          />
          <Setting
            label="Retract speed"
            unit="mm/s"
            value={s.retractSpeed}
            onChange={(retractSpeed) => set({ retractSpeed })}
            step={5}
            min={1}
            max={200}
            decimals={0}
            disabled={s.firmwareRetraction}
          />
          <Setting
            label="Unretract speed"
            unit="mm/s"
            value={s.unretractSpeed}
            onChange={(unretractSpeed) => set({ unretractSpeed })}
            step={5}
            min={1}
            max={200}
            decimals={0}
            disabled={s.firmwareRetraction}
          />
          <Setting
            label="Z hop height"
            unit="mm"
            value={s.zhopHeight}
            onChange={(zhopHeight) => set({ zhopHeight })}
            step={0.05}
            min={0}
            max={5}
            decimals={2}
            disabled={!s.zhopEnabled}
          />
          <CheckboxInput
            label="Z hop on travel"
            checked={s.zhopEnabled}
            onCheckedChange={(zhopEnabled) => set({ zhopEnabled })}
          />
          {advanced ? (
            <CheckboxInput
              label="Use firmware retraction"
              checked={s.firmwareRetraction}
              onCheckedChange={(firmwareRetraction) => set({ firmwareRetraction })}
              description="Emits G10 / G11 instead of explicit E moves. Only works if retraction is configured in your printer's firmware."
            />
          ) : null}
        </FieldGroup>
      </PanelBody>
    </Panel>
  )
}
