# 留灯 · 四号房 — 进度、验证与验收记录

> **记录口径（交付提交同步 2026-12-20 12:05，Asia/Shanghai）**：本文件记录 `/room` 陪伴空间从基线到最终构建的完成情况、实际跑过的验证、验收发现及修复状态。源码依据为最终冻结快照（`RoomStage.ts` / `roomState.ts` 11:43:32，`room.css` 11:13:32）；验收证据来自领队与独立 `final-qa` 在最终包上的原始日志，以及 `.tmp/reports/` 的专项终稿。文档工程师只读核对源码与产物，唯一亲自执行的验证命令是 `pnpm typecheck`（10:56:32，exit 0）；**本文档中的 build、浏览器回归与探针数据均由领队 / QA 执行并记录，不是文档工程师重跑**。
>
> **最终结论引用**：`final-qa` 最终独立报告 `.tmp/reports/final-qa.md`（11:57:01 重写，35,133 B，v2）顶部判定 **可发布（Release GO），无阻塞项**；适用范围仅 11:43:47 的最终生产包与报告 §8 声明的边界，**不外推到真机、真实音频听感、未重跑的专项或后续改动**。`.tmp/` 是验收过程目录，不进仓库、不是交付物；克隆仓库后需按下文命令自建与自测。

---

## 1. 最终交付物与验收快照

| 项目 | 最终结果 | 证据 |
| --- | --- | --- |
| 基线提交 | `8670f0a chore: 留灯·四号房 /room 验收前基线` | `git log`；验收期间不复用该 hash 指代最终修复 |
| 交付提交 | **`15c929e`**（完整 `15c929e5dc8da9fb0b5eb395e0bf95fac0282d28`，2026-12-20 12:03:24，`feat(room): 完成留灯·四号房 3D 陪伴空间与验收交付`，位于基线之上；20 文件、3190 insertions / 155 deletions；提交后 `git status --short` 干净） | `git log` / `git show --stat`（文档工程师 12:04 只读核对）；后续若提交仅为 docs-only 状态收尾，以 `git log -1` 为准 |
| 最终源码与样式冻结 | 11:43:32 落盘 A2（`RoomStage.ts` 70,465 B）与 A8（`roomState.ts` 720 行 / 24,656 B）；`room.css` 11:13:32（101,097 B）、`DormPage.tsx` 11:11:59 | 文件 mtime / 字节数、`git status` |
| 最终生产构建 | **2026-12-20 11:43:47**；`tsc --noEmit` exit 0 + `vite build` exit 0；vite 7.3.8，70 modules，3.13 s | `.tmp/qa-lead-final2-build.log`；`final-qa.md` §1 |
| 最终 `dist/` | 10 个文件，**5,407,081 B**（约 5.16 MiB）；`index-BHYnNPtM.js` 294,948 B（gzip 94.03 kB）、`DormPage-DznC_Z6O.js` 760,728 B（gzip 209.67 kB）、`index-CAwb91SR.css` 26,154 B（6.81 kB）、`DormPage-K58ILnYV.css` 73,251 B（13.59 kB）、`index.html` 1,059 B（0.72 kB）、`dorm.glb` 2,533,240 B、`draco/*` 1,717,701 B | 构建日志与 `dist/` 实测；四个 assets 的 SHA-256 见 [`README.md`](../README.md) §3 |
| 独立主流程回归 | **82 PASS / 0 FAIL / 0 WARN / 0 SKIP**，exit 0，101.8 s（11:47:38） | `.tmp/reports/final-qa-run.md` + `final-qa-run.log` |
| 独立无障碍与减动效 | **24 PASS / 0 FAIL**，exit 0，29.4 s（11:48:24） | `.tmp/reports/final-qa-a11y-run.md` + `final-qa-a11y.log` |
| 深色首访压力 | **10/10 入夜**（A 新标签 5/5 + B 重载 5/5，`atmosphere=night`、`meta=null`；11:49:02） | `.tmp/reports/final-qa-darkstress.log` |
| A2 材质自发光独立探针 | GLB 正常态拦截到连续 84 个真中间上传（过半约 0.35 s、90% ≈ 0.99 s、95% ≈ 1.26 s）；reduced-motion 对照单帧直落终态；`errors/consoleErr/consoleWarn/failed` 均为空（11:51:49–11:51:53） | `.tmp/reports/final-qa-emissive.log`、`final-qa-emissive-raw.log`；`final-qa.md` §2.1 |
| 领队最终新包回归 | `lead-fixes` 24/24（11:44:42）、主题持久化 7/7（11:45:30）、干净源 2/2（11:45:43）、无障碍/减动效 22/22（11:46:48） | `.tmp/qa-lead-fixes-final2.out`、`.tmp/qa-lead-theme-persist-final2.out`、`.tmp/qa-lead-clean-origin-final2.out`、`.tmp/qa-lead-a11y-prod-final2.out`、`.tmp/qa-lead-a11y.json` |
| 独立终验报告 | `.tmp/reports/final-qa.md` 11:57:01 重写为 v2 最终版（35,133 B），Release GO；旧 11:31 候选稿归档 `final-qa-1131.md` | 报告顶部与 §7 |

