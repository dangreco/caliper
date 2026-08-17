# caliper

[![License: GPL v3](https://img.shields.io/badge/license-GPLv3-eeae3f)](LICENSE)

Open-source calibration tools for FDM 3D printers. You print a small test
part, measure it with instruments you already own, and the site turns those
measurements into the setting to change, with an honest uncertainty
attached, so you know whether the change is real or just noise.

Everything runs client-side. No accounts, no analytics, no server-side
storage; calibration inputs live in your browser's `localStorage` and never
leave your device.

## Tools

| Tool | Status |
| --- | --- |
| Extrusion multiplier (`/tools/extrusion-multiplier`) | ready |
| Max volumetric flow | soon |
| Pressure advance | soon |
| Retraction | soon |
| Input shaping | soon |
| Temperature tower | soon |
| First layer / Z offset | soon |
| Dimensional accuracy | soon |
| Skew correction | soon |

## The extrusion multiplier maths

1. Print a 40 mm cube in **vase mode** (single wall, 0 top layers, 0 %
   infill) at your current extrusion multiplier and let it cool to room
   temperature.
2. Measure each of the four walls with a micrometer, away from the seam,
   taking as many readings per wall as you like.
3. Readings on each wall are screened with a **median/MAD modified z-score**
   (Iglewicz-Hoaglin), so one bad measurement cannot quietly skew the
   average, and it cannot inflate the scale it is judged against.
4. Wall **means are pooled with equal weight per wall**: ten readings on the
   front wall do not outvote the other three, because the wall, not the
   reading, is the sampling unit.
5. The pooled estimate carries a **95 % confidence interval** that combines
   between-wall spread (Type A) with the instrument's quantisation floor
   (Type B, `resolution / √12`) and uses Welch-Satterthwaite effective
   degrees of freedom. Four identical readings still report a finite
   interval.
6. The correction is `EM_new = EM_old × W_target / W_measured`, inverted on
   the interval because the multiplier varies as the reciprocal of width.

The estimator also checks for the things a multiplier **cannot** fix: a
consistent difference between the two wall pairs points at the machine
(belts, squareness), not the flow, and is flagged as such.

## Development

**With Nix** (recommended; pins Node 22, wires up the git pre-commit hooks,
and installs dependencies on first entry):

```sh
nix develop
```

direnv users can `echo "use flake" > .envrc && direnv allow` instead; the
`.envrc` is deliberately untracked.

**Without Nix** (Node.js >= 22.12):

```sh
npm ci
npm run dev        # vite dev server
npm run test       # vitest
npm run typecheck  # tsc --noEmit
npm run build      # typecheck + production build
```

### Git hooks

Entering the dev shell installs pre-commit hooks via
[pre-commit-hooks.nix](https://github.com/cachix/pre-commit-hooks.nix):
whitespace and merge-conflict hygiene on every commit, plus `tsc --noEmit`
and the vitest suite whenever TypeScript files are staged. `nix flake check`
runs the hygiene-only set over the whole tree, so it doubles as a CI gate.

### Stack

- [Vite](https://vite.dev) 8, React 19, TypeScript (strict)
- [TanStack Router](https://tanstack.com/router) (code-based routes)
- [Effect](https://effect.website) + [@effect-atom/atom](https://github.com/tim-smart/effect-atom) for state, Effect Schema for input validation
- [Base UI](https://base-ui.com) for accessible primitives
- Tailwind CSS 4 (CSS-first tokens) + CVA
- three.js for the measurement diagram
- Vitest

### Deploying

The site is a static SPA with client-side routing and no server. Vercel needs
only the catch-all rewrite to `index.html` that `vercel.json` already
provides, so deep links such as `/tools/extrusion-multiplier` resolve
directly:

- Framework preset: Vite (auto-detected). Install `npm ci`, build
  `npm run build`, output directory `dist`.
- Node version comes from `.nvmrc` (22).
- CLI deploy: `npx vercel --prod`.

Self-hosting elsewhere works the same way: serve `dist/` and fall back to
`index.html` for unknown paths.

## Contributing

The planned tools above are the roadmap, and pull requests are the fastest
way to move one up the list. Bug reports with real measurements attached are
worth more than ten vague ones.

## License

Copyright (C) 2026 Caliper contributors.

This program is free software: you can redistribute it and/or modify it under
the terms of the GNU General Public License as published by the Free Software
Foundation, either version 3 of the License, or (at your option) any later
version. See [LICENSE](LICENSE) for the full text.
