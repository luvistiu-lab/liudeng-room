// GLB loading + name-based binding of the six interactive objects + cutaway classification.
// Pure three.js (no React) so it can run before the Canvas is mounted.

import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  INTERACTIVE_KEYS,
  INTERACTIVE_NAMES,
  type DebugBinding,
  type DebugInfo,
  type DebugNode,
  type InteractiveKey,
} from '../types';

export type WallSide = 'south' | 'east' | 'west' | 'north';

export interface CutawayTargets {
  walls: Record<WallSide, THREE.Object3D[]>;
  ceiling: THREE.Object3D | null;
  window: THREE.Object3D | null;
}

export interface LoadedModelResult {
  scene: THREE.Group;
  bindings: DebugBinding[];
  debug: Omit<DebugInfo, 'source'>;
}

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Looks up each interactive root by its exact exported name first, then falls back to a
 * forgiving keyword match (so a renamed or hand-re-exported model still binds).
 * Writes `userData.__roomInteractiveKey` on the bound roots for fast pointer resolution.
 */
export function bindInteractiveNodes(root: THREE.Object3D): DebugBinding[] {
  const bindings: DebugBinding[] = [];
  for (const key of INTERACTIVE_KEYS) {
    const exactName = INTERACTIVE_NAMES[key];
    let target: THREE.Object3D | null = root.getObjectByName(exactName) ?? null;
    let via: DebugBinding['via'] = 'exact';
    if (!target) {
      via = 'fuzzy';
      const keyword = normalizeName(key);
      root.traverse((obj) => {
        if (target) return;
        if (obj.name && normalizeName(obj.name).includes(keyword)) target = obj;
      });
    }
    if (!target) via = 'missing';
    if (target) {
      (target as THREE.Object3D).userData.__roomInteractiveKey = key;
    }
    bindings.push({
      key,
      objectName: target ? (target as THREE.Object3D).name : null,
      exact: via === 'exact',
      via,
    });
  }
  return bindings;
}

/** Walk up from a hit mesh to the nearest bound interactive root. */
export function resolveInteractiveKey(obj: THREE.Object3D | null): InteractiveKey | null {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    const key = cur.userData?.__roomInteractiveKey;
    if (typeof key === 'string') {
      return (INTERACTIVE_KEYS as readonly string[]).includes(key) ? (key as InteractiveKey) : null;
    }
    cur = cur.parent;
  }
  return null;
}

export function buildDebugInfo(root: THREE.Object3D, bindings: DebugBinding[]): Omit<DebugInfo, 'source'> {
  const nodes: DebugNode[] = [];
  let meshCount = 0;
  root.traverse((obj) => {
    if (obj.type === 'Mesh') meshCount += 1;
    const bound = typeof obj.userData?.__roomInteractiveKey === 'string'
      ? (obj.userData.__roomInteractiveKey as string)
      : obj.name === 'Ceiling_Group'
        ? 'Ceiling'
        : null;
    nodes.push({ name: obj.name || '(未命名)', type: obj.type, boundTo: bound });
  });
  return { nodes, bindings, nodeCount: nodes.length, meshCount };
}

/** For the procedural fallback room: bind names & collect the same debug payload. */
export function collectSceneDebug(root: THREE.Object3D): { bindings: DebugBinding[]; debug: Omit<DebugInfo, 'source'> } {
  const bindings = bindInteractiveNodes(root);
  return { bindings, debug: buildDebugInfo(root, bindings) };
}

export function wallSideOf(name: string): WallSide | null {
  if (name === 'Wall_South' || /^Wall_South/.test(name) || /^Entry_/.test(name)) return 'south';
  if (name === 'Wall_East' || name === 'Wall_East_Main' || /^Wall_BR_/.test(name)) return 'east';
  if (name === 'Wall_West') return 'west';
  if (name === 'Wall_North' || /^Wall_North/.test(name)) return 'north';
  return null;
}

/**
 * Finds the shell pieces that may be hidden for the current camera:
 * outer walls (south incl. entry, east, west, north), the ceiling group and the north window.
 */
