# 留灯 · 四号房 — 技术决策记录（ADR）

> 适用范围：本仓库 `/`（首页）与 `/room`（3D 宿舍陪伴空间）。
> 依据：用户提供的规范原件 `C:\Users\Hacker\Downloads\gemini-code-1797687204143.md`；本轮交付前由领队原样补存为仓库根 [`ROOM_3D_SPEC.md`](../ROOM_3D_SPEC.md)（9,300 B / 106 行，与原件哈希一致，未改写内容）。另依据 **2026-12-20 00:03–00:14 逐文件读取的首版源码**、**11:10–11:17 对实现变更的复核**，以及 **11:22–11:55 的最终修复、回归与同步**：A2 自发光缓动、A8 解锁后导入校验于 11:43:32 落盘，最终生产构建 11:43:47（`index-BHYnNPtM.js` 294,948 B / `DormPage-DznC_Z6O.js` 760,728 B），最终包验收见 `.tmp/reports/final-qa-run.md`、`final-qa-a11y-run.md`、`final-qa-darkstress.log` 与领队 `final2` 回归记录。基线 `8670f0a` 之上的交付提交 **`15c929e`**（完整 `15c929e5dc8da9fb0b5eb395e0bf95fac0282d28`，2026-12-20 12:03:24，`feat(room): 完成留灯·四号房 3D 陪伴空间与验收交付`）已包含 15 个源码/样式文件修改与四份文档、`ROOM_3D_SPEC.md` 共 20 文件（5 个新文件、3190 insertions / 155 deletions），提交后工作树干净；后续仅为文档状态收尾的 docs-only commit（以 `git log` 为准）。
> 说明：下文数值、阈值、相机参数以最终冻结源码为准（`RoomStage.ts` 11:43:32 70,465 B、`room.css` 11:13:32 101,097 B、`roomState.ts` 11:43:32 24,656 B / 720 行）；验收结论以 [`docs/room-progress.md`](room-progress.md) 的终审记录为准。仓库里没有留存当时的讨论记录，标注「工程理由」的部分是根据代码与规范目标归纳的取舍分析，不是对历史讨论的逐字复述。

---

## D1. 独立 Vite 工程 + 懒加载 `/room` 路由

**决策**

- 单一 Vite 7 + React 19 + TypeScript 5.7 应用，`index.html` 是唯一入口；`src/main.tsx` 用 `StrictMode + createRoot` 挂载 `App`。
- `src/App.tsx` 用 `BrowserRouter` 定义三条路由：`/` → `HomePage`；`/room` → `const DormPage = lazy(() => import('./features/room/components/DormPage'))`；`*` → `<Navigate to="/" replace />`。整个 `Routes` 包在 `Suspense` 里，fallback `RoomLoading`（`.route-loading`，`role="status"`、`aria-live="polite"`，"正在把房间的灯打开…"）。
- 首页不进 3D：`HomePage.tsx` 的门厅、房间插画（`RoomArt`）、机位介绍、footer 全是内联 SVG/CSS，不 import three.js；three.js、GLTFLoader、DRACOLoader、RoomStage、room 样式全部落在 `DormPage` 分包。
- 样式：全局基础在 `src/styles/global.css`，首页在 `src/styles/home.css`，房间样式由 `DormPage.tsx` 自己 `import '../../../styles/room.css'`，随懒加载 chunk 按需注入。
- `vite.config.ts`：`@vitejs/plugin-react`；`build.target = 'es2022'`；`chunkSizeWarningLimit = 1500`；**没有 `base`、没有 `manualChunks`**。`tsconfig` 为 `strict`、`noUnusedLocals`、`noUnusedParameters`、`noFallthroughCasesInSwitch`、`moduleResolution: bundler`、`jsx: react-jsx`、`noEmit`。

**理由**

- 规范要求"不破坏主站 / 新增大模块一律懒加载 / 首页首屏不加载 Three.js 资源"。独立 Vite 工程 + 路由级 `React.lazy` 是满足这两点的最小结构：首页 HTML、index chunk/CSS 里没有任何 three.js 符号；只有访问 `/room` 才下载 `DormPage-*.js`（最终生产构建 2026-12-20 11:43:47：`DormPage-DznC_Z6O.js` 760,728 B，未 gzip / gzip 209.67 kB；`dist` 不入库）与 `DormPage-K58ILnYV.css`（73,251 B，gzip 13.59 kB）。
- 单一仓库、单一构建，避免了主从两套构建管线；`/room` 内聚在 `src/features/room/**`，与首页只共享 `global.css` 品牌层。
- `tsc --noEmit` 前置进 `build`，让"构建通过"同时意味着严格类型检查通过。

**备选与代价**

- 若把 three.js 直接放进主入口：首屏多下载约 0.76 MB 未压缩 JS 与 73 KB CSS，拖慢首页，且违背规范，因此不取。
- 若为新工程引入 Next.js/Remix 等带 SSR 的框架：可得到路由与预渲染，但增加 Node 运行时与部署复杂度，本作品是纯客户端、纯静态，收益不抵成本。
- 若使用 Hash 路由：静态托管零配置，但 URL 带 `#`，不符合 `/room` 的语义；当前用 `BrowserRouter`，代价是部署端必须把 `/room` 回退到 `index.html`（见 `README.md` §3 与 `docs/room-handoff.md`）。
- `base` 默认 `'/'`：根路径部署零配置；子路径部署必须改 `vite.config.ts` 后重建，否则 `dist/index.html` 中绝对路径 `/assets/...` 会 404。代码侧已用 `import.meta.env.BASE_URL` 拼接模型与 Draco 路径，为改 `base` 留好了口子。

**已知代价/待办**：`HomePage` 的 `data-lights` 只控制门厅 SVG 台灯亮灭（本地 `useState`，不持久化、不传给 `/room`）；它不是全站主题系统（见 D6）。

---

## D2. 渲染层：Three.js 直接挂载，而不是 R3F / drei

**决策**

- 实际实现是 **纯 three.js 命令式舞台**：`RoomStage` 类（`src/features/room/scene/RoomStage.ts`，约 1,700 行；最终 11:43:32 版本 70,465 B，含 reduced-motion 静态按需渲染与 A2 自发光缓动）直接 `new WebGLRenderer(...)`、建场景/相机/灯光、拥有自己的 `requestAnimationFrame` 循环，并以订阅方式读取 zustand 状态；React 只负责挂载画布（`DormScene.tsx`）、HUD 与侧栏 DOM。
- 依赖清单里仍保留 `@react-three/fiber ^9.0.0` 与 `@react-three/drei ^10.0.0`，但 **`src/` 中没有任何 `@react-three/*` / `react-three` 的 import**（已全目录检索确认）；也没有 `OrbitControls`。两个包目前不参与打包（Vite 只打包被引用的模块），只是依赖清单里的"未使用依赖"。
- 规范 Phase 0 的偏好写法是 R3F + drei、`useFrame + THREE.MathUtils.damp`。实际没有采用 R3F，仓库内也没有留下说明原因的决策纪要；**以下是按实现结果归纳的工程理由，不是历史声明**。

**工程理由**

- 这个场景的复杂度不在"用 JSX 搭静态网格"，而在大量命令式、逐帧、跨对象的状态：剖切按相机位置逐帧 damp 材质透明度、标签用 `Vector3.project` 投影到 DOM、射线拾取只针对 6 个绑定对象、雨丝/月亮/星点/绿植叠加层/摆件的生命周期与 `dispose`、GLB 材质在运行时被按节点名克隆改写。把这些放在一个类里用显式 `update(dt)` 顺序驱动，行为可预测、容易按阶段关闭（`dispose()` 一次性退订、断开 `ResizeObserver`、移除监听与标签）。
- 外层 UI 状态已经由 zustand 管；`RoomStage` 只需订阅 store 的几个字段（`atmosphere`、`lampOn`、`shotNonce`、`milestones`、`drawerOpen`）即可，不需要把 3D 对象图再映射成 React 树，避免每帧或每次高亮都触发 React 重渲染。
- 白模回退与 GLB 共用同一个 `RoomStage`：只要 `root` 是 `THREE.Group`，绝大多数学逻辑（相机、剖切、标签、摆件、雨丝）不关心来源。

**代价**

- 失去 R3F 的声明式组合与生态（drei 的 `OrbitControls`、`Html` 等）；轨道相机、标签、悬停都需要手写，维护成本集中在 `RoomStage.ts` 这个大文件里。
- 生命周期要自己兜底：`useEffect` 的清理、StrictMode 双挂载、材质/几何释放都要人工检查（见 D15 的 `dispose` 风险）。
- 两个未使用依赖增加安装体积与"以为在用 R3F"的认知噪音。建议：要么在后续迭代真正启用 R3F，要么从 `package.json` 移除它们（本轮文档工程师不改依赖清单）。

---

## D3. 场景坐标、房间包围盒与交互锚点

**决策**

- 采用 three.js 世界坐标：**+x 为东、+y 向上、+z 为南**；模型由 Blender 导出，glTF 为 Y-up，Blender 的 `(x, y, z)` 到 three.js 约为 `(x, z, -y)`。GLB 打开后先 `scene.updateMatrixWorld(true)` 再绑定与拾取。
- 房间内区包围盒（`cutaway.ts` 的 `insideBox`）：`minX -1.68, maxX 1.68, minZ -6.28, maxZ -0.08, minY 0.12, maxY 2.68`；相机在此盒内时所有外壳保持 1（完整可见）。房间长向沿 -z（北端是窗/阳台一侧），入口在南侧。
- 六个交互键与默认提示锚点（`types.ts` 的 `INTERACTIVE_KEYS` / `INTERACTIVE_HINT.anchor`，物件局部坐标，经 `localToWorld` 后投影）：`Lamp [0, 0.53, 0]`、`Notebook [0, 0.14, 0]`、`Plant [0, 0.34, 0]`、`Drawer [-0.12, 0.16, 0]`、`Window [0, 0.86, 0.12]`、`Bookshelf [-0.16, 1.62, 0.0]`。提示标题与副标题来自 `INTERACTIVE_HINT.title/caption`（由 `RoomStage.buildLabels` 读入）。
- 书架六格锚点（世界坐标 `[x, y, z]`，`SHELF_SLOTS`，基于交付模型实测；顺序即"书架填满时的视觉优先级"）：

| 顺序 | slotId | 标签 | 锚点 `[x, y, z]` |
| --- | --- | --- | --- |
| 1 | `shelf-1` | 第三层 · 右格 | `[1.6, 0.862, -2.6]` |
| 2 | `shelf-2` | 顶层 · 左格 | `[1.6, 1.212, -1.35]` |
| 3 | `shelf-3` | 顶层 · 中格 | `[1.6, 1.212, -1.975]` |
| 4 | `shelf-4` | 第二层 · 左格 | `[1.6, 0.442, -1.35]` |
| 5 | `shelf-5` | 第二层 · 右格 | `[1.6, 0.442, -2.6]` |
| 6 | `shelf-6` | 底层 · 中格 | `[1.6, 0.026, -1.975]` |

**理由**

- 所有可交互物在"东—南侧书架/书桌"一侧，用固定的世界坐标锚点做标签与摆件定位，可直接对齐交付模型，不需要运行时遍历网格估算包围盒；白模按同一布局手工搭建，所以锚点对两种来源都成立。
- 摆件锚点不依赖 GLB 材质/尺寸，避免"模型微调就全挂"。代价：如果更新 GLB 改变了书架层高/位置，必须同步改 `SHELF_SLOTS` 与 `INTERACTIVE_HINT`（见交接文档"更新模型"）。

**备选**：运行时用 `Box3` 对中文节点名（如 `Slot_*`）自动求锚点——更耐模型改动，但要求 Blender 侧额外埋空物体并保证命名，且摆件落点易受包围盒误差影响；当前未采用。

---

## D4. 模型资产管线：真实 GLB + 程序化白模回退、节点绑定、材质替换

**决策**

- **资产**：`public/models/dorm.glb`（2,533,240 B）由 `scripts/blender/export_dorm_glb.py` 从用户 BLEND 导出：只导网格+空物体（无相机/灯光）、Y-up、`export_apply`、`export_extras`、无 UV/贴图导出；把 Blender 程序化节点材质压平成代表性平面 PBR 色；默认 Draco（level 6，位置量化 14 / 法线 10 / 通用 12）。导出脚本支持 `ROOM_GLB_OUT`、`ROOM_GLB_REPORT`、`ROOM_GLB_DRACO=0` 三个环境变量，不修改源 `.blend`。
- **加载**：`meshBinder.ts` 的 `loadRoomModel(url, onProgress)`：`new GLTFLoader()` + `new DRACOLoader()`，`draco.setDecoderPath(`${import.meta.env.BASE_URL}draco/`)`，`loader.loadAsync(url, progress)`；进度 clamp 到 4%–96%（`total` 缺省按 2,533,898），完成 100%；`finally draco.dispose()`。未压缩 GLB 同样可用；没有配置 Meshopt 解码器。加载带 `MODEL_FETCH_TIMEOUT_MS = 10_000` 超时与 `AbortController`，超时/HTTP 错误/解析失败都归为失败。
- **来源状态机**（`useDormModel.ts`）：初始 `loading` → 成功 `glb`，失败 `fallback`。`RoomStage` 创建前若 `glb` 加载成功，先 `prepareGlbScene(scene)`（失败只 `console.warn` 后用原始材质继续）；GLB 加载失败则 `createWhiteRoom()` 并 `applyWhiteRoomAtmosphere(...)`。`DormScene` 把 `loading` 渲染成 `.dorm-veil` 进度纱幕（"正在推开四号房的门…"，百分比 4–99%）。**失败可见**：回退时显示 `.stage-fallback-note`（`role="status"`）说明原因并提供"重新加载实景"（只重试模型加载，不整页刷新）；`?debug=1` 可见 `data-source=fallback`。
- **节点绑定**（`meshBinder.ts`）：对六个逻辑键先 `root.getObjectByName(精确名)`；未命中则 `traverse` 找第一个经 `normalizeName`（小写 + 去除非字母数字）后包含逻辑键名的对象，即大小写不敏感、忽略下划线/连字符的**模糊回退**；命中写 `userData.__roomInteractiveKey`，返回 `{key, objectName, exact, via:'exact'|'fuzzy'|'missing'}`。`resolveInteractiveKey(obj)` 会向上查祖先。`buildDebugInfo` 产出全部节点的 `{name,type,boundTo}`、`meshCount`、`nodeCount`；`?debug=1` 时由 `DormPage` 的 `DebugOverlay` 显示来源、错误（若有）、六键绑定状态与节点清单。
- **可交互命中集合**：六个绑定对象各自子树中的 Mesh；`pick()` 用 Raycaster 对 `hitMeshes` 求交，跳过不可见链与窗户不可见时的 Window；触屏不做 hover。
- **材质接管**（`materials.ts`）：
  - `prepareGlbScene(scene)`：找到 `Ceiling_Group` 与 `Interactive_Lamp`；遍历 Mesh。天花板/台灯/玻璃不投射阴影（`castShadow=false`），其余投射，全部 `receiveShadow=true`。
  - 台灯子树里的材质按原始材质缓存克隆（`clone.userData.roomLampClone = true`），让台灯自发光独立于场景中共享同一材质的其他网格。注释约定自发光命名：`startsWith('DECOR_memission')`（注意拼写是 `memission`）、`M_Emit_LED`、`M_Emit_Warm`。
  - `M_Glass` 玻璃：`transparent=true, opacity=0.2, roughness=0.06, metalness=0, depthWrite=false, side=DoubleSide, transmission=0, envMapIntensity=0.9`。
  - 其余 `MeshPhysicalMaterial` 压平到稳定 PBR：`clearcoat=0, clearcoatRoughness=0.5, sheen=0, transmission=0, thickness=0, specularIntensity=1, ior=1.5`；非自发光材质 `envMapIntensity=0.55`；全部 `needsUpdate=true`。
