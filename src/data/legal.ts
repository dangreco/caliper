/**
 * Shared constants for the policy pages (privacy, terms, license), kept
 * in one place so the "last updated" stamp and the storage-key prefix quoted
 * in the privacy policy can't drift out of sync with each other or with
 * `~/lib/persisted-atom`.
 */

/** Last-updated date shown on the privacy policy and terms of use. */
export const POLICY_UPDATED = "2026-08-16"

/** localStorage key prefix used for every value Caliper persists in the browser. */
export const STORAGE_KEY_PREFIX = "caliper:"

/**
 * Deliberately generic. Caliper has no registered office, and is maintained
 * by volunteer contributors rather than a company — naming a specific
 * jurisdiction with no real connection to the project would be more
 * misleading than useful.
 */
export const GOVERNING_LAW_NOTE =
  "the laws of the jurisdiction in which the site operator resides, without regard to conflict-of-laws principles"
