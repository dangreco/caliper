import { useEffect, useRef, useState } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import { cn } from "~/lib/cn"
import type { Generated } from "../gcode"
import type { Settings } from "../model"
import { addLights, buildBed, buildToolpath, clearGroup, type LayerObjects } from "../scene"

export type PreviewView = "iso" | "top" | "front"

export interface HoverInfo {
  readonly pattern: number
  readonly value: number
}

/**
 * On-screen width, in pixels, below which per-extrusion outlines stop helping
 * and start hiding the extrusion they outline.
 */
const EDGE_VISIBLE_PIXELS = 3

interface Handles {
  readonly renderer: THREE.WebGLRenderer
  readonly scene: THREE.Scene
  readonly camera: THREE.PerspectiveCamera
  readonly controls: OrbitControls
  readonly bedGroup: THREE.Group
  readonly pathGroup: THREE.Group
  layers: ReadonlyArray<LayerObjects>
  render: () => void
}

export const PreviewScene = ({
  generated,
  settings,
  layer,
  showTravels,
  view,
  onHover,
  className,
}: {
  readonly generated: Generated | null
  readonly settings: Settings
  /** Highest visible layer index, or `null` for all of them. */
  readonly layer: number | null
  readonly showTravels: boolean
  readonly view: PreviewView
  readonly onHover: (info: HoverInfo | null) => void
  readonly className?: string
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const handlesRef = useRef<Handles | null>(null)
  const [unavailable, setUnavailable] = useState(false)

  // Read inside the render callback, which outlives the effect that set them.
  const layerRef = useRef(layer)
  const travelsRef = useRef(showTravels)
  const lineWidthRef = useRef(1)
  layerRef.current = layer
  travelsRef.current = showTravels
  lineWidthRef.current = generated?.geometry.lineWidth ?? 1

  /* ---- Renderer, camera, controls: created once ------------------------ */

  useEffect(() => {
    const container = containerRef.current
    if (container === null) return

    if (typeof window === "undefined" || typeof WebGLRenderingContext === "undefined") {
      setUnavailable(true)
      return
    }

    // Owned imperatively rather than rendered by React: a WebGL context cannot
    // be revived after forceContextLoss(), so StrictMode's double mount would
    // otherwise hand the second run a dead canvas.
    const canvas = document.createElement("canvas")
    canvas.setAttribute("aria-hidden", "true")
    canvas.style.display = "block"
    canvas.style.width = "100%"
    canvas.style.height = "100%"
    canvas.style.touchAction = "none"

    let renderer: THREE.WebGLRenderer
    try {
      container.appendChild(canvas)
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    } catch {
      canvas.remove()
      setUnavailable(true)
      return
    }

    renderer.setClearAlpha(0)

    const scene = new THREE.Scene()
    addLights(scene)

    const camera = new THREE.PerspectiveCamera(38, 1, 1, 4000)
    const bedGroup = new THREE.Group()
    const pathGroup = new THREE.Group()
    scene.add(bedGroup, pathGroup)

    const controls = new OrbitControls(camera, canvas)
    controls.enableDamping = false
    controls.enablePan = true
    controls.maxPolarAngle = Math.PI / 2
    controls.minDistance = 20
    controls.maxDistance = 2000

    // Rendering is on demand: the scene is static unless the user moves the
    // camera or the settings change, so there is no animation loop to run.
    // Visibility is resolved first because it depends on the camera distance.
    const render = (): void => {
      applyVisibility()
      renderer.render(scene, camera)
    }
    const applyVisibility = (): void => {
      const handles = handlesRef.current
      if (handles === null) return

      // Each extrusion carries two black outlines a pixel wide. Once a line
      // is only a couple of pixels across they cover the amber entirely and
      // the print reads as a black mass, so below that they come off.
      const distance = camera.position.distanceTo(controls.target)
      const pixelsPerMm =
        container.clientHeight / (2 * distance * Math.tan((camera.fov * Math.PI) / 360))
      const detailed = lineWidthRef.current * pixelsPerMm >= EDGE_VISIBLE_PIXELS

      const top = layerRef.current
      handles.layers.forEach((entry, index) => {
        const visible = top === null || index <= top
        if (entry.extrusions !== null) entry.extrusions.visible = visible
        if (entry.edges !== null) entry.edges.visible = visible && detailed
        if (entry.travels !== null) {
          entry.travels.visible =
            visible && travelsRef.current && (top === null || index === top)
        }
      })
    }
    controls.addEventListener("change", render)

    handlesRef.current = {
      renderer,
      scene,
      camera,
      controls,
      bedGroup,
      pathGroup,
      layers: [],
      render,
    }

    const resize = (): void => {
      const width = container.clientWidth
      const height = container.clientHeight
      if (width === 0 || height === 0) return
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      render()
    }
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(container)
    resize()

    return () => {
      resizeObserver.disconnect()
      controls.removeEventListener("change", render)
      controls.dispose()
      clearGroup(bedGroup)
      clearGroup(pathGroup)
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
      handlesRef.current = null
    }
  }, [])

  /* ---- Bed ------------------------------------------------------------- */

  useEffect(() => {
    const handles = handlesRef.current
    if (handles === null) return
    clearGroup(handles.bedGroup)
    buildBed(handles.bedGroup, settings)
    handles.render()
    // Only the four bed fields are read, so the bed is not rebuilt when an
    // unrelated setting changes.
  }, [settings.bedShape, settings.bedX, settings.bedY, settings.originCenter])

  /* ---- Camera framing -------------------------------------------------- */

  useEffect(() => {
    const handles = handlesRef.current
    if (handles === null) return

    // Framed on the print, not the bed: a 250 mm bed around an 85 mm part
    // leaves the thing you are trying to look at a few pixels wide.
    const footprint =
      generated === null
        ? Math.max(settings.bedX, settings.bedY)
        : Math.max(generated.geometry.fitWidth, generated.geometry.fitHeight)
    const distance = footprint * 1.5

    switch (view) {
      case "top":
        handles.camera.position.set(0, distance, 0.001)
        break
      case "front":
        handles.camera.position.set(0, footprint * 0.35, distance)
        break
      case "iso":
        handles.camera.position.set(distance * 0.62, distance * 0.55, distance * 0.62)
        break
    }
    handles.controls.target.set(0, 0, 0)
    handles.controls.update()
    handles.render()
  }, [view, generated, settings.bedX, settings.bedY])

  /* ---- Toolpath -------------------------------------------------------- */

  useEffect(() => {
    const handles = handlesRef.current
    if (handles === null) return
    clearGroup(handles.pathGroup)
    handles.layers = generated === null ? [] : buildToolpath(handles.pathGroup, generated, settings)
    handles.render()
  }, [generated, settings])

  /* ---- Layer and travel visibility ------------------------------------- */

  // `render` resolves visibility from the refs above before drawing, so this
  // only has to ask for a frame.
  useEffect(() => {
    handlesRef.current?.render()
  }, [layer, showTravels, generated])

  /* ---- Hover identification -------------------------------------------- */

  useEffect(() => {
    const container = containerRef.current
    if (container === null || generated === null) return

    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    let queued = false
    let lastPattern: number | null = null

    const sample = (): void => {
      queued = false
      const handles = handlesRef.current
      if (handles === null) return

      const meshes = handles.layers
        .map((entry) => entry.extrusions)
        .filter((mesh): mesh is THREE.InstancedMesh => mesh !== null && mesh.visible)

      raycaster.setFromCamera(pointer, handles.camera)
      const hit = raycaster.intersectObjects(meshes, false)[0]
      const patterns =
        hit === undefined ? undefined : (hit.object.userData.patterns as Int32Array | undefined)
      const pattern =
        hit === undefined || patterns === undefined || hit.instanceId === undefined
          ? null
          : (patterns[hit.instanceId] ?? -1)

      const resolved = pattern === null || pattern < 0 ? null : pattern
      if (resolved === lastPattern) return
      lastPattern = resolved
      const value = resolved === null ? undefined : generated.geometry.paValues[resolved]
      onHover(resolved === null || value === undefined ? null : { pattern: resolved, value })
    }

    const handleMove = (event: PointerEvent): void => {
      const rect = container.getBoundingClientRect()
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
      if (queued) return
      queued = true
      requestAnimationFrame(sample)
    }

    const handleLeave = (): void => {
      lastPattern = null
      onHover(null)
    }

    container.addEventListener("pointermove", handleMove)
    container.addEventListener("pointerleave", handleLeave)
    return () => {
      container.removeEventListener("pointermove", handleMove)
      container.removeEventListener("pointerleave", handleLeave)
    }
  }, [generated, onHover])

  return (
    <div ref={containerRef} className={cn("relative h-full w-full", className)}>
      {unavailable ? (
        <div className="flex h-full w-full items-center justify-center p-4 text-center text-2xs leading-relaxed text-fg-subtle">
          This browser cannot open a WebGL context, so the 3D preview and the embedded
          thumbnails are unavailable. The generated G-code is otherwise unaffected.
        </div>
      ) : null}
    </div>
  )
}
