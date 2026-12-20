import { create } from 'zustand';
import { ambientEngine } from '../audio/ambientEngine';
import {
  createOwnerAuth,
  deleteCapsule as dbDeleteCapsule,
  deleteMilestone as dbDeleteMilestone,
  deleteNote as dbDeleteNote,
  loadAll,
  mergeMixer,
  newId,
  parseBackup,
  putCapsule as dbPutCapsule,
  putMeta,
  putMilestone as dbPutMilestone,
  putNote as dbPutNote,
  replaceAll,
  setStorageFailureHandler,
  verifyPassphrase,
  BACKUP_LIMITS,
} from '../storage/roomStore';
import {
  ATMOSPHERES,
  ATMOSPHERE_LABEL,
  AUTO_MILESTONES,
  CATEGORY_COLOR,
  CATEGORY_MESH,
  DEFAULT_MIX,
  SHELF_SLOTS,
  plantStageFor,
  type Atmosphere,
  type Backup,
  type Capsule,
  type CapsuleInput,
  type DebugInfo,
  type InteractiveKey,
  type Milestone,
  type MilestoneInput,
  type MixSettings,
  type Note,
  type NoteInput,
  type OwnerAuth,
  type PanelId,
  type RoomMeta,
  type ShotId,
  type TimerState,
  type TrackName,
} from '../types';

export interface ToastState {
  id: number;
  text: string;
}

export interface RoomStore {
  hydrated: boolean;
  storageWarning: string | null;
  atmosphere: Atmosphere;
  mix: MixSettings;
  notes: Note[];
  capsules: Capsule[];
  milestones: Milestone[];
  focusSeconds: number;
  pomodoroCount: number;
  ownerAuth: OwnerAuth | null;
  ownerUnlocked: boolean;
  lampOn: boolean;
  drawerOpen: boolean;
  shot: ShotId;
  shotNonce: number;
  activePanel: PanelId;
  hovered: InteractiveKey | null;
  toast: ToastState | null;
  timer: TimerState;
  debug: DebugInfo;
  modelSource: 'glb' | 'fallback' | 'loading';
  modelError: string | null;
  stageError: string | null;
  sceneEpoch: number;
  lateNight: boolean;
  audioEnabled: boolean;

  init: () => Promise<void>;
  setAtmos: (mode: Atmosphere) => void;
  cycleAtmos: () => Atmosphere;
  setMix: (track: TrackName, value: number) => void;
  setLamp: (on: boolean) => void;
  toggleLamp: () => void;
  setDrawer: (open: boolean) => void;
  setShot: (shot: ShotId) => void;
  setPanel: (panel: PanelId) => void;
  setHovered: (key: InteractiveKey | null) => void;
  setAudioEnabled: (on: boolean) => void;
  toastMsg: (text: string) => void;
  clearToast: (id: number) => void;

  saveNote: (input: NoteInput, id?: string) => Note | null;
  deleteNote: (id: string) => void;

  addCapsule: (input: CapsuleInput) => { ok: boolean; error?: string };
  revealCapsule: (id: string) => void;
  deleteCapsule: (id: string) => void;

  addMilestone: (input: MilestoneInput, opts?: { silent?: boolean; auto?: boolean }) => Milestone | null;
  deleteMilestone: (id: string) => void;

  setupOwner: (passphrase: string) => Promise<{ ok: boolean; error?: string }>;
  unlockOwner: (passphrase: string) => Promise<{ ok: boolean; error?: string }>;
  lockOwner: () => void;

  exportBackup: () => Backup;
  importBackup: (raw: unknown) => Promise<{ ok: boolean; error?: string }>;

  setTimer: (patch: Partial<TimerState>) => void;
  timerStart: () => void;
  timerPause: () => void;
  timerReset: () => void;
  tick: (deltaSec: number) => void;

  setModelReady: (source: 'glb' | 'fallback', debug: Omit<DebugInfo, 'source'>) => void;
  setStageError: (message: string | null) => void;
  bumpSceneEpoch: () => void;
}

const DEFAULT_TIMER: TimerState = {
  mode: 'pomodoro',
  durationSec: 25 * 60,
  elapsedSec: 0,
  running: false,
  autoNight: true,
};

function detectLateNight(date = new Date()): boolean {
  const minutes = date.getHours() * 60 + date.getMinutes();
  return minutes >= 30 && minutes < 300; // 00:30 <= t < 05:00 local time
}

