import type { SVGProps } from "react"

/**
 * Hand-rolled monoline icons on a 16px grid.
 *
 * A whole icon package is a lot of bytes for the dozen glyphs this site uses,
 * and none of the popular sets match the squared-off, terminal-ish stroke the
 * rest of the UI is built on.
 *
 * All icons are decorative by default (`aria-hidden`); pass a `title` only when
 * an icon is the sole content of a control and no `aria-label` is available.
 */
type IconProps = SVGProps<SVGSVGElement> & { readonly title?: string }

const Icon = ({ title, children, ...props }: IconProps) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.25}
    strokeLinecap="square"
    strokeLinejoin="miter"
    width="1em"
    height="1em"
    aria-hidden={title === undefined ? true : undefined}
    role={title === undefined ? undefined : "img"}
    focusable="false"
    {...props}
  >
    {title === undefined ? null : <title>{title}</title>}
    {children}
  </svg>
)

export const IconChevronRight = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 3.5 10.5 8 6 12.5" />
  </Icon>
)

export const IconChevronDown = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3.5 6 8 10.5 12.5 6" />
  </Icon>
)

export const IconPlus = (p: IconProps) => (
  <Icon {...p}>
    <path d="M8 3.5v9M3.5 8h9" />
  </Icon>
)

export const IconMinus = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3.5 8h9" />
  </Icon>
)

export const IconClose = (p: IconProps) => (
  <Icon {...p}>
    <path d="m4 4 8 8M12 4l-8 8" />
  </Icon>
)

export const IconCheck = (p: IconProps) => (
  <Icon {...p}>
    <path d="m3 8.5 3.5 3.5L13 5" />
  </Icon>
)

export const IconInfo = (p: IconProps) => (
  <Icon {...p}>
    <rect x="2.5" y="2.5" width="11" height="11" />
    <path d="M8 7v4M8 5h.01" />
  </Icon>
)

export const IconWarning = (p: IconProps) => (
  <Icon {...p}>
    <path d="M8 2 14.5 13.5h-13z" />
    <path d="M8 6.5v3.5M8 12h.01" />
  </Icon>
)

export const IconError = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5.5 2h5L14 5.5v5L10.5 14h-5L2 10.5v-5z" />
    <path d="m6 6 4 4M10 6l-4 4" />
  </Icon>
)

export const IconMenu = (p: IconProps) => (
  <Icon {...p}>
    <path d="M2.5 4h11M2.5 8h11M2.5 12h11" />
  </Icon>
)

export const IconArrowRight = (p: IconProps) => (
  <Icon {...p}>
    <path d="M2.5 8h11M9.5 4l4 4-4 4" />
  </Icon>
)

export const IconExternal = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6.5 3h-4v10.5H13v-4" />
    <path d="M9 2.5h4.5V7M13 3 7.5 8.5" />
  </Icon>
)

export const IconGitHub = (p: IconProps) => (
  <Icon strokeWidth={0} {...p}>
    <path
      fill="currentColor"
      d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"
    />
  </Icon>
)

/* Tool-group glyphs — each reads as a schematic of what the tool measures. */

export const IconFlow = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5.5 1.5h5l-.5 6 1.5 2v5h-7v-5l1.5-2z" />
    <path d="M6.5 13.5h3" />
  </Icon>
)

export const IconMotion = (p: IconProps) => (
  <Icon {...p}>
    <path d="M1.5 12.5c2-6 4-6 6 0s4 6 6 0" />
  </Icon>
)

export const IconThermal = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6.5 9.2V2.5a1.5 1.5 0 0 1 3 0v6.7a3 3 0 1 1-3 0Z" />
  </Icon>
)

export const IconGeometry = (p: IconProps) => (
  <Icon {...p}>
    <rect x="2.5" y="2.5" width="11" height="11" />
    <path d="m2.5 2.5 11 11" />
  </Icon>
)

export const IconCube = (p: IconProps) => (
  <Icon {...p}>
    <path d="M8 1.5 14 5v6l-6 3.5L2 11V5z" />
    <path d="M2 5l6 3.5L14 5M8 8.5v6" />
  </Icon>
)
