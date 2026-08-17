import { useAtomSet, useAtomValue } from "@effect-atom/atom-react"
import { useState } from "react"
import { Button } from "~/components/ui/button"
import { Panel, PanelBody, PanelHeader } from "~/components/ui/panel"
import { refineAroundAtom, settingsAtom } from "../atoms"
import { PRECISION, roundTo } from "../geometry"
import { firmware, type FirmwareId } from "../model"
import { Setting } from "./field"

/** The line to put in a config file, or the command to send, to keep a value. */
const applyInstructions = (
  id: FirmwareId,
  value: number,
  extruderName: string,
  toolIndex: number,
): { readonly title: string; readonly lines: ReadonlyArray<string> } => {
  switch (id) {
    case "klipper":
      return {
        title: `In printer.cfg, under [${extruderName.trim() === "" ? "extruder" : extruderName.trim()}]`,
        lines: [`pressure_advance: ${value}`, "", "; then run FIRMWARE_RESTART"],
      }
    case "marlin":
    case "marlin_legacy":
      return {
        title: "Send once, then save to EEPROM",
        lines: [`M900 K${value}${toolIndex === 0 ? "" : ` T${toolIndex}`}`, "M500"],
      }
    case "rrf3":
      return {
        title: "Add to config.g, after the extruder is configured",
        lines: [`M572 D${toolIndex} S${value}`],
      }
  }
}

export const ResultPanel = () => {
  const s = useAtomValue(settingsAtom)
  const refine = useAtomSet(refineAroundAtom)
  const fw = firmware(s.firmware)

  const midpoint = roundTo((s.paStart + s.paEnd) / 2, PRECISION.advance)
  const [chosen, setChosen] = useState(midpoint)
  const instructions = applyInstructions(fw.id, chosen, s.extruderName, s.toolIndex)

  const span = s.paEnd - s.paStart
  const wouldRefine = span / 50 > 0

  return (
    <Panel aria-labelledby="pa-result-heading">
      <PanelHeader title="After it prints" titleId="pa-result-heading" />
      <PanelBody className="space-y-5">
        <ol className="flex flex-col gap-2 text-sm leading-relaxed text-fg-muted">
          {[
            "Let the part cool on the bed, then take it off without flexing it.",
            "Look along the top of the walls under a raking light. Too little advance leaves a bulge just after each corner; too much leaves a dip, and the corner itself looks starved.",
            `Find the pattern where the corners are sharpest and the walls are most even. Read its ${fw.abbr} value off the number tab. The tab is labelled every other pattern, so an unlabelled winner sits one step above the label to its left.`,
            "If the best pattern is at either end of the range, run the sweep again shifted in that direction before refining.",
          ].map((step) => (
            <li key={step} className="flex gap-2">
              <span aria-hidden="true" className="mt-0.5 shrink-0 text-amber-400">
                -
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>

        <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
          <Setting
            label={`Best ${fw.abbr} value`}
            value={chosen}
            onChange={setChosen}
            step={s.paStep > 0 ? s.paStep : 0.005}
            min={0}
            max={200}
            decimals={4}
            tip="The value from the pattern that looked best. It does not have to be one of the printed values. You can split the difference between two neighbours."
          />
          <div className="flex flex-col justify-end gap-1.5">
            <Button
              size="md"
              caps
              onClick={() => refine(chosen)}
              disabled={!wouldRefine}
              title={`Sweep ${roundTo(span / 5, PRECISION.advance)} either side of ${chosen}`}
            >
              Refine around this value
            </Button>
            <p className="text-2xs leading-snug text-fg-subtle">
              Replaces the sweep above with ten steps across a fifth of the current range,
              centred here. Print it again to land on the final number.
            </p>
          </div>
        </div>

        <div className="min-w-0">
          <h3 className="mb-2 text-2xs font-medium uppercase tracking-widest text-fg-subtle">
            {instructions.title}
          </h3>
          <pre className="overflow-auto border border-line bg-ink-950 p-2.5 text-2xs leading-relaxed text-amber-200">
            {instructions.lines.join("\n")}
          </pre>
          {fw.id === "klipper" && s.paSmooth ? (
            <p className="mt-1.5 text-2xs leading-snug text-fg-subtle">
              You swept smooth time, so this is <code>pressure_advance_smooth_time</code> rather
              than <code>pressure_advance</code>. Leave your tuned advance value alone.
            </p>
          ) : null}
        </div>
      </PanelBody>
    </Panel>
  )
}