/**
 * Whether the current atmosphere was chosen by the user (or restored from a
 * backup). Until then it is only an inferred default from the system/host
 * theme, so meta writes must not freeze that guess as a saved preference.
 */
let atmosphereChosen = false;

function metaFromState(s: RoomStore, includeAtmosphere = atmosphereChosen): RoomMeta {
  return {
    ...(includeAtmosphere ? { atmosphere: s.atmosphere } : {}),
    mixer: s.mix,
    focusSeconds: Math.floor(s.focusSeconds),
    pomodoroCount: s.pomodoroCount,
    ...(s.ownerAuth ? { ownerAuth: s.ownerAuth } : {}),
  };
}

let lastMetaSave = 0;
function persistMeta(state: RoomStore): void {
  lastMetaSave = Date.now();
  void putMeta(metaFromState(state)).catch((err) => console.warn('[room] persist meta failed', err));
}

let initPromise: Promise<void> | null = null;
let toastSeq = 0;

function systemPrefersDark(): boolean {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
}

function systemDefaultAtmosphere(): Atmosphere {
  // Follow the host page's light/dark theme when the room has no saved preference yet.
  try {
    const hostTheme = document.documentElement.dataset.theme;
    if (hostTheme === 'dark') return 'night';
    if (hostTheme === 'light') return 'sunny';
  } catch {
    /* fall through to the system preference */
  }
  return systemPrefersDark() ? 'night' : 'sunny';
}

interface FocusRewards {
  count: number;
  messages: string[];
}

/**
 * Award any cumulative-focus milestones crossed between `prev` and `next` seconds.
 * Announcements are returned to the caller so one tick can play a single chime and choose
 * which toast stays visible (e.g. a finished pomodoro wins over its simultaneous milestone).
 */
function awardFocusMilestones(prev: number, next: number): FocusRewards {
  const rewards: FocusRewards = { count: 0, messages: [] };
  if (next <= prev) return rewards;
  for (const def of AUTO_MILESTONES) {
    if (!(prev < def.thresholdSeconds && next >= def.thresholdSeconds)) continue;
    const s = useRoomStore.getState();
    if (s.milestones.some((m) => m.title === def.title)) continue;
    const earned = s.addMilestone({ title: def.title, category: 'focus', color: def.color }, { auto: true, silent: true });
    if (earned) {
      rewards.count += 1;
      rewards.messages.push(`新里程碑：${def.title}。${def.detail}`);
    }
  }
  return rewards;
}

