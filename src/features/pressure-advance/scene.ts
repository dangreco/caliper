import * as THREE from "three"
import type { Generated } from "./gcode"
import type { Settings } from "./model"

/* -------------------------------------------------------------------------- *
 * Palette: the `@theme` tokens from styles.css, so the WebGL view matches the
 * rest of the page.
 * -------------------------------------------------------------------------- */

const INK_850 = 0x101010
const INK_700 = 0x232323
const INK_600 = 0x2e2e2e
const AMBER_600 = 0x8f5a0e
const AMBER_500 = 0xb87512
const AMBER_300 = 0xeeae3f

/** Bed grid pitch, in mm. */
const GRID_PITCH = 10

export interface LayerObjects {
  readonly extrusions: THREE.InstancedMesh | null
  readonly edges: THREE.LineSegments | null
  readonly travels: THREE.LineSegments | null
}

/** Disposes every geometry and material below `root`, then empties it. */
export const clearGroup = (root: THREE.Object3D): void => {
  for (const child of [...root.children]) {
    root.remove(child)
    child.traverse((node) => {
      if (node instanceof THREE.Mesh || node instanceof THREE.LineSegments) {
        node.geometry.dispose()
        const material = node.material
        if (Array.isArray(material)) material.forEach((m) => m.dispose())
        else material.dispose()
      }
    })
  }
}

/* -------------------------------------------------------------------------- *
 * Bed
 * -------------------------------------------------------------------------- */

export const buildBed = (root: THREE.Group, s: Settings): void => {
  const sizeX = s.bedX
  const sizeY = s.bedShape === "round" ? s.bedX : s.bedY
  const halfX = sizeX / 2
  const halfY = sizeY / 2
  const radius = halfX

  // Clip each grid line to the bed outline: rectangles keep the full span,
  // round beds get the chord at that offset.
  const gridPoints: Array<number> = []
  for (let x = Math.ceil(-halfX / GRID_PITCH) * GRID_PITCH; x <= halfX; x += GRID_PITCH) {
    const extent =
      s.bedShape === "round" ? Math.sqrt(Math.max(0, radius * radius - x * x)) : halfY
    if (extent <= 0) continue
    gridPoints.push(x, 0, -extent, x, 0, extent)
  }
  for (let y = Math.ceil(-halfY / GRID_PITCH) * GRID_PITCH; y <= halfY; y += GRID_PITCH) {
    const extent =
      s.bedShape === "round" ? Math.sqrt(Math.max(0, radius * radius - y * y)) : halfX
    if (extent <= 0) continue
    gridPoints.push(-extent, 0, -y, extent, 0, -y)
  }
  if (gridPoints.length > 0) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(gridPoints, 3))
    root.add(new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: INK_700 })))
  }

  const outline: Array<number> = []
  if (s.bedShape === "round") {
    const steps = 96
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2
      const b = ((i + 1) / steps) * Math.PI * 2
      outline.push(
        Math.cos(a) * radius,
        0,
        Math.sin(a) * radius,
        Math.cos(b) * radius,
        0,
        Math.sin(b) * radius,
      )
    }
  } else {
    const corners: ReadonlyArray<readonly [number, number]> = [
      [-halfX, -halfY],
      [halfX, -halfY],
      [halfX, halfY],
      [-halfX, halfY],
    ]
    for (let i = 0; i < corners.length; i++) {
      const from = corners[i]
      const to = corners[(i + 1) % corners.length]
      if (from === undefined || to === undefined) continue
      outline.push(from[0], 0, -from[1], to[0], 0, -to[1])
    }
  }
  const outlineGeometry = new THREE.BufferGeometry()
  outlineGeometry.setAttribute("position", new THREE.Float32BufferAttribute(outline, 3))
  root.add(
    new THREE.LineSegments(outlineGeometry, new THREE.LineBasicMaterial({ color: INK_600 })),
  )

  // A filled plate, dropped a hair below the grid so the two do not z-fight.
  const plate =
    s.bedShape === "round"
      ? new THREE.CircleGeometry(radius, 96)
      : new THREE.PlaneGeometry(sizeX, sizeY)
  plate.rotateX(-Math.PI / 2)
  const plateMesh = new THREE.Mesh(
    plate,
    new THREE.MeshBasicMaterial({ color: INK_850, transparent: true, opacity: 0.85 }),
  )
  plateMesh.position.y = -0.05
  root.add(plateMesh)

  // Origin marker: which corner (or centre) X0 Y0 actually is.
  const originX = s.bedShape === "round" || s.originCenter ? 0 : -halfX
  const originY = s.bedShape === "round" || s.originCenter ? 0 : -halfY
  const tick = 6
  const markerGeometry = new THREE.BufferGeometry()
  markerGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [
        originX, 0, -originY,
        originX + tick, 0, -originY,
        originX, 0, -originY,
        originX, 0, -(originY + tick),
      ],
      3,
    ),
  )
  root.add(
    new THREE.LineSegments(markerGeometry, new THREE.LineBasicMaterial({ color: AMBER_600 })),
  )
}

