import { Collapsible } from "@base-ui/react/collapsible"
import { useAtomSet } from "@effect-atom/atom-react"
import { useState } from "react"
import { Button } from "~/components/ui/button"
import { IconChevronRight } from "~/components/ui/icons"
import { pasteReadingsAtom } from "../atoms"
import type { SideId } from "../model"

/** Bulk entry for a wall, tucked behind a disclosure so it stays out of the way. */
export const PasteReadings = ({ side }: { readonly side: SideId }) => {
  const [text, setText] = useState("")
  const pasteReadings = useAtomSet(pasteReadingsAtom)

  const commit = () => {
    if (text.trim() === "") return
    pasteReadings({ side, text })
    setText("")
  }

  return (
    <Collapsible.Root className="w-full">
      <Collapsible.Trigger className="group flex items-center gap-1 text-2xs uppercase tracking-widest text-fg-subtle transition-colors hover:text-fg">
        <IconChevronRight className="shrink-0 transition-transform group-data-[panel-open]:rotate-90" />
        Paste values
      </Collapsible.Trigger>
      <Collapsible.Panel className="flex flex-col gap-1.5 pt-2">
        <label
          htmlFor={`em-paste-${side}`}
          className="text-2xs uppercase tracking-widest text-fg-muted"
        >
          Paste readings for this wall
        </label>
        <textarea
          id={`em-paste-${side}`}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onBlur={commit}
          rows={2}
          placeholder="0.438 0.441, 0.437; 0.44"
          className="w-full resize-y border border-line bg-ink-900 px-2 py-1.5 text-xs text-fg outline-none placeholder:text-ink-400 focus:border-amber-500"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-2xs leading-snug text-fg-subtle">
            Numbers separated by spaces, commas, semicolons, or newlines. Anything outside 0–10 mm
            is dropped.
          </p>
          <Button size="xs" variant="outline" onClick={commit}>
            Add
          </Button>
        </div>
      </Collapsible.Panel>
    </Collapsible.Root>
  )
}