- `applyGlbAtmosphere(root, atmosphere, lampOn, blend = 1)` 按材质名设 `emissiveIntensity` 目标值并用 `blend` 线性插值：`M_Emit_LED` night 0.05 / rainy 2.4 / sunny 3.4；`M_Emit_Warm` night 0.04 / rainy 1.7 / sunny 2.5；灯罩克隆在 `lampOn` 时 night 3.0 / 其余 1.8，关灯 0.015；其他 `DECOR_memission*` night 0.035 / rainy 0.75 / sunny 1.1。**最终 11:43:32 版本已接通（A2）：`RoomStage.applyMaterials(atmosphere, lampOn, blend = 1)` 把 `blend` 传给 `applyGlbAtmosphere` / `applyWhiteRoomAtmosphere`；`updateAtmosphere(dt)` 每帧以 `k = 1 - exp(-2.6 * dt)` 调 `applyMaterials(s.atmosphere, s.lampOn, k)`，subscribe 不再对材质自发光瞬时 snap（reduced-motion 单帧路径仍即时）；初始载入、白模回退与切模型以默认 `blend = 1` 对齐（见 D6、D15 A2）。**
- **白模**（`WhiteRoom.ts`）：`createWhiteRoom()` 返回 `DormScene_WhiteModel` 分组，约 30 个本地 `MeshStandardMaterial`（部分命名与 GLB 对齐：`M_Glass`、`M_Emit_LED`、`DECOR_memission_roomlamp`、`M_WallPaint`、`Fall_*`），用 Box/Cylinder/Sphere/Torus 等手工搭出墙、窗玻璃、两张上床下桌、四张床铺、书桌、台灯、抽屉、笔记本、绿植、书架、天花板等；`applyWhiteRoomAtmosphere` 用 `userData.__fallbackLampShade/__fallbackCeil/__fallbackStaticLamp` 调三处自发光（如灯罩开灯：night 2.9 / rainy 1.9 / sunny 1.45，关灯 0.05）。
- **失败分层与恢复**：模型加载失败自动回退白模，「重新加载实景」只重试模型加载（增量，不重建整页）；`RoomStage` 构造抛错等由 `DormScene` 的 `stageError` 显示错误说明与"再试一次"（递增 `sceneEpoch` 重建舞台，不是 `location.reload()`）；错误原始 detail 只在 `?debug=1` 暴露。`webglcontextlost` 时显示"画面停了一下，房间还在。"与"重新点亮"、阻止默认丢失流程，`webglcontextrestored` 后恢复渲染。没有 SW/离线兜底。

**理由**

- 真实 GLB 负责质感与识别度；白模负责"模型缺失/损坏时仍是一间完整可住的房"，两者共用同一套交互与相机代码，回退不是降级成静态图。
- 精确名优先、模糊回退兜底：Blender 重导出偶尔会把 `.001` 后缀或大小写带进来，模糊匹配让交互不至于静默失效；`?debug=1` 让绑定是否"精确"可见，避免白模可用但真实模型悄悄退化为模糊命中却无人发现。
- 材质在运行时压平：Blender 的 `KHR_materials_transmission/clearcoat/sheen` 在浏览器微表面下容易发灰或互相干扰；统一压成稳定 PBR 再单独给玻璃/自发光开小灶，三套氛围下的观感更可控。本地 `RoomEnvironment` + PMREM 生成环境贴图，零外部 HDR 请求。

**备选与代价**

- 备选：用 `useGLTF` / drei 加载 + `<primitive>` 渲染，少写加载代码；代价是材质接管仍要遍历，且 R3F 与手写渲染器的生命周期混用更复杂（见 D2）。
- Draco 走 CDN（如 gstatic）：少复制 3 个文件，但引入外网依赖，与"零外部失效依赖"冲突；故放 `public/draco/` 本地。代价：四个文件共约 1.72 MB 会随 `dist` 部署（`draco_encoder.js` 954 KB 仅导出编码用，运行时不需要，如追求最小产物体积可考虑不复制，但当前 Vite 会把整个 `public/` 原样带出）。
- 现实成本：书架锚点与交互锚点硬编码，换模型必须同步核对；`prepareGlbScene` 失败不会触发白模，只保留原材质；Raycaster 只测交互物，不做整屋碰撞。

---

## D5. 剖切策略、四机位与手写轨道相机、HTML 标签

**决策（11:14 读取的当前 `SHOTS`；`RoomStage.ts:44`）**

- **四机位**（`RoomStage.SHOTS`，位置/目标点/FOV）：

| 机位 id | 中文 | position | target | fov |
| --- | --- | --- | --- | --- |
| `overview` | 全景轴测 | `[3.55, 4.35, 3.25]` | `[0, 0.72, -2.9]` | 40 |
| `desk` | 书桌特写 | `[-0.42, 1.5, -2.03]` | `[1.12, 0.9, -2.03]` | 46 |
| `corridor` | 走廊漫游 | `[0.03, 1.5, -0.38]` | `[-0.02, 1.12, -5.62]` | 52 |
| `top` | 俯视平面 | `[0, 15.2, -2.78]` | `[0, 0, -2.88]` | 37 |

- **过渡**：`setShotGoal(id)` 只换目标；每帧 `k = 1 - exp(-5·dt)` 对位置、target、fov 做与帧率无关的指数阻尼。窄屏（aspect < 1.15）额外把垂直 FOV 放大 `narrow = clamp(1.15/aspect, 1, 2.5)`，维持横向取景。`shotNonce` 用于"点了同机位也重新对准"，由 `DormPage.chooseShot` → store `setShot` 累加。**入口衣柜避让**：仅当相机目标仍是未动过的 overview（`desiredPos/desiredTarget` 与 overview 初值平方距离 `< 1e-4`）时隐藏 `entryWardrobes`，一旦手动旋转/缩放或切到其他机位就恢复（`RoomStage.ts:723–730`）。
- **手动接管**：没有 OrbitControls；`pointerdown` 记录起点，移动超过 5 px 才算拖动；`orbitBy(dx,dy)` 用球坐标（theta −= dx·0.006；phi = clamp(phi − dy·0.0045, 0.07, 1.53)；radius clamp 1.15–22）直接改写相机目标位置。`wheel` 用 `radius *= exp(deltaY·0.0009)` 缩放并 `preventDefault`。拖动中忽略滚轮。松手未达拖动阈值且按住 < 750 ms 则视为点击 → `pick()`。`pointerleave/pointercancel` 清拖动态；`contextmenu` 被阻止。触屏单指走同一套 Pointer Events；**没有多指 pinch**（11:17 与最终 11:43:32 版本复核：`RoomStage.ts` 只有一个 `activePointerId`，最终版只增加自发光混合，未改指针逻辑）。`prefers-reduced-motion: reduce` 时 `drawStill()` 以 `updateCamera(10)` 直接到目标姿态、`cutaway.snap()`，不播放相机/灯光/抽屉缓动；交互通过 `scheduleStillRender()` 按需重绘。
- **剖切**（`cutaway.ts` 的 `CutawayController`）：`collectCutawayTargets(root)` 递归地按名字把外壳分到 `east / west / north / south / ceiling / window`。墙规则：`Wall_South*`、`Entry_*` → south；`Wall_East`、`Wall_East_Main`、`Wall_BR_*` → east；`Wall_West` → west；`Wall_North*` → north；`Ceiling_Group` → ceiling；`Interactive_Window` → window。每组克隆自己的材质（保留 `baseOpacity/baseTransparent/baseDepthWrite`）。每帧 `computeTargets(cam)`：相机在 `insideBox` 内→全部 1；否则 `cam.x > 0.92` 隐藏 east、`cam.x < -0.92` 隐藏 west、`cam.z > -0.2` 隐藏 south、`cam.z < -6.1` 隐藏 north、`cam.y > 2.68` 隐藏 ceiling；`window = north` 的可见度。正常模式 alpha 以 `1 − exp(-6.5·dt)` 逼近目标，`<0.002` 定格；reduce 模式 `snap(cam)` 一步到位；`opacity > 0.02` 才 `visible`；透明度 <0.995 时开 `transparent`，opacity ≤0.65 时关 `depthWrite`。`holdOpen()` 保留为控制器能力，但 11:17 未见舞台调用；当前遮挡处理以相机几何 + overview 衣柜规则为准（`stage-eng.md` 10:49 记录壁龛/衣柜剖切已实作；11:20 最终矩阵 72 组合/65 过，`overlaps/clipped/uiHits` 均为空，未过的 7 项是 320 宽夜间主动隐藏便签的取舍，真机未测）。
- **悬停与标签**：悬停用 `hoverGlow` 径向渐变 Sprite（Additive，opacity damp 到 0.55）+ 标签 `is-hovered` 状态；**没有对网格做材质描边或缩放**。`buildLabels()` 为六个交互键各建一个 `button.room-anchor`（圆点 + `strong` 标题 + `em` 副标题；`aria-label="${title}：${caption}"`；点击 `performAction` 后 `blur()`——Windows 下鼠标提交/键盘激活后焦点落回 `document.body`，`stage-eng` 的 Windows 实测已确认，是已知无障碍缺口），放进 `labelLayer`。`updateLabels()` 已实现屏幕空间避让（`LABEL_LAYOUT`：normal `{gap:8, uiGap:8, keyPad:7, edge:6}`、compact `{5,6,5,5}`、tight `{1,3,0,2}`），在候选位置中为六个标签选择不与彼此、HUD 件及关键锚点相撞的位置，并优先保证受限标签；无解时退化为最优位置。标签仍需每帧写 DOM `transform`，`Window` 可见度 <0.35、相机裁剪范围外时隐藏。**夜间便签**（`lateNight` 时显示）由停靠候选（`findNoteDock`/`noteSpotAllowed`）避开 HUD 与标签；320 宽夜间为主动隐藏的取舍。触屏（`@media (hover:none)`）下隐藏标签 `em` 副标题。`stage-eng` 最终矩阵（11:20）65/72 过，`overlaps/clipped/uiHits` 均为空，未过的 7 项是 320 宽夜间便签隐藏的取舍，不是标签重叠；真机未测。

**理由**

- 剖切按**相机几何位置**而不是按机位 id 硬编码：用户手动拖到轴测高角度或穿入室内时，遮挡关系随之变化，几何规则能同时覆盖四机位、阻尼途中与手动拖动；室内视角不隐藏任何外壳，符合"进入室内漫游自动淡入天花板"。
- 手写轨道相机（球坐标 + 半径/极角夹取）而不是 OrbitControls：可以完全控制"目标点不随旋转漂移""阻尼只作用于位置/FOV，手动拖拽立即改写目标而非与控制器抢状态"，且不引入额外依赖；代价是无惯性拖拽手感、无现成的 pinch/damping 生态。
- 标签用 HTML 按钮而不是 3D Sprite 文字：清晰可读、可被键盘聚焦、可被屏幕阅读器识别，且与优先级的 HUD 视觉一致；代价是每帧 DOM 写 `transform`，需要自己做可见性/裁切与避让（已补屏幕空间避让，但 `blur()` 后的键盘焦点、pinch 仍未解决）。

**备选代价**：OrbitControls + `enabled` 切换实现更省代码，但会与 `setShotGoal` 的阻尼目标与触摸手势状态同步；按机位 id 隐藏固定墙体实现最简单，但手动旋转时会穿帮。当前实现的已知缺口是**双指缩放未实现而文案仍宣称支持**、**键盘激活后标签焦点丢失**与**无键盘旋转/缩放**（见 D15）。

---

## D6. 三套氛围光影、背景基色与自发光策略

**决策**

- 三态 `Atmosphere = 'sunny' | 'rainy' | 'night'`，页面中文标签 `ATMOSPHERE_LABEL`：晴日 / 阴雨 / 深夜。初始值（`roomState.init`，11:30:54 修复后）：若存在有效的已保存 `meta.atmosphere` 用它；否则 `systemDefaultAtmosphere()`：先看宿主 `document.documentElement.dataset.theme`（`'dark'`→night、`'light'`→sunny），否则看 `matchMedia('(prefers-color-scheme: dark)')` → night / sunny。`rainy` 不会是初始值。
- **D1-03 主题持久化修复（11:30:54 首次落盘、最终 11:43:47 构建沿用，`roomState.ts`）**：旧实现在首次 `init` 时就把根据系统推断出的初始氛围写进 `meta.atmosphere`，导致"跟随系统深色"被冻结成显式偏好。现在模块级 `let atmosphereChosen = false`：`init` 仅当 `meta.atmosphere` 是有效三态之一时置真并用保存值，否则只按 `data-theme`/系统偏好推断、**不写 meta**（`atmosphereChosen` 保持假）；`setAtmos()` 用户明确选择后才置真，`persistMeta()` 才写入 `atmosphere`；`metaFromState(s, includeAtmosphere = atmosphereChosen)` 未选时省略该字段；`exportBackup` 显式 `metaFromState(s, true)` 完整带当前氛围；导入带 `atmosphere` 的备份置真。**最终构建实测**：领队主题回归 7/7（`.tmp/qa-lead-theme-persist-final2.out`，11:45:30）+ 干净源 2/2（`.tmp/qa-lead-clean-origin-final2.out`，11:45:43）；final-qa 新包深色压力 10/10 入夜（`.tmp/reports/final-qa-darkstress.log`，11:49:02：新标签/重载各 5 次，`prefers-dark:true`、`htmlTheme:null`、`atmosphere:night`、`meta:null`）。
- **关于"读取主站浅/深主题"的如实说明**：本仓库的首页 `HomePage.tsx` 并没有设置 `data-theme`，也没有全站主题切换（它的 `lightsOn` 只是门厅 SVG 的台灯开关）；全站检索 `data-theme|dataset.theme|color-scheme` 只命中 `roomState.ts` 读取侧与 `DormPage` 里给房间根节点自己写的 `data-theme`。因此实际运行中初始氛围**跟随操作系统的深浅色偏好**，并在用户手动选过氛围后保留该选择；`data-theme` 读取是留给宿主/未来主题系统的钩子，目前没有写入方。规范里"读取主站主题"这一条在此仓库范围内只实现了"读取钩子 + 系统偏好兜底"，**不宣称已读取主站主题**。
- **`RoomStage.ATMO` 三套参数**：