/* -------------------------------------------------------------------------- *
 * Toolpath
 * -------------------------------------------------------------------------- */

/**
 * The twelve edges of a unit cube, as 24 endpoints in the order a
 * `LineSegments` buffer wants them. Transformed per extrusion to outline each
 * strand in black. Without them a solid amber block reads as one mass and you
 * cannot see where one line ends and the next begins.
 */
const CUBE_EDGES: ReadonlyArray<readonly [number, number, number]> = (() => {
  const h = 0.5
  const corners: ReadonlyArray<readonly [number, number, number]> = [
    [-h, -h, -h],
    [h, -h, -h],
    [h, -h, h],
    [-h, -h, h],
    [-h, h, -h],
    [h, h, -h],
    [h, h, h],
    [-h, h, h],
  ]
  const pairs: ReadonlyArray<readonly [number, number]> = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
    [4, 5],
    [5, 6],
    [6, 7],
    [7, 4],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ]
  return pairs.flatMap(([a, bIndex]) => {
    const from = corners[a]
    const to = corners[bIndex]
    if (from === undefined || to === undefined) return []
    return [from, to]
  })
})()

/**
 * Extrusions are instanced boxes sized to the real line width and layer
 * height, so what you see is the volume the printer will lay down, not a
 * hairline that hides how wide the anchor actually is.
 */