**证据层级注意**：
- `.tmp/reports/final-qa.md` 在 11:57:01 之前一度还是 11:31:07 候选包的旧稿；现已是最终包 v2，旧稿只作历史。该报告属验收过程证据，已归档、不随仓交付；其顶部 `__GIT_COMMIT_NOTE__` 是过程性 Git 备注占位，由 final-qa 在 `.tmp/` 内自行回填实际 commit，仓库交付状态以 `15c929e` 及后续 docs-only 收尾提交（如有）的 `git log` 为准。文档工程师只改仓库四份文档，未改 `.tmp/`。
- 最终 `final-qa.md` §7 写就时列出的“文档同步”待办（当时 decisions / progress / handoff 仍见旧构建与 A2 未修口径）已由交付提交 `15c929e` 中的四份文档同步处理；本行为交付后的仅 docs 状态收尾（提交状态同步）。**文档同步不是产品代码失败**。
- 独立终验的浏览器是 **Windows 11 + Chrome 159.0.8154.108 headless + SwiftShader（软件渲染）**、视口 1414×800 / DPR 1、独立 profile；不是真机或视觉人工终验。

---

## 2. Phase 0–3 实际完成内容

本项目按规范的 Phase 0/1/2/3 推进；协作过程中没有按阶段逐一形成 git 提交（验收期间 git 历史只有基线 `8670f0a`；全部交付成果最终收口于 12:03:24 的 `15c929e`），以下按**实际交付物**回溯归属，各阶段状态不等同于各自做过独立的最终包全套回归。

### Phase 0 — 工程骨架、路由、品牌基线（已完成）

- 独立 Vite 7.3.8 + React 19 + TypeScript 5.7 工程：`package.json`、`tsconfig.json`、`vite.config.ts`、`index.html`、`src/main.tsx`、`src/App.tsx`；`pnpm-lock.yaml` / `pnpm-workspace.yaml` 已入库。
- 三条路由：`/` → `HomePage`；`/room` → `React.lazy(() => import('./features/room/components/DormPage'))`，外层 `Suspense` + `RoomLoading`（`role="status"`、`aria-live="polite"`）；`*` → `<Navigate to="/" replace />`。
- 首页为内联 SVG/CSS 的静态门厅，不 import three.js；three.js / GLTFLoader / DRACOLoader / `RoomStage` / room 样式均在 `DormPage` 懒加载分包；`global.css` 提供品牌 token，`home.css` 为首页、`room.css` 随房间按需注入。
- 基线构建（2026-12-19 23:36）：`DormPage-BVF9qhzS.js` 741,728 B、`DormPage-BSngPx2F.css` 61,770 B、`index-UVNKIQPD.js` 294,948 B。基线不是最终验收对象，仅用于比较增量。

### Phase 1 — 3D 宿舍舞台、真实模型与回退（已实现并进入最终包）

- **GLB 模型**：`public/models/dorm.glb` 2,533,240 B，来自用户宿舍建模工程 `D:\项目\建模\dormitory_3d\deliverables\dormitory.blend` 的导出；重导出脚本 `scripts/blender/export_dorm_glb.py` 将程序化节点材质压平为代表性 PBR 平面色，导出网格+空物体、Y-up，默认 Draco level 6。GLB 与本地 Draco 解码器 `public/draco/`（4 文件 1,717,701 B，含运行时不需要的 `draco_encoder.js` 954,360 B）均同源静态部署。
- **加载与绑定**：`meshBinder.ts` 的 `loadRoomModel`（`GLTFLoader` + `DRACOLoader` + `AbortController`，10 s 超时）与六个交互键的精确/模糊节点绑定、`resolveInteractiveKey`、`buildDebugInfo`、Raycaster 交互物命中集合；`prepareGlbScene` 运行时接管材质（克隆台灯材质、玻璃参数、压平 Physical 参数、自发光映射）。
- **舞台**：`RoomStage` 纯 three.js 命令式类（最终约 1,700 行量级 / 70,465 B）：`WebGLRenderer`（ACESFilmic、PCFSoftShadowMap、DPR 上限 2）、本地 `RoomEnvironment` + PMREM、三套氛围 `sunny/rainy/night`、四机位 `overview/desk/corridor/top`、手写轨道相机（单指/鼠标拖拽 + 滚轮）、剖切（`cutaway.ts`）、悬停 Sprite 与 HTML 标签避让、夜间便签停靠、雨丝/月亮/星点窗景、桌面笔记本/书架/台灯/抽屉/衣柜等交互物。
- **白模回退**：`WhiteRoom.ts` 程序化生成完整宿舍（墙、窗、上下铺、书桌、台灯、抽屉、笔记本、绿植、书架、天花板等）；模型 404/超时/Draco 失败时回退，交互与相机共用同一 `RoomStage`；「重新加载实景」只重试模型加载。领队最终新包回归第 22–24 步以卡死 GLB 实测约 10 s 超时 → 可见原因说明 → 白模舞台就绪（24/24 通过）。
- **验收修复**：A13 标签避让/夜间便签停靠、A5 3D reduced-motion 静态按需渲染、A2 材质自发光逐帧缓动都在本阶段产物上于验收中补齐；详见 §4 与 [`docs/room-decisions.md`](room-decisions.md) D4–D6、D15。

