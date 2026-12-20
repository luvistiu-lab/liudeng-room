import * as THREE from 'three';
import type { CutawayTargets, WallSide } from './meshBinder';

export type ShellKey = WallSide | 'ceiling' | 'window';
const KEYS: ShellKey[] = ['south', 'east', 'west', 'north', 'ceiling', 'window'];

interface FadeItem {
  mesh: THREE.Mesh;
  materials: THREE.Material[];
  baseOpacity: number[];
  baseTransparent: boolean[];
  baseDepthWrite: boolean[];
}
interface FadeGroup {
  roots: THREE.Object3D[];
  items: FadeItem[];
  clones: THREE.Material[];
  alpha: number;
  target: number;
  shown: boolean;
}

function damp(current: number, target: number, rate: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

/**
 * Camera-aware dollhouse cutaway for the shell of the room.
 * When the camera is inside the room the walls and ceiling stay intact. When it is outside,
 * the shell pieces on the camera side fade away so the interior stays readable; walking back
 * inside brings them back. Materials are cloned per shell group so fading one wall never
 * fades another wall (or the furniture) that originally shared the same GLB material.
 */
export class CutawayController {
  private groups = new Map<ShellKey, FadeGroup>();
  private readonly insideBox = {
    minX: -1.68, maxX: 1.68, minZ: -6.28, maxZ: -0.08, minY: 0.12, maxY: 2.68,
  };

  constructor(targets: CutawayTargets) {
    for (const side of ['south', 'east', 'west', 'north'] as WallSide[]) {
      this.addGroup(side, targets.walls[side], targets.walls[side]);
    }
    this.addGroup('ceiling', targets.ceiling ? [targets.ceiling] : [], targets.ceiling ? [targets.ceiling] : []);
    this.addGroup('window', targets.window ? [targets.window] : [], targets.window ? [targets.window] : []);
  }

  private addGroup(key: ShellKey, roots: THREE.Object3D[], _all: THREE.Object3D[]) {
    const items: FadeItem[] = [];
    const clones: THREE.Material[] = [];
    const cache = new Map<string, THREE.Material>();
    for (const root of roots) {
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!(mesh as { isMesh?: boolean }).isMesh || !mesh.material) return;
        items.push({ mesh, materials: [], baseOpacity: [], baseTransparent: [], baseDepthWrite: [] });
        const item = items[items.length - 1];
        const swap = (mat: THREE.Material): THREE.Material => {
          let clone = cache.get(mat.uuid);
          if (!clone) {
            clone = mat.clone();
            // Keep the same display name so atmosphere material tweaks still find these clones.
            clone.name = mat.name;
            cache.set(mat.uuid, clone);
            clones.push(clone);
          }
          item.materials.push(clone);
          item.baseOpacity.push((mat as THREE.MeshStandardMaterial).opacity ?? 1);
          item.baseTransparent.push(Boolean(mat.transparent));
          item.baseDepthWrite.push(Boolean(mat.depthWrite));
          return clone;
        };
        if (Array.isArray(mesh.material)) mesh.material = mesh.material.map(swap);
        else mesh.material = swap(mesh.material);
      });
    }
    this.groups.set(key, { roots, items, clones, alpha: 1, target: 1, shown: true });
  }

  /** Target visibility in [0,1] for each shell piece, based on the camera position. */
  computeTargets(cam: THREE.Vector3): Record<ShellKey, number> {
    const out: Record<ShellKey, number> = { south: 1, east: 1, west: 1, north: 1, ceiling: 1, window: 1 };
    const b = this.insideBox;
    const inside =
      cam.x > b.minX && cam.x < b.maxX && cam.z > b.minZ && cam.z < b.maxZ && cam.y > b.minY && cam.y < b.maxY;
    if (inside) return out;
    if (cam.x > 0.92) out.east = 0;
    else if (cam.x < -0.92) out.west = 0;
    if (cam.z > -0.2) out.south = 0;
    else if (cam.z < -6.1) out.north = 0;
    if (cam.y > b.maxY) out.ceiling = 0;
    out.window = out.north;
    return out;
  }

  update(dt: number, cam: THREE.Vector3) {
    const targets = this.computeTargets(cam);
    for (const key of KEYS) {
      const g = this.groups.get(key);
      if (!g) continue;
      g.target = targets[key];
      g.alpha = damp(g.alpha, g.target, 6.5, Math.min(dt, 0.1));
      if (Math.abs(g.alpha - g.target) < 0.002) g.alpha = g.target;
      const opacity = g.alpha;
      const shouldShow = opacity > 0.02;
      if (shouldShow !== g.shown) {
        g.shown = shouldShow;
        for (const root of g.roots) root.visible = shouldShow;
      }
      for (const item of g.items) {
        for (let i = 0; i < item.materials.length; i++) {
          const m = item.materials[i] as THREE.MeshStandardMaterial;
          const wantTransparent = item.baseTransparent[i] || opacity < 0.995;
          const wantOpacity = item.baseOpacity[i] * opacity;
          if (m.transparent !== wantTransparent) {
            m.transparent = wantTransparent;
            m.needsUpdate = true;
          }
          if (Math.abs(m.opacity - wantOpacity) > 0.001) m.opacity = wantOpacity;
          const wantDepth = opacity > 0.65 ? item.baseDepthWrite[i] : false;
          if (m.depthWrite !== wantDepth) m.depthWrite = wantDepth;
        }
      }
    }
  }

  alphaOf(key: ShellKey): number {
    return this.groups.get(key)?.alpha ?? 1;
  }

  /** Reduced motion: jump every shell to its target instead of easing, then apply once. */
  snap(cam: THREE.Vector3) {
    const targets = this.computeTargets(cam);
    for (const key of KEYS) {
      const g = this.groups.get(key);
      if (!g) continue;
      g.target = targets[key];
      g.alpha = g.target;
    }
    this.update(0, cam);
  }

  holdOpen() {
    // Immediately show every wall (used before the first frame so there is no flash).
    for (const g of this.groups.values()) {
      g.alpha = 1;
      g.target = 1;
      g.shown = true;
      for (const root of g.roots) root.visible = true;
      for (const item of g.items) {
        for (let i = 0; i < item.materials.length; i++) {
          const m = item.materials[i] as THREE.MeshStandardMaterial;
          m.transparent = item.baseTransparent[i];
          m.opacity = item.baseOpacity[i];
          m.depthWrite = item.baseDepthWrite[i];
          m.needsUpdate = true;
        }
      }
    }
  }

  dispose() {
    for (const g of this.groups.values()) for (const c of g.clones) c.dispose();
    this.groups.clear();
  }
}
