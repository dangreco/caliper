import { useEffect, useRef, useState } from "react"
import * as THREE from "three"
import { cn } from "~/lib/cn"
import { CUBE_SIZE_MM, SIDES, sideMeta, type SideId } from "~/features/extrusion-multiplier/model"

/* -------------------------------------------------------------------------- *
 * Palette — pulled straight from the `@theme` tokens in styles.css so the
 * WebGL scene stays in lockstep with the rest of the terminal aesthetic.
 * -------------------------------------------------------------------------- */

const INK_500 = 0x3d3d3b // hairline / wireframe ink
const INK_400 = 0x56544f // micrometer edge lines
const INK_800 = 0x151515 // micrometer solid bodies
const INK_700 = 0x232323 // ground grid
const AMBER_300 = 0xeeae3f // "you are here" accent

/* -------------------------------------------------------------------------- *
 * Geometry constants (millimetres; 1 scene unit == 1 mm)
 * -------------------------------------------------------------------------- */

const HALF = CUBE_SIZE_MM / 2
const WALL_T = 2.2 // exaggerated wall thickness — a real vase wall is <1mm and unreadable at this scale
const BOTTOM_T = 1.2
const RIM_Y = HALF

const MIC_BASE_Z = HALF + 9
const MIC_APPROACH_TRAVEL = 5
const OUTER_LOCAL_Z = HALF - MIC_BASE_Z
const INNER_LOCAL_Z = HALF - WALL_T - MIC_BASE_Z
const SPINDLE_TIP_CLOSED = OUTER_LOCAL_Z
const SPINDLE_TIP_OPEN = OUTER_LOCAL_Z + 9
const SPINDLE_LEN = 13
const ASSEMBLY_OFFSET = SPINDLE_LEN // distance from assembly origin (spindle tip) to assembly-local 0
const ASSEMBLY_Z_OPEN_RESOLVED = SPINDLE_TIP_OPEN + ASSEMBLY_OFFSET
const ASSEMBLY_Z_CLOSED_RESOLVED = SPINDLE_TIP_CLOSED + ASSEMBLY_OFFSET

const FRAME_ARM_DROP = 13
const FRAME_BAR = 1.6
const SLEEVE_RADIUS = 1.7
const SLEEVE_LEN = 7
const SLEEVE_Z = 9
const SPINDLE_RADIUS = 0.85
const THIMBLE_RADIUS = 2.3
const THIMBLE_LEN = 3.2
const THIMBLE_TURNS = 3

const WALL_DURATION_MS = 3000 // per-wall dwell, within the 2.5–3.5s target
const MEASURE_BEAT_MS = WALL_DURATION_MS
const ANGLE_DURATION_MS = 900

const PROCEDURE_TEXT = `Diagram of a micrometer measuring wall thickness on a ${CUBE_SIZE_MM}mm vase-mode calibration cube. The frame is zeroed, then the spindle closes onto each of the four walls in turn — front, right, back, left — holding briefly at each reading before opening and moving to the next wall. Comparing opposite walls on the same axis isolates flow multiplier from machine-specific effects such as belt tension or a dragging axis.`

/* -------------------------------------------------------------------------- *
 * Small math helpers
 * -------------------------------------------------------------------------- */

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x))

const easeInOutCubic = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/** Rises 0→1 over [riseStart,riseEnd], holds at 1, falls 1→0 over [fallStart,fallEnd]. */
const shaped = (u: number, riseStart: number, riseEnd: number, fallStart: number, fallEnd: number): number => {
  if (u <= riseStart) return 0
  if (u < riseEnd) return easeInOutCubic((u - riseStart) / (riseEnd - riseStart))
  if (u <= fallStart) return 1
  if (u < fallEnd) return 1 - easeInOutCubic((u - fallStart) / (fallEnd - fallStart))
  return 0
}

/** Shortest signed delta (degrees) to carry an unwrapped rotation track toward `toDeg`. */
const shortestDelta = (fromDeg: number, toDeg: number): number => {
  const wrappedTarget = ((toDeg - fromDeg + 540) % 360) - 180
  return wrappedTarget
}

const sideIdAt = (index: number): SideId => {
  const wrapped = ((index % SIDES.length) + SIDES.length) % SIDES.length
  const found = SIDES[wrapped]
  return found ? found.id : SIDES[0].id
}

const WALL_ANGLE_DEG: Record<SideId, number> = SIDES.reduce<Record<SideId, number>>(
  (acc, side, index) => {
    acc[side.id] = index * 90
    return acc
  },
  {} as Record<SideId, number>,
)

