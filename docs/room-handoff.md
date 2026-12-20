# 留灯 · 四号房 — 交接手册（Handoff）

> 面向接手维护、上线与后续迭代的工程师。基于 **2026-12-20 11:43:32 源码冻结 / 11:43:47 最终生产构建**，验收结论由独立 `final-qa` v2 报告（11:57:01）给出：**Release GO、无阻塞项**，但适用范围有限——**真机触屏、真实读屏、真实音频听感、Safari/Firefox 等未验，见 §8 与 [`room-progress.md`](room-progress.md) §4**。验收过程目录 `.tmp/` 不随仓库交付；本文提到 `.tmp/...` 仅为追溯历史证据，克隆后不存在。
>
> 读完顺序：[`README.md`](../README.md)（是什么、怎么跑、怎么用）→ 本文（上线/维护/排查）→ [`room-decisions.md`](room-decisions.md)（为何这样做、取舍与代价）→ [`room-progress.md`](room-progress.md)（实际验证、验收发现与最终状态）→ 规格 [`ROOM_3D_SPEC.md`](../ROOM_3D_SPEC.md)（领队补存的用户原始规格副本）。

---

## 0. 一分钟上手

```powershell
cd D:\项目\room
pnpm install
pnpm dev          # http://127.0.0.1:5173/（首页）；/room 房间
pnpm typecheck    # tsc --noEmit -p tsconfig.json
pnpm build        # 类型检查 + vite build → dist/
pnpm preview      # http://127.0.0.1:4173/ （用于验收最终产物）
```

- 本机当时环境：Windows 11、Node **v26.13.1**、pnpm **12.21.0**；`package.json` 没有 `engines`，Vite 要求 Node 20.19+ / 22.12+ 一类的现代 LTS（升级 Node 后以 Vite 提示为准）。`npm install` / `npm run <script>` 亦可用（npm 不读 `pnpm-lock.yaml`，会另生成 `package-lock.json`）。
- 无后端、无账号、无网络请求、无 `.env`。数据只在这台浏览器的 IndexedDB + localStorage。
- **交付时必须复制/托管的是 `pnpm build` 生成的完整 `dist/`**（`dist/` 被 `.gitignore` 忽略，不在仓库里；克隆后先自行构建）。

---

## 1. 上线前检查清单（逐项打勾再发布）

> 最终包（11:43:47）的自动化结论见 [`room-progress.md`](room-progress.md) §1；以下是**上线责任人的发布前动作**，不要拿旧构建或旧报告替代。

**提交与产物**
- [ ] `git log --stat -1` 看到交付提交 **`15c929e`**（完整 `15c929e5dc8da9fb0b5eb395e0bf95fac0282d28`，2026-12-20 12:03:24，`feat(room): 完成留灯·四号房 3D 陪伴空间与验收交付`，位于基线 `8670f0a` 之上）；`git status --short` 干净（`dist/`、`.tmp/`、`node_modules/` 本应被忽略）。若仓库另有后续提交，应仅为 docs-only 的文档状态收尾，以 `git log -1` 为准；`git diff 15c929e..HEAD -- src public package.json pnpm-lock.yaml vite.config.ts` 应为空。
- [ ] 核对交付提交 `15c929e` 的范围：`git show --stat 15c929e` 为 20 文件、3190 insertions / 155 deletions = 15 个源码/样式文件修改 + 5 个新文件（`README.md`、`docs/room-decisions.md`、`docs/room-progress.md`、`docs/room-handoff.md`、`ROOM_3D_SPEC.md`）；确认提交未包含 `.tmp/`、`dist/`、`node_modules/`、备份文件、口令或私密手记。`.tmp/reports/final-qa.md` 属过程证据，不随仓交付，其顶部 Git 备注占位由 final-qa 在 `.tmp/` 自行回填。
- [ ] 在干净环境执行 `pnpm install` → `pnpm typecheck` → `pnpm build`，记录退出码。最终包证据：`typecheck` exit 0、`vite build` exit 0（vite 7.3.8，70 modules，3.13 s）；**文档工程师未代跑 build**。
- [ ] 对比新 `dist/` 与最终包指纹：`index-BHYnNPtM.js` 294,948 B、`DormPage-DznC_Z6O.js` 760,728 B、`index-CAwb91SR.css` 26,154 B、`DormPage-K58ILnYV.css` 73,251 B、`index.html` 1,059 B、`models/dorm.glb` 2,533,240 B、`draco/` 4 文件 1,717,701 B，共 **10 文件 / 5,407,081 B**；四个 assets SHA-256 见 README §3。改了代码/依赖后 hash 会变，属正常，但需重跑验收。

**托管配置**
- [ ] 整个 `dist/` 原样部署到站点根（或按 §4 子路径配置 `base` 后重建）；不要只传 `index.html`。
- [ ] SPA 回退：所有非文件路径回退到 `index.html`（直接访问/刷新 `/room` 不能 404）。纯静态托管（Nginx / 对象存储+CDN / Netlify 类）均可。
- [ ] 缓存：`assets/*` 带内容 hash 可长缓存；`index.html`、`models/dorm.glb` 无 hash，用 `no-cache`/短缓存并在发布后刷新 CDN。否则旧 JS 配新 GLB 可能对不上。
- [ ] HTTPS 上线（现代浏览器 AudioContext / 存储等最佳实践；本项目无摄像头/麦克风权限申请）。