| 项目 | sunny | rainy | night |
| --- | --- | --- | --- |
| 场景背景 `bg` | `0xe9dfcd` | `0x94a0aa` | `0x0a101c` |
| 半球光 sky / ground / 强度 | `0xfff4e2` / `0x9c856b` / 1.0 | `0xbccbda` / `0x5a6068` / 1.2 | `0x8ea5d4` / `0x1c1b26` / 0.32 |
| 主方向光 color / 强度 / 位置 | `0xffd6a0` / 2.9 / `[-3.1, 6.4, -10.4]` | `0xa9c1dc` / 1.1 / `[-3.8, 7.2, -9.8]` | `0x8aa8ff` / 0.5 / `[-2.4, 5.6, -10.2]` |
| 环境贴图强度 `env` / `exposure` | 0.5 / 1.0 | 0.34 / 0.98 | 0.1 / 1.08 |
| 两盏顶灯强度 `ceil` / 色 | 6.0 / `0xffe9cf` | 9.0 / `0xffe5c8` | 0.04 / `0xffd6a8` |
| 台灯 PointLight 强度 `lampOn` | 2.4 | 3.0 | 6.5 |
| 台灯光晕 Sprite 不透明度 `glow` | 0.25 | 0.4 | 0.85 |

- 渲染器：`WebGLRenderer({canvas, antialias:true, alpha:false, powerPreference:'high-performance'})`；`outputColorSpace = SRGBColorSpace`；`ACESFilmicToneMapping`；`shadowMap.enable = true` + `PCFSoftShadowMap`；`pixelRatio = min(devicePixelRatio, 2)`。透视相机 `PerspectiveCamera(36, aspect, 0.05, 90)`，随后随机位切换。
- 灯光组成：`HemisphereLight`；`DirectionalLight sun`（castShadow，shadow.mapSize 2048²，正交阴影视锥 ±4.8、near 0.5 / far 28、bias −0.0006、normalBias 0.035、radius 3）；两盏顶灯 `PointLight(ceilColor, ceil, 8, 2)` 位于 `(0, 2.5, -1.95)` 与 `(0, 2.5, -4.15)`；台灯 `PointLight(0xffb36b, lampOn, 4.8, 2)` 在 `(1.27, 1.05, -2.7)`；地面 `PlaneGeometry(50,50)` + `ShadowMaterial`（opacity 0.24，y −0.064）只接阴影；`lampGlow` 128×128 径向渐变 CanvasTexture 的 Sprite（`0xffb56a`，Additive，位于 `(1.3,1.06,-2.72)`，scale 0.72）。环境贴图由本地 `RoomEnvironment` + `PMREMGenerator` 生成，PMREM 后 `dispose()`；无外部 HDR。
- **平滑过渡**：`updateAtmosphere(dt)` 以 `1 − exp(-2.6·dt)` 逐帧 damp 背景色、半球光/方向光颜色与强度、环境贴图强度、曝光、两盏顶灯与台灯强度、光晕 opacity，以及 GLB/白模材质自发光 `emissiveIntensity`（A2：每帧把同一 `k` 作为 `blend` 传给 `applyMaterials`）；关灯时台灯强度落到 night 0.015（灯灭目标近似 0.015），光晕到 0。时间常数 `1/2.6 ≈ 0.385 s`（约等于规范 0.4 s 量级，不是精确 400 ms 截止；独立探针 90% ≈ 0.99 s、95% ≈ 1.25 s）。切到 `night` 时 `setAtmosphere` 强制 `lampOn = true`；从 night 切回其他氛围不自动改灯。**舞台动画也受 `prefers-reduced-motion` 控制**：`RoomStage.ts` 持有 `matchMedia('(prefers-reduced-motion: reduce)')`，reduce 时停止逐帧 `renderer.render`，改由 `drawStill()` 按需单次渲染、`cutaway.snap(cam)` 直接对齐，自发光也以 `blend = 1` 即时到终态；交互通过 `scheduleStillRender()` 按需重绘，并监听 `motionQuery.change` 实时切换（详见 D14）。
- **窗景粒子**：`WindowFX` 组位于 `(-0.6, 1.8, -6.33)`：140 条雨丝 `LineSegments`（Additive，`0xb9d4f2`；x∈±0.72、y∈−0.58..0.58、z 0.055–0.14；速度 1.7–2.9、长度 0.08–0.19，落到底回绕）；月亮 `CircleGeometry` + 光晕 Sprite + 48 颗星 `Points` 位于 `nightRoot(0.25, 0.46, -0.62)`；`sunnyGlow` Sprite。三组透明度分别由 `rainAlpha/nightAlpha/sunAlpha` 以 `1 − exp(-3.5·dt)` 渐变并乘以窗可见度 `winVis`（剖切时北墙/窗隐藏则一起消失）。
- **页面 CSS 氛围**：`.room-page[data-atmosphere='rainy'|'night']` 切页面底色、文字、玻璃片、HUD 与面板配色；`--room-night: #0e1117` 定义在 `.room-page`；`--paper #f5f0e6`、`--glow #ffcc88` 在 `global.css` 的 `:root`。
- **与规范基色的对应**：规范给出的 #F5F0E6 暖米、#0E1117 深蓝灰、#FFCC88 暖黄分别是网页 `--paper`、`--room-night`、`--glow`；WebGL 画布里的实际背景取上表 `0xe9dfcd / 0x94a0aa / 0x0a101c`，台灯光 `0xffb36b`、光晕 `0xffb56a` 是更偏橙的暖色。它们是同一基调下的渲染取值，不是对规范十六进制的逐字照搬。
- **自发光过渡（A2，最终 11:43:32 修复；11:51:53 独立探针复核）**：旧版在 store 的 `atmosphere/lampOn` 变化时对 GLB/白模材质 `emissiveIntensity` **一次性赋值**（`blend` 参数未传入）；现在 `RoomStage` 的订阅不再写材质自发光，`updateAtmosphere(dt)` 每帧以 `k = 1 - exp(-2.6 * dt)` 调 `applyMaterials(s.atmosphere, s.lampOn, k)`，`applyGlbAtmosphere` / `applyWhiteRoomAtmosphere` 用 `blend` 把每个材质自发光从安装时基线线性插值到目标值，与灯光、光晕、曝光等共用同一阻尼系数。初始载入、白模回退、切模型仍以 `blend = 1` 立即对齐；reduced-motion 的单帧路径也即时到终态。**验证证据**：领队 `final2` 回归（24/24）和 final-qa 新包主回归/无障碍/深色压力均通过；final-qa 的 A2 运行探针（`.tmp/reports/final-qa-emissive.log` 与 `final-qa-emissive-raw.log`，11:51:53）在最终包 `/room` 的 GLB 视角下拦截 `WebGL2RenderingContext.prototype.uniform3f`：正常态 sunny→rainy 的观察窗口记录到 1,070 次 emissive 上传（含逐帧中间向量），reduced-motion 对照的上传在同一时刻只出现终态目标值（如 3.4/2.4/1.8 等），且探针期间 `errors/consoleErr/consoleWarn/failed` 均为空；final-qa 最终独立报告 `.tmp/reports/final-qa.md`（11:57:01 重写，35,133 B，v2）§2.1 的采样统计为正常态三条 emissive 轨迹连续 84 个真中间上传、过半约 0.35 s、90% ≈ 0.99 s、95% ≈ 1.26 s；reduce 单帧直落终态（探针为读取 GPU uniform 提交，不是对最终像素做色差/亮度感知测量）。该探针验证的是 GLB 正常态与 reduce 对照；白模路径由源码共用 `applyWhiteRoomAtmosphere` 的 `blend` 分支核对，未单独做 uniform 探针。

**理由**：三套氛围用同一组灯的参数表驱动，切换只改数值不做显隐硬切，避免"灯突然灭"的突兀；ACES + 局部美术调色比直接套规范基色更容易把三种天气拉开层次；环境光用 RoomEnvironment 保持全本地。夜里的半球光 0.32 与方向光 0.5 是给月光/环境留的最低可见度，所以"深夜只剩台灯"是观感表述而非绝对只剩一盏灯。

**备选代价**：给材质自发光补缓动需要 `RoomStage.updateAtmosphere` 逐帧以 `blend` 驱动 `emissiveIntensity`，并同时覆盖 GLB 与白模两条路径（本轮已做，约 414 B 的 `RoomStage.ts` 增量，换取灯光与材质同步不瞬跳）；每帧对已安装材质写入自发光值，成本在校验范围内；初始/回退/切模型保留 `blend = 1` 的 snap 通道，避免首帧从旧基线渐变。若用外部 HDRI 可更写实，但引入网络资产与体积，不取。

---

## D7. 程序化四轨音频与首手势策略

**决策**

- 单例 `ambientEngine`（`src/features/room/audio/ambientEngine.ts`），状态 `idle | running | suspended | unsupported`；通过 `subscribe/getSnapshot`（`useSyncExternalStore`）把 `{status, enabled, gains, version}` 暴露给 `RoomHud` 的混音弹层与静音提示。
- **四轨全部 Web Audio 现场合成**（无任何音频文件/网络/麦克风/分析器）：
  - `rain`：4 s 粉红噪声（Paul Kellet 7 状态滤波）→ highpass 420 Hz (Q 0.4) → bandpass 1750 Hz (Q 0.5) → rain gain；另有同一粉噪 → bandpass 3900 Hz (Q 1.0) → hiss gain 0.3 → rain；LFO 0.11 Hz、深度 0.04 调 gain。
  - `wind`：4 s 棕噪声（积分系数 0.02/1.02 × 3.5）→ lowpass 420 Hz (Q 0.7) → wind gain；LFO 0.06 Hz、深度 190 扫 lowpass.frequency；LFO 0.085 Hz、深度 0.035 调 gain。
  - `night`：棕噪声 → lowpass 92 Hz (Q 0.6) → night gain；叠加 54 Hz 正弦（gain 0.035）；LFO 0.04 Hz、深度 0.03。
  - `foley`：只是一条 gain 总线；一次性音效按需调度：`playClick`（560→250 Hz 滑音 55 ms + highpass 1700 爆点）、`playDrawer`（bandpass 230→640 Hz 360 ms + 90→62 Hz 220 ms 低频 + 420 Hz lowpass 尾音）、`playPage`（两次 bandpass/highpass 噪声短促擦响）、`playChime`（C5-E5-G5-C6 琶音，每个 sine 2.3 s + 低八度 1.8 s，间隔 0.17 s）、`playUnlock`（392/523.25/783.99 Hz + shimmer）。
  - 噪声缓冲 4 s（pink/brown）或 2 s（white），峰值归一化到 0.5，首尾 2048 采样交叉淡化软化循环接缝并缓存。`TRACK_GAIN_SCALE = {rain:0.42, wind:0.5, night:0.55, foley:1.0}`，`DEFAULT_MIX = {rain:0.34, wind:0.24, night:0.2, foley:0.6}`。
- **启动与手势**：`start()` 在首次调用时 `new AudioContext({latencyHint:'playback'})`，`master gain (0.9)` → destination，若 `suspended` 则 `await resume()`；首次 `buildGraph()`；成功 `status=running`。若在非手势上下文被拒绝/挂起，状态为 `suspended`，`status=running` 的轮询式判断不通过，`RoomHud` 文案提示"已开启 · 轻点页面任意处让浏览器放行"。`DormPage` 在 `hydrated` 后注册捕获阶段 `pointerdown`/`keydown` 监听调用 `resumeFromGesture()`（仅当已 started、已 enabled、且 `ctx.state==='suspended'` 时 `resume()`）。用户点 HUD 声景按钮 `toggleSoundscape` → `await ambientEngine.start()`，这本身就是一次用户手势；因此正常情况下第一次点击即出声。`shutdown()` 先淡出 master 再 260 ms 后挂起；`DormPage` 卸载时若在播则 `setAudioEnabled(false)` 并 `shutdown()`。
- **持久化边界**：`audioEnabled`（总开关）是瞬时状态，**不持久化**、刷新后默认静音；四轨增益 `mix` 存在 `meta.mixer`，初始化时 `mergeMixer(meta.mixer)`。`setTrackGain` 以 `setTargetAtTime(v·scale, now, 0.08)` 平滑并忽略 <0.0005 的变化。总开关 `setEnabled` 以 0.14 s 时间常数淡入/淡出，不重建图。
- 音效与场景的联动（11:17 复核）：氛围切换 `cycleAtmos`（`roomState.ts:302`）与台灯/HUD 灯按钮（`RoomStage.ts:871`）走 `playClick`；点笔记本（`RoomStage.ts:891`）与书架（`:907/:912`）走 `playPage`；抽屉开合只由 `RoomStage` 对 `drawerOpen` 的订阅在 `:594` 调用一次 `playDrawer`，`DormPage.toggleDrawer` 已无手动播放；`playChime` 在 `roomState.ts:649`（番茄完成）、`:659`（正计时中的自动里程碑）、`:673`（专注时长达成里程碑）三处调用，一次 tick 至多一支；`playUnlock` 已实现并导出，但全 `src` 无调用点（解锁/设口令目前没有专属音效）；`shutdown()` 已 `await ctx.close()`。**旧稿所写"HUD 抽屉快捷按钮可能双响"在当前快照已不成立。**
- **最终验收边界（11:55 同步）**：最终 11:43:47 构建没有专门的音频闭环/听感复测；首轮 `audio-qa` 报告针对早期构建，仅覆盖源码路径与可启动性，**不宣称人工听感、真机/有声播放、iOS 低电量模式或全部 one-shot 已通过**。`ambientEngine` 在 11:10 复核后未被本轮修复触及。

**理由**：规范要求"零外部失效依赖、Web Audio 全程序化"。把雨/风/夜做成持续噪声链 + LFO，把"小屋的声响"做成按需 one-shot，天然分离了"背景声景"与"交互反馈"；总开关走 gain 淡入淡出而不是 stop/start，重开无爆音；四轨独立 gain 让混音弹层可以直接映射为 0–1。

**备选代价**：用音频文件（ogg/mp3）音质上限更高、代码更短，但增加约数 MB 静态资产、循环接缝与移动端自动播放策略问题，且违背零外部依赖；`AudioContext` 在 iOS 低电量模式可能拿不到 running，当前已有文案与手势恢复但仍未在真机验证（无最终真机数据）。已知小成本：每次 one-shot 新建振荡器/噪声源后 `stop()`，未显式 `disconnect()`，依赖 GC（Node 数量不大，可接受）。

---

## D8. 状态架构与数据结构

**决策**

