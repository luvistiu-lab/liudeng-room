// React hook that loads the exported dorm GLB once, falling back to the procedural room.

import { useEffect, useState } from 'react';
import type * as THREE from 'three';
import { prepareGlbScene } from './materials';
import { loadRoomModel } from './meshBinder';
import { useRoomStore } from '../state/roomState';

export interface ModelLoadState {
  source: 'loading' | 'glb' | 'fallback';
  scene: THREE.Group | null;
  fraction: number;
}

export function useDormModel(): ModelLoadState {
  const [state, setState] = useState<ModelLoadState>({ source: 'loading', scene: null, fraction: 0 });

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const url = `${import.meta.env.BASE_URL}models/dorm.glb`;

    loadRoomModel(
      url,
      (fraction) => {
        if (cancelled) return;
        setState((prev) => (prev.source === 'loading' ? { ...prev, fraction } : prev));
      },
      { signal: controller.signal },
    )
      .then(({ scene, debug }) => {
        if (cancelled) return;
        try {
          prepareGlbScene(scene);
        } catch (err) {
          console.warn('[room] prepareGlbScene failed, continuing with raw materials', err);
        }
        setState({ source: 'glb', scene, fraction: 1 });
        useRoomStore.getState().setModelReady('glb', debug);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const reason = err instanceof Error ? err.message : String(err);
        console.warn(`[room] GLB load failed (${reason}); falling back to the procedural whitebox model.`);
        useRoomStore.setState({ modelError: reason });
        setState({ source: 'fallback', scene: null, fraction: 1 });
        useRoomStore.getState().setModelReady('fallback', { nodes: [], bindings: [], nodeCount: 0, meshCount: 0 });
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  return state;
}
