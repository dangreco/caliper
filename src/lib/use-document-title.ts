import { useEffect } from "react"

/**
 * Sets the tab title and meta description for the current page. This is a
 * single-page app with no server-rendered `<head>`, so every route owns its
 * own title via this hook rather than static HTML — last write wins, and
 * nothing is restored on unmount since the next page always calls it too.
 */
export const useDocumentTitle = (title: string, description?: string): void => {
  useEffect(() => {
    document.title = title

    if (description === undefined) return

    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]')
    if (meta === null) {
      meta = document.createElement("meta")
      meta.name = "description"
      document.head.appendChild(meta)
    }
    meta.content = description
  }, [title, description])
}
