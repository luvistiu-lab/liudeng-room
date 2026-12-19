import { useEffect, useMemo, useRef, useState } from 'react';
import { RoomStage } from '../scene/RoomStage';
import { applyWhiteRoomAtmosphere, createWhiteRoom } from '../scene/WhiteRoom';
import { useDormModel } from '../scene/useDormModel';
import { useRoomStore } from '../state/roomState';

/**
 * Mounts the single WebGL stage. The GLB model is preferred; if it cannot be fetched or
 * parsed, a fully procedural room (same layout and interactive parts) is built instead.
 */
export function DormScene() {
  const model = useDormModel();
  const hostRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [stageError, setStageError] = useState<string | null>(null);

  const root = useMemo(() => {
    if (model.source === 'glb' && model.scene) return model.scene;
    if (model.source === 'fallback') {
      const state = useRoomStore.getState();
      const group = createWhiteRoom();
      applyWhiteRoomAtmosphere(group, state.atmosphere, state.lampOn);
      return group;
    }
    return null;
  }, [model.source, model.scene]);

  useEffect(() => {
    if (!root || !hostRef.current || !labelRef.current) return;
    const host = hostRef.current;
    const labelLayer = labelRef.current;
    setReady(false);
    setStageError(null);
    let stage: RoomStage | null = null;
    try {
      stage = new RoomStage({
        host,
        labelLayer,
        root,
        source: model.source === 'glb' ? 'glb' : 'fallback',
      });
      setReady(true);
    } catch (err: unknown) {
      console.error('[room] failed to create the WebGL stage', err);
      const message = err instanceof Error ? err.message : String(err);
      setStageError(message || 'WebGL 初始化失败');
      host.replaceChildren();
      labelLayer.replaceChildren();
    }
    return () => {
      stage?.dispose();
      setReady(false);
    };
  }, [root, model.source]);

  const loading = model.source === 'loading';
  const percent = Math.min(99, Math.max(4, Math.round(model.fraction * 100)));

  return (
    <div className="dorm-stage" data-ready={ready ? 'true' : 'false'} data-source={model.source}>
      <div className="dorm-stage__host" ref={hostRef} />
      <div className="dorm-stage__labels" ref={labelRef} />
      {stageError && (
        <div className="stage-error" role="alert">
          <span className="stage-error__eyebrow">WEBGL / 画布未就绪</span>
          <h2>这间房的三维画布没能打开。</h2>
          <p>可能是浏览器关闭了硬件加速，或当前环境不支持 WebGL。启用后刷新页面，灯还会为你亮着。</p>
          <p className="stage-error__detail">{stageError}</p>
          <button type="button" className="btn btn--ink" onClick={() => window.location.reload()}>
            再试一次
          </button>
        </div>
      )}
      {loading && !stageError && (
        <div className="dorm-veil" role="status" aria-live="polite">
          <div className="dorm-veil__lamp" aria-hidden="true">
            <span className="dorm-veil__shade" />
            <span className="dorm-veil__glow" />
            <span className="dorm-veil__stem" />
          </div>
          <p className="dorm-veil__eyebrow">LAMP ROOM · 04</p>
          <p className="dorm-veil__title">正在推开四号房的门…</p>
          <div className="dorm-veil__bar" aria-hidden="true">
            <span style={{ width: `${percent}%` }} />
          </div>
          <p className="dorm-veil__hint">把灯光、桌面的手记和窗外的天气摆好 · {percent}%</p>
        </div>
      )}
    </div>
  );
}