- **两层**：`state/roomState.ts` 是唯一 zustand store（`create<RoomStore>()`，无中间件、无 persist 插件、无 immer）；`storage/roomStore.ts` 是纯函数式持久化层（IndexedDB + localStorage + 口令哈希 + 备份校验），不依赖 React/zustand。组件只调 store action；`RoomStage` 通过 `store.subscribe` 对 5 个字段做增量同步，不经过 React。
- **IndexedDB**：数据库 `DB_NAME = 'liudeng-room'`，`DB_VERSION = 1`；四个 object store：`notes`（keyPath `id`）、`capsules`（keyPath `id`）、`milestones`（keyPath `id`）、`meta`（out-of-line key，固定 `'room'` 存一条记录）。逻辑上三张"表"（notes/capsules/milestones）加一份 meta。
- **localStorage 镜像**：`LS_META_KEY = 'liudeng-room:meta'`。`putMeta` 先更新内存，再 `localStorage.setItem(...)`（best-effort，忽略配额/隐私模式异常），再 `meta.put(meta,'room')`。**镜像只保存 `meta` 小字段**（氛围、累计专注、番茄数、混音、`ownerAuth` 等），手记/胶囊/里程碑不进镜像。`readMetaMirror()` 只在 IndexedDB 打不开或 `loadAll()` 读取失败时回退读取 `meta`；正常加载仍以 IndexedDB 为准，不读镜像。源码注释写明 "used only when IndexedDB is unavailable"，不再宣称"给首页快速读主题"（首页也确实未读镜像）。
- **内存镜像与降级**：模块级 `memory = {notes, capsules, milestones, meta}` 是当前真源；`storageMode` 为 `'indexeddb' | 'memory'`。`openDB` 失败（隐私模式/被禁用）时 `console.warn` 并整体降级为内存模式，`init` 设置 `storageWarning` 文案"当前浏览器禁用了 IndexedDB，本次的改动只会保留在内存里，关闭页面就会消失。"，界面显示 `.storage-banner`。每次 put/delete 先改内存再写 IDB（写失败只 warn、不回滚）；`replaceAll(backup)` 先整体替换内存，再单事务 `clear` 三个 store 并 `put` 全部记录并写 meta，事务失败返回 `false`（此时内存已被替换）。`onStorageFailure` 回调会在已水合后把失败文案写入 `storageWarning`（11:06 版本 `roomStore.ts` 已提供 `setStorageFailureHandler`，`roomState.ts:705-707` 注册），因此落盘失败不再只是控制台警告，但**内存与磁盘仍可能不一致**。`loadAll()` 排序：notes/capsules 按 `createdAt` 降序、milestones 按 `unlockedAt` 升序；任一读失败整体降级为空房间并给 warning"读取本地数据时出了问题，这间房暂时以空房间打开。"
- **数据结构**（`types.ts` / `roomStore.ts`）：

```ts
type Note = {
  id: string;                 // 'n_' + crypto.randomUUID()（降级：时间戳+随机）
  title: string;              // 保存时 trim，空则 '未命名手记'，slice(0,120)
  content: string;            // trim 后必须非空；上限 20000
  mood: 'calm' | 'warm' | 'quiet' | 'bright';   // 平静/温暖/安静/明亮
  visibility: 'private' | 'public';
  createdAt: number;          // ms epoch
  updatedAt: number;
};

type Capsule = {
  id: string;                 // 'c_...'
  title: string;              // trim 非空，≤120
  content: string;            // trim 非空，≤20000
  imageDataUrl?: string;      // 可选；仅 data:image/(png|jpeg|jpg|webp|gif);base64,…，≤2,600,000 字符
  unlockAt: number;           // ms epoch；新建时须 > Date.now()+5000
  createdAt: number;
  openedAt?: number;          // 揭晓时间；revealCapsule 写入并随记录持久化（11:06 版本新增）
};

type Milestone = {
  id: string;                 // 'm_...'
  title: string;              // 非空；新建 slice(0,80)，导入 ≤120
  category: 'book' | 'project' | 'life' | 'focus';   // 书/做成的事/生活注脚/专注时光
  unlockedAt: number;
  slotId: string;             // SHELF_SLOTS 之一，或 ''（六格已满而留在成长清单）；导入非法/重复则自动分配剩余空格
  meshType: 'books' | 'frame' | 'orb' | 'sprout';    // 由 category 派生：book→books, project→frame, life→sprout, focus→orb
  color: string;              // #RRGGBB[AA]；默认 CATEGORY_COLOR[category]，导入非法时回退 #C9774F
};

type OwnerAuth = { hash: string; salt: string; createdAt: number };   // hash 64 hex、salt 32 hex
type RoomMeta = {
  atmosphere?: Atmosphere; mixer?: Record<TrackId, number>;
  focusSeconds?: number; pomodoroCount?: number;
  ownerAuth?: OwnerAuth; createdAt?: number;
};
type Backup = {
  app: 'liudeng-room'; version: 1; exportedAt: number;
  notes: Note[]; capsules: Capsule[]; milestones: Milestone[]; meta: RoomMeta;
};
```

- **meta 持久化哪些**：`metaFromState(s, includeAtmosphere = atmosphereChosen)` 返回 `{ ...(includeAtmosphere ? { atmosphere: s.atmosphere } : {}), mixer, focusSeconds: floor, pomodoroCount, ownerAuth? }`。`includeAtmosphere` 默认取模块级 `atmosphereChosen`：`init` 读到有效保存值、`setAtmos` 用户明确选择、或导入带 `atmosphere` 的备份后为 true，所以首访由系统推断的氛围不会被写死；`exportBackup` 显式传 `true` 始终导出当前氛围。**不持久化**：`ownerUnlocked`（刷新回访客）、`timer`（模式/时长/已过秒/是否运行/autoNight）、`lampOn`、`drawerOpen`、当前 `shot`、`activePanel`、`hovered`、`toast`、`audioEnabled`、`lateNight`、`stageError` 等瞬时状态。`openedAt` 不在 meta 里，而是胶囊记录上的可选字段。`createdAt` 字段在类型与导入校验里存在，但 `metaFromState` 从未写入——实际备份的 `meta.createdAt` 通常缺失。
- **写入节奏**：凡 `persistMeta()` 都是同步改内存 + `void putMeta(meta)`（异步、无 await、无防抖但只在状态变化时调）。计时 `tick` 由 `DormPage` 约每 250 ms 驱动；`tick` 内 `focusSeconds` 变化时仅当距上次 meta 保存 **>1000 ms** 才写一次（11:06 版本已从 4 s 收紧到约 1 s）；另导出 `flushRoomMeta()`，在 `visibilitychange`（隐藏）、`pagehide`、组件卸载时立即补写一次（`roomState.ts:699-703`）。所以仍在页内时最多丢约 1 秒；进程被杀/断电/未触发事件时无法保证。notes/capsules/milestones 的新增/修改/删除即时 `void dbPut*`；`revealCapsule` 通过 `dbPutCapsule` 持久化 `openedAt`。`syncMilestones` 由 `RoomStage` 订阅 milestones 数组变化增量增删。**当前计时只在前台、页面存活时按实际 tick 累计，关页期间的墙钟时间不计入**，`elapsedSec/running` 刷新后仍不恢复。
- **初始化**：`init()` 有模块级 `initPromise` 防重入；`DormPage` 在 `useEffect` 中 `void init()`；`hydrated` 之前渲染 `.room-boot`（"正在推开门…"）。`init` 完成后若 `focusSeconds > 0` 会调 `awardFocusMilestones(0, focusSeconds)` 补发历史上已跨过但缺失的自动里程碑（按标题去重）。写入侧限制：手记 500 篇、胶囊 200 枚（超出拒绝并提示）；备份解析限制 notes 500 / capsules 200 / milestones 300（`BACKUP_LIMITS`）。
- **时间**：`lateNight` 在 `init` 成功/失败分支各算一次 `detectLateNight()`（minutes ≥ 30 且 < 300，即本地 00:30–05:00）；11:06 版本 `roomState.ts` 只在 132（定义）、227（初值）、256/275（init 两分支）出现该判定，**没有跨 00:30 / 05:00 的定时重算**：页面从 00:29 挂到 00:31 不刷新不会自动出现便签，跨 05:00 后也保持到刷新（未作为本轮修复项；冻结版仍未处理，列为已知限制）。

**理由**：zustand 体量小、selector 订阅精确，适合"很多小面板共享一份房间状态"；把持久化、校验、哈希放在无 React 依赖的模块里，便于像 `parseBackup` 这样纯函数式测试。内存镜像 + 先写内存后落 IDB 让交互始终即时，即使 IDB 写入慢或失败也不卡 UI。约 1 s 一次的专注快照加页面隐藏/卸载补写，在"掉电最多丢约 1 秒"与写放大之间折中。数据表结构直接对应规范三张逻辑表；`meta` 作为第 4 个 store 承载偏好与凭证，避免另开 KV 库。

**备选与代价**：用 zustand `persist` 中间件自动序列化整个 store，会把计时、面板等瞬时状态一起落盘且 hydration 异步时机难控，也不适合把三个集合分别存 IDB；故手写。用 Dexie 等封装可少写事务代码，但多一个依赖且本场景只有 4 个 store。内存镜像的代价是**双写且非事务**（例如 `replaceAll` 事务失败后内存已换新，只能靠警示条提醒，需重载页面才能与磁盘一致）；localStorage 镜像若改用 `localStorage` 当作快速真源，还要防它被其它标签页/旧值覆盖，当前只作 IDB 不可用时的回退。

---

## D9. 主人口令：随机盐 + SHA-256，本地隐私门禁

**决策**

- `createOwnerAuth(passphrase)`：`salt = randomHex(16)`（16 个随机字节即 32 个 hex 字符，`crypto.getRandomValues`）；口令先 `normalize('NFC')` 再 `TextEncoder` 编码；`hashPassphrase(pass, saltHex)` 把 `saltBytes || passBytes` 拼接后 `crypto.subtle.digest('SHA-256', merged)`，返回 64 位 hex。`verifyPassphrase` 重新计算并用常量时间的 `timingSafeEqualHex` 比较。`OwnerAuth = {hash, salt, createdAt}`，只存哈希与盐，不存明文；`crypto.subtle` 不可用时抛出"此浏览器不支持 Web Crypto，无法安全保存口令"。
- **口令规则**：NFC 规范化后 `trim().length >= 4`、原始 `length <= 64`；设置页还有"再次输入"一致性检查；`setupOwner` 只在尚无 `ownerAuth` 时允许；成功后 `ownerUnlocked = true` 并 `persistMeta`。`unlockOwner` 失败统一文案"口令不对，再轻轻想一下。"，成功只把 `ownerUnlocked` 置真（不写库）。`lockOwner` 置假，并关闭 `ownerMenu/ownerGate` 面板、清 hovered。
- **安全边界（必须如实认知）**：这是**本机浏览器里的隐私门禁，不是服务端账户安全**。任何能在这台设备上打开 DevTools、读取 IndexedDB、改前端 JS 或拥有磁盘访问权的人都能绕过它；加盐防的是"明文直接落盘 / 撞库时一眼看到原口令 / 备份文件里暴露明文"，不是防篡改。哈希是**单轮** SHA-256 + 盐，没有 PBKDF2/scrypt/Argon2 的迭代拉伸，弱口令在拿到哈希后仍可离线暴力猜测；无尝试次数限制、无锁定延迟。备份文件包含 hash 与 salt（不含明文），可被同样离线猜测；因此 `ownerAuth` 不应被复用到任何真实账户。
- 界面同样明示："口令是这间房用来区分主人和访客的本地小锁，不是账户系统；清掉站点数据后无法找回旧口令"。

**备选与代价**：用 PBKDF2（Web Crypto 原生可做，如 210k 次 SHA-256）能提高离线猜测成本，但会拉长解锁耗时且本机小锁收益有限；若做服务端认证则需要账号、后端、网络与合规，彻底违背"无账号、纯本地"。两类替代都不值得，但应在 README/交接中持续标明边界，避免用户误当保险柜。

**已知缺口（11:10 复核）**：主人菜单没有修改口令的入口（`SidePanels.tsx` 与 `roomState.ts` 均无改密 UI/action，grep `改密|修改口令|更换口令|changePass` 无命中）；忘记口令只能清站点数据（会同时丢失数据，除非先导出备份）。这是规范 P2 项；`state-qa` 终稿 B16 的 203 条断言中 202 过，唯一 P2 即缺少改密入口，冻结前未新增（已知缺口）。

---

## D10. 时间胶囊：5 秒下限、DOM 隔离的到期揭晓、图片 data URL

**决策**

- **写入**：`addCapsule(input)` 仅 `ownerUnlocked`；title/content 都 `trim` 且非空，长度 ≤120/20000；`unlockAt` 必须为有限数且 **严格大于 `Date.now() + 5000`**（恰好等于也不允许；错误"解锁时间需要晚于现在，至少留出几秒钟。"；面板侧提示为"解锁时间要晚于现在，给未来的自己留一点等待。"）；`imageDataUrl` 可选，必须匹配 `/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i` 且长度 ≤2,600,000；新 `id = 'c_' + randomUUID()`；`createdAt = now`；写入数组头部并 `void dbPutCapsule`。**不强制 `unlockAt` 在未来更久、不限制上限**（可以在很远的年份）；到期后不解锁也能继续删。**胶囊总数上限 200 枚**（写入侧拒绝并 toast 提示）。
- **读取与揭晓**：`CapsulePanel` 每秒更新本地 `now`，逐条按 `now < unlockAt` / `>=` 判定三态：`sealed` → `ready` → `revealed`。`sealed` 卡片只渲染封蜡、倒计时（`formatRemaining`：天时分秒 / 时分秒 / 分秒）、"到时间，封蜡会自己化开"等固定文案与删除按钮，**标题、正文、图片节点完全不生成**（源码注释：*A sealed capsule renders ONLY its countdown. Title, body and image stay out of the DOM.*）。`ready` 也只显示标题与"到期了 · 可以拆封"，正文仍未渲染；点"拆开封蜡，读一读"调用 `revealCapsule(id)`，向记录写入 `openedAt = Date.now()` 并 `put` 回 IndexedDB，随后渲染 `revealed`（正文、可选 `<figure><img loading="lazy">`）。**揭晓状态已持久化**：刷新/重开面板/导入带 `openedAt` 的备份后仍是已揭晓（`Capsule.openedAt?: number`；基线"刷新回到待拆封"的偏差已修，`state-qa` 终稿 11:18 以真实 UI 实测 T18/T19/T26/R01–R09 及"揭晓→导出→删除→回导→刷新"保持 revealed；领队最终构建 `lead-fixes` 回归确认刷新后胶囊仍为 revealed）；没有 `openedAt` 的旧记录仍按时间判定为 `ready` 再拆。`now` 只来自本机时钟。
- **删除**：仅主人；面板内联二次确认（"确认删除"/"留着"），`deleteCapsule` 从内存与 IDB 移除。无回收站。
- **与规范"解锁动画"的差异**：当前实现是状态切换渲染 `revealed` 卡片（CSS 过渡由 `room.css` 的卡片样式负责，本轮未逐条确认具体动画），没有独立的一次性揭晓动画编排；"到时间封蜡自己化开"指的是 `sealed → ready` 的自动状态变化，不是自动解密显示正文。