### Phase 2 — 状态、交互、本地数据与主人/访客（已实现；数据面有专项终稿但未在最终包重跑）

- **架构**：`zustand` store（`roomStore.ts`，含 `ownerUnlocked` 等瞬时态） + `roomState.ts` 业务动作；存储层 `roomStore.ts` / `roomState.ts` 内部使用 IndexedDB 数据库 **`liudeng-room`**（object stores：`meta`、`notes`、`capsules`、`milestones`；meta 键 `room`），并在 localStorage 写元数据镜像 **`liudeng-room:meta`**（只在 IDB 打不开或 `loadAll` 失败时回退读取，正常以 IDB 为准）。
- **交互**：六类交互对象可点击（台灯、窗户、书桌、笔记本、抽屉、书架）；HUD（氛围切换、机位、台灯、抽屉/手记入口等）；侧栏面板（帮助、手记、时间胶囊、书架/里程碑、主人/访客）；主人模式、导出备份、导入备份、清空/重置等；道具摘要见 [`README.md`](../README.md) §5–§6。
- **数据规则**：
  - 手记上限 **500** 篇、时间胶囊上限 **200** 枚；超限拒绝并保留输入；导入校验结构、容量、口令哈希、data URL 大小，不合法整体拒绝。
  - 时间胶囊 `unlockAt` 必须为有限正数且 **`> now + 5000 ms`**；未到期不显示标题/正文/图片；到期后手动拆封；`openedAt` 持久化，刷新后保持已揭晓。
  - 书架与自动里程碑共用 **6 个槽位**（`SHELF_SLOTS` 顺序），槽位分配后不重排、删除不补位。
  - 成长计数：`focusSeconds` / `pomodoroCount` 持久化，自动里程碑阈值/规则见 [`README.md`](../README.md) §5 与 D15-B（25 min / 2 h / 10 h 等）；专注 tick 节流落盘与 `visibilitychange`/`pagehide` flush，不追补后台挂钟时间。
  - 主人口令：随机 16 字节盐 + `SHA-256(normalize('NFC') 口令)`，不存明文，常量时间比较；**本地隐私门禁，非服务端安全**；`ownerUnlocked` 与 `audioEnabled` 不持久化，刷新回访客/静音。
  - 首访初始氛围：有合法 `meta.atmosphere` 用它；否则按宿主 `document.documentElement.dataset.theme`（当前无写入方）再 `prefers-color-scheme: dark` 推断 `night/sunny`，**不写入偏好**；用户手动选择后才持久化（D1-03，11:30:54 修复）。`rainy` 不会作为初始值。
  - 导出为本地备份文件（含哈希/盐，不含明文口令）；导入为整体替换非合并，不同口令/无口令备份导入后 `ownerUnlocked=false`；**A8**：最终 11:43:32 起 `importBackup` 先校验 `ownerUnlocked`（store 层），未解锁直接拒绝；但 `replaceAll` 写库失败时仍内存生效并返回 `ok:true` + `storageWarning`（不部分写库、不破坏原盘），为保留的设计取舍/已知边界。
- **专项验证**：`state-qa` 终稿（`.tmp/reports/state-qa.md`，11:18:44）对 **10:54:51 构建**跑 **203 断言 / 202 通过**，P0=0、P1=0，唯一失败 **P2 / B16：没有修改主人口令的入口**（本轮决定不新增；需重置/导入备份）。该套件**未在最终 11:43:47 包重跑**；最终包的导入/解锁/胶囊持久化由领队 `lead-fixes` 24/24 覆盖部分路径，不能替代 203 断言的完整性。

### Phase 3 — 程序化音频、无障碍、样式与响应式、验收收口（已实现；覆盖边界见 §5）