**上线前冒烟（建议用无痕窗口手工过一遍 + 真机补验）**
- [ ] 打开 `/`：仅加载首页自己的 JS/CSS，不请求 three.js / DormPage / `dorm.glb` / Draco；点“推门”进入 `/room`。
- [ ] 首次 `/room` 成功加载真实 GLB：无遮罩长期停留、无红色 stageError、主题/灯光随系统深浅色（浅色=晴日、深色=深夜）且**不写偏好**；控制台无错误；GLB、Draco wasm/wrapper 全部 200。
- [ ] `?debug=1`：`source=glb`、六个交互键绑定到预期节点，无“未绑定”。
- [ ] 阻断 `models/dorm.glb` 或让其超时：10 s 内出现原因说明并回退白模；白模可旋转、开关灯、开抽屉、开面板；“重新加载实景”可重试。
- [ ] `prefers-reduced-motion: reduce`：CSS 动效关闭、3D 停连续 rAF、点击物件后按需渲染一帧、恢复偏好后继续。
- [ ] 导出备份 → 清站点数据 → 重新设置口令 → 导入：内容回来，访客/主人边界符合 §3。
- [ ] 真机/读屏/真实音频听感：按 §10 人工清单另行签收并记录设备、系统、浏览器版本。

**发布说明**
- [ ] 把 §8“已知限制”写进发布说明或 README 链接，不宣称尚未验证的真机/音频/视觉/无障碍覆盖。

---

## 2. 本地启动与测试

### 2.1 脚本（来自 `package.json`，无 lint、无 test）

| 命令 | 实际执行 | 用途 |
| --- | --- | --- |
| `pnpm dev` | `vite --host 127.0.0.1 --port 5173` | 本地开发，支持 HMR；访问 `/` 与 `/room` |
| `pnpm typecheck` | `tsc --noEmit -p tsconfig.json` | 只做类型检查；文档工程师 10:56:32 实跑 exit 0 |
| `pnpm build` | `tsc --noEmit -p tsconfig.json && vite build` | 产出 `dist/`；类型失败不会出包 |
| `pnpm preview` | `vite preview --host 127.0.0.1 --port 4173` | 预览构建产物（验收服务器用的就是它） |

**pnpm 12 注意**：`package.json` 里 `pnpm.onlyBuiltDependencies` 会被 pnpm 12 提示忽略（实际配置在 `pnpm-workspace.yaml` 的 `onlyBuiltDependencies: [esbuild]`）；`pnpm typecheck` 可能报 `ERR_PNPM_IGNORED_BUILDS — Ignored build scripts: esbuild@0.28.2` 但类型检查照常工作。可按提示 `pnpm approve-builds`（批准 esbuild）或换 `npm run typecheck`；不要在未确认前乱改依赖。

### 2.2 自动化验收现状

- 仓库内**没有**单元测试、E2E 或 lint 脚本；验收脚本（如 `qa-lib.mjs`）都在验收机的 `.tmp/`，不随仓交付，也不保证克隆后可复用。最终包已跑过的浏览器验证（主流程 82/0、无障碍 24/24、深色首访 10/10、A2 探针等）均为 QA 自写 CDP 驱动 + headless Chrome 159（SwiftShader，1414×800/DPR1），证据与边界见 [`room-progress.md`](room-progress.md) §3。
- 改了任何 `src/`、样式或 `public/` 内容，就要重新 `pnpm build` 并至少重跑 §1 冒烟 + §10 中受影响的项目；改 3D/无障碍/状态层需补跑对应专项。

### 2.3 不改仓库也能做的轻量检查

1. `pnpm typecheck`、`pnpm build`，观察 Vite 输出的模块数、gzip 与告警。
2. 浏览器 DevTools → Network：`/` 不应出现 `DormPage-*.js`、`*.glb`、`draco_*.wasm`；`/room` 应出现六个交互绑定、无 4xx/5xx。
3. DevTools → Console 过滤 `[room]` 前缀（模型回退、IndexedDB 回退、存储失败会 `console.warn('[room] ...')`）。
4. `?debug=1` 查看 GLB 节点/网格/绑定；这是交付自带的最有用诊断入口。

---

## 3. 数据位置、重置与迁移

### 3.1 存了什么、在哪

| 位置 | 键 / 结构 | 内容 | 说明 |
| --- | --- | --- | --- |
| IndexedDB 数据库 `liudeng-room`（版本 1） | object store `notes`（keyPath `id`） | 手记：标题/正文/心情/可见性/时间等（`Note`） | 上限 **500** 篇；`public` 访客可见，`private` 仅主人可见 |
| 同上 | `capsules`（keyPath `id`） | 时间胶囊：标题/正文/图片 data URL/`unlockAt`/`openedAt` 等 | 上限 **200** 枚；未到期不显示正文/图片；`unlockAt > now + 5000 ms` |
| 同上 | `milestones`（keyPath `id`） | 书架/成长里程碑，含 `slotId` | 上限 **300** 条；6 槽位不重排不补位 |
| 同上 | `meta`（键 `room`） | `atmosphere`（仅手选后）/ 专注秒数、番茄数 / 混音四轨 / `ownerAuth`（随机盐+SHA-256）/ 时间戳等 | `createdAt` 目前未写入（A12） |
| localStorage `liudeng-room:meta` | JSON 字符串 | 最近一次 meta 的镜像 | **仅当 IndexedDB 不可用或读取失败时**才被读取；正常以 IndexedDB 为准（A7） |

- 代码位置：`src/features/room/storage/roomStore.ts`（`DB_NAME`、`DB_VERSION=1`、`LS_META_KEY`、`loadAll`、`putMeta` 等、备份校验 `validateBackup`、`replaceAll`）；`src/features/room/state/roomState.ts`（zustand store + 业务动作）；`src/features/room/types.ts`（全部字段）。
- 不持久化（刷新即恢复默认）：`ownerUnlocked`（ reload 后回访客）、`audioEnabled`（静音）、面板/弹层/HUD 临时态、相机位置、番茄计时运行态。**不会上传任何数据**。
- 浏览器存储被禁/配额满：`roomStore` 切到内存模式，HUD 出现提示条；数据刷新/关页即丢，且不会写成功；导出备份仍然可用（如果已加载）；写入失败会弹 `[room] could not save...` 警告。

