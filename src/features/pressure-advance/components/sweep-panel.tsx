import { useAtomSet, useAtomValue } from "@effect-atom/atom-react"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { CheckboxInput } from "~/components/ui/checkbox"
import { Panel, PanelBody, PanelHeader } from "~/components/ui/panel"
import { Segmented } from "~/components/ui/segmented"
import { applySweepAtom, geometryAtom, settingsAtom } from "../atoms"
import { PRINT_DIRECTIONS, firmware } from "../model"
import { FieldGroup, Setting } from "./field"

export const SweepPanel = ({ advanced }: { readonly advanced: boolean }) => {
  const s = useAtomValue(settingsAtom)
  const g = useAtomValue(geometryAtom)
  const set = useAtomSet(settingsAtom)
  const applySweep = useAtomSet(applySweepAtom)
  const fw = firmware(s.firmware)
  const stepping = s.paSmooth ? "Smooth time" : fw.valueName

  return (
    <Panel aria-labelledby="pa-sweep-heading">
      <PanelHeader
        title={`${fw.term} sweep`}
        titleId="pa-sweep-heading"
        meta={`${g.patternCount} patterns`}
        actions={
          <>
            <Button size="xs" caps onClick={() => applySweep("directDrive")}>
              Direct drive
            </Button>
            <Button size="xs" caps onClick={() => applySweep("bowden")}>
              Bowden
            </Button>
          </>
        }
      />
      <PanelBody className="space-y-5">
        <FieldGroup>
          <Setting
            label={`${stepping} start`}
            value={s.paStart}
            onChange={(paStart) => set({ paStart })}
            step={s.paStep > 0 ? s.paStep : 0.005}
            min={0}
            max={200}
            decimals={4}
          />
          <Setting
            label={`${stepping} end`}
            value={s.paEnd}
            onChange={(paEnd) => set({ paEnd })}
            step={s.paStep > 0 ? s.paStep : 0.005}
            min={0}
            max={200}
            decimals={4}
          />
          <Setting
            label="Increment"
            value={s.paStep}
            onChange={(paStep) => set({ paStep })}
            step={0.001}
            min={0.0001}
            max={50}
            decimals={4}
            tip="Must divide the range evenly. Sweep coarsely first to find the neighbourhood, then run again with a tenth of this increment across a fifth of the range."
          />
          {fw.supportsSmoothTime ? (
            <CheckboxInput
              label="Step smooth time instead"
              checked={s.paSmooth}
              onCheckedChange={(paSmooth) => set({ paSmooth })}
              description="Klipper only, and only worth doing after pressure advance itself is dialled in. Activate your tuned PA value first, or this measures nothing."
            />
          ) : null}
        </FieldGroup>

        <div className="min-w-0">
          <h3 className="mb-2 text-2xs font-medium uppercase tracking-widest text-fg-subtle">
            Values printed, left to right
          </h3>
          <div className="flex flex-wrap gap-1">
            {g.paValues.map((value, index) => (
              <Badge key={value} tone={index % 2 === 0 ? "accent" : "neutral"}>
                {value}
              </Badge>
            ))}
          </div>
          <p className="mt-2 text-2xs leading-snug text-fg-subtle">
            Highlighted values are the ones stamped on the number tab; the rest sit between
            them.
          </p>
        </div>

        <FieldGroup title="Number tab">
          <CheckboxInput
            label="Print value labels"
            checked={s.numberTab}
            onCheckedChange={(numberTab) => set({ numberTab })}
            description="Prints every other value onto a tab in front of the patterns, so you can read the answer off the part instead of counting."
          />
          {s.numberTab ? (
            <CheckboxInput
              label="Drop leading zeroes"
              checked={s.noLeadingZero}
              onCheckedChange={(noLeadingZero) => set({ noLeadingZero })}
              description="Prints .045 instead of 0.045. Saves a glyph and some space."
            />
          ) : null}
          {advanced ? (
            <CheckboxInput
              label="Echo value to the display"
              checked={s.showOnLcd}
              onCheckedChange={(showOnLcd) => set({ showOnLcd })}
              description="Adds an M117 before each pattern so the printer's screen tracks the sweep."
            />
          ) : null}
        </FieldGroup>

        {advanced ? (
          <FieldGroup title="Pattern geometry">
            <Setting
              label="Wall count"
              value={s.wallCount}
              onChange={(wallCount) => set({ wallCount })}
              step={1}
              min={1}
              max={10}
              decimals={0}
              tip="Perimeters per test pattern. More walls make each corner easier to read but widen the whole print."
            />
            <Setting
              label="Side length"
              unit="mm"
              value={s.sideLength}
              onChange={(sideLength) => set({ sideLength })}
              step={1}
              min={5}
              max={200}
              decimals={1}
              tip="Length of each leg of the chevron. Longer legs give flow more distance to settle before the next corner."
            />
            <Setting
              label="Corner angle"
              unit="°"
              value={s.cornerAngle}
              onChange={(cornerAngle) => set({ cornerAngle })}
              step={5}
              min={10}
              max={170}
              decimals={0}
              tip="Sharper corners stress pressure advance harder. 90° is the standard test."
            />
            <Setting
              label="Pattern spacing"
              unit="mm"
              value={s.patternSpacing}
              onChange={(patternSpacing) => set({ patternSpacing })}
              step={0.5}
              min={1}
              max={20}
              decimals={1}
            />
            <Segmented
              label="Print direction"
              wrap
              value={String(s.printDirection)}
              onValueChange={(value) => set({ printDirection: Number(value) })}
              options={PRINT_DIRECTIONS.map((deg) => ({ value: String(deg), label: `${deg}°` }))}
              description="Rotates the whole print on the bed. Use 45° to fit a wider sweep on a square bed, or to test a CoreXY's diagonal motion."
              className="sm:col-span-2"
            />
          </FieldGroup>
        ) : null}
      </PanelBody>
    </Panel>
  )
}
