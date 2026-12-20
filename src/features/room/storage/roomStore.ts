// IndexedDB persistence + passphrase hashing + backup validation for the room.
// Everything stays on this device; nothing here talks to a network.

import {
  ATMOSPHERES,
  DEFAULT_MIX,
  MILESTONE_CATEGORIES,
  NOTE_MOODS,
  SHELF_SLOTS,
  type Atmosphere,
  type Backup,
  type Capsule,
  type Milestone,
  type MilestoneCategory,
  type MilestoneMesh,
  type MixSettings,
  type Note,
  type NoteMood,
  type OwnerAuth,
  type RoomMeta,
  type TrackName,
} from '../types';

const DB_NAME = 'liudeng-room';
const DB_VERSION = 1;
export const LS_META_KEY = 'liudeng-room:meta';

export interface LoadedRoom {
  notes: Note[];
  capsules: Capsule[];
  milestones: Milestone[];
  meta: RoomMeta;
  storageMode: 'indexeddb' | 'memory';
}

interface MemoryMirror {
  notes: Note[];
  capsules: Capsule[];
  milestones: Milestone[];
  meta: RoomMeta;
}
const memory: MemoryMirror = { notes: [], capsules: [], milestones: [], meta: {} };
let dbPromise: Promise<IDBDatabase> | null = null;
let dbUnavailable = false;
let storageFailureHandler: ((message: string) => void) | null = null;

/** The state layer registers here so a failed IndexedDB write becomes a visible, dismissible warning. */
export function setStorageFailureHandler(handler: ((message: string) => void) | null): void {
  storageFailureHandler = handler;
}

function reportWriteFailure(err: unknown): void {
  console.warn('[room] could not save to IndexedDB', err);
  storageFailureHandler?.('这次改动没能写入本地存储，刷新后可能会丢失。请检查浏览器的存储权限或剩余空间。');
}
let storageMode: 'indexeddb' | 'memory' = 'indexeddb';

function hasIDB(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      if (!hasIDB()) {
        reject(new Error('IndexedDB is not available'));
        return;
      }
      let req: IDBOpenDBRequest;
      try {
        req = indexedDB.open(DB_NAME, DB_VERSION);
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)));
        return;
      }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('notes')) db.createObjectStore('notes', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('capsules')) db.createObjectStore('capsules', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('milestones')) db.createObjectStore('milestones', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
      req.onblocked = () => reject(new Error('IndexedDB is blocked by another tab'));
    });
  }
  return dbPromise;
}

async function getDb(): Promise<IDBDatabase | null> {
  if (dbUnavailable) return null;
  try {
    const db = await openDb();
    storageMode = 'indexeddb';
    return db;
  } catch (err) {
    dbUnavailable = true;
    dbPromise = null;
    storageMode = 'memory';
    console.warn('[room] IndexedDB unavailable, falling back to in-memory storage', err);
    return null;
  }
}

function requestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

function sortByTime<T extends { createdAt?: number; unlockedAt?: number }>(items: T[], key: 'createdAt' | 'unlockedAt'): T[] {
  return [...items].sort((a, b) => (Number(b[key] ?? 0) - Number(a[key] ?? 0)));
}

export function currentStorageMode(): 'indexeddb' | 'memory' {
  return storageMode;
}

