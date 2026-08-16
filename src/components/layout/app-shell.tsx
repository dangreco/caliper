import { Dialog } from "@base-ui/react/dialog"
import { Link, useRouterState } from "@tanstack/react-router"
import { useEffect, useState } from "react"
import { Button } from "~/components/ui/button"
import { IconClose, IconGitHub, IconMenu } from "~/components/ui/icons"
import { REPO_URL } from "~/data/site"
import { SidebarNav } from "./sidebar-nav"

const Wordmark = () => (
  <Link
    to="/"
    className="group flex items-baseline gap-1.5 text-sm font-semibold tracking-tight text-fg"
  >
    <span className="text-amber-300 transition-colors group-hover:text-amber-200">[</span>
    caliper
    <span className="text-amber-300 transition-colors group-hover:text-amber-200">]</span>
  </Link>
)

const SidebarFooter = () => (
  <div className="mt-auto flex flex-col gap-2 border-t border-line px-2 pt-3 text-2xs text-fg-subtle">
    <nav aria-label="Site information" className="flex flex-wrap gap-x-3 gap-y-1">
      <Link to="/about" className="hover:text-amber-300">
        About
      </Link>
      <Link to="/license" className="hover:text-amber-300">
        License
      </Link>
      <Link to="/privacy" className="hover:text-amber-300">
        Privacy
      </Link>
      <Link to="/terms" className="hover:text-amber-300">
        Terms
      </Link>
    </nav>
    <a
      href={REPO_URL}
      target="_blank"
      rel="noreferrer noopener"
      className="flex items-center gap-1.5 hover:text-amber-300"
    >
      <IconGitHub />
      Source — GPL-3.0
    </a>
  </div>
)

/**
 * Two-column application shell.
 *
 * At `lg` and up the tool list is a persistent landmark in the page. Below
 * that it moves into a modal drawer, because a 260px rail on a 360px phone
 * leaves nothing for the tool itself. The drawer is a real modal dialog, so
 * focus is trapped and returned to the trigger on close.
 */
export const AppShell = ({ children }: { readonly children: React.ReactNode }) => {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  // Close the drawer on navigation — otherwise tapping a tool leaves the
  // overlay covering the page it just opened.
  useEffect(() => setDrawerOpen(false), [pathname])

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only z-50 focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:border focus:border-amber-400 focus:bg-ink-850 focus:px-3 focus:py-2 focus:text-xs focus:text-amber-100"
      >
        Skip to content
      </a>

      {/* Persistent rail — desktop only. */}
      <aside aria-label="Site" className="sticky top-0 hidden h-dvh flex-col gap-5 overflow-y-auto border-r border-line bg-ink-950 px-2 py-4 lg:flex">
        <div className="px-2">
          <Wordmark />
          <p className="mt-1 text-2xs leading-snug text-fg-subtle">
            3D printing calibration,
            <br />
            measured not guessed.
          </p>
        </div>
        <SidebarNav />
        <SidebarFooter />
      </aside>

      {/* Compact bar — mobile and tablet. */}
      <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-line bg-ink-950/95 px-3 backdrop-blur-sm lg:hidden">
        <Dialog.Root open={drawerOpen} onOpenChange={setDrawerOpen} modal>
          <Dialog.Trigger
            render={
              <Button variant="ghost" size="icon" aria-label="Open tool menu">
                <IconMenu className="text-base" />
              </Button>
            }
          />
          <Dialog.Portal>
            <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/70 transition-opacity duration-150 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
            <Dialog.Popup className="fixed inset-y-0 left-0 z-50 flex w-[min(18rem,85vw)] flex-col gap-5 overflow-y-auto border-r border-line bg-ink-950 px-2 py-4 transition-transform duration-200 ease-out-quint data-[starting-style]:-translate-x-full data-[ending-style]:-translate-x-full">
              <div className="flex items-center justify-between px-2">
                <Dialog.Title className="text-2xs uppercase tracking-widest text-fg-subtle">
                  Tools
                </Dialog.Title>
                <Dialog.Close
                  render={
                    <Button variant="ghost" size="icon" aria-label="Close tool menu">
                      <IconClose />
                    </Button>
                  }
                />
              </div>
              <SidebarNav onNavigate={() => setDrawerOpen(false)} />
              <SidebarFooter />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>

        <Wordmark />

        <a
          href={REPO_URL}
          target="_blank"
          rel="noreferrer noopener"
          aria-label="Source code on GitHub"
          className="ml-auto flex size-10 items-center justify-center text-fg-subtle hover:text-amber-300"
        >
          <IconGitHub className="text-base" />
        </a>
      </header>

      {/* tabIndex lets the skip link actually move focus here, not just scroll. */}
      <main id="main" tabIndex={-1} className="min-w-0 outline-none">
        {children}
      </main>
    </div>
  )
}
