import { Atom } from "@effect-atom/atom-react"
import { Either, Schema } from "effect"

const NAMESPACE = "caliper"

const storage = (): Storage | null => {
  // Private-mode Safari and hardened browser profiles throw on access rather
  // than returning null, so the probe has to be inside the try.
  try {
    const s = globalThis.localStorage
    const probe = `${NAMESPACE}:probe`
    s.setItem(probe, "1")
    s.removeItem(probe)
    return s
  } catch {
    return null
  }
}

/**
 * An atom whose value survives a reload.
 *
 * Persistence is best-effort by design: a schema bump, a hand-edited value, or
 * a browser that refuses storage all degrade to the default rather than
 * breaking the page. Calibration input is worth keeping, not worth crashing
 * over.
 */
export const persistedAtom = <A, I>(
  key: string,
  schema: Schema.Schema<A, I>,
  fallback: A,
): Atom.Writable<A> => {
  const storageKey = `${NAMESPACE}:${key}`
  const decode = Schema.decodeUnknownEither(schema)
  const encode = Schema.encodeEither(schema)

  const load = (): A => {
    const store = storage()
    if (store === null) return fallback
    const raw = store.getItem(storageKey)
    if (raw === null) return fallback
    try {
      const parsed = decode(JSON.parse(raw) as unknown)
      return Either.isRight(parsed) ? parsed.right : fallback
    } catch {
      return fallback
    }
  }

  const save = (value: A): void => {
    const store = storage()
    if (store === null) return
    const encoded = encode(value)
    if (Either.isLeft(encoded)) return
    try {
      store.setItem(storageKey, JSON.stringify(encoded.right))
    } catch {
      /* quota exceeded — the in-memory value is still correct */
    }
  }

  const inner = Atom.make<A>(load())

  return Atom.writable<A, A>(
    (get) => get(inner),
    (ctx, value) => {
      ctx.set(inner, value)
      ctx.setSelf(value)
      save(value)
    },
  ).pipe(Atom.keepAlive, Atom.withLabel(storageKey))
}