- **音频**：`ambientEngine.ts` 全 Web Audio 程序化，四轨 `rain/wind/night/foley`（4 s 噪声缓冲/LFO/滤波器 + 一次性音效 `playClick/playDrawer/playPage/playChime/playUnlock`）；默认静音，用户点击声景按钮或注册捕获阶段首手势后恢复；`audioEnabled` 不持久化，混音 `meta.mixer` 持久化；`playDrawer` 仅由 `RoomStage` 的 `drawerOpen` 订阅调用一处（A6 双响已去重）；`playUnlock` 已实现但无调用点。**首轮 `audio-qa.md`（01:02:30）针对早期构建**，最终 11:43:47 包无专门听感/有声播放/真机复测；headless 无声卡，虚拟仪器与源码核对不等于听感通过。
- **样式与响应式**：`room.css`（最终 11:13:32 冻结，101,097 B）含设计 token、三氛围配色、断点/触屏（`@media (hover:none)`/`pointer:coarse`）与减动效规则、`safe-area-inset` 安全区、toast/面板样式；`style-eng` 终稿报告（`.tmp/reports/style-eng.md`，11:20:09）覆盖 13 视口首屏与 132 组富数据面板（`css-views-final2.*` 11:15:02 等）、`css-features-*` 对台灯/抽屉/兜底/深夜/弹层状态的核验，对应冻结 CSS。注意其 JSON/log 含桌面鼠标锚点约 27px（粗指针媒体查询 36px）等小于 44px 的触控目标、以及部分小视口夜间便签显示的记录；标签避让以 `stage-eng` 最终矩阵为准（见 §4）。
- **无障碍与减动效修复**：`prefers-reduced-motion` 接入 3D（停止逐帧渲染、`drawStill()` 按需单帧、`cutaway.snap`、`motionQuery.change` 实时切换）；帮助/主人入口 dialog 焦点陷阱 + `aria-modal` + Esc 关闭并归还焦点 + `aria-expanded`；toast 单一 `role="status"`/`aria-live="polite"`/`aria-atomic="true"` live region + 外层 `pointer-events:none`；`safe-area-inset-*`；焦点可见规则；但仍有开放项（pinch、anchor `blur()` 丢焦点、3D 无读屏替代、输入框内 Esc 仍关面板等，见 §4）。
- **最终包回归**：独立 `final-qa` 三套件 + A2 探针（§1 表），以及领队 `final2` 四组回归。**以上是最终仓库状态的正式验收记录；四份文档与 15 个源码修改已于 12:03:24 收口为交付提交 `15c929e`，后续仅余 docs-only 提交状态同步（以 `git log` 为准）。**

---

## 3. 实际执行过的验证命令与结果

### 3.1 当前仓库可复用的命令（文档工程师已亲自执行的部分）

| 命令 | 执行者 / 时间 | 结果 | 备注 |
| --- | --- | --- | --- |
| `pnpm typecheck`（实际脚本 `tsc --noEmit`） | 文档工程师，10:56:32 | **exit 0** | pnpm 12 给出 `package.json` `pnpm` 字段与 esbuild 安装脚本警告，不影响 `tsc`；本环境 Node 版本按领队指定运行时，最终构建日志为 vite 7.3.8 |
| 只读核对 `dist/`、`git status`/`git log`、报告文件 mtime | 文档工程师，11:52–11:58；12:04 核对 `15c929e` 与干净工作树 | 与 §1 一致 | 未执行 `build`、未运行 QA、未改动源码/产物；12:05 仅同步四份 docs 的提交状态 |

> 文档工程师**未亲自跑 `vite build` 或浏览器 QA**；以下均由领队 / QA 执行，证据在 `.tmp/`（不随仓交付）。

### 3.2 构建记录（`pnpm build` = `tsc --noEmit && vite build`）

| 构建时间 | JS / CSS 指纹 | 合计大小（10 文件） | 说明 / 证据 |
| --- | --- | --- | --- |
| 基线 2026-12-19 23:36 | `index-UVNKIQPD.js` / `DormPage-BVF9qhzS.js` 741,728 B / `DormPage-BSngPx2F.css` 61,770 B | — | 基线对象，各专项早期报告对象 |
| 10:54:51 | `index-rTQWe9hf.js` / `DormPage-N4_Yqj1O.js` 756,060 B / `DormPage-CgrHDFoW.css` 69,546 B | 5,398,708 B | `state-qa` 203/202 的复验对象；旧专项对照 |
| 11:21:45 | `index-C-yNndyj.js` / `DormPage-DmiXKED2.js` 760,455 B / `DormPage-K58ILnYV.css` | 5,406,808 B | D1-03 修复前旧包；`final-qa-oldbuild-run.md` 81 PASS / 1 FAIL 的对象 |
| 11:31:07（候选） | `index-C1ZYVHua.js` 294,948 B / `DormPage-Bk27PSBZ.js` 760,562 B（gzip 209.63 kB）/ CSS 指纹同上（`DormPage-K58ILnYV.css` 73,251 B、`index-CAwb91SR.css` 26,154 B） | 5,406,915 B | 中间候选；曾跑通 82/0，最终被 11:43:47 取代；旧报告归档 `.tmp/reports/final-qa-1131*` 等，仅作历史 |
| **11:43:47（最终）** | **`index-BHYnNPtM.js` 294,948 B / `DormPage-DznC_Z6O.js` 760,728 B / CSS 指纹不变** | **5,407,081 B** | 最终源码冻结与构建；`.tmp/qa-lead-final2-build.log`；`final-qa.md` §1 |

最终构建（`.tmp/qa-lead-final2-build.log`）：vite v7.3.8，70 modules，built in **3.13 s**，`tsc --noEmit` exit 0、`vite build` exit 0；gzip：`index.html` 0.72 kB、`index-CAwb91SR.css` 6.81 kB、`DormPage-K58ILnYV.css` 13.59 kB、`index-BHYnNPtM.js` 94.03 kB、`DormPage-DznC_Z6O.js` 209.67 kB。`final-qa` 独立计算了产物 SHA-256（前 16 位见其报告 §1.1；完整值见 [`README.md`](../README.md) §3），dist 的文件 mtime 与 10 文件大小与构建日志一致。

### 3.3 浏览器验收（本地 `http://127.0.0.1:4173`，最终包 11:43:47）