**理由**：倒计时到期由组件时钟驱动状态，而不是后台定时任务，纯前端也能"到点"；密封态在 JSX 层面直接不渲染敏感字段，避免"只是 CSS 模糊/隐藏、DOM 仍可读"的伪隐私；严格 5 秒下限防止点了立即弹出的无意义胶囊；图片走 data URL 免去文件服务，符合无后端。上限设为 1.5 MB 原图、2.6M data URL 字符，是 IndexedDB 单条记录与 JSON 备份体积的折中。

**备选与代价**：图片存 Blob 到 IndexedDB（object URL 渲染）更省空间，但导出 JSON 需转换、复杂度高，未取；把胶囊内容加密（口令派生密钥 AES-GCM）能防"能读 IndexedDB 的人"，但口令丢失即永久打不开、且前端可改，收益有限，未做；到期自动显示正文会减少一次操作但剥夺"亲手拆封"的仪式感并让敏感内容更早进入 DOM，不取。真实的安全计时需要服务端时间，纯前端只能信任本机时钟（用户改系统时间即可提前）。`openedAt` 持久化后，导入包含已揭晓记录的备份会直接显示其正文（备份本来就含全部内容，属预期）；导入不含 `openedAt` 的旧备份则回到 `ready`。

---

## D11. 成长规则：专注阈值、自动里程碑、六槽位、摆件与绿植

**决策**

- **专注累计**：`TimerState = {mode:'pomodoro'|'countup', durationSec, elapsedSec, running, autoNight}`，默认 `{pomodoro, 1500, 0, false, true}`。番茄可选 15/25/45/60 分钟；`timerStart` 若已在跑直接返回；若上一轮已满则先归零；开启 `autoNight` 且当前不是 night 时会 `setAtmos('night')`（因此开始专注会自动把房间切夜并点亮台灯）。`tick(dt)` 每 250 ms 由 `DormPage` 调用（`dt = clamp((now-last)/1000, 0, 3600)`）：番茄钟 `used = min(dt, remaining)` 计入 `focusSeconds`，到 `duration - 1e-6` 时停止、`pomodoroCount+1`、写 meta、`playChime`、toast"一轮专注完成了。起身伸个懒腰，喝口水吧。"；正计时无上限持续累加。`autoNight` 只影响开始那一刻，不因暂停/重置自动恢复原氛围。
- **自动里程碑**（`AUTO_MILESTONES`，`category: 'focus'`）：

| 阈值 | 标题 | 默认颜色 | 绿植阶段 |
| --- | --- | --- | --- |
| 25 分钟（1500 s） | 第一次心流 · 25 分钟 | `#E0A458` | stage 2（≥2 h 才升？见下） |
| 2 小时（7200 s） | 两小时 · 坐得住的人 | `#C9774F` | stage 2 |
| 10 小时（36000 s） | 十小时 · 慢慢长成一片绿荫 | `#7B8F7A` | stage 3 |

  `awardFocusMilestones(prev, next)`：对每个阈值满足 `prev < threshold ≤ next` 且现有里程碑中没有同名 `title` 时，`addMilestone({title, category:'focus', color}, {auto:true, silent:true})`，返回 `{messages, added}` 供调用方提示。去重键是标题；`init` 与 `importBackup` 都会用 `awardFocusMilestones(0, focusSeconds)` 补发（只 toast 最后一条，不播提示音）。`tick` 中：正计时触发里程碑时 `playChime()` 一次并 toast 最后一条；番茄钟在完成分支只 `playChime()` 一次并 toast“一轮专注完成了…”，在未完成的镜像分支中若触发里程碑则 `playChime()` 一次并 toast 里程碑（`roomState.ts:630-680`；同一 tick 不会既走完成分支又走里程碑分支，**不存在双响**）。`addMilestone` 的 `auto` 分支绕过 `ownerUnlocked` 检查，只在内部调用。手动添加需解锁。备份解析上限 milestones 300 条。
- **绿植阶段** `plantStageFor(focusSeconds)`：`≥10h → 3`，`≥2h → 2`，否则 `1`。阶段 1 是模型/白模自带的绿植；`RoomStage` 的 `PlantGrowthOverlay`（位于 `(1.215,0.75,-1.3)`）在阶段 2 叠加 `tier2`、阶段 3 叠加 `tier3` 程序化茎叶（Sphere 叶 + Cylinder 茎），以 `1 − exp(-4.2·dt)` 样式的 damp 淡入，持续正弦微风摇曳（z 振幅 stage≥2 时 0.014、否则 0.4 倍，x 0.008；频率 0.85/0.63）；点击绿植 toast 当前阶段与"满 2 小时 / 满 10 小时"提示。
- **手动里程碑**：`addMilestone({title, category, color?})`：title trim 后 `slice(0,80)`，非空；6 类颜色默认 `CATEGORY_COLOR = {book:'#C9774F', project:'#6F87A6', life:'#7B8F7A', focus:'#E0A458'}`；面板提供 6 色 `MILESTONE_PALETTE = ['#C9774F','#E0A458','#7B8F7A','#6F87A6','#A7829B','#D9C4A3']`；`unlockedAt = Date.now()`；`meshType = CATEGORY_MESH[category]`；`slotId = SHELF_SLOTS.find(未被占用的第一个)` 的 id，或在无空位时 `''`。推入数组末尾并 `void dbPutMilestone`；非 silent 时 toast"「title」已经摆上书架。"或"又记下一枚里程碑。六个格位都满了，它留在成长清单里。"。
- **六槽位规则**：按 D3 表格的顺序（`shelf-1` … `shelf-6`）依次占用"第一个未被任何现有里程碑占用的槽位"。槽位以 `slotId` 持久化在记录里，**不随删除重排**：取下某条后该槽位空出，下一条新记录可占用它；已有记录位置不变。超过 6 条或 `slotId` 无效的记录在书架面板的"留在成长清单里 · 六个格位都满了"区块展示，仍计入成长统计与恶作剧外的删除操作。自动里程碑同样占槽（它们也是 milestones 记录），因此"六格是全部成长记录共用"。
- **3D 摆件**（`RoomStage.buildMilestone`，挂 `ShelfGrowth` 组）：`meshType='books'` → 三本精装书 + 书脊条；`'frame'` → 相框 + 内页；`'sprout'` → 小盆 + 茎叶 + 花苞；`'orb'` → 木质底座 + 半透明发光球 + 内核 + 光晕 Sprite；每件 castShadow/receiveShadow。`syncMilestones` 按记录增删（删除时 dispose 该件的几何与材质）；`updateMilestones` 每件出生时做 0.75 s back-out 弹入（overshoot 1.70158）。目前摆件**不可点选**、没有单件独立动画，只是静态立在槽位 + 出生弹入。
- **成长面板**：`BookshelfPanel` 显示累计专注 `formatFocusLong`、完成番茄轮数、已用槽位 `usedCount/6`、绿植阶段与进度条（下一阈值还差多少）、三条自动里程碑的"已达成 / 还差 …"、六格 `data-shelf-slot`、未上架清单、手动表单（仅主人）；访客可见上述成长概览与全部已上架记录，但看不到添加/删除控件。

**理由**：三个阈值（25 分钟 / 2 小时 / 10 小时）覆盖一次番茄、一段时间陪伴、长期习惯，同时驱动自动里程碑与绿植三阶，让"专注"有可见但克制的回馈，不引入积分/排行榜等焦虑元素。六槽位先到先得、不重排，让每一格像真实书架上的位置一样稳定；溢出保留在清单里避免数据丢失。自动里程碑写入同一张表，使它们也能出现在 3D 书架上并可被取下（取下后按标题去重规则不会再次自动补发——除非导入/初始化时该标题完全缺失）。

**备选与代价**：自动里程碑不写回同一表、单独存布尔标记，可节省槽位但会增加一类状态与 UI；当前选择统一记录、统一删除。槽位满后新自动里程碑只能进清单，3D 书架上不会出现；如果希望"自动里程碑优先上架"需要额外重排策略，未做。计时秒数采用"累加实际 elapsed 片段"的方式而非墙钟差，页面在后台被节流时依赖每 250 ms 的 interval 与 `dt` 上限 3600 s，长时间休眠/关闭标签页期间不累计（只有已保存的 focusSeconds 保留）。

---

## D12. 访客 / 主人隔离，导入导出与锁回策略

**决策（隔离是分层的，不是单点）**

- **写入层（store action）**：`saveNote/deleteNote/addCapsule/deleteCapsule/revealCapsule/addMilestone/deleteMilestone` 都先检查 `ownerUnlocked`，失败给中文 toast 并返回 `null`/`{ok:false}`；`addMilestone` 的内部自动分支是唯一例外。`importBackup` 函数本身**仍不检查** `ownerUnlocked`（它只由主人菜单 UI 触发）；`setupOwner` 仅在无 `ownerAuth` 时允许。
- **展示层（React）**：`NotebookPanel` 非主人只渲染 `visibility==='public'` 且按 `updatedAt` 降序；`CapsulePanel` 非主人直接 `return null`；`BookshelfPanel` 隐藏添加/删除控件；`RoomSidePanel` 的 `openPanel` 对 `capsules`/`ownerMenu` 在非主人时改开 `ownerGate`；`DormPage` 计算 `safePanel`（owner-only 面板在非主人时强制 `null`），并有 `useEffect` 守卫在失去权限时关掉 `ownerMenu/capsules`；`data-owner="owner"|"visitor"`、`data-panel` 供样式/验收。
- **3D 层**：台灯连点 5 次只有在未解锁时才充当入口；已解锁时清空计数并只给开关灯提示。抽屉访客也能拉出（属于物理交互），但拉出后的入口对访客显示"时间胶囊抽屉 · 解锁主人模式"，点了进主人门。
- **导出**：`exportBackup()` 返回 `{app:'liudeng-room', version:1, exportedAt: Date.now(), notes:[...], capsules:[...], milestones:[...], meta: metaFromState(s)}`；不包含计时器、灯/抽屉/机位/面板等瞬时态；**包含 `meta.ownerAuth`（hash+salt）、全部私密手记与胶囊正文与图片 data URL**。`OwnerPanel.handleExport` 做 `JSON.stringify(backup,null,2)` → `Blob('application/json')` → 临时 `<a download="room-backup-YYYYMMDD-HHmm.json">` 下载 → 1.5 s 后 `revokeObjectURL`；不经过网络。
- **导入前校验**（`parseBackup(raw)`，纯函数，返回 `{ok,value}|{ok:false,error}`）：
  - 顶层必须是对象，`app === 'liudeng-room'`，`version === 1`，`notes/capsules/milestones` 必须都是数组，且数量分别 ≤ `BACKUP_LIMITS`：notes 500、capsules 200、milestones 300；`title ≤120`、手记/胶囊正文 ≤20,000、胶囊图片字符 ≤2,600,000。
  - notes：id 非空且去重；title/content 必须是 string 且不超长；mood 必须四值之一、visibility 二值之一；时间非有限数回退 `Date.now()`（updatedAt 依次回退 createdAt/now）；空标题→"未命名手记"。
  - capsules：id 非空去重；title/content 为 string 且不超长；`unlockAt` 必须是 >0 的有限数；`imageDataUrl` 可选但须匹配 D10 的 data URL 正则且不超长；空标题→"未命名胶囊"。
  - milestones：id 非空去重；title 非空并截到 120；category 合法；color 须匹配 `/^#[0-9a-fA-F]{3,8}$/` 否则 `#C9774F`；`meshType` 一律由 category 重新派生（不信任备份里的值）；`slotId` 不合法/为空/重复时自动分配到剩余空槽，无空槽则 `''`；超过 6 条不会丢，而是进"成长清单"。
  - meta：`atmosphere` 须合法才取；`focusSeconds ≥ 0`、`pomodoroCount ≥ 0`（取整）、`createdAt` 有限才取；`mixer` 各轨须在 0..1；`ownerAuth` 必须同时满足 `hash` 为 64 位 hex、`salt` 为 32 位 hex 才保留，否则整块丢弃（导入后回到"未设口令"状态）。
  - 不校验 `exportedAt` 的合理性；不要求胶囊 `unlockAt` 在未来；不做字段级未知属性拒绝（多余属性被忽略）。
- **导入确认与整体替换**：`OwnerPanel.handleImportFile` 先 `readFileAsText` + `JSON.parse`，粗校验 `app` 形状与数组后弹出 `role="alertdialog"` 确认（摘要"手记 N 页 · 胶囊 M 枚 · 成长记录 K 条"、"导入后将替换当前房间的全部内容，且无法撤销。"）。确认后 `importBackup(raw)`：先 `parseBackup`（失败直接返回错误、不改任何数据）→ `replaceAll(backup)`（清空三个 store + meta 并重写）→ 更新 zustand 字段 → `ownerAuth = backup.meta.ownerAuth ?? null`，**`ownerUnlocked = sameAuth ? 当前值 : false`**，其中 `sameAuth` 要求备份与当前都存在 `ownerAuth` 且 hash、salt 完全一致。也就是说：导入自己的同口令备份可保持解锁；导入别处/不同口令的备份会**锁回访客**；导入不含 `ownerAuth` 的备份会清掉本机口令并锁回访客。随后氛围取备份值或保持当前、混音取备份 `mixer` 或保持当前、计时器/机位/抽屉/面板/hover 重置、`lampOn=true`、若 `focusSeconds>0` 再补发自动里程碑。返回 `{ok:true}`。
- **粗校验错误**：无效 JSON → "这个文件不是有效的 JSON，没有做任何改动。"；不是对象或三个数组缺失 → "这份文件看起来不是房间备份，没有做任何改动。"；最终失败显示 `res.error`；成功反馈+toast。
- **已知边界**：`importBackup` 仍不检查 `ownerUnlocked`（目前仅 UI 路径可达；属 store 层缺口）；`replaceAll` 的 IDB 事务失败时内存已替换、`importBackup` 仍返回 `{ok:true}` 并 toast 成功，但 11:06 版本会同时把 `storageWarning` 设为"当前环境无法写入 IndexedDB，导入的内容只保留在内存里。"，界面显示存储警示条（代码核实：`roomState.ts:566, 586, 592`），即"提示已补、返回值语义未改"；胶囊的揭晓状态随记录的 `openedAt` 走（备份里带 `openedAt` 的就是已揭晓，不带的需要重新点开），不再因面板重挂载而一律丢失。

**理由**：把"谁可以写"放在 store 而不是只靠隐藏按钮，防止访客通过控制台直接触发写操作（这是本地门禁能做到的部分）；导入采用"整体替换"而非合并，避免 id 冲突与半合并状态，规则简单且可解释；同口令才保持解锁，避免"换个备份就继承了主人身份"的混淆；导入前把不可信的 JSON 规范化（派生 meshType、清理非法槽位/口令哈希），使坏备份不会把房间带进不可渲染状态。

**备选代价**：合并式导入（按 id 取并集/更新）对用户更温和，但需要冲突策略与 UI，当前以"确认后整体替换"换实现简单；导入文件先读入内存再校验，大文件（虽然限了数量与字符）极端情况下会占内存；对能执行 JS 的本机攻击者，前端任何检查都可被绕过，这不是服务端安全。

