// Shared, three-free types for the room experience.

export const ATMOSPHERES = ['sunny', 'rainy', 'night'] as const;
export type Atmosphere = (typeof ATMOSPHERES)[number];
export const ATMOSPHERE_LABEL: Record<Atmosphere, { label: string; caption: string }> = {
  sunny: { label: '晴日', caption: '暖米色日光落在原木桌面上' },
  rainy: { label: '阴雨', caption: '窗外下雨了，房间变得安静而柔软' },
  night: { label: '深夜', caption: '顶灯熄了，只给桌前留一盏灯' },
};

export const SHOT_IDS = ['overview', 'desk', 'corridor', 'top'] as const;
export type ShotId = (typeof SHOT_IDS)[number];
export const SHOT_LABEL: Record<ShotId, string> = {
  overview: '全景轴测',
  desk: '书桌特写',
  corridor: '走廊漫游',
  top: '俯视平面',
};

export const INTERACTIVE_KEYS = ['Lamp', 'Notebook', 'Plant', 'Drawer', 'Window', 'Bookshelf'] as const;
export type InteractiveKey = (typeof INTERACTIVE_KEYS)[number];
export const INTERACTIVE_NAMES: Record<InteractiveKey, string> = {
  Lamp: 'Interactive_Lamp',
  Notebook: 'Interactive_Notebook',
  Plant: 'Interactive_Plant',
  Drawer: 'Interactive_Drawer',
  Window: 'Interactive_Window',
  Bookshelf: 'Interactive_Bookshelf',
};
export const INTERACTIVE_HINT: Record<
  InteractiveKey,
  { title: string; caption: string; anchor: [number, number, number] }
> = {
  // anchors are local offsets (metres) from the bound group's origin in three.js space
  Lamp: { title: '台灯', caption: '轻点 · 开灯 / 关灯', anchor: [0, 0.53, 0] },
  Notebook: { title: '桌上的手记', caption: '轻点 · 翻开这一页', anchor: [0, 0.14, 0] },
  Plant: { title: '桌角绿植', caption: '轻点 · 看看它长了多高', anchor: [0, 0.34, 0] },
  Drawer: { title: '桌面抽屉', caption: '轻点 · 拉开看看', anchor: [-0.12, 0.16, 0] },
  Window: { title: '北窗', caption: '轻点 · 换一换天气', anchor: [0, 0.86, 0.12] },
  Bookshelf: { title: '书架与成长', caption: '轻点 · 翻翻成长记录', anchor: [-0.16, 1.62, 0.0] },
};

export type NoteVisibility = 'private' | 'public';
export type NoteMood = 'calm' | 'warm' | 'quiet' | 'bright';
export const NOTE_MOODS: { id: NoteMood; label: string; color: string }[] = [
  { id: 'calm', label: '平静', color: '#7e9aa0' },
  { id: 'warm', label: '温暖', color: '#c98a5a' },
  { id: 'quiet', label: '安静', color: '#9d918b' },
  { id: 'bright', label: '明亮', color: '#d8a94a' },
];
export interface Note {
  id: string;
  title: string;
  content: string;
  mood: NoteMood;
  visibility: NoteVisibility;
  createdAt: number;
  updatedAt: number;
}
export interface NoteInput {
  title: string;
  content: string;
  mood: NoteMood;
  visibility: NoteVisibility;
}

export interface Capsule {
  id: string;
  title: string;
  content: string;
  imageDataUrl?: string;
  unlockAt: number;
  createdAt: number;
  /** Set the moment the owner breaks the seal; persisted so "opened" survives reloads and backups. */
  openedAt?: number;
}
export interface CapsuleInput {
  title: string;
  content: string;
  unlockAt: number;
  imageDataUrl?: string;
}

export const MILESTONE_CATEGORIES = ['book', 'project', 'life', 'focus'] as const;
export type MilestoneCategory = (typeof MILESTONE_CATEGORIES)[number];
export const MILESTONE_LABEL: Record<MilestoneCategory, string> = {
  book: '读过的书',
  project: '做成的事',
  life: '生活的注脚',
  focus: '专注时光',
};
export type MilestoneMesh = 'books' | 'frame' | 'orb' | 'sprout';
export const CATEGORY_MESH: Record<MilestoneCategory, MilestoneMesh> = {
  book: 'books',
  project: 'frame',
  life: 'sprout',
  focus: 'orb',
};
export const CATEGORY_COLOR: Record<MilestoneCategory, string> = {
  book: '#C9774F',
  project: '#6F87A6',
  life: '#7B8F7A',
  focus: '#E0A458',
};
export const MILESTONE_PALETTE = ['#C9774F', '#E0A458', '#7B8F7A', '#6F87A6', '#A7829B', '#D9C4A3'];
export interface Milestone {
  id: string;
  title: string;
  category: MilestoneCategory;
  unlockedAt: number;
  slotId: string;
  meshType: MilestoneMesh;
  color: string;
}
export interface MilestoneInput {
  title: string;
  category: MilestoneCategory;
  color?: string;
}