### 3.2 重置（谨慎）

应用内**没有“清空所有数据”按钮**；规范对应做法是浏览器站点数据重置。

1. 先进入主人模式（`Ctrl/Cmd+Shift+K`）→ 导出备份 JSON，保存到可信位置。
2. 关闭该站点所有标签页。
3. 浏览器 DevTools → Application（应用）→ Storage：删除 IndexedDB 的 `liudeng-room`，并删除 localStorage 的 `liudeng-room:meta`；或在站点设置“清除此站点数据”。两步都做可避免静默回退读到旧镜像。
4. 重新打开页面：首次进入是访客/静音，需重新设置主人口令；旧口令无法找回。之后按需导入备份。

> 仅删除 localStorage 镜像**不等于**重置；仅删除 IndexedDB 而镜像残留，在 IDB 不可用时可能读到旧 meta。清浏览器站点数据最省心。

### 3.3 备份、导入与迁移

- **导出**：主人菜单 → 导出备份，浏览器下载 `room-backup-YYYYMMDD-HHmm.json`（本地文件）。内容含 `app: "liudeng-room"`、`version: 1`、`exportedAt`、`notes`、`capsules`、`milestones`、`meta`。**包含全部私密手记、胶囊正文、图片 data URL 和口令的加盐哈希（非明文）**，请按敏感文件保管，不要随手发群。
- **导入**：主人菜单 → 选择备份文件 → 弹窗确认（页数/胶囊数/记录数）→ 完整校验后**整体替换**、不可撤销。未解锁主人时 store 层直接拒绝（A8，11:43:32 修复）；非法 JSON/非本应用/超限/非法哈希/非法图片等整体拒绝，不动当前数据。
- **口令迁移**：备份带 `meta.ownerAuth: { hash, salt, createdAt }`。**哈希与盐都与当前相同**的备份导入后当前解锁态可保持；不同口令或没有口令的备份会让房间**锁回访客**，需用该备份对应口令解锁（若忘记则只能重置）。锁定状态本身不导入。
- **恢复后检查**：备份里的 `meta` 会覆盖当前氛围、专注计数、混音、口令、成长数据；`audioEnabled` 不在备份内，恢复后默认静音，需再点声景开启。导入验证只能证明结构合法，不保证恶意构造文件的业务语义；只导入信任来源的备份。
- **版本升级**：当前 DB `version=1`、备份 `version:1`。未来若增删字段/对象仓库：提升 `DB_VERSION` 并在 `openDb` 的 `onupgradeneeded` 写迁移；备份格式需给 `version` 升版并保留旧版读取路径。迁移前务必导出备份并在真数据上演练。
- **已知写失败语义（A8 未闭环部分）**：`replaceAll` 写 IndexedDB 失败时不部分写库、不破坏原盘，但内存里已换入备份并返回 `ok:true` + `storageWarning`；刷新会回到旧数据。若业务要求“写失败必须报错”，需改 `replaceAll/importBackup` 与 UI 并补测。

---

## 4. 如何更新模型（GLB）

### 4.1 来源与生成链

- 建模源：`D:\项目\建模\dormitory_3d\deliverables\dormitory.blend`（用户宿舍建模工程），当前 `public/models/dorm.glb`（2,533,240 B）由它导出；仓库根 `scripts/blender/export_dorm_glb.py` 是薄封装脚本（229 行），不会保存/修改 `.blend`。
- 导出特性：把 Blender 程序化节点材质压平成代表性平面 PBR 颜色（glTF 不承载 noise/ramp 图）；把交互物归组到 **`Interactive_Lamp`、`Interactive_Notebook`、`Interactive_Plant`、`Interactive_Drawer`、`Interactive_Window`、`Interactive_Bookshelf`** 这六个名字下（另有 `Ceiling_Group` 等）；仅导出 mesh + empty（不含相机/灯光）；Y-up；默认 **Draco 压缩**（脚本环境变量 `ROOM_GLB_DRACO=1`；等级 6）。
- 脚本环境变量：`ROOM_GLB_OUT` 默认 `D:\项目\room\public\models\dorm.glb`；`ROOM_GLB_REPORT` 默认 `D:\项目\room\.tmp\export_report.json`；`ROOM_GLB_DRACO` 默认 `1`（设 `0` 可导出未压缩 GLB，但需同步确认加载与回归）。

### 4.2 重新导出（可选，需本机已安装 Blender 且可用）

```powershell
cd D:\项目\room
# 脚本头部给出的命令（PowerShell 可直接用）；按需先设置 ROOM_GLB_OUT 等环境变量
blender -b "D:/项目/建模/dormitory_3d/deliverables/dormitory.blend" -P scripts/blender/export_dorm_glb.py
```

- 成功后会覆盖 `public/models/dorm.glb` 并写 `.tmp/export_report.json`（`.tmp/` 不进仓）。若要输出到别处：`$env:ROOM_GLB_OUT = "D:/tmp/dorm-test.glb"` 再运行。
- 脚本依赖 Blender 的 `bpy`，无法用普通 Node/Python 运行；**文档工程师没有在本机实际跑过导出**；运行前备份现有 `public/models/dorm.glb`，导出后用 `?debug=1` 与真机/浏览器核对。
- 如 `blender` 不在 PATH，用 Blender 安装目录的 `blender.exe` 完整路径。导出后重新 `pnpm build` 才会进 `dist/models/dorm.glb`。

### 4.3 更新后的兼容性检查

