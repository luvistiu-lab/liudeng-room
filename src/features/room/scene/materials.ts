// Material adjustments for the exported GLB: glass fallback, simplified physical materials,
// shadow flags, and an independent emissive channel for the interactive desk lamp.

import * as THREE from 'three';
import type { Atmosphere } from '../types';

function isEmissiveName(name: string): boolean {
  return name.startsWith('DECOR_memission') || name === 'M_Emit_LED' || name === 'M_Emit_Warm';
}

/**
 * One-time preparation after loading the GLB and before the first render.
 * - glass is re-authored as a simple transparent material (KHR transmission is flattened)
 * - clearcoat/sheen/transmission extensions are neutralised for a stable PBR pipeline
 * - the interactive lamp's emissive materials are cloned so they can glow independently
 * - ceiling pieces never cast shadows (so sunlight still enters in cutaway views)
 */
export function prepareGlbScene(scene: THREE.Group): void {
  const ceiling = scene.getObjectByName('Ceiling_Group') ?? null;
  const ceilingSet = new Set<THREE.Object3D>();
  ceiling?.traverse((o) => ceilingSet.add(o));

  const lamp = scene.getObjectByName('Interactive_Lamp') ?? null;
  const lampSet = new Set<THREE.Object3D>();
  lamp?.traverse((o) => lampSet.add(o));

  const lampCloneCache = new Map<THREE.Material, THREE.Material>();
  const processed = new Set<THREE.Material>();

  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const inLamp = lampSet.has(mesh);
    const inCeiling = ceilingSet.has(mesh);
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const glassMesh = mats.some((m) => m && m.name === 'M_Glass');

    mesh.castShadow = !inCeiling && !inLamp && !glassMesh;
    mesh.receiveShadow = true;

    const next = mats.map((raw) => {
      if (!raw) return raw;
      let mat = raw as THREE.MeshStandardMaterial;
      if (inLamp) {
        const cached = lampCloneCache.get(raw);
        if (cached) {
          mat = cached as THREE.MeshStandardMaterial;
        } else {
          const clone = raw.clone() as THREE.MeshStandardMaterial;
          clone.userData.roomLampClone = true;
          lampCloneCache.set(raw, clone);
          mat = clone;
        }
      }
      if (mat.name === 'M_Glass') {
        const gm = mat as THREE.MeshStandardMaterial & { transmission?: number };
        gm.transparent = true;
        gm.opacity = 0.2;
        gm.roughness = 0.06;
        gm.metalness = 0.0;
        gm.depthWrite = false;
        gm.side = THREE.DoubleSide;
        if ('transmission' in gm) gm.transmission = 0;
        gm.envMapIntensity = 0.9;
        gm.needsUpdate = true;
        return gm;
      }
      if (!processed.has(mat)) {
        processed.add(mat);
        const pm = mat as THREE.MeshPhysicalMaterial;
        if (pm.isMeshPhysicalMaterial) {
          pm.clearcoat = 0;
          pm.clearcoatRoughness = 0.5;
          if ('sheen' in pm) pm.sheen = 0;
          if ('transmission' in pm) pm.transmission = 0;
          if ('thickness' in pm) pm.thickness = 0;
          if ('specularIntensity' in pm) pm.specularIntensity = 1;
          if ('ior' in pm) pm.ior = 1.5;
        }
        if (!isEmissiveName(mat.name)) {
          mat.envMapIntensity = 0.55;
        }
        mat.needsUpdate = true;
      }
      return mat;
    });

    if (inLamp) {
      mesh.material = Array.isArray(mesh.material) ? (next as THREE.Material[]) : (next[0] as THREE.Material);
    }
  });
}

/**
 * Applies per-atmosphere emissive strength to the GLB's lights. Called after ceiling
 * materials have been cloned for fading, so it always sees the live materials.
 * `blend` is 1 for an immediate snap (first frame) or a 0..1 per-frame interpolation
 * factor for the 0.4s tungsten-warm easing used by the lamp and ceiling lights.
 */
export function applyGlbAtmosphere(
  root: THREE.Object3D,
  atmosphere: Atmosphere,
  lampOn: boolean,
  blend = 1,
): void {
  const seen = new Set<THREE.Material>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const raw of mats) {
      if (!raw || seen.has(raw)) continue;
      seen.add(raw);
      const mat = raw as THREE.MeshStandardMaterial;
      const name = mat.name || '';
      let target: number | null = null;
      if (name === 'M_Emit_LED') {
        target = atmosphere === 'night' ? 0.05 : atmosphere === 'rainy' ? 2.4 : 3.4;
      } else if (name === 'M_Emit_Warm') {
        target = atmosphere === 'night' ? 0.04 : atmosphere === 'rainy' ? 1.7 : 2.5;
      } else if (name.startsWith('DECOR_memission')) {
        if (mat.userData?.roomLampClone) {
          target = lampOn ? (atmosphere === 'night' ? 3.0 : 1.8) : 0.015;
        } else {
          target = atmosphere === 'night' ? 0.035 : atmosphere === 'rainy' ? 0.75 : 1.1;
        }
      }
      if (target !== null && 'emissiveIntensity' in mat) {
        mat.emissiveIntensity =
          blend >= 1 ? target : mat.emissiveIntensity + (target - mat.emissiveIntensity) * Math.max(0, blend);
      }
    }
  });
}
