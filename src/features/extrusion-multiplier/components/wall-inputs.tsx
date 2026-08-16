import { useAtomValue } from "@effect-atom/atom-react"
import { analysisAtom } from "../atoms"
import { SIDES, type SideId } from "../model"
import { WallSection } from "./wall-section"

export const WallInputs = ({
  activeSide,
  onActivate,
  onDeactivate,
}: {
  readonly activeSide: SideId | null
  readonly onActivate: (side: SideId) => void
  readonly onDeactivate: (side: SideId) => void
}) => {
  const analysis = useAtomValue(analysisAtom)

  return (
    <section aria-labelledby="em-walls-heading" className="flex flex-col gap-3">
      <h2 id="em-walls-heading" className="text-2xs uppercase tracking-widest text-fg-muted">
        Wall readings
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {SIDES.map((meta, index) => {
          const side = analysis.sides[index]
          if (side === undefined) return null
          return (
            <WallSection
              key={meta.id}
              meta={meta}
              analysis={side}
              active={activeSide === meta.id}
              onActivate={() => onActivate(meta.id)}
              onDeactivate={() => onDeactivate(meta.id)}
            />
          )
        })}
      </div>
    </section>
  )
}