1. **节点名**：六个交互对象必须仍可精确或模糊匹配到 `Interactive_*`；用 `?debug=1` 看“交互绑定”与全部节点名，白模/真实 GLB 都应显示已绑定（`meshBinder.ts` 的精确名优先、再大小写不敏感的包含匹配；`Ceiling_Group` 等外壳有专门规则）。
2. **比例/坐标**：舞台坐标基于当前 GLB 的米制世界坐标（房间约 `x ∈ [-1.78, 1.78]`、`y ∈ [0, 2.72]`、`z ∈ [-2.9, 2.92]`，书桌在 `z≈-2.0` 一档等；见 `RoomStage.ts`、`meshBinder.ts`）。模型整体缩放/旋转/换轴或挪动书桌、床、窗，会导致相机机位、剖切平面、标签、便签停靠与射线交互失准；大改几何须同步重调 `RoomStage` 的相机/剖切/标签参数，而不是只换 GLB。
3. **材质**：运行时 `prepareGlbScene`/`materials.ts` 会克隆台灯材质、调玻璃透射/粗糙度、压平 Physical 参数并映射环境光衰减与自发光；新材质命名/类型变化需核对 emissive 是否仍被识别（A2 缓动依赖它）。
4. **体积与加载**：GLB 走网络 10 s 超时（`MODEL_FETCH_TIMEOUT_MS = 10_000`）；体积突增或慢网络会回退白模。Draco 解码器在 `public/draco/`（复制自 three 包，含 `draco_decoder.js`、`draco_decoder.wasm`、`draco_wasm_wrapper.js`，另有未用的 `draco_encoder.js`）；重新构建时 Vite 会把整个 `public/` 拷进 `dist/`。若升级 three 版本，按新版本 `node_modules/three/examples/jsm/libs/draco/gltf/` 同步这 3 个运行时文件。
5. **离线/调试**：`?debug=1` 显示来源（`glb`/`fallback`/等待）、节点/网格数、绑定方式、全部节点名；Console 过滤 `[room]` 看回退或材质告警。

---

## 5. 常见故障排查

| 现象 | 最可能原因 | 处理 |
| --- | --- | --- |
| 房间显示白模，提示“实景模型没能打开……” | `dist/models/dorm.glb` 缺失/路径不对（404）、Draco 解码失败、网络中断、加载超过 10 s | 确认 `dist/models/dorm.glb` 存在且约 2.53 MB，Network 看 200；部署路径不符时检查 `base`；看 Console `[room]`；点提示条“重新加载实景”；`?debug=1` 看 `data-source=fallback` |
| 回退后 `source=fallback`，且各交互键未绑定 | 新 GLB 丢了 `Interactive_*` 节点或改名 | 按 §4.3 检查导出脚本与节点命名；白模本身可完整交互，仅真实模型绑定缺 |
| GLB 请求 200 但仍解码失败 | `draco_decoder.wasm`/wrapper 404、或复制了旧版本解码器 | 确认 `dist/draco/` 三个运行时文件与 GLB 压缩方式匹配；看 wasm MIME（服务器应识别 `application/wasm`）；升级 three 后同步解码器 |
| 出现“再试一次”/stageError | WebGL 初始化失败、WebGLRenderer 构造抛错 | 换支持 WebGL2 的现代浏览器/开启硬件加速；headless/远程桌面可能无 GPU；看 Console；该错误层与模型回退不同（后者是提示条+白模） |
| 运行中画面停住，显示“重新点亮” | `webglcontextlost`（GPU 重置/显存压力） | 点“重新点亮”触发恢复；该路径源码有 `preventDefault` + restore 重建，但**未在浏览器真实触发过**（A? 未实测），若仍失败刷新页面 |
| 完全没声音 | 浏览器自动播放限制；默认静音；未点声景按钮或未发生用户手势 | 首手势后才 `AudioContext.resume`；让用户点右下角声景按钮或任意页面一次；检查混音四轨滑杆/系统音量；无声卡环境（headless）不发声属正常 |
| 某些操作播放双声/无抽屉声 | 历史 A6 双响已修；`playUnlock` 目前无调用点 | 检查是否改动了订阅；参考 [`room-decisions.md`](room-decisions.md) D7 |
| 房间数据刷新后丢失，或有黄色“存储”提示条 | 浏览器隐私模式/禁用 IndexedDB、配额满 | 允许本站存储；IDB 不可用会切内存模式，关页即丢；写失败会 `console.warn('[room] could not save...')`。先导出备份再换浏览器/清空间；不要只依赖 localStorage 镜像 |
| 刷新 `/room` 404 或 `/assets/xxx` 404 | 服务器无 SPA 回退；或部署在子路径但 `base` 未配置 | 配未知路径回退 `index.html`；子路径部署在 `vite.config.ts` 设 `base` 后重建，不要手工改 `dist/index.html` 的绝对路径 |
| 首页样式/房间样式对不上或「房间主题跟随首页」没生效 | 首页目前不写 `data-theme`，房间只跟随系统深浅色；产品联动未闭环（A9） | 这是已知限制，不是 loader 问题；首访颜色仅由 `prefers-color-scheme` 推断且不落盘。详见 D6 / D15-A9 |
| 主题在深色系统下仍是晴日 | 旧构建（D1-03 修复前）或浏览器 `prefers-color-scheme` 未生效 | 最终包已修并在深色压力下 10/10 入夜；清缓存/确认新包指纹；仍异常时用 DevTools Emulation 复现并记录 meta |
| `ERR_PNPM_IGNORED_BUILDS` | pnpm 12 对 esbuild postinstall 的提示 | 按 §2.1 批准或改用 npm；与源码错误无关 |
| 发布时间胶囊看到其实未到期/空白 | 规则：`unlockAt` 至少 5 s 后；未到期仅显示倒计时/锁定态，到期后需手动拆封；已到期才揭晓 | 非 bug；系统时间调回不影响已 `openedAt` 的已揭晓胶囊。检查本机时间是否正确 |
| 访客状态导入备份失败 | 未解锁主人就点导入（A8 校验在 store 层） | 先用引导口令解锁主人，再导入。不要尝试绕过前端校验；若数据异常请保留原始备份文件 |
| 修改口令找不到入口 | 当前主人菜单没有改密功能（B16） | 唯一办法：导出全部数据备份 → 重置站点数据 → 设新口令 → 导入旧备份（导入后旧口令的备份会锁回访客；需旧口令解锁后重新导出/设定——当前无改密，因此“换口令”实际是重建房间）。规划中见 §9 |
| 大改样式后 3D 不跟随主题色 | CSS 与 three 场景颜色是两套：`data-atmosphere` CSS + `RoomStage.ts` 灯光/背景 + `materials.ts` 自发光 | 三处同步改并重截 3D 视觉；只改 CSS 会出现纸面与 3D 色温不一致 |

