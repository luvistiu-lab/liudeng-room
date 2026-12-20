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
  const [graphicsLost, setGraphicsLost] = useState(false);
  const debugEnabled = useMemo(
    () => new URLSearchParams(window.location.search).get('debug') === '1',
    [],
  );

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
    useRoomStore.getState().setStageError(null);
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
      const friendly = message || 'WebGL 初始化失败';
      setStageError(friendly);
      useRoomStore.getState().setStageError(friendly);
      host.replaceChildren();
      labelLayer.replaceChildren();
    }
    return () => {
      stage?.dispose();
      setReady(false);
    };
  }, [root, model.source]);

  // A lost WebGL context (driver reset, GPU sleep, tab restored on a weak device) must explain
  // itself instead of leaving a frozen canvas. preventDefault asks the browser to restore it.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const onLost = (event: Event) => {
      event.preventDefault();
      setGraphicsLost(true);
      useRoomStore.getState().setStageError('WebGL 图形上下文暂时丢失');
    };
    const onRestored = () => {
      setGraphicsLost(false);
      useRoomStore.getState().setStageError(null);
    };
    host.addEventListener('webglcontextlost', onLost, true);
    host.addEventListener('webglcontextrestored', onRestored, true);
    return () => {
      host.removeEventListener('webglcontextlost', onLost, true);
      host.removeEventListener('webglcontextrestored', onRestored, true);
    };
  }, [root, model.source]);

  const loading = model.source === 'loading';
  const percent = Math.min(99, Math.max(4, Math.round(model.fraction * 100)));
  const fallbackReason = useRoomStore((s) => s.modelError);

  return (
    <div
      className="dorm-stage"
      data-ready={ready ? 'true' : 'false'}
      data-source={model.source}
      data-fallback={model.source === 'fallback' ? 'true' : 'false'}
    >
      <div className="dorm-stage__host" ref={hostRef} />
      <div className="dorm-stage__labels" ref={labelRef} />
      {model.source === 'fallback' && (
        <div className="stage-fallback-note" role="status" data-fallback-note="true">
          <span>实景模型没能打开{fallbackReason ? `（${fallbackReason}）` : ''}，已换成白模舞台。</span>
          <span>灯、手记、抽屉和架子都还在；</span>
          <button type="button" className="text-btn" onClick={() => window.location.reload()}>
            重新加载实景
          </button>
        </div>
      )}
      {stageError && (
        <div className="stage-error" role="alert">
          <span className="stage-error__eyebrow">WEBGL / 画布未就绪</span>
          <h2>这间房的三维画布没能打开。</h2>
          <p>可能是浏览器关闭了硬件加速，或当前环境不支持 WebGL。启用后刷新页面，灯还会为你亮着。</p>
          {debugEnabled && <p className="stage-error__detail">{stageError}</p>}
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
      {graphicsLost && (
        <div className="stage-error stage-error--lost" role="alert">
          <span className="stage-error__eyebrow">WEBGL / 图形上下文暂时丢失</span>
          <h2>画面停了一下，房间还在。</h2>
          <p>显卡或浏览器刚刚收回了绘图上下文。可以等它自己恢复，或重新加载房间。</p>
          <button type="button" className="btn btn--ink" onClick={() => window.location.reload()}>
            重新点亮
          </button>
        </div>
      )}
    </div>
  );
}