/* -------------------------------------------------------------------------- *
 * Scene construction
 * -------------------------------------------------------------------------- */

interface WallEntry {
  readonly id: SideId
  readonly faceMat: THREE.MeshBasicMaterial
  readonly edgeMat: THREE.LineBasicMaterial
}

interface SceneHandles {
  readonly renderer: THREE.WebGLRenderer
  readonly scene: THREE.Scene
  readonly camera: THREE.PerspectiveCamera
  readonly rig: THREE.Group
  readonly micGroup: THREE.Group
  readonly spindleAssembly: THREE.Group
  readonly thimbleMesh: THREE.Mesh
  readonly wallEntries: ReadonlyArray<WallEntry>
  readonly geometries: Set<THREE.BufferGeometry>
  readonly materials: Set<THREE.Material>
}

/** Bakes a lengthwise rotation into a cylinder so its long axis lies along Z. */
const axialCylinder = (radius: number, length: number): THREE.CylinderGeometry => {
  const geometry = new THREE.CylinderGeometry(radius, radius, length, 14)
  geometry.rotateX(Math.PI / 2)
  return geometry
}

const buildScene = (canvas: HTMLCanvasElement): SceneHandles => {
  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()
  const track = <T extends THREE.BufferGeometry>(geometry: T): T => {
    geometries.add(geometry)
    return geometry
  }
  const trackMat = <T extends THREE.Material>(material: T): T => {
    materials.add(material)
    return material
  }

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setClearAlpha(0)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 400)
  camera.position.set(16, 30, 98)
  camera.lookAt(0, 4, 0)

  scene.add(new THREE.AmbientLight(0xffffff, 0.35))
  const directional = new THREE.DirectionalLight(0xffffff, 0.9)
  directional.position.set(32, 60, 80)
  scene.add(directional)

  const grid = new THREE.GridHelper(90, 14, INK_700, INK_700)
  grid.position.y = -HALF - 2
  const gridMaterial = grid.material
  if (Array.isArray(gridMaterial)) gridMaterial.forEach((m) => materials.add(m))
  else materials.add(gridMaterial)
  geometries.add(grid.geometry)
  scene.add(grid)

  /* ---- rig: the cube, rotated so the active wall faces the camera ---- */
  const rig = new THREE.Group()
  scene.add(rig)

  const wallGeom = track(new THREE.BoxGeometry(CUBE_SIZE_MM, CUBE_SIZE_MM, WALL_T))
  const wallEdgeGeom = track(new THREE.EdgesGeometry(wallGeom))
  const wallEntries: WallEntry[] = []

  for (const side of SIDES) {
    const pivot = new THREE.Group()
    pivot.rotation.y = THREE.MathUtils.degToRad(WALL_ANGLE_DEG[side.id])

    const faceMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: INK_500,
        transparent: true,
        opacity: 0.045,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    )
    const face = new THREE.Mesh(wallGeom, faceMat)
    face.position.z = HALF - WALL_T / 2

    const edgeMat = trackMat(new THREE.LineBasicMaterial({ color: INK_500, transparent: true, opacity: 0.55 }))
    const edges = new THREE.LineSegments(wallEdgeGeom, edgeMat)
    edges.position.copy(face.position)

    pivot.add(face, edges)
    rig.add(pivot)
    wallEntries.push({ id: side.id, faceMat, edgeMat })
  }

  const bottomGeom = track(new THREE.BoxGeometry(CUBE_SIZE_MM, BOTTOM_T, CUBE_SIZE_MM))
  const bottomMat = trackMat(
    new THREE.MeshBasicMaterial({ color: INK_500, transparent: true, opacity: 0.05, depthWrite: false }),
  )
  const bottom = new THREE.Mesh(bottomGeom, bottomMat)
  bottom.position.y = -HALF + BOTTOM_T / 2
  rig.add(bottom)
  const bottomEdgeGeom = track(new THREE.EdgesGeometry(bottomGeom))
  const bottomEdgeMat = trackMat(new THREE.LineBasicMaterial({ color: INK_500, transparent: true, opacity: 0.4 }))
  rig.add(new THREE.LineSegments(bottomEdgeGeom, bottomEdgeMat))

  /* ---- micrometer: fixed in world space, always aimed at the facing wall ---- */
  const micGroup = new THREE.Group()
  micGroup.position.set(0, RIM_Y, MIC_BASE_Z)
  scene.add(micGroup)

  const bodyMat = trackMat(new THREE.MeshStandardMaterial({ color: INK_800, roughness: 0.85, metalness: 0.05 }))
  const bodyEdgeMat = trackMat(new THREE.LineBasicMaterial({ color: INK_400 }))
  const markMat = trackMat(new THREE.MeshStandardMaterial({ color: INK_400, roughness: 0.6 }))

  const addBody = (geometry: THREE.BufferGeometry, parent: THREE.Object3D, z: number, y = 0): THREE.Mesh => {
    track(geometry)
    const mesh = new THREE.Mesh(geometry, bodyMat)
    mesh.position.set(0, y, z)
    const edges = new THREE.LineSegments(track(new THREE.EdgesGeometry(geometry)), bodyEdgeMat)
    edges.position.copy(mesh.position)
    parent.add(mesh, edges)
    return mesh
  }

  // C-frame: anvil end (near the wall) to housing end (near the camera), bowed down by FRAME_ARM_DROP.
  const neckGeom = new THREE.BoxGeometry(FRAME_BAR, FRAME_ARM_DROP, FRAME_BAR)
  addBody(neckGeom, micGroup, INNER_LOCAL_Z, -FRAME_ARM_DROP / 2)
  addBody(neckGeom.clone(), micGroup, SLEEVE_Z + 2, -FRAME_ARM_DROP / 2)
  const spineLength = SLEEVE_Z + 2 - INNER_LOCAL_Z
  addBody(
    new THREE.BoxGeometry(FRAME_BAR, FRAME_BAR, spineLength),
    micGroup,
    (INNER_LOCAL_Z + SLEEVE_Z + 2) / 2,
    -FRAME_ARM_DROP,
  )

  // Anvil: the fixed jaw, reaching to the wall's inner face.
  addBody(new THREE.BoxGeometry(1.8, 1.8, 2.4), micGroup, INNER_LOCAL_Z)

  // Sleeve: the fixed barrel the spindle travels through.
  addBody(axialCylinder(SLEEVE_RADIUS, SLEEVE_LEN), micGroup, SLEEVE_Z)

  // Spindle + thimble: travel together as one rigid assembly.
  const spindleAssembly = new THREE.Group()
  micGroup.add(spindleAssembly)

  const spindleGeom = track(axialCylinder(SPINDLE_RADIUS, SPINDLE_LEN))
  const spindleMesh = new THREE.Mesh(spindleGeom, bodyMat)
  spindleMesh.position.z = -SPINDLE_LEN / 2
  const spindleEdges = new THREE.LineSegments(track(new THREE.EdgesGeometry(spindleGeom)), bodyEdgeMat)
  spindleEdges.position.copy(spindleMesh.position)
  spindleAssembly.add(spindleMesh, spindleEdges)

  const thimbleGeom = track(axialCylinder(THIMBLE_RADIUS, THIMBLE_LEN))
  const thimbleMesh = new THREE.Mesh(thimbleGeom, bodyMat)
  thimbleMesh.position.z = THIMBLE_LEN / 2
  const thimbleEdges = new THREE.LineSegments(track(new THREE.EdgesGeometry(thimbleGeom)), bodyEdgeMat)
  thimbleEdges.position.copy(thimbleMesh.position)
  const markGeom = track(new THREE.BoxGeometry(0.4, THIMBLE_LEN * 0.75, 0.4))
  const mark = new THREE.Mesh(markGeom, markMat)
  mark.position.set(THIMBLE_RADIUS * 0.9, 0, 0)
  thimbleMesh.add(thimbleEdges, mark)
  spindleAssembly.add(thimbleMesh)

  return { renderer, scene, camera, rig, micGroup, spindleAssembly, thimbleMesh, wallEntries, geometries, materials }
}

