import { useParams } from "@tanstack/react-router"
import { toolBySlug } from "~/data/tools"
import { ExtrusionMultiplierTool } from "~/features/extrusion-multiplier/tool"
import { PressureAdvanceTool } from "~/features/pressure-advance/tool"
import { ComingSoon } from "~/pages/coming-soon"
import { NotFoundPage } from "~/pages/not-found"

export const ToolRoutePage = () => {
  const { slug } = useParams({ from: "/tools/$slug" })
  const tool = toolBySlug(slug)

  if (tool === undefined) return <NotFoundPage />
  if (tool.slug === "extrusion-multiplier") return <ExtrusionMultiplierTool />
  if (tool.slug === "pressure-advance") return <PressureAdvanceTool />
  return <ComingSoon tool={tool} />
}