---

## 6. 验收脚本与手工验收方法

- **仓库不包含 QA 脚本**：`.tmp/qa-lib.mjs`、`.tmp/qa-*.mjs`、`.tmp/qa-*.ps1` 及 `.tmp/reports/` 都是验收过程文件，`.gitignore` 已忽略。最终证据只在验收机 `.tmp/` 中，不可假设长期保留；对外只交付仓库文档。
- **要复跑自动化**：需要自行写 CDP 测试，或使用你团队可维护的 Playwright/Puppeteer 配置（**本仓库未引入这些依赖，不要为验收给生产依赖加包**）。
  - 参考做法：`pnpm build` → `pnpm preview` 启动 `127.0.0.1:4173` → 启动 Chrome/Edge with `--headless=new --remote-debugging-port=<port> --user-data-dir=<独立临时目录>` → 通过 DevTools Protocol 连到页面（Node 22+ 原生 WebSocket 可实现，无需安装包）。
  - 必测探针：Network 资源（首页只 3 个文档资源；`/room` 后 DormPage JS/CSS、GLB、Draco 全 200）、首次干净 profile 无 `liudeng-room`/`liudeng-room:meta`、以 `Emulation.setEmulatedMedia` 设 `prefers-color-scheme: dark` 并重载（`meta` 应为空、`html[data-atmosphere="night"]`、台灯亮且无保存偏好）、点击后 `requestAnimationFrame` 计数（reduce 下闲置增量为 0，交互后按需新增帧）、键盘 Tab/Enter/Escape 与焦点、toast 的 `role=status`/`aria-live=polite`/`aria-atomic=true`、阻断或延迟 GLB 看 10 s 回退。
  - 自动化 headless 默认无 GPU/音频/真机手势，SwiftShader 帧率不代表真机；**不要**把“脚本绿”当作真机通过。
- **手工验收清单**（推荐每轮发布前在真机/无痕窗口补）：见 §10。每项记下设备、OS 版本、浏览器版本、视口/横竖屏、结果、截图或录屏；验收未执行就保持未勾。

---

## 7. 样式系统、设计 token 与改样式入口

| 文件 | 作用 | 备注 |
| --- | --- | --- |
| `src/styles/global.css` | 全站基础 token 与 reset；`:root` 定义纸色/墨色/陶土/琥珀/夜蓝/鼠尾草绿/蓝灰、字体栈、阴影 | 无外部字体（字体栈仅本机字体回退，不加载网络字体）；`prefers-reduced-motion` 也在此有全局规则 |
| `src/styles/home.css` | 首页门厅样式、首页动效 | 首页不依赖 three.js |
| `src/styles/room.css` | `/room` 全部舞台、遮罩、HUD、纸感侧栏、响应式与增强层 | **最终 11:13:32 冻结，101,097 B、4,973 行**；由 `DormPage.tsx`（及懒加载入口）引入，随 `/room` 分包加载。文件长且已被 UI/UX 与多轮验收打磨，改前读对应段落，勿全局搜替颜色 |
| `src/features/room/components/DormPage.tsx` | 房间页面结构、键盘、三层 Esc、主题属性 `data-theme`/`data-atmosphere`、调试浮层 | 页面写入 `data-theme` 由 store `themeMode` 驱动；默认跟随系统仅判断 `prefers-color-scheme` |
| `src/features/room/scene/RoomStage.ts` | three.js 场景、灯光/色调、相机、机位、剖切、标签/便签、raycast 交互、可访问性减动效 | 最终 11:43:32 冻结，70,465 B；A2/A5/A13 都在这里 |
| `src/features/room/scene/materials.ts`、`meshBinder.ts`、`cutaway.ts`、`WhiteRoom.ts`、`useDormModel.ts` | GLB 材质接管、加载与节点绑定、剖切平面/网格、白模生成、加载状态 hook | 改 GLB 材质响应优先看 `materials.ts` 与 `RoomStage.applyMaterials` |
| `src/features/room/scene/DormScene.tsx` | React 壳层：挂载 `RoomStage`、订阅 store、把状态传进命令式舞台、清理 | 组件只做挂载/桥接；真正 3D 逻辑在 `RoomStage` |

### 7.1 Token 速查（改品牌色先改这里，再改场景光色）

`src/styles/global.css:7–36` 的 `:root`：

- 纸/墨：`--paper #f5f0e6`、`--paper-warm #f4eee2`、`--paper-deep #ebe2d1`、`--paper-light #fcf8f0`、`--ink #24211c`、`--ink-soft #575044`、`--ink-faint #8a8172`、`--line`、`--line-strong`
- 强调：`--terracotta #b85c3d`、`--terracotta-deep #9a482e`、`--amber #d99a4e`、`--amber-soft #f1d3a4`、`--glow #ffcc88`、`--sage #74866a`、`--blue #536e82`、`--night #141b23`、`--night-soft #1e2833`、`--cream #f6ead4`
- 字体：`--font-sans`（Noto Sans SC/PingFang SC/微软雅黑…）、`--font-serif`（宋体/Songti/思源宋体…）、`--font-latin`（Palatino 系）；阴影 `--shadow-soft`、`--shadow-lift`。