/** The tiny metadata mirror written by putMeta(); used only when IndexedDB is unavailable. */
function readMetaMirror(): RoomMeta | null {
  try {
    const raw = localStorage.getItem(LS_META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RoomMeta;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function loadAll(): Promise<LoadedRoom> {
  const db = await getDb();
  if (!db) {
    const mirror = readMetaMirror();
    if (mirror) memory.meta = mirror;
    return { ...cloneMemory(), storageMode: 'memory' };
  }
  try {
    const tx = db.transaction(['notes', 'capsules', 'milestones', 'meta'], 'readonly');
    const notesReq = tx.objectStore('notes').getAll();
    const capsReq = tx.objectStore('capsules').getAll();
    const mileReq = tx.objectStore('milestones').getAll();
    const metaReq = tx.objectStore('meta').get('room');
    const [notes, capsules, milestones, meta] = await Promise.all([
      requestToPromise(notesReq) as Promise<Note[]>,
      requestToPromise(capsReq) as Promise<Capsule[]>,
      requestToPromise(mileReq) as Promise<Milestone[]>,
      requestToPromise(metaReq) as Promise<RoomMeta | undefined>,
    ]);
    memory.notes = notes ?? [];
    memory.capsules = capsules ?? [];
    memory.milestones = milestones ?? [];
    memory.meta = meta ?? readMetaMirror() ?? {};
    return {
      notes: sortByTime(memory.notes, 'createdAt'),
      capsules: sortByTime(memory.capsules, 'createdAt'),
      milestones: [...memory.milestones].sort((a, b) => a.unlockedAt - b.unlockedAt),
      meta: memory.meta,
      storageMode: 'indexeddb',
    };
  } catch (err) {
    console.warn('[room] loading IndexedDB failed, using in-memory mirror', err);
    dbUnavailable = true;
    storageMode = 'memory';
    const mirror = readMetaMirror();
    if (mirror) memory.meta = mirror;
    return { ...cloneMemory(), storageMode: 'memory' };
  }
}

function cloneMemory(): MemoryMirror {
  return {
    notes: sortByTime(memory.notes, 'createdAt'),
    capsules: sortByTime(memory.capsules, 'createdAt'),
    milestones: [...memory.milestones].sort((a, b) => a.unlockedAt - b.unlockedAt),
    meta: memory.meta,
  };
}

export async function putNote(note: Note): Promise<void> {
  memory.notes = memory.notes.filter((n) => n.id !== note.id).concat(note);
  const db = await getDb();
  if (!db) return;
  try {
    const tx = db.transaction('notes', 'readwrite');
    tx.objectStore('notes').put(note);
    await transactionDone(tx);
  } catch (err) {
    reportWriteFailure(err);
  }
}

export async function deleteNote(id: string): Promise<void> {
  memory.notes = memory.notes.filter((n) => n.id !== id);
  const db = await getDb();
  if (!db) return;
  try {
    const tx = db.transaction('notes', 'readwrite');
    tx.objectStore('notes').delete(id);
    await transactionDone(tx);
  } catch (err) {
    reportWriteFailure(err);
  }
}

export async function putCapsule(capsule: Capsule): Promise<void> {
  memory.capsules = memory.capsules.filter((c) => c.id !== capsule.id).concat(capsule);
  const db = await getDb();
  if (!db) return;
  try {
    const tx = db.transaction('capsules', 'readwrite');
    tx.objectStore('capsules').put(capsule);
    await transactionDone(tx);
  } catch (err) {
    reportWriteFailure(err);
  }
}

export async function deleteCapsule(id: string): Promise<void> {
  memory.capsules = memory.capsules.filter((c) => c.id !== id);
  const db = await getDb();
  if (!db) return;
  try {
    const tx = db.transaction('capsules', 'readwrite');
    tx.objectStore('capsules').delete(id);
    await transactionDone(tx);
  } catch (err) {
    reportWriteFailure(err);
  }
}

export async function putMilestone(milestone: Milestone): Promise<void> {
  memory.milestones = memory.milestones.filter((m) => m.id !== milestone.id).concat(milestone);
  const db = await getDb();
  if (!db) return;
  try {
    const tx = db.transaction('milestones', 'readwrite');
    tx.objectStore('milestones').put(milestone);
    await transactionDone(tx);
  } catch (err) {
    reportWriteFailure(err);
  }
}

export async function deleteMilestone(id: string): Promise<void> {
  memory.milestones = memory.milestones.filter((m) => m.id !== id);
  const db = await getDb();
  if (!db) return;
  try {
    const tx = db.transaction('milestones', 'readwrite');
    tx.objectStore('milestones').delete(id);
    await transactionDone(tx);
  } catch (err) {
    reportWriteFailure(err);
  }
}

export async function putMeta(meta: RoomMeta): Promise<void> {
  memory.meta = meta;
  // Best-effort localStorage mirror: tiny, and lets the home page / next load read the theme quickly.
  try {
    localStorage.setItem(LS_META_KEY, JSON.stringify(meta));
  } catch {
    /* ignore quota / privacy mode */
  }
  const db = await getDb();
  if (!db) return;
  try {
    const tx = db.transaction('meta', 'readwrite');
    tx.objectStore('meta').put(meta, 'room');
    await transactionDone(tx);
  } catch (err) {
    reportWriteFailure(err);
  }
}

export async function replaceAll(backup: Backup): Promise<boolean> {
  const { notes, capsules, milestones, meta } = backup;
  memory.notes = notes;
  memory.capsules = capsules;
  memory.milestones = milestones;
  memory.meta = meta;
  try {
    localStorage.setItem(LS_META_KEY, JSON.stringify(meta));
  } catch {
    /* ignore */
  }
  const db = await getDb();
  if (!db) return false;
  try {
    const tx = db.transaction(['notes', 'capsules', 'milestones', 'meta'], 'readwrite');
    const ns = tx.objectStore('notes');
    const cs = tx.objectStore('capsules');
    const ms = tx.objectStore('milestones');
    const mts = tx.objectStore('meta');
    ns.clear();
    cs.clear();
    ms.clear();
    mts.clear();
    for (const n of notes) ns.put(n);
    for (const c of capsules) cs.put(c);
    for (const m of milestones) ms.put(m);
    mts.put(meta, 'room');
    await transactionDone(tx);
    return true;
  } catch (err) {
    console.warn('[room] replaceAll failed', err);
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* ids + passphrase hashing                                             */
/* ------------------------------------------------------------------ */

export function newId(prefix: string): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}_${crypto.randomUUID()}`;
    }
  } catch {
    /* ignore */
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (const b of bytes) out += b.toString(16).padStart(2, '0');
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(Math.floor(hex.length / 2));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function randomHex(nBytes: number): string {
  const bytes = new Uint8Array(nBytes);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return bytesToHex(bytes);
}

async function sha256(data: Uint8Array): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('此浏览器不支持 Web Crypto，无法安全保存口令');
  }
  const digest = await crypto.subtle.digest('SHA-256', data as unknown as BufferSource);
  return bytesToHex(new Uint8Array(digest));
}

export async function hashPassphrase(passphrase: string, saltHex: string): Promise<string> {
  const salt = hexToBytes(saltHex);
  const pass = new TextEncoder().encode(passphrase.normalize('NFC'));
  const merged = new Uint8Array(salt.length + pass.length);
  merged.set(salt, 0);
  merged.set(pass, salt.length);
  return sha256(merged);
}

export async function createOwnerAuth(passphrase: string): Promise<OwnerAuth> {
  const salt = randomHex(16);
  const hash = await hashPassphrase(passphrase, salt);
  return { hash, salt, createdAt: Date.now() };
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifyPassphrase(passphrase: string, auth: OwnerAuth): Promise<boolean> {
  try {
    const hash = await hashPassphrase(passphrase, auth.salt);
    return timingSafeEqualHex(hash, auth.hash);
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* backup validation                                                    */
/* ------------------------------------------------------------------ */

type ParseResult = { ok: true; value: Backup } | { ok: false; error: string };
const fail = (error: string): ParseResult => ({ ok: false, error });
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isNonEmptyString = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const MOOD_IDS = new Set(NOTE_MOODS.map((m) => m.id));
const SLOT_IDS = new Set(SHELF_SLOTS.map((s) => s.id));
const CATS = new Set(MILESTONE_CATEGORIES);
const MESH_BY_CAT: Record<MilestoneCategory, MilestoneMesh> = {
  book: 'books',
  project: 'frame',
  life: 'sprout',
  focus: 'orb',
};

export const BACKUP_LIMITS = {
  notes: 500,
  capsules: 200,
  milestones: 300,
  title: 120,
  noteContent: 20000,
  capsuleContent: 20000,
  imageChars: 2_600_000,
};

export function parseBackup(raw: unknown): ParseResult {
  if (!isRecord(raw)) return fail('文件内容不是有效的备份对象');
  if (raw.app !== 'liudeng-room') return fail('这不是「留灯 · 四号房」的备份文件');
  if (raw.version !== 1) return fail('备份版本不受支持，请使用同一版本导出的文件');
  if (!Array.isArray(raw.notes) || !Array.isArray(raw.capsules) || !Array.isArray(raw.milestones)) {
    return fail('备份缺少 notes / capsules / milestones 列表');
  }
  if (raw.notes.length > BACKUP_LIMITS.notes) return fail(`手记数量超过上限（${BACKUP_LIMITS.notes}）`);
  if (raw.capsules.length > BACKUP_LIMITS.capsules) return fail(`时间胶囊数量超过上限（${BACKUP_LIMITS.capsules}）`);
  if (raw.milestones.length > BACKUP_LIMITS.milestones) return fail(`里程碑数量超过上限（${BACKUP_LIMITS.milestones}）`);

  const notes: Note[] = [];
  const noteIds = new Set<string>();
  for (let i = 0; i < raw.notes.length; i++) {
    const n = raw.notes[i];
    if (!isRecord(n)) return fail(`第 ${i + 1} 条手记格式不正确`);
    if (!isNonEmptyString(n.id) || noteIds.has(n.id)) return fail(`第 ${i + 1} 条手记的 id 无效或重复`);
    if (typeof n.title !== 'string' || typeof n.content !== 'string') return fail(`第 ${i + 1} 条手记缺少标题或正文`);
    if (n.title.length > BACKUP_LIMITS.title || n.content.length > BACKUP_LIMITS.noteContent) return fail(`第 ${i + 1} 条手记超出长度限制`);
    if (typeof n.mood !== 'string' || !MOOD_IDS.has(n.mood as NoteMood)) return fail(`第 ${i + 1} 条手记的心情标签无效`);
    if (n.visibility !== 'private' && n.visibility !== 'public') return fail(`第 ${i + 1} 条手记的可见性无效`);
    const now = Date.now();
    noteIds.add(n.id);
    notes.push({
      id: n.id,
      title: n.title || '未命名手记',
      content: n.content,
      mood: n.mood as NoteMood,
      visibility: n.visibility,
      createdAt: isFiniteNumber(n.createdAt) ? n.createdAt : now,
      updatedAt: isFiniteNumber(n.updatedAt) ? n.updatedAt : isFiniteNumber(n.createdAt) ? n.createdAt : now,
    });
  }

  const capsules: Capsule[] = [];
  const capsuleIds = new Set<string>();
  for (let i = 0; i < raw.capsules.length; i++) {
    const c = raw.capsules[i];
    if (!isRecord(c)) return fail(`第 ${i + 1} 枚时间胶囊格式不正确`);
    if (!isNonEmptyString(c.id) || capsuleIds.has(c.id)) return fail(`第 ${i + 1} 枚时间胶囊的 id 无效或重复`);
    if (typeof c.title !== 'string' || typeof c.content !== 'string') return fail(`第 ${i + 1} 枚时间胶囊缺少标题或正文`);
    if (c.title.length > BACKUP_LIMITS.title || c.content.length > BACKUP_LIMITS.capsuleContent) return fail(`第 ${i + 1} 枚时间胶囊超出长度限制`);
    if (!isFiniteNumber(c.unlockAt) || c.unlockAt <= 0) return fail(`第 ${i + 1} 枚时间胶囊的解锁时间无效`);
    let imageDataUrl: string | undefined;
    if (c.imageDataUrl !== undefined && c.imageDataUrl !== null && c.imageDataUrl !== '') {
      if (typeof c.imageDataUrl !== 'string' || !/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(c.imageDataUrl)) {
        return fail(`第 ${i + 1} 枚时间胶囊的图片格式无效（仅支持内嵌的 PNG/JPEG/WebP/GIF）`);
      }
      if (c.imageDataUrl.length > BACKUP_LIMITS.imageChars) return fail(`第 ${i + 1} 枚时间胶囊的图片过大`);
      imageDataUrl = c.imageDataUrl;
    }
    capsuleIds.add(c.id);
    capsules.push({
      id: c.id,
      title: c.title || '未命名胶囊',
      content: c.content,
      unlockAt: c.unlockAt,
      createdAt: isFiniteNumber(c.createdAt) ? c.createdAt : Date.now(),
      ...(isFiniteNumber(c.openedAt) && c.openedAt > 0 ? { openedAt: c.openedAt } : {}),
      ...(imageDataUrl ? { imageDataUrl } : {}),
    });
  }

  const milestones: Milestone[] = [];
  const mileIds = new Set<string>();
  const usedSlots = new Set<string>();
  for (let i = 0; i < raw.milestones.length; i++) {
    const m = raw.milestones[i];
    if (!isRecord(m)) return fail(`第 ${i + 1} 枚里程碑格式不正确`);
    if (!isNonEmptyString(m.id) || mileIds.has(m.id)) return fail(`第 ${i + 1} 枚里程碑的 id 无效或重复`);
    if (!isNonEmptyString(m.title)) return fail(`第 ${i + 1} 枚里程碑缺少标题`);
    if (typeof m.category !== 'string' || !CATS.has(m.category as MilestoneCategory)) return fail(`第 ${i + 1} 枚里程碑分类无效`);
    const category = m.category as MilestoneCategory;
    const color = typeof m.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(m.color) ? m.color : '#C9774F';
    let slotId = typeof m.slotId === 'string' && SLOT_IDS.has(m.slotId as never) && !usedSlots.has(m.slotId) ? m.slotId : '';
    if (slotId) usedSlots.add(slotId);
    const meshType: MilestoneMesh = MESH_BY_CAT[category];
    mileIds.add(m.id);
    milestones.push({
      id: m.id,
      title: m.title.slice(0, 120),
      category,
      unlockedAt: isFiniteNumber(m.unlockedAt) ? m.unlockedAt : Date.now(),
      slotId,
      meshType,
      color,
    });
  }
  // If the backup left some slots empty while milestones overflowed, place them into free slots.
  for (const m of milestones) {
    if (m.slotId) continue;
    const free = SHELF_SLOTS.find((s) => !usedSlots.has(s.id));
    if (!free) break;
    m.slotId = free.id;
    usedSlots.add(free.id);
  }

  const rawMeta = raw.meta;
  const meta: RoomMeta = {};
  if (isRecord(rawMeta)) {
    if (typeof rawMeta.atmosphere === 'string' && (ATMOSPHERES as readonly string[]).includes(rawMeta.atmosphere)) {
      meta.atmosphere = rawMeta.atmosphere as Atmosphere;
    }
    if (isFiniteNumber(rawMeta.focusSeconds) && rawMeta.focusSeconds >= 0) meta.focusSeconds = rawMeta.focusSeconds;
    if (isFiniteNumber(rawMeta.pomodoroCount) && rawMeta.pomodoroCount >= 0) meta.pomodoroCount = Math.floor(rawMeta.pomodoroCount);
    if (isFiniteNumber(rawMeta.createdAt)) meta.createdAt = rawMeta.createdAt;
    if (isRecord(rawMeta.mixer)) {
      const mixer: Partial<MixSettings> = {};
      for (const k of ['rain', 'wind', 'night', 'foley'] as TrackName[]) {
        const v = rawMeta.mixer[k];
        if (isFiniteNumber(v) && v >= 0 && v <= 1) mixer[k] = v;
      }
      if (Object.keys(mixer).length > 0) meta.mixer = mixer;
    }
    if (isRecord(rawMeta.ownerAuth)) {
      const a = rawMeta.ownerAuth;
      if (
        typeof a.hash === 'string' && /^[0-9a-f]{64}$/.test(a.hash) &&
        typeof a.salt === 'string' && /^[0-9a-f]{32}$/.test(a.salt)
      ) {
        meta.ownerAuth = { hash: a.hash, salt: a.salt, createdAt: isFiniteNumber(a.createdAt) ? a.createdAt : Date.now() };
      }
    }
  }
  return {
    ok: true,
    value: {
      app: 'liudeng-room',
      version: 1,
      exportedAt: isFiniteNumber(raw.exportedAt) ? raw.exportedAt : Date.now(),
      notes,
      capsules,
      milestones,
      meta,
    },
  };
}

/* ------------------------------------------------------------------ */
/* small helpers used by state / UI                                     */
/* ------------------------------------------------------------------ */

export function mergeMixer(partial?: Partial<MixSettings> | null): MixSettings {
  return { ...DEFAULT_MIX, ...(partial ?? {}) };
}