export function collectCutawayTargets(root: THREE.Object3D): CutawayTargets {
  const walls: Record<WallSide, THREE.Object3D[]> = { south: [], east: [], west: [], north: [] };
  const ceiling = root.getObjectByName('Ceiling_Group') ?? null;
  const added = new Set<THREE.Object3D>();
  root.traverse((obj) => {
    // A wall group may contain named pieces; only the top-most matched object is toggled.
    let p = obj.parent;
    while (p && p !== root) {
      if (added.has(p)) return;
      p = p.parent;
    }
    const side = wallSideOf(obj.name);
    if (side) {
      walls[side].push(obj);
      added.add(obj);
    }
  });
  const windowObj = root.getObjectByName('Interactive_Window') ?? null;
  return { walls, ceiling, window: windowObj };
}

/** True when the object and all its ancestors up to `stopAt` are visible. */
export function isVisibleChain(obj: THREE.Object3D, stopAt: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    if (cur === stopAt) return true;
    cur = cur.parent;
  }
  return true;
}

/* ------------------------------------------------------------------ */
/* loading                                                              */
/* ------------------------------------------------------------------ */

/** A local 2.5MB GLB should arrive in well under a second; a stalled request must not hang the veil forever. */
const MODEL_FETCH_TIMEOUT_MS = 10_000;

async function fetchModelBytes(
  url: string,
  onProgress: ((fraction: number) => void) | undefined,
  signal: AbortSignal | undefined,
  timeoutMs: number,
): Promise<ArrayBuffer> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const forwardAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', forwardAbort, { once: true });
  }
  try {
    let response: Response;
    try {
      response = await fetch(url, { signal: controller.signal });
    } catch (err) {
      if (timedOut) throw new Error(`模型文件加载超过 ${Math.round(timeoutMs / 1000)} 秒仍未完成`);
      if (signal?.aborted) throw new DOMException('模型加载已取消', 'AbortError');
      throw new Error(`模型文件下载失败：${err instanceof Error ? err.message : String(err)}`);
    }
    if (!response.ok) throw new Error(`模型文件请求失败（HTTP ${response.status}）`);
    const headerTotal = Number(response.headers.get('content-length') ?? 0);
    const total = Number.isFinite(headerTotal) && headerTotal > 0 ? headerTotal : 2_533_898;
    if (!response.body) {
      const buffer = await response.arrayBuffer();
      onProgress?.(0.9);
      return buffer;
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let loaded = 0;
    for (;;) {
      let chunk: ReadableStreamReadResult<Uint8Array>;
      try {
        chunk = await reader.read();
      } catch (err) {
        if (timedOut) throw new Error(`模型文件加载超过 ${Math.round(timeoutMs / 1000)} 秒仍未完成`);
        if (signal?.aborted) throw new DOMException('模型加载已取消', 'AbortError');
        throw new Error(`模型文件读取中断：${err instanceof Error ? err.message : String(err)}`);
      }
      if (chunk.done) break;
      if (chunk.value) {
        chunks.push(chunk.value);
        loaded += chunk.value.byteLength;
        onProgress?.(Math.min(0.92, Math.max(0.04, loaded / total)));
      }
    }
    const merged = new Uint8Array(loaded);
    let offset = 0;
    for (const part of chunks) {
      merged.set(part, offset);
      offset += part.byteLength;
    }
    return merged.buffer as ArrayBuffer;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', forwardAbort);
  }
}

export async function loadRoomModel(
  url: string,
  onProgress?: (fraction: number) => void,
  options?: { signal?: AbortSignal; timeoutMs?: number },
): Promise<LoadedModelResult> {
  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath(`${import.meta.env.BASE_URL}draco/`);
  loader.setDRACOLoader(draco);
  try {
    const buffer = await fetchModelBytes(url, onProgress, options?.signal, options?.timeoutMs ?? MODEL_FETCH_TIMEOUT_MS);
    let gltf;
    try {
      // `url` is usually relative ("/models/dorm.glb"), so resolve it against the page first.
      const absoluteUrl = new URL(url, window.location.href);
      gltf = await loader.parseAsync(buffer, new URL('.', absoluteUrl).href);
    } catch (err) {
      throw new Error(`模型文件解析失败：${err instanceof Error ? err.message : String(err)}`);
    }
    onProgress?.(1);
    const scene = gltf.scene;
    scene.name = scene.name || 'DormScene';
    scene.updateMatrixWorld(true);
    const bindings = bindInteractiveNodes(scene);
    const debug = buildDebugInfo(scene, bindings);
    return { scene, bindings, debug };
  } finally {
    draco.dispose();
  }
}