`src/styles/room.css:6–37` 的 `.room-page` 局部 token：`--room-night #0e1117`、`--room-glass rgba(252,248,240,.82)`、`--room-glass-strong rgba(252,248,240,.94)`、`--room-shadow`；`.room-page[data-atmosphere='sunny'|'rainy'|'night']` 切背景与夜间纸色。**注意**：`--room-night`（CSS 纸面底色）与 `global.css` 的 `--night` 是不同值，不要混用。

### 7.2 `room.css` 分段地图（最终行号）

| 行号（约） | 段落 |
| --- | --- |
| 1–52 | `.room-page`、夜间/雨天/夜间底色、隐藏属性、选区 |
| 53–164 | 顶部 masthead、存储提示条 |
| 165–349 | 3D 画布 `.dorm-stage`、空间标签、深夜便签 |
| 350–520 | 加载纱幕 `.dorm-veil` / 失败说明 |
| 521–972 | 场景叠层：房名、模式、快捷物件锚点 `room-anchor`、机位条 |
| 973–1681 | 专注陪伴 HUD、快捷入口、弹出卡片、抽屉/胶囊入口等 |
| 1682–1920 | Toast 与 `?debug=1` 调试浮层 |
| 1921–3620 | 纸感侧栏：遮罩、容器、手记/胶囊/成长/主人面板/帮助等通用控件与各面板 |
| 3621–3689 | 启动等待页 `.room-boot` |
| 3690–3757 | `@keyframes` 动效 |
| 3758–4273 | 响应式第一层：≤1120、761–980、≤760、≤760 且矮屏、≤390、≤330、≤980 且 ≤560 等打断点 |
| 4274–4973 | **B · 交付打磨层**：触控热区/焦点环/安全区 `safe-area-inset-*`/夜间浮层随房熄灯/白模提示条/高对比 `prefers-contrast: more`/`prefers-reduced-motion`。后续改样式请在这一层之后追加，并保留优先级顺序 |

- `@media (hover: none) and (pointer: coarse)`、`(prefers-contrast: more)`、`(prefers-reduced-motion: reduce)` 是真实存在的 CSS 策略；3D 的 reduced-motion 不只是 CSS：`RoomStage.ts:351–356、613–671` 用 `matchMedia('(prefers-reduced-motion: reduce)')` 切 `drawStill()` 按需渲染，改场景循环时**不要绕开**。测试过 reduce 闲置 rAF≈0、交互能画、切回恢复。
- 断点以 CSS 为准；已知 `style-eng` 终稿视口矩阵 13 视口/132 组面板，但**与 `stage-eng` 在部分小视口夜间便签是否显示的口径不同**（见 [`room-progress.md`](room-progress.md) §3.4），改样式/场景标签前先读两份终稿的边界。
- 新样式尽量复用 token 与现有类名；`room.css` 只作用于 `.room-page`/`.room-boot` 内，不要写裸 `button`/`[data-*]` 污染首页。首页与房间的主题联动未闭环（A9），改主题相关先读 D6。
- 移动端 44px 触控目标未完全达标（桌面锚点约 27px；粗指针媒体查询下约 36px，小按钮更小），且未启用 `inert` 背景、无 skip link；不要对外宣称 WCAG AA 完整合规。

---

## 8. 已知限制与口径（必须随发布说明）

**功能/设计取舍（Release GO 状态下仍开放的已知项，详见 [`room-progress.md`](room-progress.md) §4）**
1. **双指 pinch 未实现**：相机只有单指旋转 + 滚轮缩放；帮助/页面提示却写“双指缩放”——文案与实现不一致（A1）。不要把它当已交付手势。
2. **帮助 Esc 文案**与实际“面板 → 弹层 → overview”三档逐级不完全一致（A3）；“深夜只剩台灯”是氛围主视觉的观感说法，夜景并非物理上只剩台灯（A4）。
3. **首页 ↔ 房间主题/灯光未联动**（A9/F-04）：首页不写 `data-theme`，台灯状态不入库；房间首访只跟随系统 `prefers-color-scheme`（浅色晴日 / 深色深夜，不落偏好），手动选择才持久化。`roomStore`/`roomState` 的主题机制仅自身生效。
4. **没有改主人口令入口**（B16，state-qa 唯一失败断言，P2）；需清站点数据/重建；本地门禁不是服务端安全（口令 4–64 字符、随机盐+SHA-256，无慢哈希/退避，能访问该浏览器 profile 的人可直接读 IndexedDB）。
5. **导入写库失败语义**（A8 剩余）：见 §3.3；导入校验整体拒绝，但 `ownerUnlocked` 门禁只在 store 层。
6. `lateNight`（00:30–05:00）只在初始化判定一次，跨点需刷新（A10）；`meta.createdAt` 当前不写（A12）。
7. 开发模式 StrictMode 下 `DormScene` 的 `root` 可能被 `disposeObject` 提前释放共享几何体（A11，**仅潜在，未复现**；生产无双挂载；改 dev 清理逻辑时注意）。
8. `webglcontextlost/restored` 与低端 GPU 真机性能未真机验证；`RoomStage` 是 70 KB 级单文件，后续维护成本高，改动须克制并重测。