export const useRoomStore = create<RoomStore>()((set, get) => ({
  hydrated: false,
  storageWarning: null,
  atmosphere: 'sunny',
  mix: { ...DEFAULT_MIX },
  notes: [],
  capsules: [],
  milestones: [],
  focusSeconds: 0,
  pomodoroCount: 0,
  ownerAuth: null,
  ownerUnlocked: false,
  lampOn: true,
  drawerOpen: false,
  shot: 'overview',
  shotNonce: 0,
  activePanel: null,
  hovered: null,
  toast: null,
  timer: { ...DEFAULT_TIMER },
  debug: { source: null, nodes: [], bindings: [] },
  modelSource: 'loading',
  modelError: null,
  stageError: null,
  sceneEpoch: 0,
  lateNight: false,
  audioEnabled: false,

  init: async () => {
    if (get().hydrated) return;
    if (initPromise) return initPromise;
    initPromise = (async () => {
      const loaded = await loadAll();
      console.info('[room] hydrated from', loaded.storageMode, '·', loaded.notes.length, 'notes,', loaded.capsules.length, 'capsules,', loaded.milestones.length, 'milestones');
      const meta = loaded.meta ?? {};
      const savedAtmosphere: Atmosphere | null =
        meta.atmosphere && (ATMOSPHERES as readonly string[]).includes(meta.atmosphere) ? meta.atmosphere : null;
      atmosphereChosen = savedAtmosphere !== null;
      const atmosphere: Atmosphere = savedAtmosphere ?? systemDefaultAtmosphere();
      const mix = mergeMixer(meta.mixer);
      const focusSeconds = typeof meta.focusSeconds === 'number' && Number.isFinite(meta.focusSeconds) ? Math.max(0, meta.focusSeconds) : 0;
      const ownerAuth = meta.ownerAuth ?? null;
      lastMetaSave = Date.now();
      set({
        hydrated: true,
        storageWarning: loaded.storageMode === 'memory' ? '当前浏览器禁用了 IndexedDB，本次的改动只会保留在内存里，关闭页面就会消失。' : null,
        atmosphere,
        mix,
        notes: loaded.notes,
        capsules: loaded.capsules,
        milestones: loaded.milestones,
        focusSeconds,
        pomodoroCount: typeof meta.pomodoroCount === 'number' ? Math.max(0, Math.floor(meta.pomodoroCount)) : 0,
        ownerAuth,
        ownerUnlocked: false,
        lampOn: true,
        lateNight: detectLateNight(),
        timer: { ...DEFAULT_TIMER },
      });
      ambientEngine.setAtmosphere(atmosphere);
      // Back-fill growth records that may be missing for a cumulative focus count restored from backup.
      if (focusSeconds > 0) {
        const rewards = awardFocusMilestones(0, focusSeconds);
        if (rewards.messages.length) get().toastMsg(rewards.messages[rewards.messages.length - 1]);
      }
    })();
    try {
      await initPromise;
    } catch (err) {
      console.warn('[room] init failed, continuing with an empty room', err);
      initPromise = null;
      atmosphereChosen = false;
      set({
        hydrated: true,
        storageWarning: '读取本地数据时出了问题，这间房暂时以空房间打开。',
        atmosphere: systemDefaultAtmosphere(),
        lateNight: detectLateNight(),
      });
      ambientEngine.setAtmosphere(get().atmosphere);
    }
  },

  setAtmos: (mode) => {
    if (!(ATMOSPHERES as readonly string[]).includes(mode)) return;
    const s = get();
    atmosphereChosen = true;
    const next: Partial<RoomStore> = { atmosphere: mode };
    // Night mode is "top lights off, only the desk lamp" — make sure the lamp is on so it never goes pitch black.
    if (mode === 'night') next.lampOn = true;
    set(next);
    if (s.atmosphere !== mode) ambientEngine.setAtmosphere(mode);
    persistMeta(get());
    if (s.atmosphere !== mode) {
      /* the visual scene reacts through useRoomStore subscriptions */
    }
  },

  cycleAtmos: () => {
    const order: Atmosphere[] = ['sunny', 'rainy', 'night'];
    const idx = order.indexOf(get().atmosphere);
    const next = order[(idx + 1) % order.length];
    get().setAtmos(next);
    get().toastMsg(`窗外切换到了「${ATMOSPHERE_LABEL[next].label}」—— ${ATMOSPHERE_LABEL[next].caption}。`);
    try {
      ambientEngine.playClick();
    } catch {
      /* ignore */
    }
    return next;
  },

  setMix: (track, value) => {
    const v = Math.min(1, Math.max(0, value));
    if (Math.abs(get().mix[track] - v) < 0.0005) return;
    set({ mix: { ...get().mix, [track]: v } });
    persistMeta(get());
  },

  setLamp: (on) => set({ lampOn: on }),
  toggleLamp: () => set({ lampOn: !get().lampOn }),

  setDrawer: (open) => {
    const s = get();
    if (s.drawerOpen === open) return;
    const patch: Partial<RoomStore> = { drawerOpen: open };
    // Capsule panel lives "inside" the drawer; closing the drawer should not leave it floating.
    if (!open && s.activePanel === 'capsules') patch.activePanel = null;
    set(patch);
  },

  setShot: (shot) => set({ shot, shotNonce: get().shotNonce + 1 }),

  setPanel: (panel) => {
    if (get().activePanel === panel) return;
    set({ activePanel: panel });
  },

  setHovered: (key) => {
    if (get().hovered === key) return;
    set({ hovered: key });
  },

  setAudioEnabled: (on) => {
    set({ audioEnabled: on });
  },

  toastMsg: (text) => {
    toastSeq += 1;
    set({ toast: { id: toastSeq, text } });
  },

  clearToast: (id) => {
    if (get().toast?.id === id) set({ toast: null });
  },

  /* ---------------- notes ---------------- */

  saveNote: (input, id) => {
    const s = get();
    if (!s.ownerUnlocked) {
      s.toastMsg('手记是主人的小抽屉，先解锁主人模式再写吧。');
      return null;
    }
    const title = (input.title.trim() || '未命名手记').slice(0, BACKUP_LIMITS.title);
    const content = input.content.trim();
    if (!content) {
      s.toastMsg('手记还空着，写一两句再收起来吧。');
      return null;
    }
    if (content.length > BACKUP_LIMITS.noteContent) {
      s.toastMsg('这一页写得太满了，先分成两页吧。');
      return null;
    }
    const now = Date.now();
    const existing = id ? s.notes.find((n) => n.id === id) : undefined;
    if (!existing && s.notes.length >= BACKUP_LIMITS.notes) {
      s.toastMsg('手记已经写满 500 篇了，先收藏成备份，再删去一些旧页吧。');
      return null;
    }
    const note: Note = existing
      ? { ...existing, title, content, mood: input.mood, visibility: input.visibility, updatedAt: now }
      : {
          id: newId('n'),
          title,
          content,
          mood: input.mood,
          visibility: input.visibility,
          createdAt: now,
          updatedAt: now,
        };
    set({ notes: existing ? s.notes.map((n) => (n.id === note.id ? note : n)) : [note, ...s.notes] });
    void dbPutNote(note).catch((err) => console.warn('[room] note save failed', err));
    return note;
  },

  deleteNote: (id) => {
    const s = get();
    if (!s.ownerUnlocked) return;
    set({ notes: s.notes.filter((n) => n.id !== id) });
    void dbDeleteNote(id).catch((err) => console.warn('[room] note delete failed', err));
  },

  /* ---------------- capsules ---------------- */

  addCapsule: (input) => {
    const s = get();
    if (!s.ownerUnlocked) return { ok: false, error: '只有主人可以封存时间胶囊。' };
    const title = input.title.trim();
    const content = input.content.trim();
    if (!title) return { ok: false, error: '给这枚胶囊起个名字吧。' };
    if (!content) return { ok: false, error: '写一点想留给未来自己的话吧。' };
    if (s.capsules.length >= BACKUP_LIMITS.capsules) {
      return { ok: false, error: '抽屉已经放满 200 枚胶囊了，先拆开或删去几枚再封存吧。' };
    }
    if (title.length > BACKUP_LIMITS.title || content.length > BACKUP_LIMITS.capsuleContent) {
      return { ok: false, error: '内容太长了，精简一下再封存吧。' };
    }
    if (!Number.isFinite(input.unlockAt) || input.unlockAt <= Date.now() + 5000) {
      return { ok: false, error: '解锁时间需要晚于现在（至少留出几秒钟）。' };
    }
    let imageDataUrl: string | undefined;
    if (input.imageDataUrl) {
      if (!/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(input.imageDataUrl)) {
        return { ok: false, error: '只支持 PNG / JPEG / WebP / GIF 图片。' };
      }
      if (input.imageDataUrl.length > BACKUP_LIMITS.imageChars) {
        return { ok: false, error: '图片有些大，换一张小一点的会更稳妥。' };
      }
      imageDataUrl = input.imageDataUrl;
    }
    const capsule: Capsule = {
      id: newId('c'),
      title: title.slice(0, BACKUP_LIMITS.title),
      content,
      unlockAt: input.unlockAt,
      createdAt: Date.now(),
      ...(imageDataUrl ? { imageDataUrl } : {}),
    };
    set({ capsules: [capsule, ...s.capsules] });
    void dbPutCapsule(capsule).catch((err) => console.warn('[room] capsule save failed', err));
    return { ok: true };
  },

  revealCapsule: (id) => {
    const s = get();
    if (!s.ownerUnlocked) return;
    const target = s.capsules.find((c) => c.id === id);
    if (!target || target.openedAt || Date.now() < target.unlockAt) return;
    const next: Capsule = { ...target, openedAt: Date.now() };
    set({ capsules: s.capsules.map((c) => (c.id === id ? next : c)) });
    void dbPutCapsule(next).catch((err) => console.warn('[room] capsule reveal save failed', err));
  },

  deleteCapsule: (id) => {
    const s = get();
    if (!s.ownerUnlocked) return;
    set({ capsules: s.capsules.filter((c) => c.id !== id) });
    void dbDeleteCapsule(id).catch((err) => console.warn('[room] capsule delete failed', err));
  },

  /* ---------------- milestones ---------------- */

  addMilestone: (input, opts) => {
    const s = get();
    if (!opts?.auto && !s.ownerUnlocked) {
      s.toastMsg('成长书记在主人的书架上，先解锁再添一笔吧。');
      return null;
    }
    const title = input.title.trim().slice(0, 80);
    if (!title) {
      s.toastMsg('给这段成长写个名字吧。');
      return null;
    }
    const category = input.category;
    const used = new Set(s.milestones.map((m) => m.slotId).filter(Boolean));
    const free = SHELF_SLOTS.find((slot) => !used.has(slot.id));
    const milestone: Milestone = {
      id: newId('m'),
      title,
      category,
      unlockedAt: Date.now(),
      slotId: free?.id ?? '',
      meshType: CATEGORY_MESH[category],
      color: input.color ?? CATEGORY_COLOR[category],
    };
    set({ milestones: [...s.milestones, milestone] });
    void dbPutMilestone(milestone).catch((err) => console.warn('[room] milestone save failed', err));
    if (!opts?.silent) {
      s.toastMsg(free ? `「${title}」已经摆上书架。` : '又记下一枚里程碑。六个格位都满了，它留在成长清单里。');
    }
    return milestone;
  },

  deleteMilestone: (id) => {
    const s = get();
    if (!s.ownerUnlocked) return;
    const target = s.milestones.find((m) => m.id === id);
    if (!target) return;
    set({ milestones: s.milestones.filter((m) => m.id !== id) });
    void dbDeleteMilestone(id).catch((err) => console.warn('[room] milestone delete failed', err));
    s.toastMsg(`已取下「${target.title}」。`);
  },

  /* ---------------- owner ---------------- */

  setupOwner: async (passphrase) => {
    if (get().ownerAuth) return { ok: false, error: '这间房已经设过口令了。' };
    const pass = passphrase.normalize('NFC');
    if (pass.trim().length < 4) return { ok: false, error: '口令至少需要 4 个字符。' };
    if (pass.length > 64) return { ok: false, error: '口令最长 64 个字符。' };
    try {
      const auth = await createOwnerAuth(pass);
      set({ ownerAuth: auth, ownerUnlocked: true });
      persistMeta(get());
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : '设置口令失败，请换一个浏览器试试。' };
    }
  },

  unlockOwner: async (passphrase) => {
    const auth = get().ownerAuth;
    if (!auth) return { ok: false, error: '还没有设置过口令。' };
    try {
      const pass = passphrase.normalize('NFC');
      const ok = await verifyPassphrase(pass, auth);
      if (!ok) return { ok: false, error: '口令不对，再轻轻想一下。' };
      set({ ownerUnlocked: true });
      return { ok: true };
    } catch {
      return { ok: false, error: '当前环境无法校验口令（Web Crypto 不可用）。' };
    }
  },

  lockOwner: () => {
    if (!get().ownerUnlocked) return;
    const panel = get().activePanel;
    set({
      ownerUnlocked: false,
      activePanel: panel === 'ownerMenu' || panel === 'ownerGate' ? null : panel,
      hovered: null,
    });
    get().toastMsg('已锁上小抽屉，现在是访客视角。');
  },

  /* ---------------- backup ---------------- */

  exportBackup: () => {
    const s = get();
    return {
      app: 'liudeng-room',
      version: 1,
      exportedAt: Date.now(),
      notes: s.notes.map((n) => ({ ...n })),
      capsules: s.capsules.map((c) => ({ ...c })),
      milestones: s.milestones.map((m) => ({ ...m })),
      meta: metaFromState(s, true),
    };
  },

  importBackup: async (raw) => {
    const current = get();
    if (!current.ownerUnlocked) return { ok: false, error: '请先解锁主人模式，再导入备份。' };
    const parsed = parseBackup(raw);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    const backup = parsed.value;
    const sameAuth =
      !!backup.meta.ownerAuth && !!current.ownerAuth &&
      backup.meta.ownerAuth.hash === current.ownerAuth.hash && backup.meta.ownerAuth.salt === current.ownerAuth.salt;
    const replaced = await replaceAll(backup);
    const atmosphere = backup.meta.atmosphere ?? current.atmosphere;
    if (backup.meta.atmosphere) atmosphereChosen = true;
    const mix = backup.meta.mixer ? mergeMixer(backup.meta.mixer) : current.mix;
    const focusSeconds = backup.meta.focusSeconds ?? 0;
    set({
      notes: backup.notes,
      capsules: backup.capsules,
      milestones: backup.milestones,
      focusSeconds,
      pomodoroCount: backup.meta.pomodoroCount ?? 0,
      ownerAuth: backup.meta.ownerAuth ?? null,
      ownerUnlocked: sameAuth ? current.ownerUnlocked : false,
      atmosphere,
      mix,
      timer: { ...DEFAULT_TIMER },
      shot: 'overview',
      activePanel: null,
      drawerOpen: false,
      hovered: null,
      lampOn: true,
      storageWarning: replaced ? null : '当前环境无法写入 IndexedDB，导入的内容只保留在内存里。',
    });
    if (focusSeconds > 0) {
      const rewards = awardFocusMilestones(0, focusSeconds);
      if (rewards.messages.length) get().toastMsg(rewards.messages[rewards.messages.length - 1]);
    }
    return { ok: true };
  },

  /* ---------------- focus timer ---------------- */

  setTimer: (patch) => {
    set({ timer: { ...get().timer, ...patch } });
  },

  timerStart: () => {
    const s = get();
    const t = s.timer;
    if (t.running) return;
    const patch: Partial<RoomStore> = {};
    let timer: TimerState = { ...t, running: true };
    if (t.mode === 'pomodoro' && t.elapsedSec >= t.durationSec - 0.01) timer = { ...timer, elapsedSec: 0 };
    patch.timer = timer;
    if (t.autoNight && s.atmosphere !== 'night') {
      // keep the rest of the atmosphere update in sync with meta persistence
      set({ timer });
      get().setAtmos('night');
    } else {
      set(patch);
    }
    persistMeta(get());
  },

  timerPause: () => {
    if (!get().timer.running) return;
    set({ timer: { ...get().timer, running: false } });
    persistMeta(get());
  },

  timerReset: () => {
    set({ timer: { ...get().timer, elapsedSec: 0, running: false } });
    persistMeta(get());
  },

  tick: (deltaSec) => {
    if (!(deltaSec > 0)) return;
    const s = get();
    const t = s.timer;
    if (!t.running) return;
    if (t.mode === 'pomodoro') {
      const remaining = Math.max(0, t.durationSec - t.elapsedSec);
      const used = Math.min(deltaSec, remaining);
      const nextFocus = s.focusSeconds + used;
      const elapsed = t.elapsedSec + deltaSec;
      const rewards = awardFocusMilestones(s.focusSeconds, nextFocus);
      if (elapsed >= t.durationSec - 1e-6) {
        set({
          timer: { ...t, elapsedSec: t.durationSec, running: false },
          focusSeconds: nextFocus,
          pomodoroCount: s.pomodoroCount + 1,
        });
        persistMeta(get());
        try {
          ambientEngine.playChime();
        } catch {
          /* ignore */
        }
        get().toastMsg('一轮专注完成了。起身伸个懒腰，喝口水吧。');
      } else {
        set({ timer: { ...t, elapsedSec: elapsed }, focusSeconds: nextFocus });
        if (Date.now() - lastMetaSave > 1000) persistMeta(get());
        if (rewards.messages.length) {
          try {
            ambientEngine.playChime();
          } catch {
            /* audio is optional */
          }
          get().toastMsg(rewards.messages[rewards.messages.length - 1]);
        }
      }
    } else {
      const nextFocus = s.focusSeconds + deltaSec;
      set({ timer: { ...t, elapsedSec: t.elapsedSec + deltaSec, running: true }, focusSeconds: nextFocus });
      if (Date.now() - lastMetaSave > 1000) persistMeta(get());
      const rewards = awardFocusMilestones(s.focusSeconds, nextFocus);
      if (rewards.messages.length) {
        try {
          ambientEngine.playChime();
        } catch {
          /* audio is optional */
        }
        get().toastMsg(rewards.messages[rewards.messages.length - 1]);
      }
    }
  },

  /* ---------------- scene / debug ---------------- */

  setModelReady: (source, debug) => {
    set({ debug: { source, ...debug }, modelSource: source, stageError: null, sceneEpoch: get().sceneEpoch + 1 });
  },

  setStageError: (message) => set({ stageError: message }),

  bumpSceneEpoch: () => set({ sceneEpoch: get().sceneEpoch + 1 }),
}));

/* selectors */
export const selectPlantStage = (s: RoomStore): 1 | 2 | 3 => plantStageFor(s.focusSeconds);
export const selectIsOwner = (s: RoomStore): boolean => s.ownerUnlocked;
export const selectPublicNotes = (s: RoomStore): Note[] => s.notes.filter((n) => n.visibility === 'public');
export const selectVisibleNotes = (s: RoomStore): Note[] => (s.ownerUnlocked ? s.notes : s.notes.filter((n) => n.visibility === 'public'));

/** Flush cumulative focus progress immediately (visibility change / page hide / unmount). */
export function flushRoomMeta(): void {
  const s = useRoomStore.getState();
  if (s.hydrated) persistMeta(s);
}

setStorageFailureHandler((message) => {
  if (useRoomStore.getState().hydrated) useRoomStore.setState({ storageWarning: message });
});