/* -------------------------------------------------------------------------- *
 * Component
 * -------------------------------------------------------------------------- */

export const MeasurementScene = ({
  activeSide,
  className,
}: {
  readonly activeSide: SideId | null
  readonly className?: string
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const activeSideRef = useRef<SideId | null>(activeSide)
  const loopControlsRef = useRef<{ readonly syncLoopState: () => void } | null>(null)
  const [displaySide, setDisplaySide] = useState<SideId>(activeSide ?? SIDES[0].id)
  const [webglUnavailable, setWebglUnavailable] = useState(false)

  useEffect(() => {
    activeSideRef.current = activeSide
    loopControlsRef.current?.syncLoopState()
  }, [activeSide])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    if (typeof window === "undefined" || typeof WebGLRenderingContext === "undefined") {
      setWebglUnavailable(true)
      return
    }

    // The canvas is created here rather than rendered in JSX, deliberately.
    // A WebGL canvas cannot be reused after its context is lost, and teardown
    // below calls forceContextLoss(); with a React-rendered canvas, StrictMode's
    // mount → cleanup → mount cycle would try to re-acquire a dead context and
    // silently degrade to the text fallback. Owning the node lets cleanup remove
    // it outright, so each effect run starts from a fresh canvas.
    const canvas = document.createElement("canvas")
    canvas.setAttribute("aria-hidden", "true")
    canvas.style.display = "block"
    canvas.style.width = "100%"
    canvas.style.height = "100%"

    let handles: SceneHandles
    try {
      container.appendChild(canvas)
      handles = buildScene(canvas)
    } catch (error) {
      canvas.remove()
      setWebglUnavailable(true)
      return
    }

    const { renderer, scene, camera, rig, micGroup, spindleAssembly, thimbleMesh, wallEntries, geometries, materials } =
      handles

    const inkFace = new THREE.Color(INK_500)
    const amberFace = new THREE.Color(AMBER_300)

    const mql = window.matchMedia("(prefers-reduced-motion: reduce)")
    const isIntersectingRef = { current: true }
    const rafId = { current: null as number | null }
    const lastTimeRef = { current: 0 }
    const simTimeRef = { current: 0 }
    const currentSideIdRef = { current: activeSideRef.current ?? SIDES[0].id }
    const angleFromDegRef = { current: WALL_ANGLE_DEG[currentSideIdRef.current] }
    const angleToDegRef = { current: WALL_ANGLE_DEG[currentSideIdRef.current] }
    const angleNowDegRef = { current: WALL_ANGLE_DEG[currentSideIdRef.current] }
    const angleTransitionStartRef = { current: -ANGLE_DURATION_MS }
    const beatStartRef = { current: 0 }
    const highlightAmts: number[] = wallEntries.map((entry) => (entry.id === currentSideIdRef.current ? 1 : 0))

    const applyMicrometerPose = (approachAmount: number, spindleClose: number): void => {
      micGroup.position.z = MIC_BASE_Z + (1 - approachAmount) * MIC_APPROACH_TRAVEL
      const assemblyZ = THREE.MathUtils.lerp(ASSEMBLY_Z_OPEN_RESOLVED, ASSEMBLY_Z_CLOSED_RESOLVED, spindleClose)
      spindleAssembly.position.z = assemblyZ
      thimbleMesh.rotation.z = spindleClose * THIMBLE_TURNS * Math.PI * 2
    }

    const applyHighlights = (dt: number, immediate: boolean): void => {
      wallEntries.forEach((entry, index) => {
        const target = entry.id === currentSideIdRef.current ? 1 : 0
        const previous = highlightAmts[index] ?? target
        const amount = immediate ? target : previous + (target - previous) * (1 - Math.exp(-dt / 140))
        highlightAmts[index] = amount
        entry.faceMat.color.copy(inkFace).lerp(amberFace, amount)
        entry.faceMat.opacity = THREE.MathUtils.lerp(0.045, 0.11, amount)
        entry.edgeMat.color.copy(inkFace).lerp(amberFace, amount)
        entry.edgeMat.opacity = THREE.MathUtils.lerp(0.55, 1, amount)
      })
    }

    const retarget = (nextSideId: SideId, atTime: number): void => {
      angleFromDegRef.current = angleNowDegRef.current
      angleToDegRef.current = angleFromDegRef.current + shortestDelta(angleFromDegRef.current, WALL_ANGLE_DEG[nextSideId])
      angleTransitionStartRef.current = atTime
      beatStartRef.current = atTime
      currentSideIdRef.current = nextSideId
      setDisplaySide(nextSideId)
    }

    const renderFrame = (): void => {
      renderer.render(scene, camera)
    }

    /** Settles the rig/micrometer at the current target with no easing — used for the static (reduced-motion) view. */
    const renderStatic = (): void => {
      const target = activeSideRef.current ?? currentSideIdRef.current
      if (target !== currentSideIdRef.current) {
        currentSideIdRef.current = target
        setDisplaySide(target)
      }
      angleFromDegRef.current = WALL_ANGLE_DEG[target]
      angleToDegRef.current = WALL_ANGLE_DEG[target]
      angleNowDegRef.current = WALL_ANGLE_DEG[target]
      rig.rotation.y = THREE.MathUtils.degToRad(-angleNowDegRef.current)
      applyMicrometerPose(1, 1)
      applyHighlights(0, true)
      renderFrame()
    }

    const tick = (now: number): void => {
      const dt = Math.min(now - lastTimeRef.current, 100)
      lastTimeRef.current = now
      simTimeRef.current += dt

      const autoIndex = Math.floor(simTimeRef.current / WALL_DURATION_MS)
      const desiredSideId = activeSideRef.current ?? sideIdAt(autoIndex)
      if (desiredSideId !== currentSideIdRef.current) retarget(desiredSideId, simTimeRef.current)
      if (simTimeRef.current - beatStartRef.current >= MEASURE_BEAT_MS) beatStartRef.current += MEASURE_BEAT_MS

      const angleT = clamp01((simTimeRef.current - angleTransitionStartRef.current) / ANGLE_DURATION_MS)
      const angleEased = easeInOutCubic(angleT)
      angleNowDegRef.current = THREE.MathUtils.lerp(angleFromDegRef.current, angleToDegRef.current, angleEased)
      rig.rotation.y = THREE.MathUtils.degToRad(-angleNowDegRef.current)

      const beatT = clamp01((simTimeRef.current - beatStartRef.current) / MEASURE_BEAT_MS)
      const approachAmount = shaped(beatT, 0, 0.15, 0.85, 1)
      const spindleClose = shaped(beatT, 0.15, 0.4, 0.6, 0.85)
      applyMicrometerPose(approachAmount, spindleClose)
      applyHighlights(dt, false)

      renderFrame()
      rafId.current = requestAnimationFrame(tick)
    }

    const syncLoopState = (): void => {
      const shouldAnimate = !mql.matches && isIntersectingRef.current && !document.hidden
      if (shouldAnimate) {
        if (rafId.current === null) {
          lastTimeRef.current = performance.now()
          rafId.current = requestAnimationFrame(tick)
        }
      } else {
        if (rafId.current !== null) {
          cancelAnimationFrame(rafId.current)
          rafId.current = null
        }
        renderStatic()
      }
    }

    loopControlsRef.current = { syncLoopState }

    const resize = (): void => {
      const width = container.clientWidth
      const height = container.clientHeight
      if (width === 0 || height === 0) return
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      if (rafId.current === null) renderFrame()
    }

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(container)

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        isIntersectingRef.current = entry ? entry.isIntersecting : true
        syncLoopState()
      },
      { threshold: 0 },
    )
    intersectionObserver.observe(container)

    const handleVisibilityChange = (): void => syncLoopState()
    document.addEventListener("visibilitychange", handleVisibilityChange)

    const handleMotionChange = (): void => syncLoopState()
    mql.addEventListener("change", handleMotionChange)

    resize()
    syncLoopState()

    return () => {
      if (rafId.current !== null) cancelAnimationFrame(rafId.current)
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      document.removeEventListener("visibilitychange", handleVisibilityChange)
      mql.removeEventListener("change", handleMotionChange)
      geometries.forEach((geometry) => geometry.dispose())
      materials.forEach((material) => material.dispose())
      renderer.dispose()
      renderer.forceContextLoss()
      // We own the canvas (created in this effect), so removing it here is
      // safe — React never learns about it.
      canvas.remove()
      loopControlsRef.current = null
    }
  }, [])

  const meta = sideMeta(displaySide)
  return (
    <div
      ref={containerRef}
      className={cn(
        "relative aspect-square h-64 overflow-hidden border border-line bg-transparent sm:h-72",
        className,
      )}
    >
      {webglUnavailable ? (
        <div className="flex h-full w-full flex-col justify-center gap-2 border border-line bg-surface p-4 text-2xs text-fg-subtle">
          <p className="uppercase tracking-widest text-fg-muted">measurement diagram unavailable</p>
          <p>{PROCEDURE_TEXT}</p>
        </div>
      ) : (
        <>
          {/*
           * The WebGL canvas itself is created imperatively by the effect above
           * and inserted at the top of this container; it is aria-hidden, so the
           * diagram is described entirely by the text below.
           */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col gap-0.5 border-t border-line/60 bg-ink-950/80 p-2">
            <p className="text-2xs uppercase tracking-widest text-fg-subtle">
              measuring <span className="text-amber-300">{meta.label}</span> wall
            </p>
            <p className="text-2xs uppercase tracking-widest text-fg-subtle/70">{meta.hint}</p>
          </div>
        </>
      )}
      <p className="sr-only">
        {PROCEDURE_TEXT} Currently measuring the {meta.label.toLowerCase()} wall.
      </p>
    </div>
  )
}
