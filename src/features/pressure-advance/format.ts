/** Human-readable duration, rounded to the precision the estimate deserves. */
export const fmtDuration = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds <= 0) return "n/a"
  const minutes = Math.round(seconds / 60)
  if (minutes < 1) return "under a minute"
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, "0")} min`
}

/** Filament length: metres once there is enough of it to matter. */
export const fmtFilament = (mm: number): string =>
  mm >= 1000 ? `${(mm / 1000).toFixed(2)} m` : `${mm.toFixed(0)} mm`

export const fmtVolume = (mm3: number): string => `${(mm3 / 1000).toFixed(2)} cm³`

export const fmtMm = (value: number, decimals = 1): string => `${value.toFixed(decimals)} mm`

/**
 * PLA's nominal density, used for the mass estimate. Anything else is within
 * a few per cent of it, and the figure exists to answer "will this eat my
 * spool", not to bill anyone.
 */
export const FILAMENT_DENSITY = 1.24

export const fmtMass = (mm3: number): string =>
  `${((mm3 / 1000) * FILAMENT_DENSITY).toFixed(1)} g`