| 套件 / 探针 | 结果 | 关键覆盖 | 原始证据 |
| --- | --- | --- | --- |
| final-qa 主套件（干净源重启） | **82 PASS / 0 FAIL / 0 WARN / 0 SKIP**，exit 0，101.8 s | S1 首页只请求 3 资源（`index-BHYnNPtM.js`、`index-CAwb91SR.css`、文档），无 three/DormPage/GLB/Draco；进入 `/room` 后 DormPage JS/CSS、`dorm.glb`、Draco wasm/wrapper 均 200；D1-02 干净源 `meta=null`/`localStorageKeys=[]`；D1-03 模拟深色重载 `atmosphere=night`/`lamp=true`/`meta=null`；静态审计（`tsc`、入口只引用自身资源、DormPage 独立分包） | `.tmp/reports/final-qa-run.md`、`final-qa-run.log`，11:47:38 |
| final-qa 无障碍与减动效 | **24 PASS / 0 FAIL**，exit 0，29.4 s | 键盘 Tab/Enter/焦点、dialog、`aria-expanded`、toast live、reduced-motion 下 rAF 闲置为 0、交互按需 | `.tmp/reports/final-qa-a11y-run.md`、`final-qa-a11y.log`，11:48:24 |
| final-qa 深色首访压力 | **10/10 入夜** | 新标签 5/5 + 重载 5/5；`prefers-dark:true`、`htmlTheme:null`、`atmosphere:night`、`lamp:true`、`meta:null` | `.tmp/reports/final-qa-darkstress.log`，11:49:02 |
| final-qa A2 uniform 探针 | 通过；正常态连续 84 个真中间值、93%/95% 见上；reduce 单帧直落；无错误 | 钩住 `WebGL2RenderingContext.prototype.uniform3f`，读取 GLB 视角真实 emissive 向量上传；正常态 sunny→rainy，reduce 对照 rainy 起始；白模未做同样量化 | `.tmp/reports/final-qa-emissive.log`、`final-qa-emissive-raw.log`，11:51:53；报告 §2.1 |
| 领队 `lead-fixes`（最终新包） | **24/24** | 超时约 10 s 回退白模（可见说明 + 白模就绪）、Esc/机位、主人解锁、时间胶囊 `openedAt` 揭晓持久化等 | `.tmp/qa-lead-fixes-final2.out`，11:44:42 |
| 领队主题持久化（最终新包） | **7/7** | 浅色首访晴日 → 手选阴雨持久化 → 清偏好后深色重载深夜且不写偏好 → 再切回跟随等 | `.tmp/qa-lead-theme-persist-final2.out`，11:45:30 |
| 领队干净源（最终新包） | **2/2** | 干净 `localhost:4173` 浅色首访 sunny / `lsKeys=[]` / `dbMeta=[]`，深色重载 night | `.tmp/qa-lead-clean-origin-final2.out`，11:45:43 |
| 领队无障碍/减动效（最终新包） | **22/22** | reduce 闲置 2.2 s rAF delta=0、交互按需帧、再闲置 0、normal 恢复；dialog 焦点陷阱/归还、`aria-expanded`、toast 单一 polite live | `.tmp/qa-lead-a11y-prod-final2.out`、`.tmp/qa-lead-a11y.json`，11:46:48 |

### 3.4 较早专项终稿（对象为对应中间构建，不冒充最终包复测）

| 报告（`.tmp/reports/`） | 时间 | 对象与结论 | 未覆盖 / 备注 |
| --- | --- | --- | --- |
| `state-qa.md` | 11:18:44（终稿） | 10:54:51 构建；203 断言 / 202 过，P0=0、P1=0，唯一失败 P2 B16 无改密入口；时间胶囊揭晓/刷新、容量、导入校验、主人隔离等通过 | 未在最终 11:43:47 包重跑；A8 最终版只在 store 补齐解锁门禁 |
| `style-eng.md` | 11:20:09（终稿） | 冻结 `room.css`；13 视口首屏 + 132 组面板、状态特性；`css-views-final2.*`（11:15:02）、`css-features-*.json` | 部分 <44px 触控目标、小视口夜间便签显示口径与 `stage-eng` 不同；真机未测 |
| `stage-eng.md` | 11:25:29（终稿） | 70,465 B 最终语义（A2 缓动不涉及相机）；72 组合 65 过，7 项为 320 宽夜间便签主动隐藏；雨天 1440×900 4/4；`overlaps/clipped/uiHits` 空 | headless 桌面；触屏真机未测；pinch 不在实现 |
| `audio-qa.md` | 01:02:30 | 首轮程序化音频路径与虚拟仪器 | 针对早期构建；最终包无音频听感/有声复测 |
| `interaction-qa.md` / `visual-qa.md` / `resilience-qa.md` / `responsive-qa.md` | 01:11:42 / 01:07:35 / 00:55:13 / 10:52:33 | 首轮/中期交互、视觉、弹性、响应式初验，发现已并入修复清单 | 对应早期或中间构建；不能当作最终包的量化结论 |
| 最终独立报告 | `final-qa.md` 11:57:01（v2，35,133 B） | 汇总最终包三套件 + A2 探针，Release GO；§8 边界见下 | 文档同步待办已由交付提交 `15c929e` 处理；报告属 `.tmp/` 过程证据不随仓交付，顶部 Git 备注占位由 final-qa 在 `.tmp/` 自行回填 |