---

## D13. 性能与包拆分

**决策与现状**

- 路由级拆分：首页 index chunk（**最终生产构建 2026-12-20 11:43:47**：`index-BHYnNPtM.js` 294,948 B + `index-CAwb91SR.css` 26,154 B；gzip 94.03 / 6.81 kB）不含 three；`/room` chunk（`DormPage-DznC_Z6O.js` 760,728 B + `DormPage-K58ILnYV.css` 73,251 B；gzip 209.67 / 13.59 kB）在导航到 `/room` 时才请求。相对验收前基线（JS 741,728 / CSS 61,770），最终构建使懒加载 chunk 增加 19,000 B JS（约 18.6 KiB）与 11,481 B CSS（约 11.2 KiB，原始字节，未 gzip）。Vite 对 `DormPage.tsx` 的静态 `import '../../../styles/room.css'` 自动拆出独立 CSS chunk。**最终构建完成于 11:43:47（`tsc` exit 0、`vite build` exit 0，vite 7.3.8、70 modules、built in 3.13 s，`.tmp/qa-lead-final2-build.log`）；`dist/` 10 文件合计 5,407,081 B；相对 11:21:45 的中间构建（5,406,808 B）只增 273 B（A2 自发光缓动与 A8 导入门禁修复）。上一版 10:54:51 构建（5,398,708 B）是 state-qa 203 断言的复验对象；11:31:07 候选构建（5,406,915 B）仅作历史。**
- three.js 侧：`pixelRatio` 上限 2；只用一个阴影方向光（2048² 阴影贴图）、两盏无阴影 PointLight 顶灯 + 一盏台灯 PointLight；环境贴图只在构造时由本地 `RoomEnvironment` 生成一次；雨丝用单个 `LineSegments`（140 段，一个 draw call）而非 140 个网格；星星用单个 `Points`；悬停高亮用 Sprite 不克隆材质；摆件数量上限实质为 6 个槽位上的小几何组。`ResizeObserver` 驱动 canvas 尺寸变化。
- 打包配置：`chunkSizeWarningLimit: 1500`（单位 kB）只是抬高警告阈值，**并不减小包体**；没有 `manualChunks`、没有压缩/预渲染插件、没有 PWA。产物只有 Vite 默认的 esbuild 压缩与哈希文件名。
- 模型：Draco 压缩的 GLB 2.53 MB 单文件；进度在 4%–96% 间按 `loaded/total` 映射；无预加载 `<link rel=preload>`、无缓存 SW；浏览器 HTTP 缓存按静态服务器配置生效。本地解码器 1.72 MB 随 `dist/draco/` 部署，其中 `draco_encoder.js` 运行时不使用。
- 依赖：`@react-three/fiber`、`@react-three/drei` 未使用（见 D2），不进入产物但增加安装体积；`react-router-dom ^7.18.8`、`zustand ^5`、`three ^0.181.0` 为实际使用的运行时依赖；`@types/three` 等为开发依赖。

**度量现状（诚实边界）**：已做的是 `dist` 文件字节数、`git diff --stat`、类型检查与最终生产构建（文档工程师 10:56:32 `pnpm typecheck` exit 0；领队 11:43:47 `tsc --noEmit` exit 0、`vite build` exit 0，vite 7.3.8、70 modules、built in 3.13 s，`.tmp/qa-lead-final2-build.log` 给出 gzip 大小：index JS 94.03 kB、DormPage JS 209.67 kB、index CSS 6.81 kB、DormPage CSS 13.59 kB、HTML 0.72 kB）。**尚未做**：FCP/LCP/INP、真实网络下的体积与 Web Vitals、brotli、低端安卓 GPU 帧率、长时运行内存曲线、真机耗电与发热。原始字节数只用于说明分包结构与相对增量。final-qa 新包首轮主回归记录的 rAF 230 帧/5004 ms（约 46 fps，headless SwiftShader 软渲染）只能当作冒烟参考、不是真机帧率。11:12/11:15 style-eng 的 13 视口夜间 CSS 报告（`css-views-final.log`、`css-views-final2.log`）显示无边界溢出/文字裁切/控制台错误；`stage-eng` 最终矩阵 72/65、领队新构建 a11y 22/22 与 `lead-fixes` 回归全过，以及 final-qa a11y 24/24，但这些都不是性能测量。

**后续可做（未做，仅建议）**：为 three/RoomStage 设置 `manualChunks` 或分包诊断；把 `draco_encoder.js` 排除出 `public/`；给 `dorm.glb` 加 `<link rel="preload">`（仅在 `/room` 路由懒加载的前提下需要框架/文档级支持）；弱设备降 DPR 或限制 1.5；闲置标签页降帧（reduced-motion 已做到零常驻 rAF，normal 模式仍持续渲染）；CDN 长缓存/Service Worker 离线（纯本地但增加缓存失效复杂度）。当前没有测量证据表明这些是瓶颈，先测再优化。

---

## D14. 样式系统、响应式与无障碍策略

**决策与现状**

- **无 CSS 框架**：纯手写 CSS，分三文件 `global.css`（基础与品牌，11:19 快照仍未改动）、`home.css`（首页，未改动）、`room.css`（房间；样式工程师冻结版为 **4,973 行 / 101,097 B**，11:20 起未再变化，含 `prefers-contrast: more` 等规则）。不使用 Tailwind/CSS-in-JS/预处理器；类名 BEM 风格（`room-*`、`hud-*`、`side-panel*`、`capsule-card*`、`shelf-slot` 等）。组件内联 SVG 图标（`Icons.tsx`）与 `RoomStage` 运行时创建的 DOM 类名（`room-anchor`、`night-note`、`room-canvas`）由 `room.css` 对应。
- **设计 token**（`global.css :root`）：
  - 纸色：`--paper #f5f0e6`、`--paper-warm #f4eee2`、`--paper-deep #ebe2d1`、`--paper-light #fcf8f0`；
  - 墨色：`--ink #24211c`、`--ink-soft #575044`、`--ink-faint #8a8172`、`--line rgba(36,33,28,.14)`、`--line-strong rgba(36,33,28,.26)`；
  - 强调：`--terracotta #b85c3d`、`--terracotta-deep #9a482e`、`--amber #d99a4e`、`--amber-soft #f1d3a4`、`--glow #ffcc88`、`--sage #74866a`、`--blue #536e82`、`--night #141b23`、`--night-soft #1e2833`、`--cream #f6ead4`；
  - 阴影：`--shadow-soft`、`--shadow-lift`；字体：`--font-sans`（Noto Sans SC / PingFang SC / Microsoft YaHei 等系统栈）、`--font-serif`（Noto Serif SC / Songti / SimSun / Georgia…）、`--font-latin`（Palatino/Georgia/Book Antiqua…）。**没有任何 `@font-face` 或远程字体请求**；装了这些字体的系统显示对应字形，未安装则落到系统后备。
  - 房间局部：`.room-page` 内定义 `--room-night #0e1117`、`--room-glass rgba(252,248,240,.82)`、`--room-glass-strong rgba(252,248,240,.94)`、`--room-shadow …`；`[data-atmosphere='rainy'|'night']` 改页面渐变/底色与文字、玻璃片、HUD 等颜色。
  - 3D 侧美术参数不在 CSS：见 `RoomStage.ATMO`（D6）、`CATEGORY_COLOR`/`MILESTONE_PALETTE`（D11）、`INTERACTIVE_HINT` 锚点（D3）。
- **改样式入口**：全局颜色/字体改 `src/styles/global.css` 的 `:root`；首页布局改 `home.css`；房间页面、HUD、侧栏与移动端改 `room.css`（冻结版 4,973 行；已冻结，改前先看工作区状态并协调，避免覆盖同事改动）；3D 光影与颜色改 `RoomStage.ts` 的 `SHOTS`/`ATMO`、`materials.ts` 的材质覆盖与自发光强度、`WhiteRoom.ts` 白模材质；不要改 `dist/`（构建产物，不入库）。
- **响应式**：基础 `.room-page { height:100dvh; overflow:hidden; }`；`room.css` 可检索到断点 `max-width:1120px`、`761–980px`、`max-width:760px`（主移动布局）、`max-width:760px & max-height:700px`、`max-width:390px`、`max-width:330px`、`max-width:340px`、`max-height:560px & max-width:980px`（横屏矮屏）、`hover:none` 与 `(hover:none) and (pointer:coarse)`（隐藏标签副标题、触屏尺寸）。**已使用 `env(safe-area-inset-*)`**（11:19 在 `room.css` 检索到 13 处，含底部 HUD/侧栏的安全区内边距）；`hud-card` 最大高度 `min(66dvh,600px)` 内部滚动，`overscroll-behavior:contain`；`body { overflow-x:hidden }`。触屏无 pinch（见 D5/D15）；HomePage 另有独立响应式（本轮未改，亦未重测，首页只做了 00:01 的基线冒烟）。（旧稿写的"未使用 safe-area-inset"已过时。）
- **无障碍（11:16–11:19 复核）**：
  - **语义**：`<aside className="side-panel" role="dialog" aria-modal="true" aria-label=… tabIndex={-1}>` 用于手记、胶囊、书架、主人菜单、主人口令、帮助六个侧栏（`SidePanels.tsx:142/519/895/1282/1428/1536`）；图标按钮有 `aria-label`，可切换按钮有 `aria-pressed`/`aria-checked`/`aria-expanded`/`aria-haspopup`；模式胶囊有 `aria-haspopup="dialog"` 与 `aria-expanded`（`DormPage.tsx:471`）；滑杆 `input[type=range]` 有 `aria-label` 与 `aria-valuetext`（以源码为准）；`storage-banner` 与表单错误 `role="alert"`；启动态/加载态 `.room-boot`、`.dorm-veil`、路由 fallback 用 `role="status" aria-live="polite"`。
  - **Toast 双层处理（已实作）**：`DormPage.tsx:599–608` 外层 `<div className="toast-region">` **没有** `role`/`aria-live`；只有存在 toast 时渲染的内层 `.toast` 带 `role="status" aria-live="polite" aria-atomic="true" data-testid="room-toast"`，并带 `.toast__close`（`aria-label="关闭这条消息"`）。样式层 `.toast-region` 被设为不拦截指针（`pointer-events:none`，内部可交互元素恢复），所以 toast 不会挡住下方 3D/控件。旧稿"toast 直接 role=status"及"toast 可能挡点击"的描述已过时。
  - **模态焦点管理（已实作）**：`DormPage.tsx:198–258` 在 `activePanel` 打开时用 `requestAnimationFrame` 把焦点移到 `.side-panel`（必要时补 `tabindex=-1`），记录打开前焦点元素；捕获阶段监听 `keydown`，`Tab`/`Shift+Tab` 在面板内可见、未禁用的可聚焦元素间首尾循环（先过滤 `getClientRects()` 与 `aria-hidden`）；面板关闭且原触发元素仍连接时 `trigger.focus({ preventScroll:true })` 归还焦点。访客被拦截的面板不抢焦点。**旧稿"没有 focus trap、没有焦点归还"已过时。**
  - **键盘**：`1–4` 机位、`?` 帮助、`Escape` 先关已开面板（`closePanel()`），再关 popover，最后若不在 overview 则 `setShot('overview')`（`DormPage.tsx:342–351`；从 desk 等机位关面板时 `closePanel` 仍会顺带回 overview——这是旧有行为）；`Ctrl/Cmd+Shift+K` 打开主人门/菜单，**输入类控件聚焦时该组合键被让给输入框**（`:356–368`），`Escape` 在输入框内仍生效。六个物件的标签是真正的 `<button>`，可 Tab 聚焦/Enter 激活，但点击后 `btn.blur()` 会使焦点回到页面主体（Windows 键盘焦点丢失，`stage-eng.md` 已报告，11:17 源码仍在，未修）。3D 轨道旋转/缩放没有键盘等价；HUD 的四机位、快捷按钮（台灯/手记/抽屉/成长）提供部分替代。popover 外点关闭排除 `.hud-wrap, .toast-region, .toast__close`（`:260–270`），点 toast 不再误关混音/声音弹层。
  - **错误分层**：模型失败用 `.stage-fallback-note` + 重新加载实景；舞台初始化失败才用 `stageError` 全屏层（role=alert/重试），原始错误 detail 仅 `?debug=1` 显示；`aria-expanded` 等状态随 `safePanel` 更新。
  - **动效偏好（已从 CSS 扩展到 3D）**：`global.css` 在 `prefers-reduced-motion: reduce` 下把动画/过渡压到 0.001 ms；`room.css`（11:19 仍在 `:4961`）同媒体查询把 `.room-page`/`.room-boot` 等过渡压到 0.01 ms，并禁用相关动画。`RoomStage.ts:351–356、613–671`：构造时读取 `matchMedia('(prefers-reduced-motion: reduce)')`，reduce 模式**不启动常驻 rAF 循环**，只 `drawStill()` 画一帧：`updateCamera(10)` 把相机/目标/FOV 直接置到目标、`cutaway.snap()` 一步对齐剖切、`updateAtmosphere(10)`/`updateDrawer(10)`/`updateWindowFx(10)`/`updateHoverGlow(10)`/`updatePlant(10, 0)` 以到位值绘制，不播雨丝位移、星点闪烁、绿植摇曳、抽屉/摆件/灯光缓动；`click`、`focusin` 捕获监听与指针/resize/状态变化通过 `scheduleStillRender()` 合并至多一帧重绘。系统偏好实时变化由 `motionQuery.addEventListener('change', …)` 处理：切到 reduce 时取消 rAF 并画静帧，切回 normal 时恢复循环（`lastTime` 重置避免 dt 尖峰）。**领队最终构建 `.tmp/qa-lead-a11y.json` 实测（11:36:04，22/22 ok）：reduce 闲置 2.2 s rAF `c0=1→c1=1` delta=0；交互 `beforeClick=1→afterClick=2` 新增 1 帧（点击触发的按需静帧重绘）；再闲置 delta=0；切回 normal `afterIdle=2→c3=63`（+61 帧）恢复持续渲染；`errors=[]`、`console=[]`。** 这是本次验收的关键修复；独立 final-qa 无障碍报告（`.tmp/reports/final-qa-a11y-run.md`，11:34:55）**24 PASS / 0 FAIL**（含 A-12 reduce 闲置 rAF 0 次、A-16 normal 恢复约 80 次 / 2232 ms）。真机低端设备与触屏 reduce 未测。
  - **对比度/高对比**：11:19 可见 `room.css` 新增 `@media (prefers-contrast: more)` 加固规则与多处 `:focus-visible` 轮廓；但**没有自动化 WCAG AA 对比度审计记录，冻结前也未补做人工/读屏走查**，不写成"已通过无障碍认证"。

**理由**：纸感原木的视觉一致性靠少量全局 token 就能跨首页/房间传播；房间另有三种氛围的局部覆盖，避免为每套氛围复制整套样式。选择手写 CSS 以不引入构建期依赖并完全掌控 `prefers-reduced-motion` 等降级。无障碍策略是"HTML 控件优先、canvas 为补充"，但 3D 交互的键盘与动效降级确实不完整（见下）。