export const buildToolpath = (
  root: THREE.Group,
  generated: Generated,
  s: Settings,
): ReadonlyArray<LayerObjects> => {
  const { segments, geometry: g } = generated
  const centerX = g.centerX
  const centerY = g.centerY

  const layerIndices = [...new Set(segments.map((segment) => segment.layer))].sort((a, b) => a - b)
  const box = new THREE.BoxGeometry(1, 1, 1)
  const patternColor = new THREE.Color(AMBER_300)
  const anchorColor = new THREE.Color(AMBER_500)

  const matrix = new THREE.Matrix4()
  const quaternion = new THREE.Quaternion()
  const position = new THREE.Vector3()
  const scale = new THREE.Vector3()
  const corner = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)

  const layers: Array<LayerObjects> = []

  for (const layerIndex of layerIndices) {
    const extrusions = segments.filter(
      (segment) => segment.layer === layerIndex && segment.kind === "extrude",
    )
    const travels = segments.filter(
      (segment) => segment.layer === layerIndex && segment.kind === "travel",
    )

    let mesh: THREE.InstancedMesh | null = null
    let edges: THREE.LineSegments | null = null

    if (extrusions.length > 0) {
      const instanced = new THREE.InstancedMesh(
        box,
        // No `vertexColors`: that flag makes the shader read a per-vertex
        // colour attribute the box geometry does not have, which resolves to
        // black and swallows the instance colours. `setColorAt` alone is what
        // drives per-instance tint.
        //
        // The offset pushes the fill away from the camera so the black edges
        // sit on the surface cleanly instead of z-fighting with it.
        new THREE.MeshLambertMaterial({
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        }),
        extrusions.length,
      )
      const patterns = new Int32Array(extrusions.length)
      const edgePoints = new Float32Array(extrusions.length * CUBE_EDGES.length * 3)

      extrusions.forEach((segment, index) => {
        const dx = segment.x1 - segment.x0
        const dy = segment.y1 - segment.y0
        const length = Math.hypot(dx, dy)
        const height = segment.layer === 0 ? s.firstLayerHeight : s.layerHeight

        position.set(
          (segment.x0 + segment.x1) / 2 - centerX,
          segment.z - height / 2,
          -((segment.y0 + segment.y1) / 2 - centerY),
        )
        quaternion.setFromAxisAngle(up, Math.atan2(dy, dx))
        scale.set(Math.max(length, 1e-4), height, segment.width)
        matrix.compose(position, quaternion, scale)
        instanced.setMatrixAt(index, matrix)
        instanced.setColorAt(index, segment.pattern === null ? anchorColor : patternColor)
        patterns[index] = segment.pattern ?? -1

        const base = index * CUBE_EDGES.length * 3
        CUBE_EDGES.forEach((point, i) => {
          corner.set(point[0], point[1], point[2]).applyMatrix4(matrix)
          edgePoints[base + i * 3] = corner.x
          edgePoints[base + i * 3 + 1] = corner.y
          edgePoints[base + i * 3 + 2] = corner.z
        })
      })

      instanced.instanceMatrix.needsUpdate = true
      if (instanced.instanceColor !== null) instanced.instanceColor.needsUpdate = true
      instanced.userData.patterns = patterns
      instanced.frustumCulled = false
      root.add(instanced)
      mesh = instanced

      const edgeGeometry = new THREE.BufferGeometry()
      edgeGeometry.setAttribute("position", new THREE.BufferAttribute(edgePoints, 3))
      edges = new THREE.LineSegments(
        edgeGeometry,
        // Depth-tested normally: without it the twelve edges of every box show
        // through their own fill, and a print seen from any distance turns
        // into a black mass instead of amber strands with dark seams.
        new THREE.LineBasicMaterial({ color: 0x000000 }),
      )
      edges.frustumCulled = false
      root.add(edges)
    }

    let travelLines: THREE.LineSegments | null = null
    if (travels.length > 0) {
      const points = new Float32Array(travels.length * 6)
      travels.forEach((segment, index) => {
        const offset = index * 6
        points[offset] = segment.x0 - centerX
        points[offset + 1] = segment.z
        points[offset + 2] = -(segment.y0 - centerY)
        points[offset + 3] = segment.x1 - centerX
        points[offset + 4] = segment.z
        points[offset + 5] = -(segment.y1 - centerY)
      })
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute("position", new THREE.BufferAttribute(points, 3))
      travelLines = new THREE.LineSegments(
        geometry,
        new THREE.LineBasicMaterial({ color: INK_600, transparent: true, opacity: 0.5 }),
      )
      travelLines.frustumCulled = false
      root.add(travelLines)
    }

    layers.push({ extrusions: mesh, edges, travels: travelLines })
  }

  return layers
}

/** Lights matching the preview, so a thumbnail looks like what you approved. */
export const addLights = (scene: THREE.Scene): void => {
  scene.add(new THREE.AmbientLight(0xffffff, 1.4))
  const key = new THREE.DirectionalLight(0xffffff, 1.6)
  key.position.set(0.4, 1, 0.7)
  scene.add(key)
  const fill = new THREE.DirectionalLight(0xffffff, 0.5)
  fill.position.set(-0.6, 0.3, -0.8)
  scene.add(fill)
}