**最终独立报告明确的验收边界（不得外推）**：真实音频听感与有声播放；审美与 3D 画面质量；多断点/移动触控/软键盘/Safari/Firefox；全量无障碍（对比度像素、读屏、完整 Tab 顺序由专项或人工补）；完整业务面（图片、损坏备份、IDB 不可用等由专项/人工补）；重新构建。未做真实触屏手机、真实读屏、iOS Safari、Windows 高对比模式测试；headless SwiftShader 的帧率不代表真机 GPU。

---

## 4. 验收发现与修复状态（最终）

| 发现 | 状态（截至 11:58） | 最终证据 / 说明 | 后续 |
| --- | --- | --- | --- |
| D1-03 首访按系统深色推断的氛围被误写为显式偏好 | **已修复并最终包实测**（11:30:54 首次修复，最终构建沿用） | `.tmp/qa-lead-theme-persist-final2.out` 7/7、`qa-lead-clean-origin-final2.out` 2/2；final-qa 主套件 D1-03（82/0）与深色压力 10/10；`meta=null` 下重载仍 `night` | `data-theme` 宿主读取钩子仍在，但首页不写 `data-theme`（A9/F-04 未闭环）；首访只保证跟随系统深浅色 |
| A5 3D 不尊重 reduced-motion | **已修复并实测** | `.tmp/qa-lead-a11y-prod-final2.out` / `.tmp/qa-lead-a11y.json` 22/22：reduce 闲置 2.2 s rAF delta=0、交互按需 +2 帧、再闲置 0、切回 normal 恢复 +46 帧；final-qa 无障碍 24/24；源码 `RoomStage.ts` matchMedia + `drawStill` + `scheduleStillRender` + `motionQuery.change` | 真机低端设备/触屏 reduce 与读屏走查未做 |
| A13 标签互相遮挡/夜间便签压 UI | **已修并矩阵实测** | `stage-eng` 72 组合 / 65 过；7 项未过全为 **320 宽夜间主动隐藏便签**（`shown:[]` 或 `note:"absent"`），`overlaps/clipped/uiHits` 均为空；360×640、844×390、667×375 夜间显示且在框内；雨天 4/4 | 极小屏夜间隐藏是取舍；未来可补收放入口；真机未测 |
| A6 抽屉 HUD 按钮可能双响 / 输入态热键守卫 | **已修（源码核对；间接回归）** | `RoomStage` 是 `playDrawer` 唯一调用点；`DormPage` 热键在输入控件内跳过数字/`?`/快捷键（Esc 例外）；见 decisions D7、D15 | 最终包无专门音频听感复测 |
| A7 localStorage 镜像语义 | **已修（最终源码核对）** | `readMetaMirror` 只在 IDB 不可用/加载失败时回退；正常以 IDB 为准；写入 best-effort 镜像 | IDB 与镜像短暂不一致仅在写入失败时，IDB 可用时被忽略 |
| 对话框无 focus trap / Esc 不还焦点 / toast 挡点击 / 缺安全区 | **已修并实测** | 帮助与主人入口 dialog 焦点陷阱、Esc 关闭归还焦点、`aria-expanded`；toast 单个 polite live + 外层 `pointer-events:none`；`safe-area-inset`；领队无障碍 22/22 与 final-qa 24/24 覆盖 | 读屏真机与对比度像素未测 |
| A2 材质自发光瞬时切换（原非阻塞偏差） | **已修复并独立探针实测（11:43:32 / 11:51:53）** | `RoomStage.applyMaterials(atmosphere, lampOn, blend = 1)` 接通 GLB/白模两路，`updateAtmosphere` 每帧 `k = 1 − exp(−2.6·dt)`；正常态 84 个真中间值、过半约 0.35 s、90% ≈ 0.99 s、95% ≈ 1.26 s，reduce 单帧直落；`final-qa.md` §2.1 判定闭合，不再列为偏差 | 是指数渐近而非精确 0.4 s；白模未做 uniform 轨迹量化；探针不是像素色差/亮度感知 |
| A8 `importBackup` 无 store 层主人校验；`replaceAll` 失败仍返成功 | **部分修复**：主人门禁已补（11:43:32）；写库失败语义保留为设计取舍 | `roomState.ts:571` `if (!current.ownerUnlocked) return { ok:false, error:'请先解锁主人模式，再导入备份。' }`；写库失败不部分写库、不破坏原盘，仅内存生效并 `storageWarning`，仍 `ok:true` | 该写失败路径未自动化全覆盖；若要求强一致/失败返回，列为后续改进；不宣称 A8 全部解决 |
| A1 双指缩放未实现，帮助/页面提示却写“滚轮或双指缩放” | **开放（文案与实现不一致）** | 最终 `RoomStage.ts` 仍只有一个 `activePointerId`，仅单指拖动 + `wheel`；`DormPage` 页面提示与帮助保留“双指缩放”文案 | 补 pinch 或改文案；不得把 pinch 写成已实现/已验收 |
| A3 帮助 Esc 文案与三步行为不一致 | **开放（文案）** | 帮助仍写“按 Esc 回到全景并关上打开的面板”；实际 `DormPage` 为 面板 → 弹层 → overview 逐级，关面板不一定回 overview | 改文案或改行为；非阻断 |
| A4 “深夜只剩台灯”与夜景环境光数值的张力 | **开放（措辞）** | `ATMO.night` 半球光 0.32、方向光 0.5、环境贴图 0.1 仍在，台灯是主视觉 | 软措辞或调美术数值需重测；非阻断 |
| A9 / F-04 首页 `lightsOn` 与房间主题/灯光联动未闭环 | **开放（产品决策）** | `HomePage.tsx` 本轮未改；不写 `data-theme`、台灯状态不入库；`roomState` 读取钩子保留但当前无写入方。**不宣称“读取主站主题”已实现**；仅首访跟随系统深浅色已实测（D1-03） | 若产品要联动，首页写 `data-theme`/store 并重验；或文档明确仅跟随系统 |
| B16 没有修改主人口令入口 | **开放（唯一 state-qa 失败断言，P2）** | 主人菜单 6 按钮：锁上/手记/胶囊/书架/导出/导入；需清空/导入备份改口令 | 领队决定本轮不新增；后续可补改密流程（需迁移盐/哈希、保留备份兼容） |
| 键盘/读屏 3D 等价操作与焦点 | **开放** | 锚点按钮点击/提交后 `blur()` 使焦点落回 `document.body`（Windows 实测）；无 `inert`、无 skip link；无键盘旋转/缩放、无场景内读屏替代；`Escape` 在输入框内仍关面板；`webglcontextlost/restored` 仅源码核对未真触发 | 见 decisions D15-C 后续路线 |
| A10 `lateNight` 只在初始化判定 | **开放（低风险）** | 无跨 00:30/05:00 定时重算；挂到跨点要刷新才更新夜间便签 | 可每分钟按本机时间重算，或明确“打开时判定” |
| A11 StrictMode dev 潜在共享资源释放风险 | **潜在风险，未复现/未复测** | `disposeObject` 会释放传入 root 的几何/材质；`DormScene` 的 `root` 由 `useMemo` 在模型来源不变时复用；生产无双挂载 | 需 dev StrictMode 实测；复现则跳过共享 root 或清理缓存 |
| A12 `meta.createdAt` 未写入；A14 未使用依赖、pnpm 字段、无 lint；A15 draco encoder 冗余/PMREM 临时场景 | **开放（低 / 技术债）** | `@react-three/fiber` / `drei` 仍在依赖但 `src` 无 import；`package.json` 无 lint 脚本；`dist/draco/` 仍带 `draco_encoder.js` 954,360 B | 交付后按需清理，不影响运行 |
| 真机/视觉/音频/覆盖不足 | **明确未验证边界** | 真机触屏 iOS/Android、真实读屏（VoiceOver/NVDA）、高对比度、对比度像素、Safari/Firefox、软键盘、真实音频听感与有声播放、低端 GPU 帧率、完整 3D 画面审美均无最终数据 | 上线前/后续人工走查；见 [`room-handoff.md`](room-handoff.md) 验收清单 |