**已知差距与最终状态（诚实清单，最终同步 11:56）**：仍开放：①双指缩放未实现而帮助/页面提示仍写"滚轮或双指缩放"；②标签按钮提交后 `blur()` 使 Windows 焦点落回 `document.body`（`stage-eng` 实测；`inert` 未设）；③无键盘旋转/缩放/物件轨道替代；④3D 画布虽有 `role="img"` 与 `aria-label`，但内部没有屏幕阅读器可遍历的替代结构；⑤`Escape` 在输入框内仍关面板（对表单可能是非预期）；⑥对比度像素采样、超长文本、真机触屏与读屏无数据；⑦B16 无修改口令入口；⑧A8 的 `replaceAll` 写库失败仍返回 `ok:true`+`storageWarning`（已补 `ownerUnlocked` 门禁，见 D15 A2 表）；⑨A9/F-04 首页与房间主题/灯光联动未闭环（`HomePage` 本轮未改；D1-03 首访跟随系统已修并实测）；⑩A10 `lateNight` 仍只在打开时判定；A11 StrictMode 潜在释放风险、A12、A14、A15 见下。**已解决并实测（旧稿已过时）**：3D reduced-motion（领队最终新包 `.tmp/qa-lead-a11y-prod-final2.out` 与 `.tmp/qa-lead-a11y.json`，11:46:48，22/22：reduce 闲置 2.2 s rAF delta=0、交互按需 +2 帧、再闲置 0 帧、切回 normal 恢复 +46 帧、无未捕获错误/空 console；独立 final-qa 无障碍 24/24）、dialog 焦点陷阱/归还/`aria-expanded`、`safe-area-inset`、toast 不完全遮挡点击（单个 polite live region）、标签避让与夜间便签停靠、A2 自发光缓动（11:51:53 uniform 探针）、D1-03 主题推断不写死偏好。

---

## D15. 已知技术债、待核查项与后续建议

> **阅读说明（最终同步 11:56）**：下面 A 表是文档工程师在 2026-12-20 00:03–00:14 首轮读码时留下的原文脉络，保留以便追溯；表中已就地标注最终状态（A5/A6/A7/A13/A2 已修，A8 部分修，A3 行号已变）。**当前状态以《A2. 终审核对（最终版）》与 B/C 新文为准**，最终验收结论以 `docs/room-progress.md` 和 lead/QA 的最终回归记录为准。未经过运行时复现的不标为"已确认 bug"，只写"潜在风险/待核查"。

### A. 需要 lead / 对应工程师核查的潜在 bug 与不一致

| # | 发现（位置） | 影响 | 建议 |
| --- | --- | --- | --- |
| A1 | **双指缩放缺失**：帮助面板、页面提示写"滚轮或双指缩放"，`RoomStage.ts` 只有单指 Pointer 拖动与 `wheel`，无多指/`pinch` 逻辑（`rgba`/栅格/ `touch-action:none` 也不会让浏览器默认缩放生效） | 触屏用户按文案尝试会失望；属"文案宣称 > 实现" | 要么补双指捏合（两指距离映射半径），要么把帮助与提示文案改成"单指拖动旋转、双指…（未实现）"的实际说法；验收脚本不要断言 pinch 通过 |
| A2 | **材质自发光无 0.4 s 缓动（已修）**：旧版 `applyGlbAtmosphere`/`applyWhiteRoomAtmosphere` 在订阅回调中直接赋 `emissiveIntensity`；逐帧 damp 的是点光、光晕、窗景 | 旧规范"0.4s 缓动"只在灯光/光晕成立；关灯立刻停光、开灯立刻亮材 | 最终 11:43:32 已改为逐帧以 `k = 1 - exp(-2.6*dt)` 传 `blend` 插值材质自发光（GLB + 白模），初始/回退/切模型保留 snap；11:51:53 A2 uniform 探针实测正常态中间值与 reduce 直落终态（见 D6、D15 A2 行） |
| A3 | **帮助的 Esc 描述**："按 Esc 回到全景并关上打开的面板"；实际 `DormPage` 是 `activePanel ? setPanel(null) : popover ? … : setShot('overview')`，且 `closePanel` 若从 desk 机位关面板会顺带回到 overview | 面板开着时按 Esc 只关面板、镜头可能仍停在 desk；用户需再按一次 | 文案改成"先关面板/弹层，再回全景"，或改代码一次完成；验收用例不要假设一次 Esc 必回 overview |
| A4 | **帮助"深夜只剩台灯"与 `ATMO.night` 不符**（hemi 0.32、方向光 0.5、环境贴图 0.1 仍在） | 属观感表述与数值不一致，未必是 bug | 文案改"只剩台灯暖着"等软表述，或数值真要压到近零（需重审夜景可读性） |
| A5 | **`prefers-reduced-motion` 不作用于 3D**（`RoomStage` 全文无 `matchMedia`） | 晕动敏感用户只能关闭 CSS 过渡，3D 相机阻尼/雨丝/摇曳仍在动 | 3D 读取偏好后降低相机阻尼（或瞬移机位）、停雨丝/摇曳/出生弹入；至少在验收清单标为未覆盖 |
| A6 | **抽屉快捷按钮可能双响**：`DormPage.toggleDrawer` 里 `setDrawer(!open)` 后手动 `ambientEngine.playDrawer()`；同时 `RoomStage` 订阅 `drawerOpen` 变化也会 `playDrawer()`；而 3D 抽屉点击走 `performAction → setDrawer` 只经订阅一次 | HUD 的抽屉按钮每次开合可能响两声；音量/听感异常 | 去重：只保留订阅触发或只保留 HUD 显式调用；本轮未运行时复听，列待核查 |
| A7 | **`localStorage` 元数据镜像只写不读**：`putMeta/replaceAll` 写 `liudeng-room:meta`，`loadAll` 只 `IDB meta.get('room')`；源码注释却称供首页/下次加载快速读 | 镜像成冗余副本，增加两处真源不一致的机会；注释误导维护者 | 要么在 `loadAll` 加"IDB 无值/失败时回退 manifest"，要么删除镜像与注释；并同步文档 |
| A8 | **`importBackup` 无 `ownerUnlocked` 校验**；`replaceAll` 失败时内存已替换但 `importBackup` 仍返回 `{ok:true}` 并 toast 成功（仅 `storageWarning`） | 前者在非 UI 路径可被调用；后者 IDB 写失败时用户看到"导入完成"但重载后数据可能没落盘 | 在 store 层加 `if (!get().ownerUnlocked) return {ok:false,error}`；检查 `replaceAll` 返回值并返回失败/明确警告；本轮仅为代码观察 |
| A9 | **`HomePage` 的 `lightsOn` 不会传给 `/room`，也没有 `data-theme`**；`roomState` 读取 `document.documentElement.dataset.theme` 却无写入者 | 首页"关掉台灯"后再进房间不会继承首页灯光；"读取主站浅/深主题"实际未闭环 | 需要产品决策：要么首页灯光状态写入 `data-theme`/store 作为初始氛围，要么明文说明初始只跟随系统；验收按最终实现记录。注意：与"首访氛围跟随系统/prefers-color-scheme 且不写死偏好"（D1-03）是两件事，后者已修并实测 |
| A10 | **初始 `lateNight` 只算一次**（`init`），没有跨 00:30/05:00 的定时重算 | 页面从 00:29 挂到 00:31 不会出现便签；跨 05:00 后便签仍显示直到刷新 | 可在计时 tick 中按分钟重算 `lateNight`（成本极低）或明确"仅打开时判定"；待核查 |
| A11 | **`RoomStage.dispose()` 会遍历 `scene` 释放所有几何与材质，包括传入的 `root`（GLB scene 或白模组）**；而 `DormScene` 的 `root = useMemo(...)` 在模型来源不变时会复用同一对象。开发模式 `StrictMode` 会 mount→cleanup→mount，第二次挂载可能拿到已 `dispose()` 的几何/材质 | 理论上 dev 模式会出现白屏/材质丢失或 WebGL 警告（生产双挂载不存在；机位切换不重建 root）；本轮未在浏览器复现 | 核查 `disposeObject(scene)` 是否应跳过 `root` 内部资源或让 `DormScene` 在 cleanup 时同样丢弃缓存；至少应在最终回归里用 dev 模式（StrictMode）跑一次 `/room` 验证；列为**潜在 bug 待核查** |
| A12 | `meta.createdAt` 有类型与导入校验，但 `metaFromState` 不写；`Backup.meta.createdAt` 实际通常缺失 | 对功能无影响，只是字段名存实亡 | 统一：要么初始化为首次创建时间并持久化，要么从类型删去（导入兼容仍保留可选） |
| A13 | `RoomStage` 的标签每帧写 DOM transform，当前无互相避让；在窄屏/多个交互物挤在一起时可能重叠 | 仅视觉；**首轮记录，后续已修**：现状见 A2 表（屏幕空间避让 + 便签停靠，最终矩阵 72 组 / 65 过，7 项为 320 宽夜间主动隐藏） | 可做简单的垂直错位或按优先级隐藏；320 宽夜间作为已知取舍保留 |
| A14 | `package.json` 里 `@react-three/fiber`、`@react-three/drei` 未使用；`pnpm` 字段被 pnpm 12 忽略（虽 `pnpm-workspace.yaml` 已有配置）；无 lint 脚本 | 依赖噪音、安装告警；不影响运行 | 清理未用依赖与失效字段；若规范要求 lint，需补 ESLint 配置并写进脚本（当前无） |
| A15 | `draco_encoder.js`（954 KB）与运行时不需要的解码器文件一起复制进 `dist/draco/`；`pmremGenerator.dispose()` 未连同临时 `RoomEnvironment` 的 scene 一起清理（微小泄漏，构造一次） | 产物冗余约 1 MB；微内存 | 产物优化时处理；非阻塞 |

### A2. 11:17–11:19 终审核对（覆盖首轮 A 表的当前状态）

| # | 11:17–11:19 状态 | 证据 / 说明 | 结论与建议 |
| --- | --- | --- | --- |
| A1 | **仍开放（未修）** | `RoomStage.ts:605–610、780–859` 仍只有一个 `activePointerId`；无 pinch。帮助/提示仍写"滚轮或双指缩放"（`DormPage.tsx:462` 页面提示） | 交付前应改文案或补双指（两指距离→缩放半径）；最终验收不得写"pinch 已通过" |
| A2 | **已修复并探针实测（11:43:32 / 11:51:53）** | 旧版 `RoomStage` 未向 `applyGlbAtmosphere(..., blend = 1)` 传混合参数，材质自发光瞬切；最终版 `applyMaterials(atmosphere, lampOn, blend)` 把每帧 `k = 1 − exp(−2.6·dt)` 传入 GLB/白模两路，初始/回退/切模型与 reduce 仍即时对齐。领队 `final2` 回归 24/24、final-qa 新包 82/0、24/24、10/10 通过；`final-qa-emissive.log`/`-raw.log` 在 GLB 正常态观测 1,070 次 emissive uniform 上传（含中间值），reduce 对照直接出现终态值，探针无错误 | 规范 0.4 s 语义：指数时间常数约 0.385 s，过半约 0.35 s、90%≈0.99 s、95%≈1.26 s（final-qa 最终报告 §2.1，11:57:01 重写版），与精确 400 ms 不同属可接受工程近似；白模路径未单独做 uniform 探针（源码共用同一 branch） |
| A3 | **仍开放（帮助文案未改）** | `SidePanels.tsx:1551` 仍写"按 Esc 回到全景并关上打开的面板"；`DormPage.tsx:342–351` 是三步优先（面板→popover→overview），关面板不一定回 overview | 改文案为"先关面板/弹层，再回全景"，或在关面板时同时回 overview；不属于阻断问题 |
| A4 | **仍开放（措辞）** | 帮助仍称"深夜只留台灯"；`ATMO.night` 半球光 0.32、方向光 0.5、环境贴图 0.1 仍在；性质为观感文案与参数的张力 | 改软措辞或调整夜景最低可见度，需视觉复核，不阻塞 |
| A5 | **已修复并最终构建实测** | 最终 `RoomStage.ts`（11:43:32）：matchMedia reduce + `drawStill()` 静态按需单帧 + `motionQuery.change` 实时切换；领队最终新包实测（`.tmp/qa-lead-a11y-prod-final2.out` / `.tmp/qa-lead-a11y.json`，11:46:48，22/22）：reduce 闲置 2.2 s rAF `c0=1→c1=1` delta=0、交互 `beforeClick=1→afterClick=3`（+2 帧）、再闲置 `3→3` delta=0、切回 normal `afterIdle=3→c3=49`（+46 帧）恢复持续渲染；`matches=true`、reduce 下 hydrated、GLB ready、`errors=[]`、`console=[]`；独立 final-qa 无障碍 24/24（`.tmp/reports/final-qa-a11y-run.md`，11:48:24） | 仍需真机低端设备/触屏 reduce 与读屏走查；headless 动态切换偏好已实测 |
| A6 | **已修复（本轮）** | `RoomStage.ts:594` 是 `playDrawer` 唯一调用点（订阅）；`DormPage.toggleDrawer` 不再显式播放。`playChime` 仅 `roomState.ts:649/659/673`，同 tick 至多一支；`playUnlock` 无调用点 | 代码去重成立；需音频回归复听。`playUnlock` 未用仅作为功能缺口记录，不是 bug |
| A7 | **已修复（语义统一）** | `roomStore.ts` 的 `readMetaMirror()` 只在 IndexedDB 打不开/`loadAll` 失败时回退读取 `liudeng-room:meta`；正常以 IDB 为准，不宣称首页/快速读；`putMeta` 仍先写镜像（best-effort）再写 IDB | 修复后镜像成为真正 fallback；保留的风险仅是镜像与 IDB 短暂不一致（写入顺序导致），IDB 可用时被忽略 |
| A8 | **部分修复（11:43:32）：主人门禁已补；写库失败语义保留为设计取舍** | 最终 `roomState.ts:571` 在 `importBackup` 开头 `if (!current.ownerUnlocked) return { ok:false, error:'请先解锁主人模式，再导入备份。' }`（store 层，不只 UI）；解析/规范化失败整体不替换。`replaceAll` 返回 false 时（`:599`）本次改动只保留在内存，`storageWarning` 为"当前环境无法写入 IndexedDB，导入的内容只保留在内存里。"，仍 `return { ok:true }` 并带存储告警，不部分写库、不破坏原盘。领队确认该内存降级为已知设计取舍 | 未闭环：写失败仍报成功（带 warning）；若未来要求强一致，应返回失败或提供重试/回滚提示。作已知限制披露，不宣称 A8 全部解决 |
| A9 | **联动仍未闭环；初始跟随系统已修复并实测** | `HomePage.tsx` 本轮未改（mtime 23:18:17），没有写 `data-theme`，`lightsOn` 只是门厅 SVG 灯且不入库；`roomState.init` 读 `document.documentElement.dataset.theme`、`DormPage` 根节点自己设 `data-theme={atmosphere}`；无主站主题写入方。D1-03 修复后首访按系统深/浅色推断氛围且不写死偏好（领队主题回归 7/7、final-qa 深色压力 10/10） | 文档写"首访跟随系统深浅色，手动选择后持久化；`data-theme` 钩子保留但当前无写入方，不宣称读取主站主题"；首页与房间联动作为已知限制/产品待决 |
| A10 | **仍开放（低风险）** | `roomState.ts:132/227/256/275` 的 `lateNight` 只在 init 计算，无跨 00:30/05:00 的定时重算 | 可每分钟按本机时钟重算（成本极低）；或明确"仅打开时判定"写进帮助/限制 |
| A11 | **潜在风险（未运行时复现）** | `RoomStage.dispose` 会释放传入 `scene` 的几何/材质；`DormScene` 的 root 由 `useMemo` 缓存、在 effect cleanup 时未主动丢弃；StrictMode dev 双挂载可能复用已 dispose 资源 | **需在 dev（StrictMode）实测 `/room`**（或读 `useDormModel` 是否有变更）；若复现，修复 `disposeObject` 跳过共享 root 或在 cleanup 时重置缓存；不要在无证据时写"必现" |
| A12 | **仍开放（低）** | `meta.createdAt` 仍不在 `metaFromState` 写入，仅类型/导入校验保留 | 无害；统一为真实创建时间或删字段 |
| A13 | **已修复并有最终矩阵** | `RoomStage.ts` 屏幕空间标签避让（`LABEL_LAYOUT` 三档）+ `nightNote` 停靠候选（`findNoteDock`/`noteSpotAllowed`）；`stage-eng` 最终矩阵（11:20，`cam-final3-summary.txt`）**72 组合 / 65 过**，7 项未过全为 320 宽夜间便签主动隐藏（320×360 四机位 + 320×568 夜间 overview/desk/top），`overlaps/clipped/uiHits` 均为空，非重叠/裁切；360×640、844×390、667×375 夜间通过且便签在框内；雨天 1440×900 四机位 4/4（`cam-rain-summary.txt`） | 320 宽夜间隐藏为已知取舍，后续可为极小屏提供便签收放入口；真机未测 |
| A14 | **仍开放（技术债）** | `@react-three/fiber`、`@react-three/drei` 仍未使用；`pnpm` 字段仍被 pnpm 忽略；无 lint 脚本 | 清依赖/字段，按需补 ESLint；不影响当前运行 |
| A15 | **仍开放（优化项）** | 最终 `dist/draco/` 仍复制 4 文件 1,717,701 B（含 `draco_encoder.js` 954,360 B）；`RoomEnvironment` 临时场景未连同 PMREM 释放（微小） | 交付后处理；非阻塞 |

