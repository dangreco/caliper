import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

/**
 * Conditional classes with later Tailwind utilities winning over earlier ones,
 * so a caller's `className` can always override a component's defaults without
 * needing `!important` or arbitrary specificity games.
 */
export const cn = (...inputs: Array<ClassValue>): string => twMerge(clsx(inputs))