---

## 5. 验收轨迹（历史，防误引）

- **2026-12-19 夜间–12-20 01:11**：基线约 23:36 建成；首轮专项报告 `audio-qa`、`resilience-qa`、`interaction-qa`、`visual-qa`、`responsive-qa`、`visual` 等针对早期构建给出初验，问题进入修复清单。
- **10:52–11:18**：`style-eng` 13 视口/132 组面板、`state-qa` 终稿 203/202（10:54:51 构建）、`stage-eng` 机位/标签矩阵逐步收敛；D1-03 首访主题推断污染偏好在 11:30:54 修复。
- **11:21:45 旧包**：`final-qa` 81 PASS / 1 FAIL——D1-03 未修时深色重载未入夜；现仅存 `.tmp/reports/final-qa-oldbuild-run.md`（11:25:29）作历史。
- **11:31:07 候选包**：D1-03 修复后，`final-qa` 主回归 82/0、无障碍 24/24、深色压力 10/10，领队 `lead-fixes` 24/24、主题 7/7、无障碍 22/22 等通过；当时认为可收口，但 11:43:32 又落盘 A2 自发光缓动与 A8 解锁门禁、重新构建，故该候选的指纹、旧套件通过记录与报告均归档为历史，**不得把 11:31 指纹或 22/22 的旧时 rAF 数字当作最终**。
- **11:38 `final-qa-preclean-run.md`**：80 PASS / 2 FAIL（D1-02/D1-03）是 `ALT_BASE=localhost` 旧 profile 未清理造成的测试环境假失败，清两主机名数据后复测通过；报告 §7 已注明，现为历史文件。
- **11:43:32–11:57**：最终源码冻结 → 11:43:47 构建 → 领队 `final2` 四组回归 + 独立 `final-qa` 三套件 + A2 探针 → `.tmp/reports/final-qa.md` 11:57:01 重写为 v2 最终版，Release GO；旧版报告归档 `final-qa-1131.md`。**最终结论只对应此包的原始记录。**

