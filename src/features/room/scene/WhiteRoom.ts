import * as THREE from 'three';
import type { Atmosphere } from '../types';

/**
 * A hand-built white-model / clay fallback of the room. It mirrors the measured layout of the
 * delivered dorm GLB (east-south and west-north desk lofts, two double bunks, entry, north
 * window + blown-out bathroom nook) so every interaction, camera shot and the cutaway keep
 * working even when the detailed model cannot be loaded. All parts are procedural and local.
 */
export function createWhiteRoom(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'DormScene_WhiteModel';

  const M = (color: number, rough = 0.82, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra });

  const mat = {
    wall: M(0xf1e8da, 0.94, { name: 'M_WallPaint' }),
    trim: M(0xf7f1e6, 0.62, { name: 'Fall_Trim' }),
    wood: M(0xc6a377, 0.62, { name: 'Fall_Oak' }),
    woodDark: M(0xa98560, 0.64, { name: 'Fall_OakDark' }),
    shelf: M(0xb99769, 0.6, { name: 'Fall_ShelfOak' }),
    floor: M(0xd9c5a7, 0.86, { name: 'Fall_Floor' }),
    rug: M(0xc7b8a2, 0.96, { name: 'Fall_Rug' }),
    rugEdge: M(0x9c8a74, 0.96, { name: 'Fall_RugEdge' }),
    frame: M(0xdccdb8, 0.58, { name: 'Fall_BedFrame' }),
    metal: M(0x494744, 0.38, { metalness: 0.7, name: 'Fall_Metal' }),
    brass: M(0xc49a5a, 0.32, { metalness: 0.8, name: 'Fall_Brass' }),
    mattress: M(0xf5efe4, 0.9, { name: 'Fall_Mattress' }),
    pillow: M(0xf3ecdf, 0.92, { name: 'Fall_Pillow' }),
    blanket: M(0xe8dac4, 0.94, { name: 'Fall_Blanket' }),
    duvetES: M(0x7f9bb0, 0.94, { name: 'Fall_DuvetBlue' }),
    duvetEN: M(0xa3b29a, 0.94, { name: 'Fall_DuvetSage' }),
    duvetWS: M(0xd3b99c, 0.94, { name: 'Fall_DuvetOat' }),
    duvetWN: M(0xc28f7d, 0.94, { name: 'Fall_DuvetClay' }),
    duvetESLo: M(0xa9bccb, 0.94, { name: 'Fall_DuvetBlueLo' }),
    duvetENLo: M(0xc4cdb7, 0.94, { name: 'Fall_DuvetSageLo' }),
    duvetWSLo: M(0xe0cdb5, 0.94, { name: 'Fall_DuvetOatLo' }),
    duvetWNLo: M(0xd5b3a4, 0.94, { name: 'Fall_DuvetClayLo' }),
    ceramic: M(0xdccab4, 0.55, { name: 'Fall_Ceramic' }),
    ceramicBlue: M(0x9db7c8, 0.36, { name: 'Fall_CeramicBlue' }),
    soil: M(0x49392c, 0.95, { name: 'Fall_Soil' }),
    leaf: M(0x5f7d59, 0.75, { name: 'Fall_Leaf' }),
    leafLight: M(0x839b72, 0.75, { name: 'Fall_LeafLight' }),
    paper: M(0xf2ead9, 0.86, { name: 'Fall_Paper' }),
    ink: M(0x2e333a, 0.55, { name: 'Fall_Ink' }),
    bookSage: M(0x6f8579, 0.78, { name: 'Fall_BookSage' }),
    bookClay: M(0xb5715a, 0.78, { name: 'Fall_BookClay' }),
    glass: M(0xd9ecf7, 0.08, { name: 'M_Glass', transparent: true, opacity: 0.18, depthWrite: false }),
    lampShade: M(0xffe1b5, 0.55, { name: 'DECOR_memission_roomlamp', emissive: 0xffac5c, emissiveIntensity: 1.4 }),
    lampBulb: new THREE.MeshBasicMaterial({ color: 0xffe8c2, name: 'Fall_LampBulb' }),
    staticShade: M(0xf0ddc0, 0.6, { name: 'Fall_StaticShade', emissive: 0xffb36b, emissiveIntensity: 0.8 }),
    ceilGlow: M(0xfff4e0, 0.45, { name: 'M_Emit_LED', emissive: 0xffe2b5, emissiveIntensity: 1.2 }),
  };
  (mat.lampShade.userData as Record<string, unknown>).__fallbackLampShade = true;
  (mat.ceilGlow.userData as Record<string, unknown>).__fallbackCeil = true;
  (mat.staticShade.userData as Record<string, unknown>).__fallbackStaticLamp = true;

  const addBox = (
    parent: THREE.Object3D, w: number, h: number, d: number, material: THREE.Material,
    x: number, y: number, z: number, name?: string,
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (name) mesh.name = name;
    parent.add(mesh);
    return mesh;
  };
  const addCyl = (
    parent: THREE.Object3D, rTop: number, rBottom: number, h: number, material: THREE.Material,
    x: number, y: number, z: number, radial = 20, open = false,
  ) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, radial, 1, open), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const addSphere = (
    parent: THREE.Object3D, r: number, material: THREE.Material, x: number, y: number, z: number,
    sx = 1, sy = 1, sz = 1,
  ) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const group = (parent: THREE.Object3D, name: string, x = 0, y = 0, z = 0) => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };

  /* ---------------- shell: floor, walls, ceiling ---------------- */
  addBox(root, 3.5, 0.06, 6.5, mat.floor, 0, -0.03, -3.25, 'Floor_Main_White');
  // A woven runner down the aisle gives the clay model a warmer centre.
  addBox(root, 1.02, 0.016, 3.55, mat.rugEdge, 0, 0.006, -3.2);
  addBox(root, 0.94, 0.02, 3.47, mat.rug, 0, 0.012, -3.2);

  const wallSouth = group(root, 'Wall_South');
  addBox(wallSouth, 1.3, 2.8, 0.14, mat.wall, -1.1, 1.4, 0.07);
  addBox(wallSouth, 1.3, 2.8, 0.14, mat.wall, 1.1, 1.4, 0.07);
  addBox(wallSouth, 0.9, 0.75, 0.14, mat.wall, 0, 2.425, 0.07);
  const entry = group(wallSouth, 'Entry_White');
  addBox(entry, 0.86, 2.04, 0.045, mat.trim, 0, 1.02, 0.04);
  addBox(entry, 0.36, 0.46, 0.012, mat.wall, -0.19, 1.42, 0.016);
  addBox(entry, 0.36, 0.46, 0.012, mat.wall, 0.19, 1.42, 0.016);
  addBox(entry, 0.36, 0.62, 0.012, mat.wall, -0.19, 0.62, 0.016);
  addBox(entry, 0.36, 0.62, 0.012, mat.wall, 0.19, 0.62, 0.016);
  addBox(entry, 0.026, 0.12, 0.035, mat.metal, 0.33, 1.0, -0.02);
  addBox(entry, 0.11, 0.024, 0.03, mat.metal, 0.375, 1.0, -0.04);
  addBox(wallSouth, 1.0, 0.1, 0.16, mat.trim, 0, 0.05, 0.03);

  const wallNorth = group(root, 'Wall_North');
  addBox(wallNorth, 1.6, 1.15, 0.13, mat.wall, -0.6, 0.575, -6.435);
  addBox(wallNorth, 1.6, 0.35, 0.13, mat.wall, -0.6, 2.625, -6.435);
  addBox(wallNorth, 0.35, 2.8, 0.13, mat.wall, -1.575, 1.4, -6.435);
  addBox(wallNorth, 1.55, 2.8, 0.13, mat.wall, 0.975, 1.4, -6.435);
  addBox(wallNorth, 1.74, 0.04, 0.2, mat.trim, -0.6, 1.13, -6.42);
  addBox(wallNorth, 1.8, 0.16, 0.055, mat.trim, -0.6, 0.08, -6.36);

  const wallEast = group(root, 'Wall_East');
  addBox(wallEast, 0.11, 2.8, 5.2, mat.wall, 1.805, 1.4, -2.55);
  addBox(wallEast, 0.035, 0.11, 5.2, mat.trim, 1.752, 0.055, -2.55);
  const wallBR = group(root, 'Wall_BR_Group');
  addBox(wallBR, 0.11, 2.8, 1.3, mat.wall, 2.165, 1.4, -5.79);
  addBox(wallBR, 1.8, 2.8, 0.1, mat.wall, 1.385, 1.4, -6.54);
  addBox(wallBR, 1.8, 2.8, 0.1, mat.wall, 1.385, 1.4, -5.1);
  addBox(wallBR, 0.1, 2.8, 0.6, mat.wall, 0.55, 1.4, -6.12);
  addBox(wallBR, 0.1, 2.8, 0.13, mat.wall, 0.55, 1.4, -5.175);
  addBox(wallBR, 0.1, 0.75, 0.62, mat.wall, 0.55, 2.425, -5.56);
  const wallWest = group(root, 'Wall_West');
  addBox(wallWest, 0.11, 2.8, 6.7, mat.wall, -1.805, 1.4, -3.15);
  addBox(wallWest, 0.035, 0.11, 6.5, mat.trim, -1.752, 0.055, -3.25);

  const ceiling = group(root, 'Ceiling_Group');
  addBox(ceiling, 3.72, 0.08, 6.7, mat.trim, 0, 2.85, -3.15);
  addBox(ceiling, 0.5, 0.09, 1.5, mat.trim, 1.45, 2.84, -5.8);
  for (const [x, z] of [[0, -2.0], [0, -4.15], [-1.1, -5.68]] as const) {
    addCyl(ceiling, 0.215, 0.215, 0.035, mat.trim, x, 2.795, z, 28);
    addCyl(ceiling, 0.18, 0.18, 0.018, mat.ceilGlow, x, 2.773, z, 28);
  }
  addCyl(ceiling, 0.18, 0.18, 0.018, mat.ceilGlow, 1.33, 2.76, -5.79, 24);

  /* ---------------- loft beds ---------------- */
  interface Column {
    id: string; x: number; z: number; lower: boolean; hasDesk: boolean; duvet: THREE.Material; lowerDuvet?: THREE.Material;
  }
  const columns: Column[] = [
    { id: 'ES', x: 1.22, z: -1.745, lower: false, hasDesk: true, duvet: mat.duvetES },
    { id: 'EN', x: 1.22, z: -3.795, lower: true, hasDesk: false, duvet: mat.duvetEN, lowerDuvet: mat.duvetENLo },
    { id: 'WS', x: -1.22, z: -1.745, lower: true, hasDesk: false, duvet: mat.duvetWS, lowerDuvet: mat.duvetWSLo },
    { id: 'WN', x: -1.22, z: -3.795, lower: false, hasDesk: true, duvet: mat.duvetWN },
  ];
  const mattressY = 1.455;
  const lowerMattressY = 0.44;
  for (const col of columns) {
    const g = group(root, `Fall_Loft_${col.id}`);
    const inward = col.x > 0 ? -1 : 1;
    const aisleX = col.x + inward * 0.455;
    for (const sx of [-0.45, 0.45]) for (const sz of [-0.71, 0.71]) {
      addBox(g, 0.05, 2.06, 0.05, mat.frame, col.x + sx, 1.03, col.z + sz);
    }
    // upper deck
    addBox(g, 0.93, 0.06, 1.46, mat.frame, col.x, 1.385, col.z);
    addBox(g, 0.86, 0.11, 1.34, mat.mattress, col.x, mattressY, col.z);
    addBox(g, 0.64, 0.09, 0.32, mat.pillow, col.x + inward * 0.03, mattressY + 0.095, col.z + 0.45);
    addBox(g, 0.86, 0.1, 1.02, col.duvet, col.x - inward * 0.01, mattressY + 0.1, col.z - 0.15);
    addBox(g, 0.88, 0.035, 0.18, mat.blanket, col.x - inward * 0.01, mattressY + 0.162, col.z - 0.5);
    // top frame
    for (const sx of [-0.45, 0.45]) addBox(g, 0.045, 0.045, 1.46, mat.frame, col.x + sx, 2.035, col.z);
    for (const sz of [-0.71, 0.71]) addBox(g, 0.93, 0.045, 0.045, mat.frame, col.x, 2.035, col.z + sz);
    // guard rail on the aisle side + at the head
    addBox(g, 0.035, 0.035, 1.3, mat.woodDark, aisleX, 1.78, col.z);
    for (const dz of [-0.6, -0.2, 0.2, 0.6]) addBox(g, 0.03, 0.33, 0.03, mat.woodDark, aisleX, 1.61, col.z + dz);
    addBox(g, 0.8, 0.035, 0.035, mat.woodDark, col.x, 1.78, col.z - 0.7);
    for (const dx of [-0.35, 0, 0.35]) addBox(g, 0.03, 0.33, 0.03, mat.woodDark, col.x + dx, 1.61, col.z - 0.7);
    // ladder (four rungs), attached to the aisle edge
    const ladX = col.x + inward * 0.43;
    const ladZ = col.z - 0.2;
    for (const dz of [-0.19, 0.19]) addBox(g, 0.04, 1.72, 0.04, mat.woodDark, ladX, 1.08, ladZ + dz);
    for (let i = 0; i < 4; i++) addBox(g, 0.045, 0.035, 0.4, mat.woodDark, ladX, 0.5 + i * 0.37, ladZ);

    if (col.lower && col.lowerDuvet) {
      addBox(g, 0.93, 0.06, 1.46, mat.frame, col.x, 0.37, col.z);
      addBox(g, 0.86, 0.11, 1.34, mat.mattress, col.x, lowerMattressY, col.z);
      addBox(g, 0.64, 0.09, 0.32, mat.pillow, col.x + inward * 0.03, lowerMattressY + 0.095, col.z + 0.45);
      addBox(g, 0.86, 0.1, 1.02, col.lowerDuvet, col.x - inward * 0.01, lowerMattressY + 0.1, col.z - 0.15);
      addBox(g, 0.88, 0.035, 0.18, mat.blanket, col.x - inward * 0.01, lowerMattressY + 0.162, col.z - 0.5);
      addBox(g, 0.035, 0.035, 1.2, mat.woodDark, aisleX, 0.84, col.z);
      for (const dz of [-0.55, 0, 0.55]) addBox(g, 0.03, 0.37, 0.03, mat.woodDark, aisleX, 0.64, col.z + dz);
    }
  }

  /* ---------------- desks & stools ---------------- */
  const buildDesk = (name: string, cx: number, cz: number, xNear: number) => {
    const g = group(root, name);
    addBox(g, 0.75, 0.032, 1.9, mat.wood, cx, 0.734, cz);
    addBox(g, 0.68, 0.1, 1.8, mat.wood, cx, 0.66, cz);
    for (const sx of [-0.33, 0.33]) for (const sz of [-0.9, 0.9]) addBox(g, 0.05, 0.72, 0.05, mat.woodDark, cx + sx, 0.36, cz + sz);
    addBox(g, 0.03, 0.44, 1.76, mat.trim, cx + (cx > 0 ? 0.34 : -0.34), 0.32, cz);
    // open cubby above the drawer
    addBox(g, 0.02, 0.11, 0.5, mat.woodDark, xNear, 0.61, cz - 0.48);
    return g;
  };
  buildDesk('Fall_Desk_ES', 1.095, -1.975, 0.755);
  buildDesk('Fall_Desk_WN', -1.095, -4.025, -0.755);
  // a pair of stacked storage boxes under the lower bunks adds useful life to the white model
  addBox(root, 0.36, 0.3, 0.58, mat.ceramic, 1.06, 0.15, -4.42);
  addBox(root, 0.34, 0.08, 0.55, mat.ceramicBlue, 1.06, 0.34, -4.42);
  addBox(root, 0.36, 0.3, 0.58, mat.ceramic, -1.06, 0.15, -1.12);
  addBox(root, 0.34, 0.08, 0.55, mat.bookClay, -1.06, 0.34, -1.12);

  const stool = (x: number, z: number) => {
    const g = group(root, 'Fall_Stool');
    addCyl(g, 0.18, 0.18, 0.055, mat.duvetES, x, 0.46, z, 28);
    for (const [sx, sz] of [[-0.11, -0.11], [0.11, -0.11], [-0.11, 0.11], [0.11, 0.11]] as const) {
      addCyl(g, 0.012, 0.012, 0.44, mat.metal, x + sx, 0.23, z + sz, 8);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.008, 6, 24), mat.metal);
    ring.position.set(x, 0.18, z);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  };
  stool(0.48, -1.3);
  stool(-0.48, -4.05);

  /* ---------------- wardrobes near the door ---------------- */
  for (const side of [-1, 1] as const) {
    const g = group(root, side > 0 ? 'Fall_Ward_E' : 'Fall_Ward_W');
    const x = side * 1.36;
    addBox(g, 0.66, 1.86, 0.42, mat.trim, x, 0.96, -0.32);
    addBox(g, 0.31, 1.76, 0.02, mat.wood, x - 0.165, 0.96, -0.535);
    addBox(g, 0.31, 1.76, 0.02, mat.wood, x + 0.165, 0.96, -0.535);
    addBox(g, 0.018, 0.2, 0.025, mat.brass, x - 0.03, 0.98, -0.555);
    addBox(g, 0.018, 0.2, 0.025, mat.brass, x + 0.03, 0.98, -0.555);
    addBox(g, 0.68, 0.05, 0.44, mat.woodDark, x, 1.915, -0.32);
  }

  /* ---------------- interactive: east-south desk lamp ---------------- */
  const lamp = group(root, 'Interactive_Lamp', 1.3, 0.75, -2.76);
  addCyl(lamp, 0.082, 0.09, 0.026, mat.metal, 0, 0.013, 0, 24);
  addCyl(lamp, 0.012, 0.014, 0.27, mat.brass, 0, 0.16, 0, 12);
  addCyl(lamp, 0.062, 0.138, 0.18, mat.lampShade, 0, 0.3, 0, 24, true);
  const bulb = addSphere(lamp, 0.04, mat.lampBulb, 0, 0.255, 0);
  bulb.castShadow = false;
  addCyl(lamp, 0.03, 0.03, 0.014, mat.brass, 0, 0.39, 0, 16);

  /* ---------------- interactive: notebook & pen ---------------- */
  const notebook = group(root, 'Interactive_Notebook', 1.03, 0.75, -2.08);
  notebook.rotation.y = 0.22;
  addBox(notebook, 0.17, 0.012, 0.245, mat.bookSage, 0, 0.008, 0);
  addBox(notebook, 0.156, 0.014, 0.226, mat.paper, 0.006, 0.021, 0);
  addBox(notebook, 0.17, 0.012, 0.245, mat.bookSage, 0, 0.034, 0);
  addBox(notebook, 0.012, 0.004, 0.19, mat.bookClay, 0.035, 0.044, 0.02);
  addBox(notebook, 0.055, 0.002, 0.05, mat.trim, -0.02, 0.041, -0.055);
  const pen = addCyl(notebook, 0.0065, 0.0065, 0.152, mat.ink, 0.102, 0.012, 0.05, 10);
  pen.rotation.z = Math.PI / 2;
  pen.rotation.y = 0.12;
  addCyl(notebook, 0.007, 0.007, 0.014, mat.brass, 0.157, 0.012, 0.06, 10).rotation.z = Math.PI / 2;

  /* ---------------- interactive: plant ---------------- */
  const plant = group(root, 'Interactive_Plant', 1.215, 0.75, -1.3);
  addCyl(plant, 0.075, 0.056, 0.115, mat.ceramic, 0, 0.0575, 0, 24);
  addCyl(plant, 0.066, 0.066, 0.012, mat.soil, 0, 0.106, 0, 24);
  addCyl(plant, 0.007, 0.008, 0.23, mat.leaf, -0.01, 0.215, 0.005, 8);
  addCyl(plant, 0.006, 0.006, 0.18, mat.leaf, 0.025, 0.19, -0.02, 8).rotation.z = -0.28;
  addCyl(plant, 0.006, 0.006, 0.16, mat.leaf, -0.03, 0.17, 0.02, 8).rotation.z = 0.4;
  const leafSpots: [number, number, number, number, number, boolean][] = [
    [-0.055, 0.25, 0.012, 0.34, 0.16, false],
    [0.05, 0.235, -0.018, 0.38, 0.15, true],
    [-0.012, 0.305, 0.012, 0.24, 0.13, true],
    [0.045, 0.17, 0.02, 0.3, 0.14, false],
    [-0.06, 0.155, -0.02, 0.3, 0.15, true],
    [0.005, 0.21, -0.04, 0.28, 0.13, false],
  ];
  for (const [lx, ly, lz, rot, len, light] of leafSpots) {
    const leaf = addSphere(plant, 1, light ? mat.leafLight : mat.leaf, lx, ly, lz, len, 0.012, 0.065);
    leaf.rotation.z = rot;
    leaf.rotation.y = lx > 0 ? 0.3 : -0.3;
  }

  /* ---------------- west-north desk decor (not interactive) ---------------- */
  const lampW = group(root, 'Fall_Lamp_W', -1.3, 0.75, -4.76);
  addCyl(lampW, 0.07, 0.078, 0.024, mat.metal, 0, 0.012, 0, 20);
  addCyl(lampW, 0.011, 0.013, 0.25, mat.brass, 0, 0.15, 0, 10);
  addCyl(lampW, 0.06, 0.125, 0.165, mat.staticShade, 0, 0.285, 0, 20, true);
  const notebookW = group(root, 'Fall_Notebook_W', -1.02, 0.75, -3.74);
  notebookW.rotation.y = -0.18;
  addBox(notebookW, 0.17, 0.012, 0.245, mat.bookClay, 0, 0.008, 0);
  addBox(notebookW, 0.156, 0.014, 0.226, mat.paper, 0.006, 0.021, 0);
  addBox(notebookW, 0.17, 0.012, 0.245, mat.bookClay, 0, 0.034, 0);
  const plantW = group(root, 'Fall_Plant_W', -0.93, 0.75, -4.735);
  addCyl(plantW, 0.062, 0.046, 0.095, mat.ceramicBlue, 0, 0.048, 0, 20);
  addCyl(plantW, 0.005, 0.006, 0.16, mat.leaf, 0, 0.155, 0, 8);
  addSphere(plantW, 1, mat.leaf, -0.04, 0.21, 0, 0.13, 0.012, 0.055).rotation.z = 0.5;
  addSphere(plantW, 1, mat.leafLight, 0.04, 0.235, 0.01, 0.13, 0.012, 0.055).rotation.z = -0.45;
  addSphere(plantW, 1, mat.leaf, 0.0, 0.26, -0.01, 0.11, 0.012, 0.05).rotation.z = 0.1;
  // a mug & playful static trinkets
  addCyl(root, 0.042, 0.036, 0.09, mat.ceramicBlue, 1.31, 0.795, -2.55, 20);
  const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 8, 18), mat.ceramicBlue);
  mugHandle.position.set(1.36, 0.80, -2.55);
  root.add(mugHandle);
  const books = group(root, 'Fall_StaticBooks');
  addBox(books, 0.2, 0.032, 0.27, mat.bookClay, 1.35, 0.767, -1.82);
  addBox(books, 0.19, 0.03, 0.25, mat.bookSage, 1.35, 0.8, -1.82);
  addBox(books, 0.18, 0.026, 0.23, mat.paper, 1.35, 0.829, -1.82);

  /* ---------------- interactive: drawer under ES desk ---------------- */
  const drawer = group(root, 'Interactive_Drawer', 0.8, 0.652, -1.975);
  addBox(drawer, 0.385, 0.105, 0.51, mat.wood, 0.17, -0.004, 0);
  addBox(drawer, 0.028, 0.118, 0.555, mat.woodDark, -0.041, 0.003, 0);
  addBox(drawer, 0.016, 0.014, 0.07, mat.metal, -0.064, 0.002, 0);
  addBox(drawer, 0.035, 0.035, 0.035, mat.brass, -0.074, 0.002, 0);

  /* ---------------- interactive: bookshelf above ES desk ---------------- */
  const shelf = group(root, 'Interactive_Bookshelf', 1.6, 0.76, -1.975);
  addBox(shelf, 0.23, 0.022, 1.852, mat.shelf, -0.01, -0.745, 0);
  addBox(shelf, 0.23, 0.022, 1.852, mat.shelf, -0.01, -0.329, 0);
  addBox(shelf, 0.23, 0.022, 1.852, mat.shelf, -0.01, 0.091, 0);
  addBox(shelf, 0.23, 0.022, 1.852, mat.shelf, -0.01, 0.441, 0);
  addBox(shelf, 0.23, 0.022, 1.852, mat.shelf, -0.01, 0.749, 0);
  addBox(shelf, 0.012, 1.52, 1.852, mat.shelf, 0.109, 0, 0);
  addBox(shelf, 0.23, 1.52, 0.024, mat.shelf, -0.01, 0, 0.926);
  addBox(shelf, 0.23, 1.52, 0.024, mat.shelf, -0.01, 0, -0.926);
  addBox(shelf, 0.214, 1.468, 0.024, mat.shelf, -0.01, 0, 0.313);
  addBox(shelf, 0.214, 1.468, 0.024, mat.shelf, -0.01, 0, -0.313);
  // shelf sides extend to the floor as the real tall bookcase does
  addBox(shelf, 0.23, 0.012, 1.852, mat.woodDark, -0.01, -0.754, 0);

  /* ---------------- interactive: north window ---------------- */
  const windowGroup = group(root, 'Interactive_Window', -0.6, 1.8, -6.4);
  addBox(windowGroup, 1.66, 0.055, 0.11, mat.trim, 0, 0.655, 0.01);
  addBox(windowGroup, 1.66, 0.055, 0.11, mat.trim, 0, -0.655, 0.01);
  addBox(windowGroup, 0.05, 1.31, 0.11, mat.trim, -0.8, 0, 0.01);
  addBox(windowGroup, 0.05, 1.31, 0.11, mat.trim, 0.8, 0, 0.01);
  addBox(windowGroup, 0.032, 1.27, 0.055, mat.trim, 0, 0.0, 0.035);
  addBox(windowGroup, 1.6, 0.032, 0.055, mat.trim, 0, 0.02, 0.035);
  const glass = addBox(windowGroup, 1.56, 1.24, 0.012, mat.glass, 0, 0, 0.06);
  glass.castShadow = false;
  addBox(windowGroup, 1.8, 0.035, 0.19, mat.trim, 0, -0.705, 0.08);

  return root;
}

/**
 * Update the emissive parts of the white model to match the active atmosphere and lamp state.
 * `blend` defaults to 1 (snap); RoomStage passes a per-frame factor for the 0.4s easing.
 */
export function applyWhiteRoomAtmosphere(
  root: THREE.Object3D,
  atmosphere: Atmosphere,
  lampOn: boolean,
  blend = 1,
): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!(mesh as { isMesh?: boolean }).isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const node = m as THREE.MeshStandardMaterial;
      if (!node.userData) continue;
      const ease = (target: number) => {
        node.emissiveIntensity =
          blend >= 1 ? target : node.emissiveIntensity + (target - node.emissiveIntensity) * Math.max(0, blend);
      };
      if (node.userData.__fallbackLampShade) {
        ease(lampOn ? (atmosphere === 'night' ? 2.9 : atmosphere === 'rainy' ? 1.9 : 1.45) : 0.05);
      } else if (node.userData.__fallbackCeil) {
        ease(atmosphere === 'night' ? 0.04 : atmosphere === 'rainy' ? 2.1 : 1.25);
      } else if (node.userData.__fallbackStaticLamp) {
        ease(atmosphere === 'night' ? 0.55 : atmosphere === 'rainy' ? 1.0 : 1.2);
      }
    }
  });
}
