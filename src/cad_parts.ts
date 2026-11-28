import { Group, Mesh, Object3D } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const PART_CACHE = new Map<string, Object3D>()
let loadPromise: Promise<void> | undefined
const READY_LISTENERS = new Set<() => void>()

export function isCadPartsLoaded(): boolean {
  return PART_CACHE.size > 0
}

export function onCadPartsReady(cb: () => void): () => void {
  if (PART_CACHE.size > 0) {
    cb()
    return () => {}
  }
  READY_LISTENERS.add(cb)
  ensureCadPartsLoaded()
  return () => {
    READY_LISTENERS.delete(cb)
  }
}

export function ensureCadPartsLoaded(): Promise<void> {
  if (PART_CACHE.size > 0) return Promise.resolve()
  if (loadPromise) return loadPromise
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return Promise.resolve()
  }

  const loader = new GLTFLoader()
  loadPromise = new Promise<void>((resolve) => {
    loader.load(
      './models/mtc180_parts.glb',
      (gltf) => {
        gltf.scene.traverse((obj) => {
          if (obj.name && (obj instanceof Mesh || obj.children.length > 0)) {
            if (obj.name !== 'sim_parts' && obj.name !== 'Scene') {
              PART_CACHE.set(obj.name, obj)
            }
          }
        })
        for (const cb of READY_LISTENERS) {
          try {
            cb()
          } catch {
            // Keep other listeners running
          }
        }
        READY_LISTENERS.clear()
        resolve()
      },
      undefined,
      () => {
        // Fallback procedural meshes stay active if GLB cannot be loaded.
        resolve()
      }
    )
  })
  return loadPromise
}

export function cloneCadPart(name: string): Object3D | undefined {
  const proto = PART_CACHE.get(name)
  if (!proto) return undefined
  const clone = proto.clone(true)
  clone.traverse((node) => {
    if (node instanceof Mesh) {
      node.castShadow = true
      node.receiveShadow = true
      if (node.material) {
        node.material = Array.isArray(node.material)
          ? node.material.map((m) => m.clone())
          : node.material.clone()
      }
    }
  })
  return clone
}

export function clearGroupWithMeshes(group: Group): void {
  group.traverse((obj) => {
    if (obj instanceof Mesh) {
      obj.geometry.dispose()
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
      for (const m of mats) m.dispose()
    }
  })
  group.clear()
}