export type SlotId = 'shelf-1' | 'shelf-2' | 'shelf-3' | 'shelf-4' | 'shelf-5' | 'shelf-6';
export interface ShelfSlot {
  id: SlotId;
  label: string;
  position: [number, number, number];
}
/**
 * Free cells of the east-south bookshelf in the delivered model (three.js world space:
 * x east, y up, z south; glTF = Blender (x, z, -y)). Models place trinkets at these
 * anchors so growth objects sit exactly on real shelf boards without overlapping books.
 * Order = visual priority when the shelf fills up.
 */
export const SHELF_SLOTS: ShelfSlot[] = [
  { id: 'shelf-1', label: '第三层 · 右格', position: [1.6, 0.862, -2.6] },
  { id: 'shelf-2', label: '顶层 · 左格', position: [1.6, 1.212, -1.35] },
  { id: 'shelf-3', label: '顶层 · 中格', position: [1.6, 1.212, -1.975] },
  { id: 'shelf-4', label: '第二层 · 左格', position: [1.6, 0.442, -1.35] },
  { id: 'shelf-5', label: '第二层 · 右格', position: [1.6, 0.442, -2.6] },
  { id: 'shelf-6', label: '底层 · 中格', position: [1.6, 0.026, -1.975] },
];
export const SLOT_BY_ID = new Map(SHELF_SLOTS.map((s) => [s.id, s]));

export type TrackName = 'rain' | 'wind' | 'night' | 'foley';
export const TRACKS: { id: TrackName; label: string; note: string }[] = [
  { id: 'rain', label: '雨', note: '粉红噪声 · 带通里的细雨' },
  { id: 'wind', label: '风', note: '低通噪声 · 很慢的呼吸' },
  { id: 'night', label: '夜', note: '极低频底噪 · 夜色一样的毯子' },
  { id: 'foley', label: '小屋的声响', note: '开关灯、抽屉、翻页与钟声' },
];
export interface MixSettings {
  rain: number;
  wind: number;
  night: number;
  foley: number;
}
export const DEFAULT_MIX: MixSettings = { rain: 0.34, wind: 0.24, night: 0.2, foley: 0.6 };

export interface OwnerAuth {
  hash: string;
  salt: string;
  createdAt: number;
}
export interface RoomMeta {
  atmosphere?: Atmosphere;
  mixer?: Partial<MixSettings>;
  focusSeconds?: number;
  pomodoroCount?: number;
  ownerAuth?: OwnerAuth;
  createdAt?: number;
}
export interface Backup {
  app: 'liudeng-room';
  version: 1;
  exportedAt: number;
  notes: Note[];
  capsules: Capsule[];
  milestones: Milestone[];
  meta: RoomMeta;
}

export interface TimerState {
  mode: 'pomodoro' | 'countup';
  durationSec: number;
  elapsedSec: number;
  running: boolean;
  autoNight: boolean;
}

export interface AutoMilestoneDef {
  title: string;
  thresholdSeconds: number;
  color: string;
  detail: string;
}
export const AUTO_MILESTONES: AutoMilestoneDef[] = [
  { title: '第一次心流 · 25 分钟', thresholdSeconds: 25 * 60, color: '#E0A458', detail: '把手机翻过去，安安静静坐满了 25 分钟。' },
  { title: '两小时 · 坐得住的人', thresholdSeconds: 2 * 60 * 60, color: '#C9774F', detail: '累计专注满 2 小时，绿植悄悄抽出了新叶。' },
  { title: '十小时 · 慢慢长成一片绿荫', thresholdSeconds: 10 * 60 * 60, color: '#7B8F7A', detail: '累计专注满 10 小时，桌角的绿植已经长得很高了。' },
];
export function plantStageFor(focusSeconds: number): 1 | 2 | 3 {
  if (focusSeconds >= 10 * 3600) return 3;
  if (focusSeconds >= 2 * 3600) return 2;
  return 1;
}
export const TIMER_MODES = [
  { id: 'pomodoro', label: '番茄钟', caption: '倒计时专注，一轮默认 25 分钟' },
  { id: 'countup', label: '正计时', caption: '不设终点，专注多久算多久' },
] as const;

export type PanelId = 'notebook' | 'bookshelf' | 'capsules' | 'ownerGate' | 'ownerMenu' | 'help' | null;

export interface DebugBinding {
  key: InteractiveKey;
  objectName: string | null;
  exact: boolean;
  via: 'exact' | 'fuzzy' | 'missing';
}
export interface DebugNode {
  name: string;
  type: string;
  boundTo: string | null;
}
export interface DebugInfo {
  source: 'glb' | 'fallback' | null;
  nodes: DebugNode[];
  bindings: DebugBinding[];
  error?: string;
  nodeCount?: number;
  meshCount?: number;
}
