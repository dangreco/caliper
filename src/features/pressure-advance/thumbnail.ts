import * as THREE from "three"
import type { Generated, Thumbnail } from "./gcode"
import type { Settings } from "./model"
import { addLights, buildToolpath, clearGroup } from "./scene"

/** Isometric direction the thumbnail is shot from, matching the preview's default. */
const EYE = new THREE.Vector3(0.62, 0.55, 0.62).normalize()

/** Padding around the fitted object, as a fraction of the fitted distance. */
const MARGIN = 1.06

const FIELD_OF_VIEW = 38

/**
 * Render scale before filtering down to the requested size. Three is enough to
 * turn a one-pixel black outline into shading rather than a black blob, and
 * cheap at these dimensions.
 */
const SUPERSAMPLE = 3

/**
 * Renders the print as PNGs for embedding in the G-code.
 *
 * Off-screen and self-contained rather than a capture of the on-page canvas:
 * the thumbnail must be a known size and framing regardless of where the user
 * has orbited to, and it has to work while the preview is scrolled out of
 * view. The bed is deliberately left out. Printer interfaces show these on
 * their own background, and a grey rectangle behind every file is noise.
 *
 * Returns an empty list if WebGL is unavailable, which the caller treats as
 * "no thumbnails" rather than an error.
 */
export const renderThumbnails = (
  generated: Generated,
  settings: Settings,
  sizes: ReadonlyArray<readonly [number, number]>,
): ReadonlyArray<Thumbnail> => {
  if (sizes.length === 0) return []
  if (typeof document === "undefined" || typeof WebGLRenderingContext === "undefined") return []

  const canvas = document.createElement("canvas")
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true })
  } catch {
    return []
  }

  const scene = new THREE.Scene()
  addLights(scene)
  const group = new THREE.Group()
  scene.add(group)
  buildToolpath(group, generated, settings)

  const bounds = new THREE.Box3().setFromObject(group)
  if (bounds.isEmpty()) {
    clearGroup(group)
    renderer.dispose()
    renderer.forceContextLoss()
    return []
  }

  const center = bounds.getCenter(new THREE.Vector3())
  const radius = bounds.getBoundingSphere(new THREE.Sphere()).radius

  // The eight corners, in world space. Fitting these rather than the bounding
  // sphere matters here: the print is a thin plate, and a sphere around it is
  // mostly empty air that would shrink the object to a speck.
  const corners: ReadonlyArray<THREE.Vector3> = [0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
    new THREE.Vector3(
      i & 1 ? bounds.max.x : bounds.min.x,
      i & 2 ? bounds.max.y : bounds.min.y,
      i & 4 ? bounds.max.z : bounds.min.z,
    ).sub(center),
  )

  renderer.setClearAlpha(0)
  renderer.setPixelRatio(1)

  const thumbnails: Array<Thumbnail> = []
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, radius * 20)

  // Camera basis for the fixed viewing direction: `forward` points from the
  // subject towards the camera, so a corner's depth along it reduces how far
  // back the camera has to sit.
  const forward = EYE.clone()
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), forward).normalize()
  const upVector = new THREE.Vector3().crossVectors(forward, right).normalize()

  for (const [width, height] of sizes) {
    camera.aspect = width / height
    const tanVertical = Math.tan((FIELD_OF_VIEW * Math.PI) / 360)
    const tanHorizontal = tanVertical * camera.aspect

    let distance = 0
    for (const corner of corners) {
      const depth = corner.dot(forward)
      const across = Math.abs(corner.dot(right)) / tanHorizontal
      const up = Math.abs(corner.dot(upVector)) / tanVertical
      distance = Math.max(distance, depth + Math.max(across, up))
    }

    camera.position.copy(center).addScaledVector(forward, distance * MARGIN)
    camera.lookAt(center)
    camera.updateProjectionMatrix()

    renderer.setSize(width * SUPERSAMPLE, height * SUPERSAMPLE, false)
    renderer.render(scene, camera)

    // A 0.45 mm extrusion is barely a pixel wide at thumbnail scale, so drawn
    // directly its black outline covers the amber entirely. Rendering large
    // and filtering down turns the outline into shading instead.
    const target = document.createElement("canvas")
    target.width = width
    target.height = height
    const context = target.getContext("2d")
    if (context === null) continue
    context.imageSmoothingEnabled = true
    context.imageSmoothingQuality = "high"
    context.drawImage(canvas, 0, 0, width, height)

    thumbnails.push({
      width,
      height,
      data: target.toDataURL("image/png").replace(/^data:image\/png;base64,/, ""),
    })
  }

  clearGroup(group)
  renderer.dispose()
  renderer.forceContextLoss()

  return thumbnails
}
