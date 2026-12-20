// Pure three.js stage for the room: renderer, lights/atmosphere, camera shots, orbit/zoom,
// raycast picking, drawer/lamp/plant animation, window weather FX, shelf growth objects and
// DOM-projected pins. React only mounts this class and renders the surrounding HUD.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ambientEngine } from '../audio/ambientEngine';
import { useRoomStore } from '../state/roomState';
import {
  INTERACTIVE_HINT,
  INTERACTIVE_KEYS,
  INTERACTIVE_NAMES,
  SLOT_BY_ID,
  plantStageFor,
  type Atmosphere,
  type InteractiveKey,
  type Milestone,
  type ShotId,
  type SlotId,
} from '../types';
import { CutawayController } from './cutaway';
import { applyGlbAtmosphere } from './materials';
import {
  bindInteractiveNodes,
  collectCutawayTargets,
  isVisibleChain,
  resolveInteractiveKey,
} from './meshBinder';
import { applyWhiteRoomAtmosphere } from './WhiteRoom';

export interface RoomStageOptions {
  host: HTMLElement;
  labelLayer: HTMLElement;
  root: THREE.Object3D;
  source: 'glb' | 'fallback';
}

interface ShotPose {
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
}

const SHOTS: Record<ShotId, ShotPose> = {
  overview: { pos: [3.55, 4.35, 3.25], target: [0.0, 0.72, -2.9], fov: 40 },
  desk: { pos: [-0.42, 1.5, -2.03], target: [1.12, 0.9, -2.03], fov: 46 },
  corridor: { pos: [0.03, 1.5, -0.38], target: [-0.02, 1.12, -5.62], fov: 52 },
  top: { pos: [0, 15.2, -2.78], target: [0, 0.0, -2.88], fov: 37 },
};

/* -------------------------------------------------------------------------- */
/* floating label layout (screen space, layer-local pixels)                    */
/* -------------------------------------------------------------------------- */

interface Box {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface RawAnchorPoint {
  key: InteractiveKey;
  x: number;
  y: number;
}

interface LabelSpot {
  key: InteractiveKey;
  cx: number;
  cy: number;
  w: number;
  h: number;
}

interface LabelLayoutConfig {
  /** breathing room kept between two floating pills */
  gap: number;
  /** breathing room kept between a pill and any HUD piece */
  uiGap: number;
  /** radius around every pin that no *other* pill may cover */
  keyPad: number;
  /** inner viewport inset */
  edge: number;
}

const LABEL_LAYOUT: Record<'normal' | 'compact' | 'tight', LabelLayoutConfig> = {
  normal: { gap: 8, uiGap: 8, keyPad: 7, edge: 6 },
  compact: { gap: 5, uiGap: 6, keyPad: 5, edge: 5 },
  tight: { gap: 1, uiGap: 3, keyPad: 0, edge: 2 },
};

/** Most important / most constrained pills claim their natural spot first. */
const LABEL_PRIORITY: InteractiveKey[] = ['Notebook', 'Drawer', 'Plant', 'Lamp', 'Bookshelf', 'Window'];

/** HUD pieces owned by other components; read live so the layout also dodges toasts/capsules. */
const LABEL_UI_AVOID = [
  '.room-caption',
  '.room-top-actions',
  '.camera-bar',
  '.room-quick',
  '.room-hud-layer',
  '.capsule-entry-wrap',
  '.toast',
  '.stage-fallback-note',
];

/**
 * Candidate centre offsets, nearest first, with a small preference for lifting a label up
 * (and sideways) before pushing it down. 4px steps keep shifts visually smooth while the
 * first valid candidate guarantees the minimum displacement from the true anchor position.
 */
const LABEL_SHIFT_OFFSETS: { dx: number; dy: number }[] = (() => {
  const step = 4;
  const radius = 420;
  const list: { dx: number; dy: number; cost: number }[] = [];
  for (let dy = -radius; dy <= radius; dy += step) {
    for (let dx = -radius; dx <= radius; dx += step) {
      const dist = Math.hypot(dx, dy);
      if (dist > radius) continue;
      list.push({ dx, dy, cost: dist + (dy > 0 ? 5 : 0) + Math.abs(dx) * 0.015 });
    }
  }
  list.sort((a, b) => a.cost - b.cost || a.dy - b.dy || a.dx - b.dx || a.dx - b.dx);
  return list.map(({ dx, dy }) => ({ dx, dy }));
})();

function boxesOverlapGap(a: Box, b: Box, gap: number): boolean {
  return a.x1 < b.x2 + gap && a.x2 > b.x1 - gap && a.y1 < b.y2 + gap && a.y2 > b.y1 - gap;
}

function boxHitsPoint(box: Box, px: number, py: number, pad: number): boolean {
  if (pad <= 0) return false;
  const nx = Math.max(box.x1, Math.min(px, box.x2));
  const ny = Math.max(box.y1, Math.min(py, box.y2));
  const dx = nx - px;
  const dy = ny - py;
  return dx * dx + dy * dy < pad * pad;
}

/**
 * Greedy, deterministic screen-space collision avoidance.
 * Each visible pill starts at its projected anchor; when that spot collides with an already
 * placed pill, HUD rect, the night note, the viewport edge or another object's pin, the
 * closest free candidate from LABEL_SHIFT_OFFSETS is taken instead. Returns null when even
 * the widest search cannot seat every pill in the given style.
 */
function layoutLabels(
  raw: RawAnchorPoint[],
  sizes: Map<InteractiveKey, { w: number; h: number }>,
  w: number,
  h: number,
  ui: Box[],
  note: Box | null,
  cfg: LabelLayoutConfig,
): Map<InteractiveKey, LabelSpot> | null {
  const placed = new Map<InteractiveKey, LabelSpot>();
  const placedBoxes: Box[] = [];
  const byKey = new Map(raw.map((r) => [r.key, r]));
  for (const key of LABEL_PRIORITY) {
    const anchor = byKey.get(key);
    const size = sizes.get(key);
    if (!anchor || !size) continue;
    let found: LabelSpot | null = null;
    for (const off of LABEL_SHIFT_OFFSETS) {
      const cx = anchor.x + off.dx;
      const cy = anchor.y + off.dy;
      const box: Box = { x1: cx - size.w / 2, y1: cy - size.h / 2, x2: cx + size.w / 2, y2: cy + size.h / 2 };
      if (box.x1 < cfg.edge || box.y1 < cfg.edge || box.x2 > w - cfg.edge || box.y2 > h - cfg.edge) continue;
      let bad = false;
      for (const p of placedBoxes) {
        if (boxesOverlapGap(box, p, cfg.gap)) { bad = true; break; }
      }
      if (!bad) {
        for (const u of ui) {
          if (boxesOverlapGap(box, u, cfg.uiGap)) { bad = true; break; }
        }
      }
      if (!bad && note && boxesOverlapGap(box, note, cfg.gap)) bad = true;
      if (!bad && cfg.keyPad > 0) {
        for (const other of raw) {
          if (other.key === key) continue;
          if (boxHitsPoint(box, other.x, other.y, cfg.keyPad)) { bad = true; break; }
        }
      }
      if (bad) continue;
      found = { key, cx, cy, w: size.w, h: size.h };
      break;
    }
    if (!found) return null;
    placed.set(key, found);
    placedBoxes.push({ x1: found.cx - found.w / 2, y1: found.cy - found.h / 2, x2: found.cx + found.w / 2, y2: found.cy + found.h / 2 });
  }
  return placed;
}

interface AtmoDef {
  bg: number;
  hemiSky: number;
  hemiGround: number;
  hemi: number;
  sun: number;
  sunInt: number;
  sunPos: [number, number, number];
  env: number;
  ceil: number;
  ceilColor: number;
  exposure: number;
  lampOn: number;
  glow: number;
}

const ATMO: Record<Atmosphere, AtmoDef> = {
  sunny: {
    bg: 0xe9dfcd, hemiSky: 0xfff4e2, hemiGround: 0x9c856b, hemi: 1.0, sun: 0xffd6a0, sunInt: 2.9,
    sunPos: [-3.1, 6.4, -10.4], env: 0.5, ceil: 6.0, ceilColor: 0xffe9cf, exposure: 1.0, lampOn: 2.4, glow: 0.25,
  },
  rainy: {
    bg: 0x94a0aa, hemiSky: 0xbccbda, hemiGround: 0x5a6068, hemi: 1.2, sun: 0xa9c1dc, sunInt: 1.1,
    sunPos: [-3.8, 7.2, -9.8], env: 0.34, ceil: 9.0, ceilColor: 0xffe5c8, exposure: 0.98, lampOn: 3.0, glow: 0.4,
  },
  night: {
    bg: 0x0a101c, hemiSky: 0x8ea5d4, hemiGround: 0x1c1b26, hemi: 0.32, sun: 0x8aa8ff, sunInt: 0.5,
    sunPos: [-2.4, 5.6, -10.2], env: 0.1, ceil: 0.04, ceilColor: 0xffd6a8, exposure: 1.08, lampOn: 6.5, glow: 0.85,
  },
};

interface RainDrop {
  x: number;
  y: number;
  z: number;
  speed: number;
  len: number;
}

function damp(current: number, target: number, rate: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

function makeGlowTexture(): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.2, 'rgba(255,255,255,0.62)');
    gradient.addColorStop(0.52, 'rgba(255,255,255,0.16)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function formatFocus(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (h > 0) return m > 0 ? `${h} 小时 ${m} 分钟` : `${h} 小时`;
  return `${m} 分钟`;
}

export class RoomStage {
  private readonly host: HTMLElement;
  private readonly labelLayer: HTMLElement;
  private readonly root: THREE.Object3D;
  private readonly source: 'glb' | 'fallback';
  private readonly canvas: HTMLCanvasElement;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly cutaway: CutawayController;

