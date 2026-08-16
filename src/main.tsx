import { RegistryProvider } from "@effect-atom/atom-react"
import { RouterProvider } from "@tanstack/react-router"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { router } from "./router"
import "@fontsource-variable/jetbrains-mono"
import "./styles.css"

const container = document.getElementById("root")
if (container === null) throw new Error("#root is missing from index.html")

createRoot(container).render(
  <StrictMode>
    <RegistryProvider>
      <RouterProvider router={router} />
    </RegistryProvider>
  </StrictMode>,
)
