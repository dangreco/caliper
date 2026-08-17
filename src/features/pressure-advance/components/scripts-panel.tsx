import { useAtomSet, useAtomValue } from "@effect-atom/atom-react"
import { Button } from "~/components/ui/button"
import { CheckboxInput } from "~/components/ui/checkbox"
import { Panel, PanelBody, PanelHeader } from "~/components/ui/panel"
import { TextAreaInput } from "~/components/ui/text-input"
import { settingsAtom } from "../atoms"
import { endTemplate, resolveStartGcode, startTemplate } from "../gcode"
import { firmware } from "../model"
import { FieldGroup, Setting } from "./field"

export const ScriptsPanel = () => {
  const s = useAtomValue(settingsAtom)
  const set = useAtomSet(settingsAtom)
  const fw = firmware(s.firmware)
  const resolved = resolveStartGcode(s)

  return (
    <Panel aria-labelledby="pa-scripts-heading">
      <PanelHeader title="Start and end G-code" titleId="pa-scripts-heading" />
      <PanelBody className="space-y-5">
        <FieldGroup>
          <Setting
            label="Hotend temp"
            unit="°C"
            value={s.hotendTemp}
            onChange={(hotendTemp) => set({ hotendTemp })}
            step={5}
            min={0}
            max={500}
            decimals={0}
          />
          <Setting
            label="Bed temp"
            unit="°C"
            value={s.bedTemp}
            onChange={(bedTemp) => set({ bedTemp })}
            step={5}
            min={0}
            max={200}
            decimals={0}
          />
          <CheckboxInput
            label="Do not add G28"
            checked={s.noHoming}
            onCheckedChange={(noHoming) => set({ noHoming })}
            description="For start macros that home by themselves."
          />
          <CheckboxInput
            label="Do not add heating commands"
            checked={s.noHeating}
            onCheckedChange={(noHeating) => set({ noHeating })}
            description="For start macros that take temperatures as parameters."
          />
        </FieldGroup>

        <TextAreaInput
          label="Start G-code"
          value={s.startGcode === "" ? startTemplate(s) : s.startGcode}
          onValueChange={(startGcode) => set({ startGcode })}
          rows={7}
          description="Paste your slicer's start G-code. Temperature placeholders from PrusaSlicer, SuperSlicer, OrcaSlicer and Cura are recognised; anything else must be replaced with a real value. You can also use [BED_TEMP], [HOTEND_TEMP], [EXTRUDER_NAME] and [TOOL_INDEX]."
        />

        <div className="min-w-0">
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <h3 className="text-2xs font-medium uppercase tracking-widest text-fg-subtle">
              What actually gets sent
            </h3>
            <Button size="xs" caps onClick={() => set({ startGcode: "", endGcode: "" })}>
              Reset to {fw.label} default
            </Button>
          </div>
          <pre className="max-h-52 overflow-auto border border-line bg-ink-950 p-2.5 text-2xs leading-relaxed text-fg-muted">
            {resolved}
          </pre>
          <p className="mt-1.5 text-2xs leading-snug text-fg-subtle">
            Placeholders resolved, zero-temperature commands stripped, and homing and heating
            added if your script does not do it. Read it before you print.
          </p>
        </div>

        <TextAreaInput
          label="End G-code"
          value={s.endGcode === "" ? endTemplate(s) : s.endGcode}
          onValueChange={(endGcode) => set({ endGcode })}
          rows={3}
          description="Your slicer's end G-code, with any dynamic variables replaced by real values."
        />
      </PanelBody>
    </Panel>
  )
}