  private readonly hemi: THREE.HemisphereLight;
  private readonly sun: THREE.DirectionalLight;
  private readonly ceilA: THREE.PointLight;
  private readonly ceilB: THREE.PointLight;
  private readonly lampLight: THREE.PointLight;
  private readonly lampGlowMat: THREE.SpriteMaterial;
  private readonly hoverGlow: THREE.Sprite;
  private readonly hoverGlowMat: THREE.SpriteMaterial;
  private readonly glowTexture: THREE.Texture;
  private readonly envTexture: THREE.Texture;

  private readonly bgColor = new THREE.Color(ATMO.sunny.bg);
  private readonly tmpColor = new THREE.Color();
  private readonly tmpVec = new THREE.Vector3();
  private envIntensity = ATMO.sunny.env;

  private readonly desiredPos = new THREE.Vector3();
  private readonly desiredTarget = new THREE.Vector3();
  private readonly currentPos = new THREE.Vector3();
  private readonly currentTarget = new THREE.Vector3();
  private currentFov = SHOTS.overview.fov;
  private desiredFov = SHOTS.overview.fov;

  private readonly bound = new Map<InteractiveKey, THREE.Object3D>();
  private readonly hitMeshes: THREE.Mesh[] = [];
  /** Entry wardrobes that sit in front of the south-facing overview camera. */
  private readonly entryWardrobes: THREE.Object3D[] = [];
  private readonly overviewPos = new THREE.Vector3(...SHOTS.overview.pos);
  private readonly overviewTarget = new THREE.Vector3(...SHOTS.overview.target);
  private readonly labels = new Map<InteractiveKey, HTMLButtonElement>();
  private readonly labelCaptions = new Map<InteractiveKey, HTMLElement>();
  private readonly leaders = new Map<InteractiveKey, { line: SVGLineElement; dot: SVGCircleElement }>();
  private leaderSvg: SVGSVGElement | null = null;
  private labelCompact = false;
  private compactSticky = false;
  private readonly tipAlign = new Map<InteractiveKey, string>();
  private nightNote: HTMLDivElement | null = null;
  private noteCompact = false;
  private readonly labelAbort = new AbortController();

  private readonly drawerObj: THREE.Object3D | null;
  private readonly drawerBaseX: number;

  private readonly plantGroup: THREE.Group;
  private readonly plantTiers: { group: THREE.Group; threshold: 2 | 3 }[] = [];
  private plantStage: 1 | 2 | 3 = 1;

  private readonly milestonesRoot: THREE.Group;
  private readonly milestoneObjs = new Map<string, THREE.Object3D>();

  private readonly fxRoot: THREE.Group;
  private readonly rain: THREE.LineSegments;
  private readonly rainMat: THREE.LineBasicMaterial;
  private readonly rainPositions: Float32Array;
  private readonly rainDrops: RainDrop[] = [];
  private rainAlpha = 0;
  private nightAlpha = 0;
  private sunAlpha = 1;
  private readonly nightRoot: THREE.Group;
  private readonly nightMats: { moon: THREE.MeshBasicMaterial; halo: THREE.SpriteMaterial; stars: THREE.PointsMaterial };
  private readonly sunnyGlow: THREE.SpriteMaterial;

  private readonly unsubscribe: () => void;
  private readonly resizeObserver: ResizeObserver;
  private readonly listeners = new AbortController();
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();

  private raf: number | null = null;
  private stillRaf: number | null = null;
  private lastTime = 0;
  private destroyed = false;
  private readonly motionQuery: MediaQueryList = window.matchMedia('(prefers-reduced-motion: reduce)');
  private reduceMotion = false;

  private pointerDown = false;
  private dragging = false;
  private activePointerId: number | null = null;
  private dragDistance = 0;
  private pointerStartTime = 0;
  private lastX = 0;
  private lastY = 0;
  private pointerHover: InteractiveKey | null = null;
  private labelHover: InteractiveKey | null = null;
  private appliedHover: InteractiveKey | null = null;
  /** Timestamps (performance.now) of recent lamp taps, used for the 5-tap owner shortcut. */
  private lampTapTimes: number[] = [];