**验证边界（独立 final-qa 报告 §8，不因 Release GO 而覆盖）**
- **未验**：真实音频听感与有声播放（仅源码/首轮虚拟仪器/早期构建）；审美与 3D 画面质量；多断点真机触控、软键盘、Safari/Firefox；完整无障碍（对比度像素采样、真实读屏、完整 Tab 顺序由专项/人工补）；完整业务面（图片写入失败、损坏备份、IDB 不可用等边界）；重新构建后的等价性。
- 最终包仅由 headless Chrome 159 + SwiftShader、1414×800 DPR 1 自动回归；主回归 82/0、无障碍 24/24、深色首访 10/10、A2 uniform 探针通过、领队四组探针通过，**不代表**真机所有断点/读屏/音频已验。
- `state-qa` 203/202 是 10:54:51 中间构建数据；`style-eng`（13 视口/132 组面板）、`stage-eng`（72 组合/65 过，7 项为 320 宽夜间主动隐藏便签，无重叠/裁切）分别针对冻结 CSS/最终语义的中间时间点，**未在 11:43:47 最终包整套重跑**；最终包结论以 `final-qa` 最终报告为准。
- 证据 `.tmp/reports/` 不随仓交付，可能被清理；文档中的 `.tmp` 路径仅用于追溯验收机现场。

---

## 9. 后续路线建议（按优先级，非本轮承诺）

1. **P1 一致性**：补 pinch（Pointer Events 双指，注意与单指旋转/轻点阈值互斥）并给触屏回归；或立刻把帮助/页面提示改成“单指拖动 + 滚轮缩放”。同步修 A3 Esc 文案。低成本、直击已知不一致。
2. **P1 可访问性**：3D 场景的键盘等价操作（相机、开关台灯、抽屉/面板快捷键已部分有）、锚点点击后保持焦点（`blur()` 落 BODY）、弹层背景 `inert`、skip link、对比度与触控热区（至少 44px 粗指针）、读屏走查（NVDA/VoiceOver）与高对比测试。先补人工清单再定改动。
3. **P1 发布前人工验收**：真机 iOS Safari / Android Chrome 旋转、安全区、软键盘、低端 GPU 帧率；真实音频四轨听感与音量；真机 reduced-motion。按 §10 留记录。
4. **P2 产品决策**：首页与房间主题/灯光联动（A9）——若要实现，需定义首页→房间的信号（`data-theme`/共享偏好）、刷新首访与深色系统优先级、不写偏好的边界；同时更新 D6/D1-03 测试。不要用“读宿主 `data-theme`”描述为已实现。
5. **P2 数据健壮性**：`importBackup/replaceAll` 写失败语义透明化（返回失败或提示刷新会丢）；B16 改密入口（生成新盐/哈希、迁移旧备份语义与测试）；可选更慢的 KDF/失败退避；`meta.createdAt`、DB 版本化迁移、导出/导入自动化测试。
6. **P3 维护性**：拆 `RoomStage.ts`（可测的相机控制/标签布局/剖切/灯光材质模块），按真实需求清理未用 `@react-three/fiber`/`drei`、pnpm 字段与 `draco_encoder.js`；为状态、导入校验、成长规则、时间胶囊补单元测试；补 `lint`。清理依赖前确认 `pnpm-lock` 更新与构建/包体复测。
7. **P3 时间边界/生命周期**：`lateNight` 跨点更新；dev StrictMode 共享资源释放验证；WebGL context lost/restore 真触发测试；可考虑 WebGL 不可用时提供 2D 降级说明页（当前仅 stageError）。
8. **P3 体验**：320 宽夜间便签收放入口、A4 夜景氛围措辞/美术平衡；真机性能预算（DPR 上限、阴影质量）与 Web Vitals 采集前先做隐私评估（项目当前无遥测）。

---

## 10. 上线/接手人工验收清单（未执行项不要勾）

> **状态说明**：下面是**人工验收模板**，文档工程师本窗口未在真机/读屏/音频设备上执行；最终包自动化已覆盖的项目见括号，不替代人工勾选。每项建议记录设备/OS/浏览器/视口/结果/证据文件。

### 功能（自动化：主流程 82/0、领队 24/24 覆盖大部分）
- [ ] 首页品牌、门厅、入口按钮；进入 `/room` 加载成功（真实 GLB，非白模），`?debug=1` 六个交互绑定全绿。
- [ ] 鼠标拖拽旋转/滚轮缩放；四机位 `1`–`4`、HUD 机位条、返回全景按钮。
- [ ] 点击台灯/书桌/笔记本/抽屉/书架/窗户的反馈与面板内容正确；手记新增/编辑/删除/公开私有切换。
- [ ] 时间胶囊：不足 5 s 拒绝、未到期不泄正文/图片、到期手动揭晓、刷新后 `openedAt` 保持、图片大小与格式限制。
- [ ] 成长：专注开始/暂停/重置、25 min / 2 h / 10 h 自动里程碑、6 槽位顺序与满槽提示；删除不重排。
- [ ] 主人门：`Ctrl/Cmd+Shift+K` 与 2.6 s 内点台灯 5 次；首次设密、错误口令、锁定、刷新回访客；输入框内不误触数字/?/K。
- [ ] 三氛围与台灯、声景四轨混音、番茄钟；手记/胶囊/导出/导入/清空后恢复（记录 A8 写失败语义）。
- [ ] 未解锁时访客只看到公开手记，私密内容/设置/备份不可见；导出/导入锁回行为符合 §3.3。

### 视觉（自动化仅间接覆盖：DOM 尺寸/溢出/标签重叠矩阵，非审美签收）
- [ ] 晴日/阴雨/深夜三套氛围纸面、HUD、舞台光色一致；不出现局部突兀亮块/看不清的夜间浮标。
- [ ] 台灯明暗、自发光过渡（约 1 s 渐近，不闪跳）、雨丝/窗景/摆件不遮 UI。
- [ ] 3D 标签不互相压盖、不被 HUD/机位条/抽屉入口挡住（320 宽夜间便签主动隐藏属已知取舍；rainy 1440×900 四机位已过，仍需人工看真机）。
- [ ] 白模回退时场景仍像“一间房”（非空白/穿帮），提示条不挡操作；`stageError` 文案可读。

