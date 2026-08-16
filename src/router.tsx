import {
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  ScrollRestoration,
} from "@tanstack/react-router"
import { Tooltip } from "@base-ui/react/tooltip"
import { AppShell } from "~/components/layout/app-shell"
import { AboutPage } from "~/pages/about"
import { HomePage } from "~/pages/home"
import { LicensePage } from "~/pages/license"
import { NotFoundPage } from "~/pages/not-found"
import { PrivacyPage } from "~/pages/privacy"
import { TermsPage } from "~/pages/terms"
import { ToolRoutePage } from "~/pages/tool"
import { ToolsIndexPage } from "~/pages/tools-index"

const rootRoute = createRootRoute({
  component: () => (
    // A single Tooltip.Provider at the root shares open/close timing across the
    // app, so moving between adjacent help affordances does not re-trigger the
    // full open delay each time.
    <Tooltip.Provider delay={250} closeDelay={80}>
      <ScrollRestoration />
      <AppShell>
        <Outlet />
      </AppShell>
    </Tooltip.Provider>
  ),
  notFoundComponent: NotFoundPage,
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: HomePage,
})

const toolsIndexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/tools",
  component: ToolsIndexPage,
})

/**
 * Every tool lives at the same URL shape whether it is finished or not, so
 * links stay valid when a placeholder is replaced by the real thing.
 */
const toolRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/tools/$slug",
  component: ToolRoutePage,
})

const aboutRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/about",
  component: AboutPage,
})

const privacyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/privacy",
  component: PrivacyPage,
})

const termsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/terms",
  component: TermsPage,
})

const licenseRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/license",
  component: LicensePage,
})

const routeTree = rootRoute.addChildren([
  indexRoute,
  toolsIndexRoute,
  toolRoute,
  aboutRoute,
  privacyRoute,
  termsRoute,
  licenseRoute,
])

export const router = createRouter({
  routeTree,
  defaultPreload: "intent",
  defaultNotFoundComponent: NotFoundPage,
  scrollRestoration: true,
})

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}