  constructor(options: RoomStageOptions) {
    this.host = options.host;
    this.labelLayer = options.labelLayer;
    this.root = options.root;
    this.source = options.source;

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'room-canvas';
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', '3D 宿舍房间：可拖拽旋转，滚轮缩放，轻点台灯、手记本、绿植、抽屉、窗户与书架进行互动');
    this.canvas.style.touchAction = 'none';
    this.canvas.style.cursor = 'grab';
    this.host.appendChild(this.canvas);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = ATMO.sunny.exposure;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    this.scene = new THREE.Scene();
    this.scene.background = this.bgColor;
    this.camera = new THREE.PerspectiveCamera(SHOTS.overview.fov, 1, 0.05, 90);

    // Soft studio reflections for PBR materials (kept local, no external HDR).
    this.glowTexture = makeGlowTexture();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new RoomEnvironment();
    this.envTexture = pmrem.fromScene(envScene, 0.04).texture;
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = this.envIntensity;
    pmrem.dispose();

    this.scene.add(this.root);
    this.root.updateMatrixWorld(true);
    this.cutaway = new CutawayController(collectCutawayTargets(this.root));
    // The GLB nodes are flat (Ward_E_Carcass, Ward_E_DoorN_Frame, ...), while the procedural
    // fallback groups them under Fall_Ward_E / Fall_Ward_W, so collect by name prefix.
    for (const prefix of ['Ward_E', 'Ward_W', 'Fall_Ward_E', 'Fall_Ward_W']) {
      this.root.traverse((child) => {
        if (child.name === prefix || child.name.startsWith(`${prefix}_`)) this.entryWardrobes.push(child);
      });
    }
    bindInteractiveNodes(this.root);
    for (const key of INTERACTIVE_KEYS) {
      const objName = INTERACTIVE_NAMES[key];
      const obj = this.root.getObjectByName(objName) ?? null;
      if (!obj) continue;
      this.bound.set(key, obj);
      obj.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.isMesh) this.hitMeshes.push(mesh);
      });
    }
    this.drawerObj = this.bound.get('Drawer') ?? null;
    this.drawerBaseX = this.drawerObj ? this.drawerObj.position.x : 0;

    /* ---------------- lights ---------------- */
    this.hemi = new THREE.HemisphereLight(ATMO.sunny.hemiSky, ATMO.sunny.hemiGround, ATMO.sunny.hemi);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(ATMO.sunny.sun, ATMO.sunny.sunInt);
    this.sun.position.set(...ATMO.sunny.sunPos);
    this.sun.target.position.set(0.1, 0.5, -3.0);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -4.8;
    this.sun.shadow.camera.right = 4.8;
    this.sun.shadow.camera.top = 4.8;
    this.sun.shadow.camera.bottom = -4.8;
    this.sun.shadow.camera.near = 0.5;
    this.sun.shadow.camera.far = 28;
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.035;
    this.sun.shadow.radius = 3;
    this.scene.add(this.sun.target);
    this.scene.add(this.sun);

    this.ceilA = new THREE.PointLight(ATMO.sunny.ceilColor, ATMO.sunny.ceil, 8, 2);
    this.ceilA.position.set(0, 2.5, -1.95);
    this.scene.add(this.ceilA);
    this.ceilB = new THREE.PointLight(ATMO.sunny.ceilColor, ATMO.sunny.ceil, 8, 2);
    this.ceilB.position.set(0, 2.5, -4.15);
    this.scene.add(this.ceilB);

    this.lampLight = new THREE.PointLight(0xffb36b, ATMO.sunny.lampOn, 4.8, 2);
    this.lampLight.position.set(1.27, 1.05, -2.7);
    this.scene.add(this.lampLight);

    // Grounding shadow/plinth plane beneath the dollhouse.
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(50, 50),
      new THREE.ShadowMaterial({ opacity: 0.24, color: 0x241b12, transparent: true }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.064;
    ground.receiveShadow = true;
    this.scene.add(ground);

    this.lampGlowMat = new THREE.SpriteMaterial({
      map: this.glowTexture, color: 0xffb56a, transparent: true, opacity: 0.2,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const lampGlow = new THREE.Sprite(this.lampGlowMat);
    lampGlow.position.set(1.3, 1.06, -2.72);
    lampGlow.scale.set(0.72, 0.72, 0.72);
    lampGlow.renderOrder = 4;
    this.scene.add(lampGlow);

    this.hoverGlowMat = new THREE.SpriteMaterial({
      map: this.glowTexture, color: 0xffdc9f, transparent: true, opacity: 0,
      depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    });
    this.hoverGlow = new THREE.Sprite(this.hoverGlowMat);
    this.hoverGlow.scale.set(0.5, 0.5, 0.5);
    this.hoverGlow.renderOrder = 8;
    this.scene.add(this.hoverGlow);

    /* ---------------- window FX (rain, moon, stars, sun glow) ---------------- */
    this.fxRoot = new THREE.Group();
    this.fxRoot.name = 'WindowFX';
    this.fxRoot.position.set(-0.6, 1.8, -6.33);
    this.scene.add(this.fxRoot);

    const rainCount = 140;
    this.rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      this.rainDrops.push({
        x: (Math.random() * 2 - 1) * 0.72,
        y: -0.58 + Math.random() * 1.16,
        z: 0.055 + Math.random() * 0.085,
        speed: 1.7 + Math.random() * 1.2,
        len: 0.08 + Math.random() * 0.11,
      });
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xb9d4f2, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.rain = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.fxRoot.add(this.rain);

    this.nightRoot = new THREE.Group();
    this.nightRoot.position.set(0.25, 0.46, -0.62);
    this.nightRoot.visible = false;
    this.fxRoot.add(this.nightRoot);
    const moonMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    const moon = new THREE.Mesh(new THREE.CircleGeometry(0.105, 30), moonMat);
    moon.position.set(0, 0, 0);
    this.nightRoot.add(moon);
    const haloMat = new THREE.SpriteMaterial({
      map: this.glowTexture, color: 0xbcd2ff, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.position.set(0, 0, 0.01);
    halo.scale.set(0.9, 0.9, 0.9);
    this.nightRoot.add(halo);

    const starCount = 48;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = (Math.random() * 2 - 1) * 0.8;
      starPositions[i * 3 + 1] = -0.62 + Math.random() * 1.3;
      starPositions[i * 3 + 2] = -0.8 + Math.random() * 0.38;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xfff3d4, size: 0.032, sizeAttenuation: true, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    this.fxRoot.add(stars);
    this.nightMats = { moon: moonMat, halo: haloMat, stars: starMat };

    const sunnyGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.glowTexture, color: 0xffe0ad, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false,
    }));
    sunnyGlow.position.set(0.08, 0.46, -0.62);
    sunnyGlow.scale.set(1.3, 1.1, 1.3);
    this.fxRoot.add(sunnyGlow);
    this.sunnyGlow = sunnyGlow.material;

    /* ---------------- plant growth overlay ---------------- */
    this.plantGroup = new THREE.Group();
    this.plantGroup.name = 'PlantGrowthOverlay';
    this.plantGroup.position.set(1.215, 0.75, -1.3);
    this.scene.add(this.plantGroup);
    this.buildPlantTiers();

    /* ---------------- milestone growth objects ---------------- */
    this.milestonesRoot = new THREE.Group();
    this.milestonesRoot.name = 'ShelfGrowth';
    this.scene.add(this.milestonesRoot);

    /* ---------------- accessor labels ---------------- */
    this.buildLabels();

    /* ---------------- initial state & subscriptions ---------------- */
    this.applyMaterials(useRoomStore.getState().atmosphere, useRoomStore.getState().lampOn);
    this.syncMilestones(useRoomStore.getState().milestones);
    this.plantStage = plantStageFor(useRoomStore.getState().focusSeconds);

    this.unsubscribe = useRoomStore.subscribe((state, prev) => {
      if (state.atmosphere !== prev.atmosphere || state.lampOn !== prev.lampOn) {
        // Ease emissive materials inside the render loop. Reduced-motion keeps
        // its single still frame, so snap there instead of waiting for a loop.
        if (this.reduceMotion) this.applyMaterials(state.atmosphere, state.lampOn);
      }
      if (state.shotNonce !== prev.shotNonce) {
        this.setShotGoal(state.shot);
      }
      if (state.milestones !== prev.milestones) {
        this.syncMilestones(state.milestones);
      }
      if (state.drawerOpen !== prev.drawerOpen) {
        ambientEngine.playDrawer();
      }
      if (this.reduceMotion) this.scheduleStillRender();
    });

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.host);
    this.resize();
    this.setShotImmediate(useRoomStore.getState().shot);

    const signal = this.listeners.signal;
    this.canvas.addEventListener('pointerdown', this.onPointerDown, { signal });
    this.canvas.addEventListener('pointermove', this.onPointerMove, { signal });
    this.canvas.addEventListener('pointerup', this.onPointerUp, { signal });
    this.canvas.addEventListener('pointercancel', this.onPointerCancel, { signal });
    this.canvas.addEventListener('pointerleave', this.onPointerLeave, { signal });
    this.canvas.addEventListener('wheel', this.onWheel, { signal, passive: false });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });

    // Reduced motion: no ambient rAF loop, no camera/drawer/light easing. The scene is drawn
    // once and then only when the user interacts, the viewport resizes or state changes.
    this.reduceMotion = this.motionQuery.matches;
    this.motionQuery.addEventListener('change', this.onMotionPreference);
    document.addEventListener('click', this.scheduleStillRender, { signal, capture: true, passive: true });
    document.addEventListener('focusin', this.scheduleStillRender, { signal, capture: true, passive: true });
    this.lastTime = performance.now();
    if (this.reduceMotion) this.drawStill();
    else this.raf = requestAnimationFrame(this.frame);
  }

  /* ================================================================== */
  /* reduced motion                                                      */
  /* ================================================================== */

  private onMotionPreference = (event: MediaQueryListEvent): void => {
    if (this.destroyed || event.matches === this.reduceMotion) return;
    this.reduceMotion = event.matches;
    if (this.reduceMotion) {
      if (this.raf !== null) {
        cancelAnimationFrame(this.raf);
        this.raf = null;
      }
      this.drawStill();
    } else {
      if (this.stillRaf !== null) {
        cancelAnimationFrame(this.stillRaf);
        this.stillRaf = null;
      }
      this.lastTime = performance.now();
      if (this.raf === null) this.raf = requestAnimationFrame(this.frame);
    }
  };

  private scheduleStillRender = (): void => {
    if (!this.reduceMotion || this.destroyed || this.stillRaf !== null) return;
    this.stillRaf = requestAnimationFrame(() => {
      this.stillRaf = null;
      if (!this.reduceMotion || this.destroyed) return;
      this.drawStill();
    });
  };

  /** One fully settled frame: every animated value is evaluated at its destination. */
  private drawStill(): void {
    if (this.destroyed) return;
    const snap = 10;
    this.updateCamera(snap);
    this.cutaway.snap(this.camera.position);
    this.updateAtmosphere(snap);
    this.updateDrawer(snap);
    this.root.updateMatrixWorld(true);
    this.updateWindowFx(snap);
    this.updatePlant(snap, 0);
    this.updateMilestones(0);
    this.updateHoverGlow(snap);
    this.updateLabels();
    this.renderer.render(this.scene, this.camera);
  }

  /* ================================================================== */
  /* camera                                                              */
  /* ================================================================== */

  private setShotGoal(shot: ShotId) {
    const pose = SHOTS[shot] ?? SHOTS.overview;
    this.desiredPos.set(...pose.pos);
    this.desiredTarget.set(...pose.target);
    this.desiredFov = pose.fov;
  }

  private setShotImmediate(shot: ShotId) {
    this.setShotGoal(shot);
    this.currentPos.copy(this.desiredPos);
    this.currentTarget.copy(this.desiredTarget);
    this.currentFov = this.desiredFov;
  }

  private orbitBy(dx: number, dy: number) {
    const offset = this.tmpVec.copy(this.desiredPos).sub(this.desiredTarget);
    const sph = new THREE.Spherical().setFromVector3(offset);
    sph.theta -= dx * 0.006;
    sph.phi = THREE.MathUtils.clamp(sph.phi - dy * 0.0045, 0.07, 1.53);
    sph.radius = THREE.MathUtils.clamp(sph.radius, 1.15, 22);
    offset.setFromSpherical(sph);
    this.desiredPos.copy(this.desiredTarget).add(offset);
  }

  private zoomBy(deltaY: number) {
    const offset = this.tmpVec.copy(this.desiredPos).sub(this.desiredTarget);
    const radius = offset.length();
    const next = THREE.MathUtils.clamp(radius * Math.exp(deltaY * 0.0009), 1.15, 22);
    offset.multiplyScalar(next / Math.max(radius, 1e-5));
    this.desiredPos.copy(this.desiredTarget).add(offset);
  }

  private updateCamera(dt: number) {
    const k = 1 - Math.exp(-5.0 * dt);
    this.currentPos.lerp(this.desiredPos, k);
    this.currentTarget.lerp(this.desiredTarget, k);
    this.currentFov += (this.desiredFov - this.currentFov) * k;
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentTarget);
    const aspect = Math.max(0.35, this.camera.aspect);
    const narrow = THREE.MathUtils.clamp(1.15 / aspect, 1, 2.5);
    const baseRad = THREE.MathUtils.degToRad(this.currentFov);
    this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(baseRad / 2) * narrow));
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();

    // Camera-aware furniture cutaway: the two entry wardrobes stand right in the foreground of
    // the south-facing overview pose and hide the desk zone. They are only tucked away while the
    // untouched overview shot is active; orbiting, zooming or any other shot brings them back.
    const overviewPinned =
      this.desiredPos.distanceToSquared(this.overviewPos) < 1e-4 &&
      this.desiredTarget.distanceToSquared(this.overviewTarget) < 1e-4;
    for (const wardrobe of this.entryWardrobes) wardrobe.visible = !overviewPinned;
  }

  private resize() {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.scheduleStillRender();
  }

  /* ================================================================== */
  /* pointer handling                                                    */
  /* ================================================================== */

  private setPointerHover(key: InteractiveKey | null) {
    this.pointerHover = key;
    this.applyEffectiveHover();
  }

  private applyEffectiveHover() {
    const key = this.labelHover ?? this.pointerHover;
    useRoomStore.getState().setHovered(key);
    this.canvas.style.cursor = this.pointerDown ? (this.dragging ? 'grabbing' : 'grab') : key ? 'pointer' : 'grab';
  }

  private pick(clientX: number, clientY: number): InteractiveKey | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
    for (const hit of hits) {
      const key = resolveInteractiveKey(hit.object);
      if (!key) continue;
      if (!isVisibleChain(hit.object, this.root)) continue;
      if (key === 'Window' && this.cutaway.alphaOf('window') < 0.4) continue;
      return key;
    }
    return null;
  }

  private updatePointerHover(e: PointerEvent) {
    if (this.pointerDown) return;
    if (e.pointerType === 'touch') return;
    this.setPointerHover(this.pick(e.clientX, e.clientY));
  }

  private onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.pointerDown) return;
    this.pointerDown = true;
    this.dragging = false;
    this.activePointerId = e.pointerId;
    this.dragDistance = 0;
    this.pointerStartTime = performance.now();
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.pointerDown && e.pointerId === this.activePointerId) {
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.dragDistance += Math.hypot(dx, dy);
      if (this.dragDistance > 5) {
        if (!this.dragging) {
          this.dragging = true;
          this.setPointerHover(null);
          this.canvas.style.cursor = 'grabbing';
        }
        this.orbitBy(dx, dy);
        this.scheduleStillRender();
      }
    } else {
      this.updatePointerHover(e);
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (!this.pointerDown || e.pointerId !== this.activePointerId) return;
    const wasTap = !this.dragging && performance.now() - this.pointerStartTime < 750;
    this.pointerDown = false;
    this.dragging = false;
    this.activePointerId = null;
    try {
      this.canvas.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    if (wasTap) {
      const key = this.pick(e.clientX, e.clientY);
      if (key) this.performAction(key);
    }
    if (e.pointerType === 'mouse') {
      this.updatePointerHover(e);
    } else {
      this.setPointerHover(null);
      this.canvas.style.cursor = 'grab';
    }
  };

  private onPointerCancel = (e: PointerEvent) => {
    if (e.pointerId !== this.activePointerId) return;
    this.pointerDown = false;
    this.dragging = false;
    this.activePointerId = null;
    this.setPointerHover(null);
    this.canvas.style.cursor = 'grab';
  };

  private onPointerLeave = () => {
    if (this.pointerDown) return;
    this.setPointerHover(null);
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    if (this.pointerDown) return;
    this.zoomBy(e.deltaY);
    this.scheduleStillRender();
  };

  /* ================================================================== */
  /* interactions                                                        */
  /* ================================================================== */

  private performAction(key: InteractiveKey): void {
    const s = useRoomStore.getState();
    switch (key) {
      case 'Lamp': {
        s.toggleLamp();
        ambientEngine.playClick();
        const next = useRoomStore.getState().lampOn;
        if (s.ownerUnlocked) {
          this.lampTapTimes = [];
          s.toastMsg(next ? '啪嗒。台灯亮了，暖黄的光落在桌面上。' : '啪嗒。台灯熄了，房间暗下来一点。');
          break;
        }
        const now = performance.now();
        this.lampTapTimes = this.lampTapTimes.filter((t) => now - t <= 2600);
        this.lampTapTimes.push(now);
        if (this.lampTapTimes.length >= 5) {
          this.lampTapTimes = [];
          s.setPanel('ownerGate');
          s.toastMsg('嗒、嗒、嗒……台灯像是在对暗号。主人模式的门开了。');
          break;
        }
        s.toastMsg(next ? '啪嗒。台灯亮了，暖黄的光落在桌面上。' : '啪嗒。台灯熄了，房间暗下来一点。');
        break;
      }
      case 'Notebook': {
        ambientEngine.playPage();
        s.setShot('desk');
        s.setPanel('notebook');
        break;
      }
      case 'Drawer': {
        const next = !s.drawerOpen;
        s.setDrawer(next);
        s.toastMsg(next ? '抽屉滑开了，时间胶囊都在这里。' : '抽屉轻轻合上。');
        break;
      }
      case 'Window': {
        s.cycleAtmos();
        break;
      }
      case 'Bookshelf': {
        ambientEngine.playPage();
        s.setPanel('bookshelf');
        break;
      }
      case 'Plant': {
        ambientEngine.playPage();
        const stage = plantStageFor(s.focusSeconds);
        const elapsed = formatFocus(s.focusSeconds);
        const tip =
          stage === 1
            ? `桌角绿植还在小芽期。已累计专注 ${elapsed}，满 2 小时会抽出新叶。`
            : stage === 2
              ? `桌角绿植正在舒展新叶。已累计专注 ${elapsed}，满 10 小时会长成一片小绿荫。`
              : `桌角绿植已经长成小绿荫。已累计专注 ${elapsed}，谢谢你把这么多安静的时光留在这里。`;
        s.toastMsg(tip);
        break;
      }
      default:
        break;
    }
  }

  /* ================================================================== */
  /* labels                                                              */
  /* ================================================================== */

  private buildLabels() {
    const signal = this.labelAbort.signal;
    // A single decorative SVG under the buttons draws a short dotted leader from a shifted
    // pill back to the real object pin. Inline styles keep this independent from room.css.
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.style.cssText =
      'position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none;z-index:0;';
    this.labelLayer.appendChild(svg);
    this.leaderSvg = svg;
    for (const key of INTERACTIVE_KEYS) {
      const hint = INTERACTIVE_HINT[key];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'room-anchor';
      btn.dataset.key = key;
      btn.setAttribute('aria-label', `${hint.title}：${hint.caption}`);
      const dot = document.createElement('span');
      dot.className = 'room-anchor__dot';
      dot.setAttribute('aria-hidden', 'true');
      const tip = document.createElement('span');
      tip.className = 'room-anchor__tip';
      const strong = document.createElement('strong');
      strong.textContent = hint.title;
      const em = document.createElement('em');
      em.textContent = hint.caption;
      // Floating tooltip that never changes the button's box (so hover cannot re-trigger
      // collision avoidance). Visibility still follows the room.css rules on .room-anchor__tip em.
      em.style.position = 'absolute';
      em.style.top = 'calc(100% + 7px)';
      em.style.bottom = 'auto';
      em.style.left = '50%';
      em.style.right = 'auto';
      em.style.transform = 'translateX(-50%)';
      em.style.padding = '3px 9px';
      em.style.borderRadius = '999px';
      em.style.background = 'rgba(43,35,28,0.94)';
      em.style.color = '#fff7e8';
      em.style.fontSize = '10.5px';
      em.style.fontWeight = '400';
      em.style.lineHeight = '1.5';
      em.style.letterSpacing = '0.02em';
      em.style.whiteSpace = 'nowrap';
      em.style.opacity = '1';
      em.style.pointerEvents = 'none';
      em.style.boxShadow = '0 8px 18px -10px rgba(20,16,10,0.6)';
      em.style.zIndex = '6';
      tip.append(strong, em);
      btn.append(dot, tip);
      btn.hidden = true;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.performAction(key);
        btn.blur();
      }, { signal });
      btn.addEventListener('pointerenter', () => {
        this.labelHover = key;
        this.applyEffectiveHover();
      }, { signal });
      btn.addEventListener('pointerleave', () => {
        if (this.labelHover === key) this.labelHover = null;
        this.applyEffectiveHover();
      }, { signal });
      this.labelLayer.appendChild(btn);
      this.labels.set(key, btn);
      this.labelCaptions.set(key, em);

      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('data-leader', key);
      line.setAttribute('stroke', 'rgba(168,112,54,0.62)');
      line.setAttribute('stroke-width', '1.1');
      line.setAttribute('stroke-linecap', 'round');
      line.setAttribute('stroke-dasharray', '1.5 3.2');
      line.style.display = 'none';
      svg.appendChild(line);
      const pin = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      pin.setAttribute('data-leader-dot', key);
      pin.setAttribute('r', '2.2');
      pin.setAttribute('fill', '#d79a54');
      pin.setAttribute('stroke', 'rgba(255,250,240,0.95)');
      pin.setAttribute('stroke-width', '1');
      pin.style.display = 'none';
      svg.appendChild(pin);
      this.leaders.set(key, { line, dot: pin });
    }

    // A small luminous paper note that only appears on the desk during the small hours.
    const note = document.createElement('div');
    note.className = 'night-note';
    note.setAttribute('role', 'note');
    note.setAttribute('aria-label', '深夜便签：夜深了，把今天轻轻放下。明天再慢慢来。');
    note.innerHTML =
      '<span class="night-note__star" aria-hidden="true">✦</span>' +
      '<span class="night-note__body">夜深了，<br>把今天轻轻放下。<br><em>明天再慢慢来。</em></span>' +
      '<span class="night-note__sign" aria-hidden="true">—— 留给还没睡的你</span>';
    note.hidden = true;
    this.labelLayer.appendChild(note);
    this.nightNote = note;
  }

  /** True while the requested camera still equals a named shot (i.e. the user has not orbited/zoomed away). */
  private isShotGoal(shot: ShotId): boolean {
    const goal = SHOTS[shot];
    const posDx = this.desiredPos.x - goal.pos[0];
    const posDy = this.desiredPos.y - goal.pos[1];
    const posDz = this.desiredPos.z - goal.pos[2];
    const tgtDx = this.desiredTarget.x - goal.target[0];
    const tgtDy = this.desiredTarget.y - goal.target[1];
    const tgtDz = this.desiredTarget.z - goal.target[2];
    return (
      posDx * posDx + posDy * posDy + posDz * posDz < 1e-4 &&
      tgtDx * tgtDx + tgtDy * tgtDy + tgtDz * tgtDz < 1e-4 &&
      Math.abs(this.desiredFov - goal.fov) < 1e-3
    );
  }

  /** Compact pill styling (inline so it works for any viewport and does not depend on CSS edits). */
  private applyLabelCompactStyle(on: boolean): void {
    for (const [key, btn] of this.labels) {
      btn.style.fontSize = on ? '9.5px' : '';
      btn.style.lineHeight = on ? '1.35' : '';
      btn.style.padding = on ? '3px 7px 3px 6px' : '';
      btn.style.gap = on ? '4px' : '';
      btn.style.letterSpacing = on ? '0.01em' : '';
      btn.dataset.compact = on ? 'true' : '';
      const dot = btn.querySelector<HTMLElement>('.room-anchor__dot');
      if (dot) {
        dot.style.width = on ? '4px' : '';
        dot.style.height = on ? '4px' : '';
        dot.style.boxShadow = on ? 'none' : '';
      }
      const em = this.labelCaptions.get(key);
      if (em) em.style.fontSize = on ? '9.5px' : '10.5px';
      // Widths may change with the style; captions are re-aligned from the cached signature.
      this.tipAlign.delete(key);
    }
  }

  /**
   * A pill-sized night note may sit at a candidate rectangle only when it stays inside the
   * stage, keeps clear of every HUD rect, and does not bury any visible object pin.
   */
  private noteSpotAllowed(box: Box, ui: Box[], raw: RawAnchorPoint[], w: number, h: number): boolean {
    const edge = 8;
    if (box.x1 < edge || box.y1 < edge || box.x2 > w - edge || box.y2 > h - edge) return false;
    for (const u of ui) {
      if (boxesOverlapGap(box, u, 6)) return false;
    }
    for (const r of raw) {
      if (boxHitsPoint(box, r.x, r.y, 10)) return false;
    }
    return true;
  }

  /**
   * Park the late-night note in reliable dead space: bottom-right first, then bottom-left,
   * then horizontally centred. Scanning upward from the bottom keeps it above the HUD.
   */
  private findNoteDock(nw: number, nh: number, ui: Box[], raw: RawAnchorPoint[], w: number, h: number): Box | null {
    if (nw <= 0 || nh <= 0 || w <= nw + 16 || h <= nh + 16) return null;
    // Right, left and centre are preferred; a fine x sweep then covers the free strips between
    // the title card, camera bar and HUD on short landscape stages (e.g. 844x390, 667x375).
    const xs = [w - nw - 16, 16, Math.round((w - nw) / 2)];
    for (let x = Math.floor(w - nw - 16); x >= 8; x -= 4) xs.push(x);
    for (let y = Math.round(h - nh - 16); y >= 8; y -= 4) {
      for (const x of xs) {
        const box: Box = { x1: x, y1: y, x2: x + nw, y2: y + nh };
        if (this.noteSpotAllowed(box, ui, raw, w, h)) return box;
      }
    }
    return null;
  }

  /**
   * Short landscape stages have no room for the full-width note. Shrink it inline (font size,
   * padding, row gap) so the docking search can seat it in a free strip; portrait and desktop
   * keep the original stylesheet sizing untouched.
   */
  private applyNoteCompactStyle(on: boolean): void {
    const el = this.nightNote;
    if (!el) return;
    el.style.maxWidth = on ? '172px' : '';
    el.style.padding = on ? '8px 10px 8px 9px' : '';
    el.style.gap = on ? '6px' : '';
    const body = el.querySelector<HTMLElement>('.night-note__body');
    if (body) {
      body.style.fontSize = on ? '10.5px' : '';
      body.style.lineHeight = on ? '1.6' : '';
    }
    const sign = el.querySelector<HTMLElement>('.night-note__sign');
    if (sign) sign.style.fontSize = on ? '8.5px' : '';
    const star = el.querySelector<HTMLElement>('.night-note__star');
    if (star) star.style.fontSize = on ? '10px' : '';
  }

  private updateLabels(): void {
    const layerRect = this.labelLayer.getBoundingClientRect();
    const w = layerRect.width;
    const h = layerRect.height;
    const state = useRoomStore.getState();
    const hovered = state.hovered;
    if (hovered !== this.appliedHover) this.appliedHover = hovered;
    const hideLeader = (key: InteractiveKey) => {
      const leader = this.leaders.get(key);
      if (!leader) return;
      leader.line.style.display = 'none';
      leader.dot.style.display = 'none';
    };
    if (w <= 0 || h <= 0) {
      for (const btn of this.labels.values()) btn.hidden = true;
      for (const key of this.leaders.keys()) hideLeader(key);
      if (this.nightNote) this.nightNote.hidden = true;
      return;
    }

    // Live HUD rectangles (owned by other components) in layer-local pixels.
    const ui: Box[] = [];
    for (const selector of LABEL_UI_AVOID) {
      const nodes = document.querySelectorAll<HTMLElement>(selector);
      for (const el of Array.from(nodes)) {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) continue;
        if (r.right <= layerRect.left || r.left >= layerRect.right || r.bottom <= layerRect.top || r.top >= layerRect.bottom) continue;
        ui.push({
          x1: r.left - layerRect.left,
          y1: r.top - layerRect.top,
          x2: r.right - layerRect.left,
          y2: r.bottom - layerRect.top,
        });
      }
    }

    // 1) Project every bound object's pin. Visibility rules stay as before, but a slightly wider
    // NDC window lets anchors near the frame edge be pulled fully inside by the layout pass.
    const raw: RawAnchorPoint[] = [];
    for (const key of INTERACTIVE_KEYS) {
      const btn = this.labels.get(key);
      if (!btn) continue;
      const obj = this.bound.get(key);
      let visible = !!obj;
      if (visible && key === 'Window' && this.cutaway.alphaOf('window') < 0.35) visible = false;
      let x = 0;
      let y = 0;
      if (visible && obj) {
        const anchor = INTERACTIVE_HINT[key].anchor;
        this.tmpVec.set(anchor[0], anchor[1], anchor[2]);
        obj.localToWorld(this.tmpVec);
        this.tmpVec.project(this.camera);
        if (this.tmpVec.z < -1 || this.tmpVec.z > 1 || Math.abs(this.tmpVec.x) > 1.22 || Math.abs(this.tmpVec.y) > 1.22) {
          visible = false;
        } else {
          x = (this.tmpVec.x * 0.5 + 0.5) * w;
          y = (-this.tmpVec.y * 0.5 + 0.5) * h;
        }
      }
      if (!visible) {
        btn.hidden = true;
        hideLeader(key);
        continue;
      }
      btn.hidden = false;
      raw.push({ key, x, y });
    }

    // 2) Seat the late-night note first. Docked shots have no trustworthy desk context on screen,
    // so the note goes to reserved dead space; the corridor/free view keeps it resting on the desk.
    let note: Box | null = null;
    if (this.nightNote) {
      const noteEl = this.nightNote;
      if (!state.lateNight) {
        noteEl.hidden = true;
      } else {
        const compactNote = w >= 560 && h < 440;
        if (compactNote !== this.noteCompact) {
          this.noteCompact = compactNote;
          this.applyNoteCompactStyle(compactNote);
        }
        noteEl.hidden = false;
        const nw = noteEl.offsetWidth;
        const nh = noteEl.offsetHeight;
        let spot: Box | null = null;
        const docked = this.isShotGoal('overview') || this.isShotGoal('desk') || this.isShotGoal('top');
        if (!docked && nw > 0 && nh > 0) {
          this.tmpVec.set(0.68, 1.02, -2.26);
          this.tmpVec.project(this.camera);
          if (this.tmpVec.z > -1 && this.tmpVec.z < 1) {
            const px = (this.tmpVec.x * 0.5 + 0.5) * w;
            const py = (-this.tmpVec.y * 0.5 + 0.5) * h;
            const left = Math.min(Math.max(px - nw / 2, 10), w - 10 - nw);
            const top = Math.min(Math.max(py - nh, 10), h - 10 - nh);
            const cand: Box = { x1: left, y1: top, x2: left + nw, y2: top + nh };
            if (this.noteSpotAllowed(cand, ui, raw, w, h)) spot = cand;
          }
        }
        if (!spot) spot = this.findNoteDock(nw, nh, ui, raw, w, h);
        if (spot) {
          note = spot;
          noteEl.style.left = '0px';
          noteEl.style.top = '0px';
          // Top-left anchored box (the old build centred it with translate(-50%, -100%)).
          noteEl.style.transform = `translate3d(${spot.x1.toFixed(1)}px, ${spot.y1.toFixed(1)}px, 0)`;
        } else {
          noteEl.hidden = true;
        }
      }
    }

    // 3) Collision-free label layout. Narrow stages use the compact pill from the start; a desktop
    // stage that cannot fit the regular pills falls back to compact (then tight spacing) instead
    // of hiding or stacking labels.
    let compact = w < 560 || this.compactSticky;
    if (compact !== this.labelCompact) {
      this.labelCompact = compact;
      this.applyLabelCompactStyle(compact);
    }
    const measure = (): Map<InteractiveKey, { w: number; h: number }> => {
      const sizes = new Map<InteractiveKey, { w: number; h: number }>();
      for (const a of raw) {
        const btn = this.labels.get(a.key);
        if (!btn) continue;
        const r = btn.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) sizes.set(a.key, { w: r.width, h: r.height });
      }
      return sizes;
    };
    let sizes = measure();
    let layout: Map<InteractiveKey, LabelSpot> | null = null;
    let compactNow = compact;
    if (!compact) {
      layout = layoutLabels(raw, sizes, w, h, ui, note, LABEL_LAYOUT.normal);
      if (!layout) {
        compact = true;
        compactNow = true;
        this.compactSticky = true;
        this.labelCompact = true;
        this.applyLabelCompactStyle(true);
        sizes = measure();
        layout = layoutLabels(raw, sizes, w, h, ui, note, LABEL_LAYOUT.compact);
        if (!layout) layout = layoutLabels(raw, sizes, w, h, ui, note, LABEL_LAYOUT.tight);
      }
    } else {
      layout = layoutLabels(raw, sizes, w, h, ui, note, LABEL_LAYOUT.compact);
      if (!layout) layout = layoutLabels(raw, sizes, w, h, ui, note, LABEL_LAYOUT.tight);
    }
    if (!layout) {
      // Pathological viewports (e.g. 320x360, where the title card, camera bar and HUD leave no
      // free band for even one pill) cannot seat any label without covering owned UI. Show none
      // rather than painting overlapping pills over the controls; the pins stay on the model and
      // the layout returns on the next resize as soon as space exists.
      layout = new Map();
    }

    // 4) Commit transforms, state classes, leader lines and tooltip alignment.
    for (const a of raw) {
      const btn = this.labels.get(a.key);
      if (!btn) continue;
      const spot = layout.get(a.key);
      if (!spot) {
        btn.hidden = true;
        hideLeader(a.key);
        continue;
      }
      btn.hidden = false;
      const tx = spot.cx - spot.w / 2;
      const ty = spot.cy - spot.h / 2;
      btn.style.left = '0px';
      btn.style.top = '0px';
      btn.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;
      btn.dataset.raw = `${a.x.toFixed(1)},${a.y.toFixed(1)}`;
      btn.dataset.shift = `${(spot.cx - a.x).toFixed(1)},${(spot.cy - a.y).toFixed(1)}`;
      btn.dataset.compact = compactNow ? 'true' : '';
      btn.classList.toggle('is-hovered', hovered === a.key);
      btn.classList.toggle('is-lamp-on', a.key === 'Lamp' && state.lampOn);

      const leader = this.leaders.get(a.key);
      if (leader) {
        const inside = a.x >= tx && a.x <= tx + spot.w && a.y >= ty && a.y <= ty + spot.h;
        if (inside) {
          // The pill still sits on its pin: no leader needed for the unshifted natural position.
          leader.line.style.display = 'none';
          leader.dot.style.display = 'none';
        } else {
          const ex = Math.max(tx, Math.min(a.x, tx + spot.w));
          const ey = Math.max(ty, Math.min(a.y, ty + spot.h));
          leader.line.setAttribute('x1', a.x.toFixed(1));
          leader.line.setAttribute('y1', a.y.toFixed(1));
          leader.line.setAttribute('x2', ex.toFixed(1));
          leader.line.setAttribute('y2', ey.toFixed(1));
          leader.line.style.display = 'inline';
          leader.dot.setAttribute('cx', a.x.toFixed(1));
          leader.dot.setAttribute('cy', a.y.toFixed(1));
          leader.dot.style.display = 'inline';
        }
      }

      const em = this.labelCaptions.get(a.key);
      if (em) {
        const below = ty + spot.h + 34 <= h;
        const align = spot.cx < 100 ? 'start' : spot.cx > w - 100 ? 'end' : 'center';
        const sig = `${below ? 'below' : 'above'}-${align}`;
        if (this.tipAlign.get(a.key) !== sig) {
          this.tipAlign.set(a.key, sig);
          em.style.top = below ? 'calc(100% + 7px)' : 'auto';
          em.style.bottom = below ? 'auto' : 'calc(100% + 7px)';
          em.style.left = align === 'center' ? '50%' : align === 'start' ? '0' : 'auto';
          em.style.right = align === 'end' ? '0' : 'auto';
          em.style.transform = align === 'center' ? 'translateX(-50%)' : 'none';
        }
      }
    }
  }

  /* ================================================================== */
  /* atmosphere / materials                                              */
  /* ================================================================== */

  private applyMaterials(atmosphere: Atmosphere, lampOn: boolean, blend = 1): void {
    if (this.source === 'glb') applyGlbAtmosphere(this.root, atmosphere, lampOn, blend);
    else applyWhiteRoomAtmosphere(this.root, atmosphere, lampOn, blend);
  }

  private updateAtmosphere(dt: number): void {
    const s = useRoomStore.getState();
    const def = ATMO[s.atmosphere];
    const k = 1 - Math.exp(-2.6 * dt);
    // Emissive materials share the same per-frame easing factor as lights,
    // glow, background and exposure instead of snapping on the store update.
    this.applyMaterials(s.atmosphere, s.lampOn, k);
    this.bgColor.lerp(this.tmpColor.setHex(def.bg), k);
    this.hemi.color.lerp(this.tmpColor.setHex(def.hemiSky), k);
    this.hemi.groundColor.lerp(this.tmpColor.setHex(def.hemiGround), k);
    this.hemi.intensity += (def.hemi - this.hemi.intensity) * k;
    this.sun.color.lerp(this.tmpColor.setHex(def.sun), k);
    this.sun.intensity += (def.sunInt - this.sun.intensity) * k;
    this.sun.position.lerp(this.tmpVec.set(...def.sunPos), k);
    this.envIntensity += (def.env - this.envIntensity) * k;
    this.scene.environmentIntensity = this.envIntensity;
    this.renderer.toneMappingExposure += (def.exposure - this.renderer.toneMappingExposure) * k;
    this.ceilA.color.lerp(this.tmpColor.setHex(def.ceilColor), k);
    this.ceilA.intensity += (def.ceil - this.ceilA.intensity) * k;
    this.ceilB.color.copy(this.ceilA.color);
    this.ceilB.intensity = this.ceilA.intensity;
    const lampTarget = s.lampOn ? def.lampOn : s.atmosphere === 'night' ? 0.015 : 0.12;
    this.lampLight.intensity += (lampTarget - this.lampLight.intensity) * k;
    const glowTarget = s.lampOn ? def.glow : 0;
    this.lampGlowMat.opacity += (glowTarget - this.lampGlowMat.opacity) * k;
  }

  /* ================================================================== */
  /* window FX                                                           */
  /* ================================================================== */

  private updateWindowFx(dt: number): void {
    const atmo = useRoomStore.getState().atmosphere;
    this.rainAlpha = damp(this.rainAlpha, atmo === 'rainy' ? 1 : 0, 3.5, dt);
    this.nightAlpha = damp(this.nightAlpha, atmo === 'night' ? 1 : 0, 3.5, dt);
    this.sunAlpha = damp(this.sunAlpha, atmo === 'sunny' ? 1 : 0, 3.5, dt);
    const winVis = this.cutaway.alphaOf('window');

    const rainOpacity = 0.62 * this.rainAlpha * winVis;
    this.rainMat.opacity = rainOpacity;
    this.rain.visible = rainOpacity > 0.012;
    if (this.rain.visible && !this.reduceMotion) {
      const arr = this.rainPositions;
      for (let i = 0; i < this.rainDrops.length; i++) {
        const d = this.rainDrops[i]!;
        d.y -= d.speed * dt;
        if (d.y < -0.6) {
          d.y += 1.2;
          d.x = (Math.random() * 2 - 1) * 0.72;
        }
        const o = i * 6;
        arr[o] = d.x;
        arr[o + 1] = d.y;
        arr[o + 2] = d.z;
        arr[o + 3] = d.x - 0.016;
        arr[o + 4] = d.y + d.len;
        arr[o + 5] = d.z + 0.003;
      }
      const attr = this.rain.geometry.getAttribute('position') as THREE.BufferAttribute;
      attr.needsUpdate = true;
    }
    this.nightRoot.visible = this.nightAlpha * winVis > 0.012;
    this.nightMats.moon.opacity = this.nightAlpha * winVis;
    this.nightMats.halo.opacity = 0.5 * this.nightAlpha * winVis;
    this.nightMats.stars.opacity = 0.85 * this.nightAlpha * winVis;
    this.sunnyGlow.opacity = 0.3 * this.sunAlpha * winVis;
  }

  /* ================================================================== */
  /* drawer / plant / milestones                                         */
  /* ================================================================== */

  private updateDrawer(dt: number): void {
    if (!this.drawerObj) return;
    const open = useRoomStore.getState().drawerOpen;
    const target = this.drawerBaseX + (open ? -0.4 : 0);
    const next = damp(this.drawerObj.position.x, target, 7.5, dt);
    this.drawerObj.position.x = Math.abs(next - target) < 0.0005 ? target : next;
  }

  private buildPlantTiers(): void {
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x5f7d59, roughness: 0.72 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x62825c, roughness: 0.72 });
    const leafLightMat = new THREE.MeshStandardMaterial({ color: 0x89a37c, roughness: 0.72 });
    const makeLeaf = (parent: THREE.Object3D, len: number, light: boolean, x: number, y: number, z: number, rz: number) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), light ? leafLightMat : leafMat);
      mesh.position.set(x, y, z);
      mesh.scale.set(len, 0.008, len * 0.36);
      mesh.rotation.z = rz;
      mesh.castShadow = true;
      parent.add(mesh);
    };
    const makeStem = (parent: THREE.Object3D, height: number, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0062, height, 8), stemMat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      parent.add(mesh);
    };

    const tier2 = new THREE.Group();
    tier2.name = 'PlantTier2';
    makeStem(tier2, 0.19, 0.008, 0.36, 0);
    makeLeaf(tier2, 0.07, false, -0.035, 0.405, 0.008, 0.65);
    makeLeaf(tier2, 0.075, true, 0.048, 0.425, 0.004, -0.55);
    makeLeaf(tier2, 0.06, true, 0.006, 0.46, -0.008, 0.25);
    makeLeaf(tier2, 0.055, false, -0.025, 0.352, -0.012, 0.9);
    tier2.scale.setScalar(0.001);
    tier2.visible = false;
    this.plantGroup.add(tier2);
    this.plantTiers.push({ group: tier2, threshold: 2 });

    const tier3 = new THREE.Group();
    tier3.name = 'PlantTier3';
    makeStem(tier3, 0.18, -0.012, 0.53, 0.006);
    makeLeaf(tier3, 0.085, false, -0.06, 0.535, 0, 0.6);
    makeLeaf(tier3, 0.09, true, 0.055, 0.56, 0.008, -0.6);
    makeLeaf(tier3, 0.075, true, 0.0, 0.605, 0.0, 0.15);
    makeLeaf(tier3, 0.07, false, 0.02, 0.515, -0.012, -0.95);
    tier3.scale.setScalar(0.001);
    tier3.visible = false;
    this.plantGroup.add(tier3);
    this.plantTiers.push({ group: tier3, threshold: 3 });
  }

  private updatePlant(dt: number, elapsed: number): void {
    const stage = plantStageFor(useRoomStore.getState().focusSeconds);
    if (stage !== this.plantStage) this.plantStage = stage;
    for (const tier of this.plantTiers) {
      const target = stage >= tier.threshold ? 1 : 0;
      let sc = tier.group.scale.x;
      sc = damp(sc, target, 4.2, dt);
      if (Math.abs(sc - target) < 0.004) sc = target;
      tier.group.scale.setScalar(Math.max(0.001, sc));
      tier.group.visible = sc > 0.02;
    }
    this.plantGroup.rotation.z = Math.sin(elapsed * 0.85) * 0.014 * (stage >= 2 ? 1 : 0.4);
    this.plantGroup.rotation.x = Math.sin(elapsed * 0.63 + 0.8) * 0.008;
  }

  private buildMilestone(m: Milestone): THREE.Group | null {
    if (!m.slotId) return null;
    const slot = SLOT_BY_ID.get(m.slotId as SlotId);
    if (!slot) return null;
    const g = new THREE.Group();
    g.name = `Growth_${m.id}`;
    g.position.set(slot.position[0], slot.position[1], slot.position[2]);
    g.userData.bornAt = performance.now();

    const base = new THREE.Color(m.color || '#C9774F');
    const matte = (c: THREE.ColorRepresentation, rough = 0.72, extra: THREE.MeshStandardMaterialParameters = {}) =>
      new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0, ...extra });
    const add = (
      geo: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number,
      rx = 0, ry = 0, rz = 0,
    ) => {
      const mesh = new THREE.Mesh(geo, material);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
      return mesh;
    };

    switch (m.meshType) {
      case 'books': {
        const zs = [-0.07, -0.02, 0.036];
        const heights = [0.185, 0.165, 0.198];
        const widths = [0.11, 0.122, 0.1];
        const tilts = [0.035, 0, -0.03];
        const cols = [base.clone(), base.clone().offsetHSL(0.025, -0.06, 0.12), new THREE.Color('#e8d9c2')];
        for (let i = 0; i < 3; i++) {
          const bg = new THREE.Group();
          bg.position.set(-0.022, 0, zs[i]!);
          bg.rotation.z = tilts[i]!;
          const h = heights[i]!;
          const wd = widths[i]!;
          const cover = new THREE.Mesh(new THREE.BoxGeometry(wd, h, 0.043), matte(cols[i]!, 0.78));
          cover.position.y = h / 2;
          cover.castShadow = true;
          cover.receiveShadow = true;
          bg.add(cover);
          const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.005, h * 0.22, 0.045), matte('#f3ead9', 0.82));
          stripe.position.set(-wd / 2 - 0.001, h * 0.74, 0);
          bg.add(stripe);
          g.add(bg);
        }
        break;
      }
      case 'frame': {
        const fg = new THREE.Group();
        fg.rotation.z = -0.12;
        g.add(fg);
        const frameMat = matte(base, 0.48, { metalness: 0.2, roughness: 0.42 });
        const addF = (w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) => {
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
          mesh.position.set(x, y, z);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          fg.add(mesh);
          return mesh;
        };
        addF(0.024, 0.17, 0.148, frameMat, 0, 0.085, 0);
        addF(0.008, 0.126, 0.104, matte('#f5eee0', 0.86), -0.015, 0.09, 0);
        addF(0.006, 0.058, 0.072, matte(base.clone().offsetHSL(0, -0.12, 0.32), 0.52, { metalness: 0.08 }), -0.02, 0.1, 0);
        addF(0.004, 0.012, 0.04, matte('#f5eee0', 0.8), -0.0235, 0.055, -0.005);
        break;
      }
      case 'sprout': {
        add(new THREE.CylinderGeometry(0.038, 0.03, 0.058, 20), matte('#e4d7c2', 0.55), 0, 0.029, 0);
        add(new THREE.CylinderGeometry(0.031, 0.031, 0.006, 20), matte('#4a3a2c', 0.95), 0, 0.059, 0);
        add(new THREE.CylinderGeometry(0.003, 0.004, 0.12, 8), matte('#5f7d59', 0.72), 0.004, 0.112, 0);
        const makeLeaf = (x: number, y: number, z: number, len: number, rz: number, ry: number, light: boolean) => {
          const mesh = add(
            new THREE.SphereGeometry(1, 14, 10),
            matte(light ? '#90a77f' : '#66865f', 0.72),
            x, y, z, 0, ry, rz,
          );
          mesh.scale.set(len, 0.007, len * 0.35);
        };
        makeLeaf(-0.03, 0.148, 0.004, 0.036, 0.55, -0.3, false);
        makeLeaf(0.036, 0.163, -0.004, 0.04, -0.5, 0.3, true);
        makeLeaf(0.004, 0.189, 0.01, 0.032, 0.15, 0, true);
        makeLeaf(-0.012, 0.174, -0.02, 0.03, 0.8, 0.6, false);
        add(new THREE.SphereGeometry(0.011, 12, 8), matte(base, 0.55), 0, 0.185, 0);
        break;
      }
      case 'orb':
      default: {
        add(new THREE.CylinderGeometry(0.048, 0.058, 0.02, 24), matte('#b99260', 0.5, { metalness: 0.35 }), 0, 0.01, 0);
        const orb = add(
          new THREE.SphereGeometry(0.06, 28, 20),
          matte(base, 0.16, { metalness: 0.22, roughness: 0.16, transparent: true, opacity: 0.86, emissive: base, emissiveIntensity: 0.55 }),
          0, 0.082, 0,
        );
        orb.castShadow = false;
        const core = add(
          new THREE.SphereGeometry(0.026, 16, 12),
          new THREE.MeshBasicMaterial({ color: base.clone().lerp(new THREE.Color('#ffffff'), 0.55), toneMapped: false }),
          0, 0.082, 0,
        );
        core.castShadow = false;
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({
          map: this.glowTexture, color: base, transparent: true, opacity: 0.4, depthWrite: false,
          blending: THREE.AdditiveBlending,
        }));
        halo.position.set(0, 0.082, 0);
        halo.scale.set(0.24, 0.24, 0.24);
        g.add(halo);
        break;
      }
    }
    return g;
  }

  private syncMilestones(list: Milestone[]): void {
    const wanted = new Set(list.map((m) => m.id));
    for (const [id, obj] of [...this.milestoneObjs]) {
      if (!wanted.has(id)) {
        this.milestonesRoot.remove(obj);
        this.disposeObject(obj);
        this.milestoneObjs.delete(id);
      }
    }
    for (const m of list) {
      if (this.milestoneObjs.has(m.id)) continue;
      const obj = this.buildMilestone(m);
      if (!obj) continue;
      this.milestonesRoot.add(obj);
      this.milestoneObjs.set(m.id, obj);
    }
  }

  private disposeObject(root: THREE.Object3D): void {
    root.traverse((obj) => {
      const anyObj = obj as unknown as { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
      anyObj.geometry?.dispose();
      const mats = Array.isArray(anyObj.material) ? anyObj.material : anyObj.material ? [anyObj.material] : [];
      for (const m of mats) m.dispose();
    });
  }

  private updateMilestones(now: number): void {
    if (this.reduceMotion) {
      for (const obj of this.milestoneObjs.values()) {
        if (obj.scale.x !== 1) obj.scale.setScalar(1);
      }
      return;
    }
    for (const obj of this.milestoneObjs.values()) {
      const born = (obj.userData.bornAt as number) ?? 0;
      const age = (now - born) / 1000;
      if (age < 0.75) {
        const t = Math.max(0, age / 0.75);
        const c1 = 1.70158;
        const c3 = c1 + 1;
        const s = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
        obj.scale.setScalar(Math.max(0.001, s));
      } else if (obj.scale.x !== 1) {
        obj.scale.setScalar(1);
      }
    }
  }

  /* ================================================================== */
  /* frame loop                                                          */
  /* ================================================================== */

  private updateHoverGlow(dt: number): void {
    const hovered = useRoomStore.getState().hovered;
    const target = hovered && !this.pointerDown ? 0.55 : 0;
    if (hovered && target > 0) {
      const obj = this.bound.get(hovered);
      if (obj && !(hovered === 'Window' && this.cutaway.alphaOf('window') < 0.35)) {
        const anchor = INTERACTIVE_HINT[hovered].anchor;
        this.tmpVec.set(anchor[0], anchor[1], anchor[2]);
        obj.localToWorld(this.tmpVec);
        this.hoverGlow.position.copy(this.tmpVec);
      }
    }
    this.hoverGlowMat.opacity = damp(this.hoverGlowMat.opacity, target, 12, Math.min(dt, 0.05));
  }

  private frame = (now: number) => {
    if (this.destroyed) return;
    if (!this.reduceMotion) this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const elapsed = now / 1000;

    this.updateCamera(dt);
    this.cutaway.update(dt, this.camera.position);
    this.updateAtmosphere(dt);
    this.updateDrawer(dt);
    this.root.updateMatrixWorld(true);
    this.updateWindowFx(dt);
    this.updatePlant(dt, elapsed);
    this.updateMilestones(now);
    this.updateHoverGlow(dt);
    this.updateLabels();

    this.renderer.render(this.scene, this.camera);
  };

  /* ================================================================== */
  /* cleanup                                                             */
  /* ================================================================== */

  dispose(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.raf !== null) cancelAnimationFrame(this.raf);
    if (this.stillRaf !== null) cancelAnimationFrame(this.stillRaf);
    this.motionQuery.removeEventListener('change', this.onMotionPreference);
    this.listeners.abort();
    this.labelAbort.abort();
    this.resizeObserver.disconnect();
    this.unsubscribe();
    this.cutaway.dispose();
    for (const btn of this.labels.values()) btn.remove();
    this.labels.clear();
    this.labelCaptions.clear();
    this.leaders.clear();
    this.leaderSvg?.remove();
    this.leaderSvg = null;
    this.tipAlign.clear();
    this.labelCompact = false;
    this.compactSticky = false;
    this.nightNote?.remove();
    this.nightNote = null;
    if (useRoomStore.getState().hovered !== null) useRoomStore.getState().setHovered(null);

    this.disposeObject(this.scene);
    this.glowTexture.dispose();
    this.envTexture.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }
}