**其他首轮发现/目前核实状态（最终）**：输入态热键守卫已实作（数字/`?`/快捷键在输入控件内不触发，`Ctrl/Cmd+Shift+K` 也跳过输入控件；`Escape` 仍例外）；toast 内层 live region + 外层 `pointer-events:none` 已实作；`storageWarning` 已有 `role=alert` 与 `.storage-banner`；**模型 10 s 超时回退白模已由领队最终新包 `qa-lead-fixes-final2.out`（11:44:42，24/24）第 22–24 步复跑通过**：GLB 卡死后约 10 s 触发超时回退白模、回退时有可见说明（含超时原因）、回退白模舞台就绪；说明条文案“实景模型没能打开（模型文件加载超过 10 秒仍未完成），已换成白模舞台。灯、手记、抽屉和架子都还在；重新加载实景”（11:21:45 中间构建的 `.tmp/lead-fixes.out` 记录 `elapsed=10574 ms`，仅作历史）；帮助/主人入口 dialog 焦点管理、Esc 关闭并归还焦点、`aria-expanded` 由最终新包 `qa-lead-a11y-prod-final2.out` / `.tmp/qa-lead-a11y.json` 22/22 与 final-qa `final-qa-a11y-run.md` 24/24 实测覆盖；toast 单个 `role=status`/`aria-live=polite`/`aria-atomic=true` 内层 live region + 外层 `pointer-events:none` 已实作并实测（`toastRole:"status", toastLive:"polite", toastAtomic:"true"`，toast 可关闭）；`webglcontextlost/restored` 恢复文案仍为源码核对、未浏览器真触发；**A2 自发光缓动已于 11:43:32 接入，11:51:53 uniform 探针实测（见上表 A2 行）；白模路径未单独做探针**。**未获最终实测覆盖的项（例如音频完整听感、被系统挂起后的 HUD 状态与卸载清理、真机触屏/读屏、对比度像素采样、StrictMode 开发态资源释放）不在此表宣称通过，逐项状态见 `docs/room-progress.md`。**

### B. 已确认的"按设计如此"或可接受的边界（11:19 更新）

- `ownerUnlocked` 不持久化、刷新回访客；`audioEnabled` 不持久化、刷新静音；`shot`、`panel`、`lampOn`、`drawerOpen`、`timer` 本轮进度不持久化（刷新后重置为初始态：全景、氛围按"已选偏好 → 宿主 data-theme → 系统深浅色"推断、台灯按氛围）。`atmosphere`（用户明确选择或手动改过后才写入）、`focusSeconds`、`pomodoroCount`、`mix`、`ownerAuth`、`notes/capsules/milestones` 持久化。
- `focusSeconds` 在每次计时 tick 且 delta > 1000 ms 时落盘，并在 `visibilitychange`/`pagehide`/卸载时 `flushRoomMeta()`；后台/锁屏/休眠期间 `setInterval` 暂停或限频，不追补，不保证"墙钟累计"；刷新最多丢一个 tick（不是旧稿的每 4 s 节流）。
- 书架 6 个槽位一旦分配不重排，删除某槽后后续槽位不补位（`SHELF_SLOTS` 对应位置）；自动里程碑与手动记录共用 6 槽；超出进入清单。
- 时间胶囊 `unlockAt` 只校验有限正数且 > now+5000 ms，不限制未来上限，按本机时钟判断；未到期只显示倒计时与提示，不显示标题/正文/图片；到期后需手动拆封；**拆封后 `openedAt` 持久化**，刷新后不再重复"刚拆封"动效与未读提示的语义（`state-qa` 终稿 11:18 实测 T18/T19/T26 与 R01–R09 通过：真实 UI 揭晓→导出→删除→回导→刷新保持 revealed；领队最终构建 `lead-fixes` 回归亦确认刷新后胶囊仍保持 revealed）；访客不能拆封/写胶囊。
- 口令是本地隐私门禁不是服务端安全：随机盐 + SHA-256、无迭代拉伸、无尝试上限/退避（最终 `roomState.ts` 复核未见 lockout/backoff）；能接触浏览器存储/控制台的人可绕过或离线猜解；无找回密码流程，备份内含哈希与盐而非明文口令；本轮未新增"修改口令"入口（B16：主人菜单无改密项，需重置/导入备份）。
- 导入是整体替换，非合并；不同口令/无口令/哈希不同的备份导入后 `ownerUnlocked=false`，无口令或不同口令的旧主人身份不会带入；最终版 `importBackup` 先校验 `ownerUnlocked`（A8 部分修复），解析/规范化失败整体拒绝；`replaceAll` 写库失败时本次改动仅内存生效并 `storageWarning`（A8 保留边界）。
- `?debug=1` 的节点/绑定浮层是开发/验收用，生产加参数也可打开（不主动显示在普通 UI）；**没有 `E` 键快捷键**（目前键盘仅 `1–4`、`?`、`Escape`、`Ctrl/Cmd+Shift+K`）；`?debug=1` 是 URL 查询参数。
- 数据容量（`state-qa` 终稿 11:18 复验）：手记 500 篇上限、时间胶囊 200 枚上限；超限时拒绝并保留输入、删除后可恢复、刷新后仍一致；`importBackup` 校验结构、容量、口令哈希与数据 URL 大小，不合格整体拒绝。
- 没有账号/后端/上传/云同步/跨设备同步；无 Service Worker/离线缓存；模型与 Draco 解码器全部同源静态文件（`BASE_URL` 前缀）。

### C. 后续路线（建议优先级；终审后仍未关闭者优先）

1. **终审收口记录（最终冻结 2026-12-20 11:43:32；构建 11:43:47）**：11:30:54 修复 `roomState.ts` D1-03（主题推断不写死偏好）；11:43:32 落盘 A2（`RoomStage.ts` 70,465 B，自发光缓动）与 A8（`roomState.ts` 24,656 B / 720 行，导入前 `ownerUnlocked` 门禁），源码冻结。11:43:47 最终生产构建完成（`tsc --noEmit` exit 0、`vite build` exit 0，vite 7.3.8，70 modules，3.13 s；`.tmp/qa-lead-final2-build.log`）：`index-BHYnNPtM.js` 294,948 B、`DormPage-DznC_Z6O.js` 760,728 B、`index-CAwb91SR.css` 26,154 B、`DormPage-K58ILnYV.css` 73,251 B、`index.html` 1,059 B，`dist/` 10 文件 5,407,081 B。**最终包验收**：领队 `lead-fixes` 24/24（`.tmp/qa-lead-fixes-final2.out`，11:44:42：超时约 10 s 回退白模、Esc/机位、主人解锁、胶囊揭晓持久化）、主题持久化 7/7（`.tmp/qa-lead-theme-persist-final2.out`，11:45:30）、干净源 2/2（`.tmp/qa-lead-clean-origin-final2.out`，11:45:43）、无障碍/reduced-motion 22/22（`.tmp/qa-lead-a11y-prod-final2.out` 与 `.tmp/qa-lead-a11y.json`，11:46:48）；独立 final-qa 新包：主套件 82 PASS / 0 FAIL / 0 WARN / 0 SKIP（`.tmp/reports/final-qa-run.md`，11:47:38，exit 0，101.8 s，含 D1-02 干净源、D1-03 深色重载 `atmosphere=night`）、无障碍 24 PASS / 0 FAIL（`final-qa-a11y-run.md`，11:48:24，exit 0，29.4 s）、深色压力 10/10（`final-qa-darkstress.log`，11:49:02：新标签 5/5 + 重载 5/5）、A2 自发光探针（`final-qa-emissive.log` / `-raw.log`，11:51:53：GLB 正常态 1,070 次 emissive `uniform3f` 上传含中间值，reduce 直接终态，无错误）。**历史对照**：11:31:07 候选包（`DormPage-Bk27PSBZ.js`）报告归档 `final-qa-1131-*`；11:25:29 `final-qa-oldbuild-run.md` 的 81/1（D1-03）对应 11:21:45 中间构建；11:38 `final-qa-preclean-run.md` 80/2 为 localhost 旧 profile 未清的测试环境假失败，清数据后复测 82/0（旧包报告，现仅作历史）。专项终稿：`state-qa` 203 断言 / 202 过（唯一 P2 = B16 无改密入口，测 10:54:51 构建，未在最终包重跑）；`style-eng` 13 视口 / 132 组面板（对应冻结 CSS）；`stage-eng` 72/65（7 项为 320 宽夜间主动隐藏便签，对应冻结 `RoomStage.ts`）。**仍未关闭、建议后续优先**：①A1 双指缩放未实现且帮助/页面提示仍写"滚轮或双指缩放"；②A3 帮助 Esc 文案仍与三步行为不一致；③A4 夜景"只剩台灯"措辞仍与数值有张力；④A8 `replaceAll` 写失败仍返回 ok+storageWarning（主人门禁已修）；⑤A9/F-04 首页与房间主题/灯光联动未闭环；⑥A10 `lateNight` 仅 init 时判定；⑦A11 StrictMode 潜在资源释放风险未见最终 dev 复测记录；⑧A12 `meta.createdAt` 未写入；⑨A14 未用依赖与无 lint、A15 `draco_encoder.js` 冗余；⑩真机触屏/读屏、完整音频听感、对比度审计无数据；⑪B16 无改密入口。**交付提交 `15c929e`（2026-12-20 12:03:24，位于基线 `8670f0a` 之上）已落盘**，含 15 个源码文件修改与四份文档、规格副本共 20 文件，提交后工作树干净；文档状态收尾为后续 docs-only commit（以 `git log -1` 为准）。
2. **无障碍补齐（不阻塞但应排期）**：标签按钮点击后保留可见焦点（替代 `blur()` 或在 `pointerdown` 阻止焦点转移）；为旋转/缩放/拾取提供键盘等价或明确屏幕阅读器说明；`Escape` 在输入框内不关闭面板；对比度 WCAG AA 审计；live region 去重与重复播报检查；真机 VoiceOver/NVDA 走查。
3. **数据健壮性与安全边界**：`replaceAll` 写失败时的错误语义/回滚提示（主人门禁已补，写失败仍内存生效并 warn）；口令改密入口（B16）与可选 PBKDF2/Argon2 迭代、尝试退避（当前无）；备份 schema 版本迁移（`version` 升级路径，不兼容时清晰拒绝）；IndexedDB 配额/`QuotaExceededError` 恢复建议；`meta.createdAt` 清理；HomePage 灯光/主题与房间初始氛围是否打通（产品决策）。
4. **体积与性能**：剔除未用 `@react-three/*` 依赖与 `draco_encoder.js`；必要时 `manualChunks`；真实测量 Web Vitals、首屏/懒加载 chunk gzip 后大小、长任务、低端安卓帧率/内存/温度；按证据决定降 DPR、按需刷新或 Service Worker 离线缓存。
5. **体验增量**：双指 pinch；帮助文案与实现对齐（Esc/只剩台灯/双指）；夜间便签跨时段自动更新；`playUnlock` 用在解锁/设口令处或删除；胶囊/摆件小动画；纯本地提醒需打开页面或 Service Worker/通知权限，谨慎设计并注意不要制造"催你"的陪伴压力。
6. **文档维护**：每次提交/发布后更新 `docs/room-progress.md` 的验证记录、提交与限制，`docs/room-handoff.md` 的清单与故障排查；本决策记录的数值以最终冻结源码/构建 11:43:47 为准（验收交付提交 `15c929e`；后续 docs-only 状态收尾以 `git log` 为准），之后任何源码或样式再改都必须重建并整套重验。

---

*本决策记录由文档工程师在验收中阶段整理，2026-12-20 11:19 做过终审同步，11:26–11:30、11:38–11:41 按当时冻结构建回填；11:53–11:57 按最终冻结源码（A2/A8 于 11:43:32 落盘）、最终构建 11:43:47、领队 `final2` 回归、final-qa 最终包原始记录与 A2 探针（11:51:53）完成最终同步；12:05 按交付提交 `15c929e` 同步仓库与提交状态（不改变验收口径）。最终状态与验收分层请对照 `docs/room-progress.md`、`.tmp/reports/` 的 QA 报告与提交历史阅读；`.tmp/` 下的脚本/报告（含 `.tmp/reports/final-qa.md` 顶部由 final-qa 另行回填的 Git 备注占位）不随仓库交付。*