### 移动端/触屏（最终包自动化：headless 桌面 1414×800 为主，触屏**未真机**）
- [ ] 320×568、360×640、375×667、390×844、414×896、768×1024、820×1180、844×390、667×375、1024×768、1280×800、1440×900、1920×1080 的竖/横屏安全区、HUD/机位条不重叠（CSS 视口矩阵为设计参考，真机仍须看软键盘与地址栏动态高度）。
- [ ] 软键盘弹出时手记/胶囊输入与保存按钮可达、不被 HUD 挡住（**未验证**）。
- [ ] 触摸拖拽旋转/轻点触发交互/面板滚动不与页面滚动冲突；触控目标 ≥44 × 44 px（**当前已知 <44px：桌面锚点约 27px、粗指针约 36px 或更小**）。
- [ ] 双指缩放：**未实现**——当前应验收“文案与实现一致性修复”而非 pinch；若本轮未改文案，记录为已知差异不勾通过。
- [ ] iOS Safari、Android Chrome 真机（Safari 完全未验）。

### 无障碍（自动化：final-qa a11y 24/24、领队 22/22 覆盖键盘/reduce/部分 ARIA；以下人工项未全验）
- [ ] 全键盘：Tab 顺序可见且不落陷阱；输入框内 Escape 不误关面板（**当前已知：输入框内 Esc 仍触发关闭**）；对话框焦点陷阱/Esc 归还焦点。
- [ ] 读屏（NVDA/VoiceOver）：标题层级、表单标签/错误提示、toast 礼貌播报一次、dialog 命名、`aria-expanded` 正确；3D 舞台有无等价文字/键盘操作（**当前已知缺**）。
- [ ] `prefers-reduced-motion: reduce`：CSS 动效停、3D 闲置 rAF≈0、点击可出单帧、恢复偏好。真实低端机/系统设置切换人工复核。
- [ ] `prefers-contrast: more` 与强制色模式；焦点环、正文/次要文字/按钮对比度实测（**未做像素采样**）；夜间文字可读。
- [ ] 触控目标尺寸、无 `inert` 背景焦点逃逸、无 skip link（已知差距）列入后续修复，不宣称 WCAG AA 通过。

### 数据（自动化：state-qa 203/202 为中间包；最终包主流程/领队探针覆盖部分，下列人工项未全验）
- [ ] 干净 profile 首次访问无任何 `liudeng-room` 数据；默认静音、访客、初始氛围跟随系统且不落 `meta`。
- [ ] 写入后刷新保留：手记、胶囊（未到期/已揭晓）、里程碑 6 槽、专注计数、氛围、混音、口令哈希；`ownerUnlocked`/`audioEnabled` 刷新复位。
- [ ] 存储被禁用/配额满：出现提示条，不白屏；导出/导入在内存模式下仍可用；刷新后数据按设计丢失（记录）。
- [ ] 备份导出→清站点数据→重设口令→导入：内容、图片、`openedAt`、槽位不重排；不同口令/无口令备份导入后锁回访客；相同口令备份保持解锁（按当前设计核对）。
- [ ] 损坏 JSON/非本应用/超限数组/非法图片 data URL/非法哈希：整体拒绝且现有数据不变（state-qa 曾覆盖，最终包未整套重跑，建议重测）。
- [ ] 恶意或巨大备份、重复 id、未知字段的容错边界由维护者评估；A8 写失败返回语义按发布说明核对。

### 回退与容错（自动化：领队新包 24/24 含 GLB 超时回退；以下为人工补验项）
- [ ] 404/网络断开/Draco 解码失败/加载 >10 s：可见原因提示 + 白模可交互、“重新加载实景”重试成功。
- [ ] 删除/改名 `dist/draco` 文件时的错误可见且不崩溃（回退白模路径）。
- [ ] GLB HTTP 缓存/子路径/base 配置正确；`/room` 刷新走 SPA 回退不 404。
- [ ] WebGL2 不可用浏览器的 `stageError` + “再试一次”；运行中上下文丢失的“重新点亮”提示与恢复（仅源码核对，**未真触发**）。
- [ ] 白色回退后模型恢复成功时，实时材质/灯光/互动绑定与正常 GLB 一致（新包探针覆盖超时→白模路径；恢复成功请补人工验证）。

---

## 11. 相关文档与责任口径

- [`README.md`](../README.md)：对外快速上手、能力、快捷操作、数据隐私、模型回退、最终包指纹与验收结论入口。
- [`room-decisions.md`](room-decisions.md)：D1–D15 决策与取舍（独立工程/懒加载、three.js vs R3F、舞台坐标/剖切/机位/标签、材质/自发光、音频、状态与数据字段、成长规则、主人/访客、导入导出、性能、样式/无障碍、验收发现表 A1–A15 与后续）。
- [`room-progress.md`](room-progress.md)：Phase 0–3 实际完成、最终构建/验证数据、验收发现最终状态、提交记录、限制与后续。
- [`ROOM_3D_SPEC.md`](../ROOM_3D_SPEC.md)：领队补存的用户原始规格副本（验收期间新加，非基线文件）。
- 最终验收证据：验收机 `.tmp/reports/final-qa.md`（11:57:01 v2，Release GO；过程文件不随仓交付）、`.tmp/reports/stage-eng.md`、`style-eng.md`、`state-qa.md` 与各 `final-qa-*.log`。

**口径**：11:43:47 最终包的自动化通过由 QA/领队执行并记录；文档同步由 docs-eng 于 11:58–12:02 重写，不替代执行者原始日志。任何后续代码/样式/model 改动都需重新构建、重验并更新上述文档与验收记录，不要把本手册当成无需复测的保证。
