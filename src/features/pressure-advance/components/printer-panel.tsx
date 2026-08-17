import { useAtomSet, useAtomValue } from "@effect-atom/atom-react"
import { CheckboxInput } from "~/components/ui/checkbox"
import { Panel, PanelBody, PanelHeader } from "~/components/ui/panel"
import { Segmented } from "~/components/ui/segmented"
import { SelectInput } from "~/components/ui/select-input"
import { TextInput } from "~/components/ui/text-input"
import { Button } from "~/components/ui/button"
import { setFirmwareAtom, settingsAtom } from "../atoms"
import { FIRMWARES, NOZZLE_PRESETS, firmware, type BedShape, type FirmwareId } from "../model"
import { FieldGroup, Setting } from "./field"

export const PrinterPanel = ({ advanced }: { readonly advanced: boolean }) => {
  const s = useAtomValue(settingsAtom)
  const set = useAtomSet(settingsAtom)
  const setFirmware = useAtomSet(setFirmwareAtom)
  const fw = firmware(s.firmware)

  return (
    <Panel aria-labelledby="pa-printer-heading">
      <PanelHeader title="Printer" titleId="pa-printer-heading" />
      <PanelBody className="space-y-5">
        <FieldGroup>
          <SelectInput
            label="Firmware"
            value={s.firmware}
            onValueChange={(id: FirmwareId) => setFirmware(id)}
            options={FIRMWARES.map((f) => ({ value: f.id, label: f.label, hint: f.abbr }))}
            description={`Sets the ${fw.term.toLowerCase()} command and a sensible starting range.`}
          />
          <Segmented
            label="Bed shape"
            value={s.bedShape}
            onValueChange={(shape: BedShape) => set({ bedShape: shape })}
            options={[
              { value: "rect", label: "Rectangular" },
              { value: "round", label: "Round" },
            ]}
          />
          <Setting
            label={s.bedShape === "round" ? "Bed diameter" : "Bed size X"}
            unit="mm"
            value={s.bedX}
            onChange={(bedX) => set({ bedX })}
            step={10}
            min={20}
            max={2000}
            decimals={1}
          />
          {s.bedShape === "round" ? null : (
            <Setting
              label="Bed size Y"
              unit="mm"
              value={s.bedY}
              onChange={(bedY) => set({ bedY })}
              step={10}
              min={20}
              max={2000}
              decimals={1}
            />
          )}
        </FieldGroup>

        <FieldGroup>
          <div className="flex min-w-0 flex-col gap-1.5">
            <Setting
              label="Nozzle diameter"
              unit="mm"
              value={s.nozzleDiameter}
              onChange={(nozzleDiameter) => set({ nozzleDiameter })}
              step={0.05}
              min={0.1}
              max={2}
              decimals={2}
            />
            <div className="flex flex-wrap gap-1.5">
              {NOZZLE_PRESETS.map((size) => (
                <Button key={size} size="xs" onClick={() => set({ nozzleDiameter: size })}>
                  {size}
                </Button>
              ))}
            </div>
          </div>
          <Setting
            label="Filament diameter"
            unit="mm"
            value={s.filamentDiameter}
            onChange={(filamentDiameter) => set({ filamentDiameter })}
            step={0.01}
            min={1}
            max={4}
            decimals={2}
          />
          <Setting
            label="Extrusion multiplier"
            value={s.extrusionMultiplier}
            onChange={(extrusionMultiplier) => set({ extrusionMultiplier })}
            step={0.01}
            min={0.1}
            max={2}
            decimals={3}
            tip={
              <>
                A rough guess is fine if you have not tuned it. Slightly over-extruding the test
                reads better than under-extruding it. Flow maths follows PrusaSlicer /
                SuperSlicer / OrcaSlicer; Cura differs a little.
              </>
            }
          />
          <Setting
            label="Travel speed"
            unit="mm/s"
            value={s.travelSpeed}
            onChange={(travelSpeed) => set({ travelSpeed })}
            step={10}
            min={10}
            max={1000}
            decimals={0}
          />
        </FieldGroup>

        {advanced ? (
          <FieldGroup title="Multi-tool and origin">
            {fw.toolSelector === "name" ? (
              <TextInput
                label="Extruder name"
                value={s.extruderName}
                onValueChange={(extruderName) => set({ extruderName })}
                placeholder="extruder"
                description="Case sensitive. Leave blank unless you have more than one toolhead. Emits ACTIVATE_EXTRUDER and appends EXTRUDER= to advance commands."
              />
            ) : (
              <Setting
                label="Tool index"
                value={s.toolIndex}
                onChange={(toolIndex) => set({ toolIndex })}
                step={1}
                min={0}
                max={16}
                decimals={0}
                tip="Usually 0. Anything else emits a T command before the print and targets that tool in the advance commands."
              />
            )}
            {s.bedShape === "round" ? null : (
              <CheckboxInput
                label="Origin at bed centre"
                checked={s.originCenter}
                onCheckedChange={(originCenter) => set({ originCenter })}
                description="Uncommon on rectangular beds. Only tick this if X0 Y0 is the middle of your bed, not the front-left corner."
              />
            )}
          </FieldGroup>
        ) : null}
      </PanelBody>
    </Panel>
  )
}