---

## 6. 提交记录

| 提交 | 内容 / 状态 |
| --- | --- |
| 交付提交 `15c929e` | **2026-12-20 12:03:24，`feat(room): 完成留灯·四号房 3D 陪伴空间与验收交付`**（完整 `15c929e5dc8da9fb0b5eb395e0bf95fac0282d28`，位于基线 `8670f0a` 之上）。`git show --stat`：20 文件、3190 insertions / 155 deletions = 15 个源码/样式文件修改（`src/features/room/audio/ambientEngine.ts`、`src/features/room/components/{DormPage,DormScene,RoomHud,SidePanels}.tsx`、`src/features/room/scene/{RoomStage,WhiteRoom,cutaway,materials,meshBinder,useDormModel}.ts`、`src/features/room/state/roomState.ts`、`src/features/room/storage/roomStore.ts`、`src/features/room/types.ts`、`src/styles/room.css`）+ 5 个新文件（`README.md`、`docs/room-decisions.md`、`docs/room-progress.md`、`docs/room-handoff.md`、`ROOM_3D_SPEC.md`）。提交后 `git status --short` 干净；`dist/`、`.tmp/`、`node_modules/` 被 `.gitignore` 忽略，不入库。验收对象仍是 11:43:47 构建，提交未改源码/产物内容 |
| 后续 docs-only 状态收尾 | 交付提交后只同步文档中的提交状态（不改验收口径、源码、样式、GLB、`dist/` 或包）；由领队审阅后原子提交，如已落盘以 `git log -1` 为准。文档状态收尾不是验收失败，也不触发重新构建 |

> `.tmp/reports/final-qa.md` 属验收过程证据，已归档、不随仓交付；顶部的 `__GIT_COMMIT_NOTE__` 是过程性 Git 备注占位，由 final-qa 在 `.tmp/` 内自行回填，不属仓库交付物。交付提交 `15c929e` 已收口验收源码与文档；若任何 `src/`、样式以后再次修改，必须重建并整套重验（final-qa 报告 §7）。

---

## 7. 待办、限制与后续

**交付后与上线前事项**：① 验收源码、四份文档与规格副本已由交付提交 `15c929e` 收口（20 文件，工作树干净）；本次仅 docs 的提交状态收尾由领队审阅后原子提交，以 `git log -1` 为准。② `.tmp/reports/final-qa.md` 顶部的过程性 Git 备注占位由 final-qa 在 `.tmp/` 内回填，不属仓库交付物；③ 部署静态托管时配置 `/room` 回退（README §3），并完成真机触屏/读屏/音频听感等人工补验（本文件 §4 与 handoff §10 的未验项）。

**已知限制（不阻断最终包 Release GO，但必须随文档披露）**：
- 双指 pinch 未实现而提示仍写“双指缩放”；Esc 帮助文案与实际三步不一致；“深夜只剩台灯”是观感表述。
- 首页与房间的主题/灯光联动未闭环，初始只跟随系统深浅色；`data-theme` 钩子无宿主写入方。
- A8 写库失败仍内存生效并返回成功+警告；B16 无修改口令入口；`ownerUnlocked`/`audioEnabled` 不持久化。
- 无障碍：锚点 `blur()` 焦点落 BODY、3D 无读屏等价操作/键盘旋转、Esc 在输入框内仍关面板、对比度与真机读屏未测、部分触控目标 <44px（桌面锚点约 27px、粗指针 36px）；320 宽夜间便签主动隐藏；320 宽/其他小视口真实触屏未测。
- 非功能：无 lint/单元测试脚本，QA 脚本只在 `.tmp/` 不随仓交付；未使用依赖与 `draco_encoder.js` 冗余；无真机性能、真实音频听感、Safari/Firefox、离线/Service Worker。
- 过程证据 `.tmp/` 可能随会话清理；需要复查时按 [`room-decisions.md`](room-decisions.md) D15 与 [`room-handoff.md`](room-handoff.md) 的验收脚本说明自行重建探针。

**后续建议（优先级）**：补/改 pinch 与文案 → 3D 无障碍等价操作与焦点保持 → A8 失败语义、B16 改密入口与可选慢哈希/退避 → 首页主题灯光联动产品决策 → 时间边界与 StrictMode 风险核查 → 真机与读屏、对比度、音频听感人工验收 → 依赖/产物瘦身与 Web Vitals 实测。详见 [`docs/room-decisions.md`](room-decisions.md) D15 与 [`docs/room-handoff.md`](room-handoff.md)。

---

*本记录由交付文档工程师（docs-eng）在 2026-12-20 00:03–00:14、11:10–11:17、11:22–11:58 多轮读取源码/报告后整理；11:26–11:58 随最终构建、领队 `final2` 回归、final-qa v2 报告与 A2 探针多次回填；12:04–12:05 只读核对并同步交付提交 `15c929e`（源码/产物/验收口径未变）。验收原始数据属于执行者（领队/QA）；文档工程师只读核对与运行过 `pnpm typecheck`。*
