import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ambientEngine } from '../audio/ambientEngine';
import { flushRoomMeta, useRoomStore } from '../state/roomState';
import '../../../styles/room.css';
import {
  ATMOSPHERE_LABEL,
  INTERACTIVE_KEYS,
  INTERACTIVE_NAMES,
  SHOT_IDS,
  SHOT_LABEL,
  type DebugInfo,
  type PanelId,
} from '../types';
import { DormScene } from './DormScene';
import {
  ArrowLeftIcon,
  CapsuleIcon,
  CloseIcon,
  DrawerIcon,
  HelpIcon,
  LampIcon,
  LockIcon,
  PenIcon,
  ShelfIcon,
  ShieldIcon,
  UnlockIcon,
} from './Icons';
import { RoomHud, type HudPopover } from './RoomHud';
import { RoomSidePanel } from './SidePanels';

function DebugOverlay({ debug }: { debug: DebugInfo }) {
  return (
    <details className="debug-panel" open>
      <summary>
        <span>GLB DEBUG</span>
        <em>
          {debug.source === 'glb' ? '模型' : debug.source === 'fallback' ? '白模' : '等待'} · {debug.nodes.length} 节点 ·{' '}
          {debug.meshCount ?? 0} 网格
        </em>
      </summary>
      <div className="debug-panel__body">
        {debug.error && <p className="debug-panel__error">error: {debug.error}</p>}
        <h4>交互绑定</h4>
        <ul className="debug-bindings">
          {INTERACTIVE_KEYS.map((key) => {
            const binding = debug.bindings.find((b) => b.key === key);
            const state = binding ? binding.via : 'missing';
            const viaLabel = state === 'exact' ? '精确' : state === 'fuzzy' ? '模糊回退' : '未找到';
            return (
              <li key={key} className={`debug-binding is-${state}`}>
                <code>{INTERACTIVE_NAMES[key]}</code>
                <span className="debug-binding__via">{viaLabel}</span>
                <span className="debug-binding__name">
                  {binding?.objectName ?? '—'}
                  {binding?.exact === false && binding.objectName ? '（近似）' : ''}
                </span>
              </li>
            );
          })}
        </ul>
        <h4>全部节点（{debug.nodes.length}）</h4>
        {debug.nodes.length === 0 ? (
          <p className="debug-panel__empty">模型加载完成后会在这里列出节点。</p>
        ) : (
          <ol className="debug-nodes">
            {debug.nodes.map((node, index) => (
              <li key={`${node.name}-${index}`}>
                <code>{node.name}</code>
                <span className="debug-node__type">{node.type}</span>
                {node.boundTo && <em>{node.boundTo}</em>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </details>
  );
}

export default function DormPage() {
  const hydrated = useRoomStore((s) => s.hydrated);
  const activePanel = useRoomStore((s) => s.activePanel);
  const owner = useRoomStore((s) => s.ownerUnlocked);
  const shot = useRoomStore((s) => s.shot);
  const drawerOpen = useRoomStore((s) => s.drawerOpen);
  const lampOn = useRoomStore((s) => s.lampOn);
  const toast = useRoomStore((s) => s.toast);
  const debug = useRoomStore((s) => s.debug);
  const modelSource = useRoomStore((s) => s.modelSource);
  const stageError = useRoomStore((s) => s.stageError);
  const atmosphere = useRoomStore((s) => s.atmosphere);
  const storageWarning = useRoomStore((s) => s.storageWarning);

  const [popover, setPopover] = useState<HudPopover>(null);
  const lampTapTimesRef = useRef<number[]>([]);
  const panelTriggerRef = useRef<HTMLElement | null>(null);
  const panelWasOpenRef = useRef(false);
  const debugEnabled = useMemo(
    () => new URLSearchParams(window.location.search).get('debug') === '1',
    [],
  );

  /* ---------- page title ---------- */
  useEffect(() => {
    const prev = document.title;
    document.title = '四号房 · 留灯';
    return () => {
      document.title = prev;
    };
  }, []);

  /* ---------- hydrate from IndexedDB ---------- */
  useEffect(() => {
    void useRoomStore.getState().init();
  }, []);

  /* ---------- focus / count-up timer clock ---------- */
  useEffect(() => {
    if (!hydrated) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(3600, Math.max(0, (now - last) / 1000));
      last = now;
      useRoomStore.getState().tick(dt);
    }, 250);
    return () => window.clearInterval(id);
  }, [hydrated]);

  /* ---------- ambient engine wiring ---------- */
  useEffect(() => {
    if (!hydrated) return;
    const unsubscribe = useRoomStore.subscribe((state, prev) => {
      if (state.audioEnabled !== prev.audioEnabled) {
        if (state.audioEnabled) {
          void ambientEngine.start();
          ambientEngine.setAllGains(state.mix);
        } else {
          ambientEngine.setEnabled(false);
        }
      }
      if (state.mix !== prev.mix) ambientEngine.setAllGains(state.mix);
      if (state.atmosphere !== prev.atmosphere) ambientEngine.setAtmosphere(state.atmosphere);
    });
    return () => {
      unsubscribe();
      if (useRoomStore.getState().audioEnabled) useRoomStore.getState().setAudioEnabled(false);
      void ambientEngine.shutdown();
    };
  }, [hydrated]);

  /* ---------- flush focus progress on hide, close audio on real page unload ---------- */
  useEffect(() => {
    if (!hydrated) return;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushRoomMeta();
    };
    const onPageHide = () => {
      flushRoomMeta();
      void ambientEngine.shutdown();
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted && useRoomStore.getState().audioEnabled) useRoomStore.getState().setAudioEnabled(false);
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [hydrated]);

  /* ---------- browsers suspend audio until a gesture; resume on any tap ---------- */
  useEffect(() => {
    if (!hydrated) return;
    const onGesture = () => {
      void ambientEngine.resumeFromGesture();
    };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture);
    return () => {
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
    };
  }, [hydrated]);

  /* ---------- toast auto-dismiss ---------- */
  useEffect(() => {
    if (!toast) return;
    const id = toast.id;
    const timer = window.setTimeout(() => useRoomStore.getState().clearToast(id), 4600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  /* ---------- modal side panel: initial focus, Tab containment and focus restore ---------- */
  useEffect(() => {
    if (!hydrated) return;
    if (!activePanel) {
      if (panelWasOpenRef.current) {
        panelWasOpenRef.current = false;
        const trigger = panelTriggerRef.current;
        panelTriggerRef.current = null;
        if (trigger && trigger.isConnected) trigger.focus({ preventScroll: true });
      }
      return;
    }
    const blocked = (activePanel === 'capsules' || activePanel === 'ownerMenu') && !owner;
    if (blocked) return;
    if (!panelWasOpenRef.current) {
      panelWasOpenRef.current = true;
      panelTriggerRef.current =
        document.activeElement instanceof HTMLElement && document.activeElement !== document.body
          ? document.activeElement
          : null;
    }
    const focusPanel = () => {
      const panelEl = document.querySelector<HTMLElement>('.side-panel');
      if (!panelEl) return;
      if (!panelEl.hasAttribute('tabindex')) panelEl.setAttribute('tabindex', '-1');
      panelEl.focus({ preventScroll: true });
    };
    const frame = requestAnimationFrame(focusPanel);
    const onTabKey = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const panelEl = document.querySelector<HTMLElement>('.side-panel');
      if (!panelEl) return;
      const focusable = Array.from(
        panelEl.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.getClientRects().length > 0 && el.getAttribute('aria-hidden') !== 'true');
      if (focusable.length === 0) {
        event.preventDefault();
        panelEl.focus({ preventScroll: true });
        return;
      }
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      const current = document.activeElement as HTMLElement | null;
      if (event.shiftKey) {
        if (!current || current === first || current === panelEl || !panelEl.contains(current)) {
          event.preventDefault();
          last.focus();
        }
      } else if (!current || current === last || !panelEl.contains(current)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onTabKey, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onTabKey, true);
    };
  }, [hydrated, activePanel, owner]);

  /* ---------- popovers close on outside press ---------- */
  useEffect(() => {
    if (!popover) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && target.closest('.hud-wrap, .toast-region, .toast__close')) return;
      setPopover(null);
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [popover]);

  /* ---------- navigation helpers ---------- */
  const closePanel = useCallback(() => {
    const s = useRoomStore.getState();
    s.setPanel(null);
    if (s.shot !== 'overview') s.setShot('overview');
  }, []);

  const chooseShot = useCallback((id: (typeof SHOT_IDS)[number]) => {
    const s = useRoomStore.getState();
    s.setPanel(null);
    s.setShot(id);
    setPopover(null);
  }, []);

  const openPanel = useCallback((panel: PanelId) => {
    if (!panel) return;
    const s = useRoomStore.getState();
    if ((panel === 'capsules' || panel === 'ownerMenu') && !s.ownerUnlocked) {
      s.setPanel('ownerGate');
      setPopover(null);
      return;
    }
    s.setPanel(panel);
    setPopover(null);
  }, []);

  const openNotebook = useCallback(() => {
    const s = useRoomStore.getState();
    s.setShot('desk');
    s.setPanel('notebook');
    setPopover(null);
  }, []);

  const toggleDrawer = useCallback(() => {
    const s = useRoomStore.getState();
    // RoomStage 订阅 drawerOpen 的抽屉音效（含 3D 点击与回退白模），这里不再重复播放。
    s.setDrawer(!s.drawerOpen);
  }, []);

  const toggleLampChip = useCallback(() => {
    const s = useRoomStore.getState();
    s.toggleLamp();
    try {
      ambientEngine.playClick();
    } catch {
      /* ignore */
    }
    if (s.ownerUnlocked) {
      lampTapTimesRef.current = [];
      return;
    }
    const now = performance.now();
    const taps = lampTapTimesRef.current.filter((t) => now - t < 2600);
    taps.push(now);
    if (taps.length >= 5) {
      lampTapTimesRef.current = [];
      s.setPanel('ownerGate');
      s.toastMsg('嗒、嗒、嗒……台灯像是在对暗号。主人模式的门开了。');
    } else {
      lampTapTimesRef.current = taps;
    }
  }, []);

  /* ---------- keyboard shortcuts ---------- */
  useEffect(() => {
    if (!hydrated) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const s = useRoomStore.getState();

      if (event.key === 'Escape') {
        if (s.activePanel) {
          closePanel();
          setPopover(null);
        } else if (popover) {
          setPopover(null);
        } else if (s.shot !== 'overview') {
          s.setShot('overview');
        }
        return;
      }

      const mod = event.ctrlKey || event.metaKey;
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (mod && event.shiftKey && event.key.toLowerCase() === 'k') {
        // While writing a note or filling in a form, leave the keystroke to the field.
        if (typing) return;
        event.preventDefault();
        s.setPanel(s.ownerUnlocked ? 'ownerMenu' : 'ownerGate');
        setPopover(null);
        return;
      }
      if (mod || event.altKey) return;

      if (typing) return;

      const index = ['1', '2', '3', '4'].indexOf(event.key);
      if (index >= 0) {
        chooseShot(SHOT_IDS[index]);
        return;
      }
      if (event.key === '?') {
        openPanel('help');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hydrated, popover, closePanel, chooseShot, openPanel]);

  /* ---------- guest guard: never render owner-only panels for a visitor ---------- */
  useEffect(() => {
    if (!hydrated || owner) return;
    const s = useRoomStore.getState();
    if (s.activePanel === 'capsules' || s.activePanel === 'ownerMenu') s.setPanel(null);
  }, [hydrated, owner, activePanel]);

  if (!hydrated) {
    return (
      <div className="room-boot" role="status" aria-live="polite">
        <span className="room-boot__lamp" aria-hidden="true">
          <i />
        </span>
        <strong>留灯 · 四号房</strong>
        <p>正在推开门…</p>
      </div>
    );
  }

  const safePanel =
    activePanel && !((activePanel === 'capsules' || activePanel === 'ownerMenu') && !owner) ? activePanel : null;
  const caption = ATMOSPHERE_LABEL[atmosphere].caption;
  const sourceLabel = stageError
    ? '三维画布未就绪 · 请再试一次'
    : modelSource === 'glb'
      ? '实景模型已就位'
      : modelSource === 'fallback'
        ? '白模舞台 · 也能安心住下'
        : '正在摆好房间…';

  return (
    <div
      className="room-page"
      data-hydrated="true"
      data-shot={shot}
      data-owner={owner ? 'owner' : 'visitor'}
      data-panel={safePanel ?? 'none'}
      data-atmosphere={atmosphere}
      data-source={modelSource}
      data-theme={atmosphere}
    >
      <header className="room-masthead">
        <Link to="/" className="mast__brand" aria-label="留灯 · 回到门厅">
          <span className="mast__mark" aria-hidden="true">
            <LampIcon size={19} />
          </span>
          <span className="mast__name">
            留灯<em>四号房</em>
          </span>
        </Link>
        <span className="room-masthead__note">给还没睡的人，留一间不催你的小屋。</span>
      </header>

      {storageWarning && (
        <div className="storage-banner" role="alert">
          <ShieldIcon size={16} />
          <span>{storageWarning}</span>
        </div>
      )}

      <main className="room-main">
        <div className="room-viewport">
          <DormScene />

          <div className="room-overlay">
            <div className="room-caption">
              <span className="room-caption__eyebrow">LIUDENG · ROOM 04</span>
              <h1>四号房</h1>
              <p className="room-caption__line">{caption}</p>
              <p className="room-caption__meta">
                <i className={`source-dot source-dot--${modelSource}`} aria-hidden="true" />
                {sourceLabel}
                <span aria-hidden="true">·</span>
                {ATMOSPHERE_LABEL[atmosphere].label}
              </p>
              <p className="room-caption__hint">按住拖动旋转 · 滚轮或双指缩放 · 轻点物件</p>
            </div>

            <div className="room-top-actions">
              <button
                type="button"
                className={`mode-pill${owner ? ' is-owner' : ''}`}
                aria-label={owner ? '主人模式，打开主人菜单' : '访客模式，解锁主人模式'}
                aria-haspopup="dialog"
                aria-expanded={safePanel === 'ownerGate' || safePanel === 'ownerMenu'}
                title={owner ? '打开主人菜单' : '解锁主人模式'}
                onClick={() => openPanel(owner ? 'ownerMenu' : 'ownerGate')}
              >
                {owner ? <UnlockIcon size={14} /> : <LockIcon size={14} />}
                <span>{owner ? '主人模式' : '访客模式'}</span>
              </button>
              <button
                type="button"
                className="icon-btn room-help-btn"
                aria-label="打开使用说明"
                aria-haspopup="dialog"
                aria-expanded={safePanel === 'help'}
                title="使用说明"
                onClick={() => openPanel('help')}
              >
                <HelpIcon size={19} />
              </button>
            </div>

            <div className="room-quick" role="toolbar" aria-label="房间里的物件">
              <button
                type="button"
                className={`quick-btn${lampOn ? ' is-on' : ''}`}
                aria-label={`台灯，目前${lampOn ? '亮着' : '关着'}`}
                aria-pressed={lampOn}
                title={lampOn ? '轻点关掉台灯' : '轻点打开台灯'}
                onClick={toggleLampChip}
              >
                <LampIcon size={16} />
                <span>台灯</span>
                <i className="quick-btn__dot" aria-hidden="true" />
              </button>
              <button type="button" className="quick-btn" title="翻开桌上的手记" onClick={openNotebook}>
                <PenIcon size={15} />
                <span>手记</span>
              </button>
              <button
                type="button"
                className={`quick-btn${drawerOpen ? ' is-on' : ''}`}
                aria-label={`抽屉，目前${drawerOpen ? '拉开着' : '合着'}`}
                aria-pressed={drawerOpen}
                title={drawerOpen ? '把抽屉推回去' : '把抽屉拉开'}
                onClick={toggleDrawer}
              >
                <DrawerIcon size={16} />
                <span>抽屉</span>
                <i className="quick-btn__dot" aria-hidden="true" />
              </button>
              <button
                type="button"
                className="quick-btn"
                title="打开书架与成长记录"
                onClick={() => openPanel('bookshelf')}
              >
                <ShelfIcon size={16} />
                <span>成长</span>
              </button>
            </div>

            <div className="camera-bar" role="group" aria-label="镜头机位">
              {shot !== 'overview' && (
                <button
                  type="button"
                  className="camera-chip camera-chip--back"
                  data-camera-back="true"
                  aria-label="返回全景"
                  title="返回全景（按 Esc）"
                  onClick={() => chooseShot('overview')}
                >
                  <ArrowLeftIcon size={13} />
                  <span>返回全景</span>
                </button>
              )}
              {SHOT_IDS.map((id, index) => (
                <button
                  key={id}
                  type="button"
                  className={`camera-chip${shot === id ? ' is-active' : ''}`}
                  aria-pressed={shot === id}
                  title={`${SHOT_LABEL[id]}（按 ${index + 1}）`}
                  onClick={() => chooseShot(id)}
                >
                  <span className="camera-chip__index">0{index + 1}</span>
                  <span>{SHOT_LABEL[id]}</span>
                </button>
              ))}
            </div>

            {drawerOpen && (
              <div className="capsule-entry-wrap">
                {owner ? (
                  <button type="button" className="capsule-entry" onClick={() => openPanel('capsules')}>
                    <CapsuleIcon size={17} />
                    <span>打开时间胶囊抽屉</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="capsule-entry capsule-entry--locked"
                    onClick={() => openPanel('ownerGate')}
                  >
                    <LockIcon size={15} />
                    <span>时间胶囊抽屉 · 解锁主人模式</span>
                  </button>
                )}
              </div>
            )}

            {safePanel && (
              <button
                type="button"
                className="panel-scrim"
                aria-label="关闭侧栏，回到房间"
                tabIndex={-1}
                onClick={closePanel}
              />
            )}
            {safePanel && (
              <RoomSidePanel
                key={safePanel}
                panel={safePanel}
                onClose={closePanel}
                onOpenPanel={openPanel}
              />
            )}

            {debugEnabled && <DebugOverlay debug={debug} />}

            <div className="toast-region">
              {toast && (
                <div
                  className="toast"
                  key={toast.id}
                  role="status"
                  aria-live="polite"
                  aria-atomic="true"
                  data-testid="room-toast"
                >
                  <span className="toast__mark" aria-hidden="true" />
                  <p>{toast.text}</p>
                  <button
                    type="button"
                    className="toast__close"
                    aria-label="关闭这条消息"
                    onClick={() => useRoomStore.getState().clearToast(toast.id)}
                  >
                    <CloseIcon size={15} />
                  </button>
                </div>
              )}
            </div>

            <div className="room-hud-layer">
              <RoomHud popover={popover} onPopover={setPopover} />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
