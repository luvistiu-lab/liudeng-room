# 留灯 · 四号房

> 给还没睡的人，留一间不催你的小屋。

「留灯 · 四号房」是一个可独立运行的 3D 宿舍陪伴网页：推开东北向的小宿舍，有一张书桌、一盏台灯、六格书架和一支四轨声景。这里没有打卡，也不要求你元气满满——可以只是坐一会儿、写一页手记、封一枚给未来的时间胶囊，或者开一轮专注，看桌角的绿植慢慢长大。

它同时是一份**纯前端、纯本地**的小作品：没有账号、没有后端、没有上传、没有统计脚本，也不加载任何远程字体、图片或音频；所有数据只留在这台设备的浏览器里。

---

## 1. 当前状态（交付提交同步：2026-12-20 12:05；验收源码与样式冻结于 11:43:32 前，最终生产构建 11:43:47）

| 项目 | 记录 |
| --- | --- |
| 仓库 | 独立 Vite 工程；git 历史：基线 `8670f0a`（`chore: 留灯·四号房 /room 验收前基线`，2026-12-20 00:01:39 +08:00）→ **交付提交 `15c929e`**（完整 `15c929e5dc8da9fb0b5eb395e0bf95fac0282d28`，2026-12-20 12:03:24 +08:00，`feat(room): 完成留灯·四号房 3D 陪伴空间与验收交付`）。`git show --stat`：20 文件、3190 insertions / 155 deletions = 15 个源码/样式文件修改 + 5 个新文件（`README.md`、`docs/room-decisions.md`、`docs/room-progress.md`、`docs/room-handoff.md`、`ROOM_3D_SPEC.md`）；提交后 `git status --short` 干净（`dist/`、`.tmp/`、`node_modules/` 被忽略）。之后若提交，仅可能是文档状态收尾的 docs-only commit，以 `git log -1` 为准；记录见 [`docs/room-progress.md`](docs/room-progress.md) |
| 冻结与最终构建 | 源码与样式已冻结：`RoomStage.ts` 最后落盘 **11:43:32**（70,465 B，A2 自发光逐帧缓动）；`roomState.ts` 同时修复 A8 store 层导入门禁（720 行 / 24,656 B）；`room.css` 11:13:32（101,097 B）、`DormPage.tsx` 11:11:59。**最终生产构建完成于 2026-12-20 11:43:47**：`tsc --noEmit` exit 0、`vite build` exit 0（vite 7.3.8，70 modules，built in 3.13 s，`.tmp/qa-lead-final2-build.log`），产物 `index-BHYnNPtM.js` 294,948 B（gzip 94.03 kB）/ `DormPage-DznC_Z6O.js` 760,728 B（gzip 209.67 kB），CSS 指纹不变（`index-CAwb91SR.css` 26,154 B 6.81 kB / `DormPage-K58ILnYV.css` 73,251 B 13.59 kB），`dist/` 10 文件共 **5,407,081 B**（见 §3，含 SHA-256） |
| 最终验证证据 | ① **final-qa 独立新包终验（对象为 11:43:47 最终 dist，新指纹 `index-BHYnNPtM.js` / `DormPage-DznC_Z6O.js`）**：主回归 `.tmp/reports/final-qa-run.md`（11:47:38 重新生成；headless Chrome 159、1414×800 单视口、SwiftShader）**82 PASS / 0 FAIL / 0 WARN / 0 SKIP**——S1 首页仅请求 `index-BHYnNPtM.js` 与 `index-CAwb91SR.css`，进入 `/room` 后加载 DormPage JS/CSS、`dorm.glb` 与 Draco wasm/wrapper 均 200；D1-02 干净源 `meta=null`、`localStorageKeys=[]`，D1-03 模拟深色重载 `atmosphere=night`、`lamp=true`、`meta=null`（主题推断不写死偏好）；静态审计 `tsc` exit 0、主入口仅引用自身 JS/CSS、DormPage 独立分包且引用 three/GLB/Draco、无 lint 脚本。无障碍 `.tmp/reports/final-qa-a11y-run.md`（11:48:24，exit 0，29.4 s）**24 PASS / 0 FAIL**；深色压力 `.tmp/reports/final-qa-darkstress.log`（11:49:02）**A 新标签 5/5 + B 重载 5/5 = 10/10 入夜**。领队在新包上的回归：`qa-lead-fixes-final2.out`（11:44:42）**24/24**；`qa-lead-theme-persist-final2.out`（11:45:30）**7/7**；`qa-lead-clean-origin-final2.out`（11:45:43）**2/2**（干净 `localhost:4173` 浅色首访晴日不写偏好、深色重载深夜）；`qa-lead-a11y-prod-final2.out` / `qa-lead-a11y.json`（11:46:48）**22/22**（reduce 闲置 rAF 增量 0、交互按需 +1 帧、切回 normal 恢复；dialog/aria-expanded/toast）。③ 较早专项终稿：`state-qa` **203 断言 / 202 过**（唯一失败 P2 = B16 无改密入口），复验对象是 10:54:51 构建，未在最终 dist 上重跑；`style-eng` 13 视口首屏 + 132 组富数据面板（对应冻结 `room.css`）；`stage-eng` **72 组合 / 65 过**（7 项为 320 宽夜间主动隐藏便签，对应冻结 `RoomStage.ts`）。来源与边界见 [`docs/room-progress.md`](docs/room-progress.md) |
| 文档工程师本轮复核 | `pnpm typecheck` exit 0（2026-12-20 10:56:32；本机 pnpm 有 esbuild 构建脚本警告，不影响 `tsc`，见 §2）。文档工程师**未亲自重跑 `build` 或 QA 套件**；11:31–11:50 只读核对最终 `dist/`（mtime 11:43:47、10 文件 5,407,081 B、新指纹与 SHA-256）、`RoomStage.ts` 11:43:32 / `roomState.ts` 11:43:32 源码、领队回归与 final-qa 报告；12:04 只读核对交付提交 `15c929e` 与工作树；交付改动仅 `README.md` 与 `docs/` 文档 |
| 首屏冒烟 | 基线：`.tmp/qa-views.json`（1440×900，hydrated、GLB、overview、visitor、sunny，无溢出或错误）。最终包：final-qa 主回归 S1-05 首页只请求 3 个资源（文档、`index-BHYnNPtM.js`、`index-CAwb91SR.css`），DormPage/three/GLB/Draco 命中 0；S1-12 进入 `/room` 后 DormPage JS/CSS、`dorm.glb`、Draco wasm 与 wrapper 均 200；13 视口视觉与 72 组合矩阵见 `style-eng`/`stage-eng` 终稿。 |
| 最终结论 | **最终生产构建 11:43:47 已完成；新包上的领队回归（`lead-fixes` 24/24、主题 7/7、干净源 2/2、无障碍/减动效 22/22）与 final-qa 独立重验（主回归 82/0，exit 0，101.8 s；无障碍 24/24；深色压力 10/10）已通过，无 FAIL 断言。** 这不等于所有专项都在最终 dist 上重跑：`state-qa` 的 203 断言对应 10:54:51 构建，`style-eng`/`stage-eng` 对应其后冻结的样式/`RoomStage.ts`。仍未修项与风险（B16 无改密入口、F-04 首页与房间主题联动、无双指缩放、`importBackup` 在 `replaceAll` 失败时保留内存数据且仍 `ok:true`、部分 44px 触控目标与焦点细节等）逐条列在 §9；未做真机触屏、真实读屏、完整音频听感与对比度审计。**交付提交 `15c929e` 已于 12:03:24 落盘**（位于基线 `8670f0a` 之上，20 文件，工作树干净；无后端/线上部署）；文档状态收尾如另成 docs-only commit，以 `git log -1` 为准 |

> 详细证据、各阶段真实命令结果与已知限制见 [`docs/room-progress.md`](docs/room-progress.md)；验收清单与上线前检查见 [`docs/room-handoff.md`](docs/room-handoff.md)。

---

## 2. 环境与运行

本机实测环境：**Node v26.13.1、pnpm 12.21.0**（Windows 11）。`package.json` 没有 `engines` 字段，依赖版本以 `package.json` 与 `pnpm-lock.yaml` 为准（Vite 7 / React 19 / TypeScript 5.7 / three 0.181）。

```powershell
# 在仓库根目录（D:\项目\room）
pnpm install          # 按 pnpm-lock.yaml 安装；也可以 npm install（但 npm 不读 pnpm-lock，会另生成 package-lock.json）

pnpm dev              # vite --host 127.0.0.1 --port 5173  → http://127.0.0.1:5173/
pnpm typecheck        # tsc --noEmit -p tsconfig.json
pnpm build            # tsc --noEmit -p tsconfig.json && vite build → dist/
pnpm preview          # vite preview --host 127.0.0.1 --port 4173 → http://127.0.0.1:4173/
```

`npm run dev` / `npm run build` / `npm run typecheck` / `npm run preview` 等价可用（脚本定义在 `package.json`，未额外依赖 pnpm 专有命令）。仓库**没有 lint 脚本**（规范写的是"lint（若有）"，所以没有可引用的 `pnpm lint`）。

**pnpm 12 注意点（本机实测）**：`package.json` 里的 `pnpm.onlyBuiltDependencies` 字段已不被 pnpm 12 读取（启动时提示 `The "pnpm" field in package.json is no longer read ... ignored`）；同一配置也在 `pnpm-workspace.yaml` 的 `onlyBuiltDependencies: [esbuild]` 中。执行 `pnpm typecheck` 时 pnpm 会先校验依赖并报 `ERR_PNPM_IGNORED_BUILDS — Ignored build scripts: esbuild@0.28.2`，随后脚本仍由 `tsc` 正常执行并返回 0。若你的环境因此无法运行脚本：按 pnpm 提示执行 `pnpm approve-builds`（批准 esbuild），或临时 `pnpm --config.verifyDepsBeforeRun=false run typecheck`；也可以直接用 `npm run typecheck`。

开发入口：`/`（首页门厅）与 `/room`（3D 房间）。首页的"推门进去 / 推门，去四号房 / 走进四号房"都会进入 `/room`。

---

## 3. 构建与静态部署

- `pnpm build` 先做全量 TypeScript 检查（`tsc --noEmit`，`strict`、`noUnusedLocals`、`noUnusedParameters` 等），再 `vite build`，`build.target = es2022`。
- **构建输出**是 `dist/` 下的纯静态文件（`dist/` 已被 `.gitignore` 忽略，不随仓库交付；克隆后必须自己构建）。产物共 10 个文件（**最终生产构建 2026-12-20 11:43:47，5,407,081 B ≈ 5.16 MiB**），包含：
  - `dist/index.html`、`dist/assets/index-*.js`、`dist/assets/index-*.css`（首页与公共壳）；
  - 懒加载的 `dist/assets/DormPage-*.js`、`dist/assets/DormPage-*.css`（`/room` 页面、three.js 与 room 样式）；
  - `dist/models/dorm.glb`（复制自 `public/models/dorm.glb`）；
  - `dist/draco/` 四个 Draco 解码器文件（复制自 `public/draco/`）。
- **base 与资源路径**：`vite.config.ts` **没有设置 `base`**，默认 `'/'`；因此 `dist/index.html` 以绝对路径 `/assets/...` 引用脚本。房间里的 GLB 与 Draco 解码器路径分别由 `import.meta.env.BASE_URL` 拼接（`${BASE_URL}models/dorm.glb`、`${BASE_URL}draco/`），原生支持非根路径，但**若部署到子路径，必须先在 `vite.config.ts` 设置 `base: '/你的子路径/'` 再重新构建**，否则入口资源会 404。
- **SPA 路由**：使用 `BrowserRouter`，`/room` 是前端路由；静态服务器需要把未知路径回退到 `index.html`（否则刷新 `/room` 会 404）。若托管平台不支持回退，可改用 Hash 路由（需改 `src/App.tsx`，当前未改）。
- **无外部运行时依赖**：不引用 CDN；Draco 解码器在 `public/draco/` 本地（`draco_decoder.js` 512,465 B、`draco_decoder.wasm` 192,420 B、`draco_encoder.js` 954,360 B、`draco_wasm_wrapper.js` 58,456 B）。
- **首屏包与懒加载**：首页不使用 three.js，插画由 `HomePage.tsx` 里的内联 SVG（`RoomArt`）手绘；`src/App.tsx` 用 `React.lazy(() => import('./features/room/components/DormPage'))` + `Suspense` 把 3D 依赖全部关进 `/room` 分包。`vite.config.ts` 设置 `chunkSizeWarningLimit: 1500`，没有再手写 `manualChunks`。

**最终生产构建**（领队执行；`dist/` 全部文件 mtime **2026-12-20 11:43:47**，对应 11:43:32 落盘的 A2/A8 修复源码；`tsc --noEmit` exit 0、`vite build` exit 0，日志 `.tmp/qa-lead-final2-build.log`：vite v7.3.8、70 modules transformed、built in 3.13 s）：

| 产物 | 大小（字节） |
| --- | --- |
| `index.html` | 1,059 |
| `assets/index-BHYnNPtM.js` | 294,948 |
| `assets/index-CAwb91SR.css` | 26,154 |
| `assets/DormPage-DznC_Z6O.js` | 760,728 |
| `assets/DormPage-K58ILnYV.css` | 73,251 |
| `models/dorm.glb` | 2,533,240 |
| `draco/*` | 1,717,701（4 文件合计） |
| **合计（10 文件）** | **5,407,081** |

构建日志的 gzip 数字：`index.html` 0.72 kB、`index-CAwb91SR.css` 6.81 kB、`DormPage-K58ILnYV.css` 13.59 kB、`index-BHYnNPtM.js` 94.03 kB、`DormPage-DznC_Z6O.js` 209.67 kB；主包与 CSS 的 gzip 与上一候选相同（JS 主体仅 +166 B）。四个带哈希的产物 SHA-256（文档工程师用 `Get-FileHash` 实测）：`index-BHYnNPtM.js` `93EBE0589FC6B025E86D872168673A6DDA697812FF1F9DA66B1E70657B8F41F5`；`DormPage-DznC_Z6O.js` `27C3E3EB0E4AF63206861CA42431A6414DD6614EF82492C8CF3A271041E593A3`；`index-CAwb91SR.css` `3FE529E80A6E464A8670B4E41558C46D5D62C3F9F97D0766BF40EE0562C32D92`；`DormPage-K58ILnYV.css` `E812D516A375CEFD34A84BA24A1AD23FCFC7D3E85C1269D49502A4241D7A16A4`。

构建历史（不作最终指纹）：上一候选 11:31:07（含 D1-03 主题持久化修复，`index-C1ZYVHua.js` / `DormPage-Bk27PSBZ.js`，合计 5,406,915 B）上的领队回归与 final-qa 复验（主回归 82/0、无障碍 24/24、深色 10/10）已通过，旧报告归档为 `.tmp/reports/final-qa-1131-*`；11:21:45 中间构建（`index-C-yNndyj.js`、`DormPage-DmiXKED2.js` 760,455、`DormPage-K58ILnYV.css`，合计 5,406,808 B）是 final-qa 旧包 81 PASS / 1 FAIL（D1-03）和 11:22 领队首轮回归的对象，记录保留在 `.tmp/reports/final-qa-oldbuild-run.md` 与旧日志；10:54:51 构建（`index-rTQWe9hf.js`、`DormPage-N4_Yqj1O.js` 756,060、`DormPage-CgrHDFoW.css` 69,546，合计 5,398,708 B）是 `state-qa` 203 断言复验与 11:25 旧主回归的对象。验收前基线构建（23:36）是 `DormPage-BVF9qhzS.js` 741,728 B、`DormPage-BSngPx2F.css` 61,770 B、`index-UVNKIQPD.js` 294,948 B，首轮专项报告（无障碍、状态、交互、音频、弹性、样式基线）的实测对象是基线构建。`dist/` 不进 git；克隆后按下文命令重建即可得到同结构产物（哈希由源码/样式决定）。

---

## 4. 目录结构

```text
.
├─ index.html                     # 唯一入口 HTML：zh-CN、viewport、theme-color、内联 SVG favicon、#root
├─ package.json / pnpm-lock.yaml / pnpm-workspace.yaml / tsconfig.json / vite.config.ts
├─ public/
│  ├─ models/dorm.glb             # 用户宿舍建模工程导出的 GLB（2,533,240 B，Draco 压缩）
│  └─ draco/                      # 本地 Draco 解码器（JS + WASM）
├─ scripts/blender/
│  └─ export_dorm_glb.py          # 从原 BLEND 重新导出网页用 GLB（不改源 .blend）
├─ src/
│  ├─ main.tsx                    # StrictMode + createRoot + App + global.css
│  ├─ App.tsx                     # BrowserRouter；"/" HomePage；"/room" 懒加载 DormPage；"*" 回首页
│  ├─ pages/HomePage.tsx          # 首页门厅（SVG 房间插画、功能/机位/小事的介绍、进入 /room）
│  ├─ styles/
│  │  ├─ global.css               # 设计 token（:root）、字体栈、focus-visible、.route-loading、reduced-motion
│  │  ├─ home.css                 # 首页样式
│  │  └─ room.css                 # 3D 舞台/HUD/面板/响应式样式（11:13:32 冻结；101,097 B，约 4,970 行——Get-Content 计 4,958、read 工具计 4,973，尾行口径不同）
│  └─ features/room/
│     ├─ types.ts                 # 全部领域类型、常量、SHELF_SLOTS、AUTO_MILESTONES 等
│     ├─ audio/ambientEngine.ts   # Web Audio 程序化四轨声景与音效（单例）
│     ├─ storage/roomStore.ts     # IndexedDB 封装、localStorage 镜像、口令哈希、备份校验
│     ├─ state/roomState.ts       # zustand 单 store：初始化、持久化、计时、成长、权限、导入导出
│     ├─ utils/format.ts          # 时间/专注格式化、文件读取、深夜判定
│     ├─ scene/
│     │  ├─ meshBinder.ts         # GLB 加载（GLTFLoader + DRACOLoader）、节点绑定、调试信息
│     │  ├─ materials.ts          # GLB 材质读取、玻璃/自发光处理、三套氛围的自发光强度
│     │  ├─ WhiteRoom.ts          # 程序化白模回退 + 白模氛围
│     │  ├─ cutaway.ts            # 外墙/天花板/窗户的淡出与恢复（按相机位置）
│     │  ├─ RoomStage.ts          # 纯 three.js 舞台：渲染器、灯光、相机、雨丝/月亮、摆件、标签、指针、HUD 订阅
│     │  └─ useDormModel.ts       # 加载 GLB → 成功用 GLB / 失败回退白模，进度状态
│     └─ components/
│        ├─ DormPage.tsx          # /room 页面壳：键盘/指针/计时循环/声景接线/调试浮层/toast
│        ├─ DormScene.tsx         # 把 RoomStage 挂到 React 生命周期里；加载纱幕、WebGL 错误态
│        ├─ RoomHud.tsx           # 底部毛玻璃 HUD：氛围三态、声景混音、专注计时设置
│        ├─ SidePanels.tsx        # 手记 / 时间胶囊 / 书架成长 / 主人门与菜单 / 帮助 五套侧栏
│        └─ Icons.tsx             # 内联 SVG 图标
├─ docs/                          # 本组交付文档（decisions / progress / handoff）
└─ .tmp/                          # 本地验收脚本、截图、报告；已被 .gitignore 忽略，不随仓库交付
```

需求规范：项目原工作区为空，规格原件下载于用户下载目录 `C:\Users\Hacker\Downloads\gemini-code-1797687204143.md`；交付前已按原文**补存为仓库根 [`ROOM_3D_SPEC.md`](ROOM_3D_SPEC.md)**（9,300 B，106 行；SHA-256 `04D5C3419D20167FA9B66C7DCC4C171655D6DD5EFFD992A5BC263589D6E9E56A`，与原件一致，不改一字）。模型来自用户宿舍建模工程 `D:\项目\建模\dormitory_3d\deliverables\dormitory.blend`。被忽略的 `.tmp/` 目录只是本轮验收过程资料（`qa-lib.mjs`、`qa-*.mjs`、`qa-views.json`、`shots/`、`reports/` 等），不属于交付物。

---

## 5. 核心能力

**3D 舞台与机位**

- 真实 GLB（`public/models/dorm.glb`）加载成功即用实景模型；失败时自动换成程序化白模，交互、机位、氛围全部继续可用。
- 四机位：全景轴测（overview）、书桌特写（desk）、走廊漫游（corridor）、俯视平面（top）；阻尼插值相机位置、目标点与 FOV；手动拖拽、滚轮会立即接管控制权。
- 屋顶与遮蔽视线的外墙随相机自动淡出/恢复，室内视角保持完整外壳；窄屏自动补偿 FOV。
- 六个可交互物件：台灯、手记本、抽屉、窗户、绿植、书架；有悬停描边光晕、空间提示标签（可聚焦的 `button.room-anchor`），以及白模与 GLB 统一的绑定与 `?debug=1` 调试浮层。
- 书架六格可长出四类 3D 小摆件（精装书 `books`、纪念相框 `frame`、小盆栽/嫩芽 `sprout`、发光球 `orb`）；桌角绿植有 3 个成长阶段（程序化叠加层）。
- 深夜彩蛋：本地时间 00:30–05:00 打开 `/room`，会出现一张带微光的晚安便签；修复后的布局由 `RoomStage` 的标签/便签停靠逻辑避开锚点、UI 与视口边缘。最终矩阵（`stage-eng`，`cam-final3`，72 组 65 过）中 **320 宽夜间 7 组**（320×360 四机位、320×568 的 overview/desk/top）主动隐藏便签与锚点（`note:"absent"`/`shown:[]`），其余 65 组便签在框内、无锚点/UI 命中；11:15 样式报告曾把 360×640、844×390、667×375 也列为夜便签不显示，冻结后的展示以最终矩阵为准。

**光影、天气与声音**

- 三套氛围：晴日 `sunny` / 阴雨 `rainy` / 深夜 `night`。可点底部氛围切换、北窗或帮助里的说明切换；深夜时自动点亮台灯。首次访问且未保存过偏好时跟随系统深浅色（`prefers-color-scheme: dark` → `night`，不把推断写入偏好）；用户手动切换后才持久化（D1-03 于 11:30:54 首次修复落盘、11:43:47 最终构建沿用；最终新包由 final-qa 深色压力 10/10、主回归 D1-03 与领队主题回归 `final2` 7/7、干净源 2/2 实测）。
- 晴日暖光、阴雨冷灰+窗外 3D 雨丝（140 条线段粒子）、深夜深蓝+月亮/星点+只留桌面暖光与光晕；三个窗口特效的透明度平滑过渡。
- 四轨 Web Audio 声景，全部浏览器现场合成：雨（粉红噪声+带通+高频嘶声+LFO）、风（棕噪声+低通+LFO）、夜（极低频棕噪声+54 Hz 轻鸣）、小屋的声响（一次性 foley：开关灯咔哒、抽屉木板滑动、翻页、完成提示琶音）。无任何音频文件、无网络请求、无麦克风。修复后三套氛围会轻微调整各轨配比（`ATMOSPHERE_MIX`），HUD 状态文案会反映“已被系统暂停/等待放行”。
- **音频是显式 opt-in**：实际实现比规范更保守——只有用户点击声景总开关时才创建/恢复 `AudioContext`（首次点击页面空白不会自动出声）；之后若被浏览器挂起，任意 `pointerdown` / `keydown` 会尝试 `resume`。**音频开关不持久化**（刷新默认静音），四轨音量混音会持久化。修复后的三套氛围配比、toast 可穿透、抽屉音效去重与卸载清理已实作，真实性/听感回归结果见 `docs/room-progress.md`。

**手记（notes）**

- 访客只能读 `visibility: 'public'` 的手记；主人可写、改、删、选心情（平静/温暖/安静/明亮）与可见性（仅自己可见 / 公开放在桌上）。
- 标题上限 120 字符、正文上限 20,000 字符；界面要求标题必填，存储层空标题回退“未命名手记”，空正文拒绝。**手记上限 500 篇**（超出时写入侧拒绝并 toast 提示）。私密手记的标题与正文不会进入访客 DOM。

**时间胶囊（capsules）**

- 仅主人可封存/删除（**上限 200 枚**）；标题 120、正文 20,000 字符；解锁时间必须**晚于当前时间 + 5000 ms**（严格大于）；支持日期时间选择与 7 天 / 30 天 / 一年后快捷预设。
- 可选一张配图：PNG / JPEG / WebP / GIF，原图 ≤ 1.5 MB，读成 base64 data URL（服务层上限 2,600,000 字符）。
- 未到期只渲染磨砂封蜡与倒计时，**标题、正文、图片都不进 DOM**；到期后只出现“拆开封蜡，读一读”与标题，需要主人手动点开才挂载正文与图片。**揭晓状态已持久化**：`revealCapsule` 写入 `openedAt`，刷新/重开后仍为已揭晓；`state-qa` 11:18 终稿在工作树 10:54:51 构建上复验通过（T18/T19/T26 + 定向 R01–R09，含导出→删除→回导→刷新）；删除需二次确认。

**专注、成长与里程碑**

- 番茄钟（默认 25 分钟，可选 15 / 25 / 45 / 60 分钟）与正计时；可选"开始专注时自动切到深夜台灯"；收起卡片不中断计时；暂停/重置保留已累积的专注秒数。
- 累计专注跨过 25 分钟 → 2 小时 → 10 小时自动写入三条里程碑（按标题去重），并给桌角绿植升一阶（小芽期 → 舒展新叶 → 小绿荫）。
- 主人可手动"记一笔"成长（类别：读过的书 / 做成的事 / 生活的注脚 / 专注时光；6 种颜色）；自动分配到书架六格中第一个空位；六格满后仍保留在"成长清单"里，不占槽位。

**访客 / 主人**

- 默认访客：可旋转、切氛围、用专注计时与声景、读公开手记、看书架公开成长概览；不能写手记、封胶囊、添摆件，看不到私密手记与封存胶囊内容。
- 主人入口：连点台灯 5 次（2.6 秒窗口内；3D 台灯本体与 HUD“台灯”快捷按钮均已接入）或 `Ctrl/Cmd + Shift + K`（输入框/文本域聚焦时不劫持）。首次设置本地口令（至少 4 个字符、最长 64），之后验证解锁；主人身份只存内存（`ownerUnlocked` 不持久化），刷新即回到访客。**主人菜单目前没有修改口令的入口**（见已知限制）。
- 口令以"16 字节随机盐 + SHA-256(normalize('NFC') 口令)"加盐哈希保存在本机 IndexedDB，不存明文；校验用常量时间比较。**这是本地隐私门禁，不是服务端安全**（详见 `docs/room-decisions.md`）。

**数据、备份与无障碍**

- IndexedDB 数据库 `liudeng-room`（v1）有 `notes`、`capsules`、`milestones`、`meta` 四个 object store；另有 `localStorage['liudeng-room:meta']` 镜像。镜像只保存 `meta`（氛围、累计时长、番茄数、混音、ownerAuth 等小字段），**仅在 IndexedDB 不可用/加载失败时作为回退读取**（手记、胶囊、里程碑不进镜像）。写入失败会显示 `.storage-banner` 警示条。
- 主人菜单可导出 JSON 备份（本地文件下载，文件名 `room-backup-YYYYMMDD-HHmm.json`）与导入（先粗校验、再确认对话框、再做完整字段校验；**整体替换**、不可撤销）。备份上限：notes 500 / capsules 200 / milestones 300；图片 data URL 仅允许 PNG/JPEG/WebP/GIF 且 ≤ 2,600,000 字符。导入别的口令备份后会锁回访客；口令相同（hash 与 salt 均一致）才保持当前解锁状态。
- 无障碍与响应式：语义化 `button` / `dialog`（含 `aria-modal="true"`）/ `aria-label` / `aria-pressed` / `aria-expanded` / `aria-haspopup` / `aria-live` / `role=alert`；侧栏打开时把焦点移入面板、Tab 在面板内循环、关闭后归还触发元素；toast 只保留一层 live 语义；`prefers-reduced-motion` 在 CSS 与 3D 两侧降级（3D 停止常驻 rAF，改为按需绘制稳定帧）；短屏与触屏（`hover: none`）有单独规则；HUD 与侧栏使用 `100dvh` 与带 `max-height` 的独立滚动；关键浮层已使用 `env(safe-area-inset-*)`。**仍存的差距**：背景未设 `inert`、无 skip link、对比度与触控目标低于 AA 的问题在基线被点名（修复覆盖与逐项回归见 `docs/room-progress.md`）、无键盘旋转/缩放/拾取。

---

## 6. 快捷操作（以当前源码为准）

| 操作 | 效果 |
| --- | --- |
| 鼠标左键按住拖动 / 触屏单指拖动 | 轨道旋转；拖动超过 5 px 才算拖拽，松手时未拖动且按住 < 750 ms 视为轻点 |
| 鼠标滚轮 | 缩放（半径 clamp 1.15–22，极角 clamp 0.07–1.53 rad） |
| 轻点 / 点击 3D 物件 | 台灯开关、手记推近并开手记面板、抽屉抽拉、北窗切氛围、书架开成长面板、绿植播报当前成长阶段 |
| 底部"机位"`01`–`04` 或键盘 `1` `2` `3` `4` | 全景轴测 / 书桌特写 / 走廊漫游 / 俯视平面 |
| `?`（Shift + /） | 打开"四号房的小小说明书"帮助面板（焦点在输入框时无效） |
| `Escape` | 依次关闭当前面板 → 弹层 → 回到全景机位（在输入框内也会触发，见已知限制） |
| 相机条“返回全景”按钮 | 非全景机位时出现 `返回全景` 小按钮（`data-camera-back`），点击回 overview；也可按 Esc 或点“01 全景轴测” |
| `Ctrl + Shift + K` / `Cmd + Shift + K` | 打开主人门：未设口令→设置页；已设口令→解锁页；已解锁→主人菜单。输入框/文本域/contentEditable 聚焦时不触发（基线“劫持输入”的 BUG-1 已在源码修复；最终新包由 `qa-lead-fixes-final2.out` 24/24 与 `qa-lead-a11y-prod-final2.out` 22/22 复验相关行为） |
| 2.6 秒内点击台灯 5 次 | 3D 台灯本体或 HUD“台灯”快捷按钮均可；已解锁：只开关灯并提示；未解锁且未设口令：弹设置页；未解锁且已有口令：弹解锁页（入口不替代口令验证） |
| 抽屉滑出后点"打开时间胶囊抽屉" | 主人打开胶囊面板；访客进入主人门 |
| 底部 HUD | 三态氛围切换、声景总开关与四轨混音、番茄/正计时切换、开始/暂停/重置、自动深夜台灯开关 |
| 左侧/侧栏按钮 | 台灯、手记、抽屉、成长快捷入口；右上角模式徽标（主人菜单 / 访客解锁入口）与帮助按钮 |

**没有 `E` 键快捷键**：当前 `DormPage.tsx` 的键盘处理只绑定 `1`–`4`、`?`、`Escape`、`Ctrl/Cmd+Shift+K`（以及捕获阶段的音频恢复手势监听）。`?debug=1` 是 URL 查询参数，不是键盘快捷键。**触屏双指捏合缩放未实现**：11:24 重新审阅冻结版 `RoomStage.ts`（最终 11:43:32 版本只增加自发光混合，不涉及指针逻辑；70,465 B）仍只有一个 `activePointerId`，只处理单指拖动与 `wheel` 缩放；页面提示与帮助文案仍写着“滚轮或双指缩放”——文案/实现不一致仍开放（详见 `docs/room-progress.md`）。

---

## 7. 数据与隐私边界

- **只在本机浏览器**：手记、时间胶囊（含图片 data URL）、里程碑、专注累计、氛围偏好、混音、番茄完成数、主人加盐哈希、`createdAt` 均写入本机 IndexedDB `liudeng-room`；`meta` 同时 best-effort 镜像到 `localStorage['liudeng-room:meta']`。没有任何网络请求会把它们送出浏览器。
- **无账号 / 无后端 / 无上传 / 无统计**：没有登录、注册、云同步、遥测、广告 SDK；字体使用系统字体栈，图标与首页插画均为内联 SVG，首页 favicon 是 data URL，GLB 与 Draco 解码器都从本站加载。
- **不走网络，但会落盘**：头像/用户名均不存在；"主人口令"只是本机小锁，清站点数据即失效且无法找回。浏览器若禁用 IndexedDB，会进入内存模式并显示警示条（本次改动关闭页面即消失）。
- **备份是本地文件**：导出由浏览器直接生成并下载 JSON；备份内含**全部私密手记与胶囊正文、胶囊图片、以及口令的加盐哈希（不是明文）**，请只放在自己信任的位置。导入会整体替换当前房间的全部内容，不能撤销；导入别处口令的备份后当前会话会锁回访客。
- **重置方式**：在浏览器站点设置里清除本站数据（IndexedDB + localStorage），或开发者工具 Application 面板删除 `liudeng-room`。清除前建议先在主人菜单导出备份。详见 `docs/room-handoff.md`。

---

## 8. 模型、Draco 与回退机制

- **真实模型**：`public/models/dorm.glb`（2,533,240 B），来自用户宿舍建模工程导出的 GLB，已修复导出变换；Draco 压缩（导出脚本默认 `USE_DRACO=1`）。加载链：`GLTFLoader` + `DRACOLoader`（`setDecoderPath(`${import.meta.env.BASE_URL}draco/`)`）；也支持未压缩 GLB。加载完成后 `prepareGlbScene` 接管材质，`bindInteractiveNodes` 绑定六个交互节点。
- **节点绑定规则**：先按精确名字 `Interactive_Lamp` / `Interactive_Notebook` / `Interactive_Plant` / `Interactive_Drawer` / `Interactive_Window` / `Interactive_Bookshelf` 查找；未命中再大小写不敏感、去除非字母数字后做包含匹配（模糊回退）。`Ceiling_Group` 等外壳节点走精确名 + 墙体名字规则。`?debug=1` 时右上角浮层列出模型来源、节点数/网格数、六个交互键的绑定方式（精确 / 模糊回退 / 未找到）以及全部节点名与类型。
- **回退条件与告知**：`useDormModel` 在 GLB 加载或解析失败（如 404、解码失败、网络错误、**超过 10 秒未完成**——`meshBinder.ts` 的 `MODEL_FETCH_TIMEOUT_MS = 10_000` + AbortController）时 `console.warn` 并切换到 `createWhiteRoom()` 程序化白模；`prepareGlbScene` 失败只降级为“使用原始材质继续渲染 GLB”，不会换白模。回退后画面上有 `.stage-fallback-note`（`role="status"`）说明原因，并提供“重新加载实景”按钮；`?debug=1` 浮层可见 `data-source="fallback"`。**不自动重试**，需要点按钮/刷新才会重试。`stageError` 只在 WebGL/RoomStage 初始化失败时显示错误层与“再试一次”；运行中 `webglcontextlost` 会显示“画面停了一下，房间还在。”与“重新点亮”并在 `webglcontextrestored` 时恢复（10 秒超时回退已由领队最终新包 `qa-lead-fixes-final2.out` 第 22–24 步实测，早前中间构建 `.tmp/lead-fixes.out` 给出约 10,574 ms 逼近实测；`webglcontextlost/restored` 的浏览器真触发恢复仍为源码核对，未实测）。
- **白模**：`WhiteRoom.ts` 用 three.js 几何体与本地 MeshStandardMaterial 手工重建同样的东—南/西—北桌床俯瞰布局（墙、窗、床铺、书桌、台灯、可抽抽屉、笔记本、绿植、书架、可隐藏天花板），并实现 `applyWhiteRoomAtmosphere`；交互、四机位、剖切、标签、雨丝、摆件都继续工作。
- **Draco 解码器**：本地 `public/draco/`（`draco_decoder.js` / `draco_decoder.wasm` / `draco_wasm_wrapper.js` / `draco_encoder.js`），由 Vite 原样复制到 `dist/draco/`；构建或部署时若漏掉 `draco/`，GLB 会加载失败并显示白模，`?debug=1` 与浏览器 `Network` 面板可见解码器 404。

### 重新导出 GLB（可选，仅更新模型时）

原始模型文件不在本仓库内。原 BLEND 在 `D:\项目\建模\dormitory_3d\deliverables\dormitory.blend`；安装 Blender（命令 `blender` 在 PATH 中）后：

```powershell
# 在仓库根目录执行；脚本不会保存/修改源 .blend，只把导出的 GLB 写到仓库
blender -b "D:/项目/建模/dormitory_3d/deliverables/dormitory.blend" -P scripts/blender/export_dorm_glb.py

# 可选环境变量：指定输出路径 / 报告路径 / 关闭 Draco（导出未压缩 GLB）
$env:ROOM_GLB_OUT   = "D:/项目/room/public/models/dorm.glb"
$env:ROOM_GLB_REPORT= "D:/项目/room/.tmp/export_report.json"
$env:ROOM_GLB_DRACO = "0"   # 默认 "1"；关闭后仍可被页面加载
```

脚本行为：把 Blender 程序化节点材质压平成有代表性的平面 PBR 颜色（glTF 无法携带 Blender 的噪波/渐变节点图）；把六个交互道具归组到网页绑定的节点名；仅导出网格 + 空物体（无相机/灯光）、Y-up、默认 Draco level 6；保留 `export_extras`。导出后用 `?debug=1` 检查六个交互键是否精确命中。详细步骤与校验见 `docs/room-handoff.md`。

---

## 9. 文档索引与已知限制（摘要）

- [`docs/room-decisions.md`](docs/room-decisions.md)：全部关键技术决策、理由、备选代价与已知技术债。
- [`docs/room-progress.md`](docs/room-progress.md)：Phase 0–3 实际完成内容、真实验证命令与结果、验收发现与修复状态、提交记录、待办。
- [`docs/room-handoff.md`](docs/room-handoff.md)：接手人上手：上线前检查清单、本地启动与测试、数据重置/迁移、更新模型、常见故障、验收清单与后续路线。

已知限制（交付提交同步：2026-12-20 12:05；对应验收构建与源码/样式冻结 11:43:32；交付提交 `15c929e` 已落盘，文档状态收尾如有后续 docs-only commit 以 `git log -1` 为准）：

1. **验收结论按套件分层，不写“全部通过”**：最终生产构建 **11:43:47** 已完成（`dist/` 10 文件 5,407,081 B，指纹 `index-BHYnNPtM.js` / `DormPage-DznC_Z6O.js`）。**在最终构建上**：final-qa 独立重验——干净源主回归 **82 PASS / 0 FAIL / 0 WARN / 0 SKIP**（11:47:38，exit 0，101.8 s）、无障碍 **24 PASS / 0 FAIL**（`.tmp/reports/final-qa-a11y-run.md` + `.log`，11:48:24，exit 0，29.4 s）、深色压力 **10/10 入夜**（`.tmp/reports/final-qa-darkstress.log`，11:49:02：A 新标签 5/5 + B 重载 5/5）。final-qa 已补 A2 独立运行探针（`.tmp/reports/final-qa-emissive.log` 与 `final-qa-emissive-raw.log`，11:51:53）：在最终包 GLB 视角拦截 WebGL2 `uniform3f` 自发光上传，正常态观测到逐帧中间向量（最终独立报告 §2.1：84 个真中间值、过半约 0.35 s、90% ≈ 0.99 s、95% ≈ 1.26 s），reduced-motion 对照直接上传终态值，探针 `errors/consoleErr/consoleWarn/failed` 均为空。final-qa 最终独立报告 `.tmp/reports/final-qa.md` 已于 **11:57:01** 重写（35,133 B，v2 最终版，结论「可发布 Release GO，无阻塞项」；旧版归档 `final-qa-1131.md`），其 §7 所记“文档同步”待办已由交付提交 `15c929e` 中的四份文档同步处理（本行为后续仅 docs 的状态收尾，以 `git log` 为准）。领队新包回归：`lead-fixes` **24/24**（`.tmp/qa-lead-fixes-final2.out`，11:44:42）、主题持久化 **7/7**（`.tmp/qa-lead-theme-persist-final2.out`，11:45:30）、干净源 **2/2**（`.tmp/qa-lead-clean-origin-final2.out`，11:45:43）、无障碍/减动效 **22/22**（`.tmp/qa-lead-a11y-prod-final2.out` / `.tmp/qa-lead-a11y.json`，11:46:48）。上一候选 11:31:07 包的同套件通过记录归档在 `.tmp/reports/final-qa-1131-*` 等旧文件，**只作历史**。**较早专项终稿**：`state-qa` 203 断言 / 202 过（P0=0、P1=0，唯一失败 P2 B16）复验对象是 10:54:51 构建，未在最终 dist 上重跑；`style-eng` 13 视口首屏 + 132 组面板与 `stage-eng` 72 组 / 65 过对应其后冻结的 CSS / `RoomStage.ts` 语义（最终 `RoomStage.ts` 11:43:32 另含 A2 自发光缓动）。final-qa 报告 §8 明确不覆盖：真实音频听感与有声播放、审美与 3D 画面质量、多断点/移动触控/软键盘/Safari/Firefox、全量无障碍（对比度/读屏/完整 Tab 顺序由专项或人工补）、完整业务面（图片、损坏备份、IDB 不可用等由专项/人工补）、重新构建。未做真实触屏手机、真实读屏、iOS Safari、Windows 高对比模式测试；headless 下 `prefers-reduced-motion` 用 CDP 仿真。文档工程师只复跑 `pnpm typecheck`（10:56:32 exit 0）并只读核对最终 `dist/` 字节数与 SHA-256、源码与报告，未亲自执行最终构建或 QA 套件。
2. **帮助文案与实现仍有两处差异**：帮助面板/页面提示写“滚轮或双指缩放”，但最终 `RoomStage.ts`（11:43:32，70,465 B；末尾修改只在材质自发光混合，不涉及指针）仍只有一个 `activePointerId`，只处理单指拖拽与 `wheel`，**没有双指捏合缩放**；帮助写“按 Esc 回到全景并关上打开的面板”，实现是“先关面板 → 再关弹层 → 回到 overview”（逐级），属于文案简化，尚未统一。
3. **偏好与降级**：`prefers-reduced-motion` 同时作用于 CSS（全局 0.001 ms / `room.css` 0.01 ms）与 3D 舞台（`RoomStage` 监听 `(prefers-reduced-motion: reduce)`，停止常驻 rAF、不做相机/抽屉/灯光缓动，按需绘制静态帧）。领队最终新包实测（`.tmp/qa-lead-a11y-prod-final2.out` / `.tmp/qa-lead-a11y.json`，11:46:48，22/22）：reduce 下闲置 2.2 s 的 rAF 计数 `c0=1→c1=1`、增量 0；交互后 `1→3`（新增 2 帧）、再闲置 `3→3` 增量 0；切回普通模式后 `3→49`（新增 46 帧），恢复持续渲染；`errors=[]`、`console=[]`。WebGL 仍是硬要求（失败显示错误层，无 2D 替代）。**主题持久化已修（D1-03）**：源码 `atmosphereChosen` 区分“系统推断”与“用户手动选择”，仅手动选择写入 `meta.atmosphere`；最终构建实测：final-qa 新包主回归 D1-03 深色重载 `atmosphere=night`、`lamp=true`、`meta=null`，深色压力 10/10，领队主题回归 7/7（`qa-lead-theme-persist-final2.out`）与干净源 2/2（`qa-lead-clean-origin-final2.out`，`localhost:4173` 浅色首访晴日且 `lsKeys=[]`，深色重载深夜）。**主题联动仍未闭环（F-04）**：`HomePage.tsx` 本轮未改、不写 `data-theme`；`systemDefaultAtmosphere()` 优先读取宿主注入的 `document.documentElement.dataset.theme`（若存在），否则跟随系统深浅色，再退化到用户手动氛围；独立首页不设置该属性，因此不宣称与首页/主站跨页联动。
4. **音频不是一开始就有声**：必须用户点击 HUD 声景总开关才创建/恢复 `AudioContext`；首手势后在别处点按不会自动开启总开关。刷新后声景默认静音，四轨混音值保留。源码已核实：`playDrawer` 仅 `RoomStage.ts` 一处调用；`playChime` 三处调用互在同 if/else-if 分支（同 tick 至多一支）；`playUnlock` 目前没有调用点；`ATMOSPHERE_MIX` 已存在。**最终构建上的完整听感、系统挂起恢复与卸载清理没有单独终稿数据**（领队 a11y 回归中记录到声景/主人门提示 toast）；首轮音频专项的 QA-AUD-01/02/03/05/06 作为未关闭/待回归项列在 `docs/room-progress.md`。
5. **3D 可达性有限**：canvas 有描述，交互物件另有 6 个可聚焦的 HTML 标签按钮；但 3D 相机旋转/缩放/直接拾取没有键盘等价操作，屏幕阅读器不能“浏览 3D 场景”；`inert` 未设，读屏仍可能读到面板后的背景控件（Tab 已在对话框内循环）。领队 22/22 覆盖的是 toast 的单一 polite live region、帮助/主人入口 dialog 的 `aria-modal`、初始焦点、Tab 循环、Esc 关闭与焦点归还，reduced-motion 与无未捕获错误。
6. **本地存储边界**：IndexedDB 不可用时退化为内存模式（有提示、不持久化）；`localStorage` 只镜像 `meta` 小字段，且只在 IndexedDB 不可用/读取失败时回退读取，**正常加载不读镜像**；写失败会显示 `.storage-banner`，但在内存中仍可继续操作。`state-qa` 终稿已验证手记 **500 篇**上限与胶囊 **200 枚**上限（超限拒绝并保留表单输入、删除后可恢复、刷新后仍一致）；备份回归 69/69、成长与书架 33/33。无账号/云同步/跨设备迁移，清站点数据即丢失（可导入备份恢复内容，口令无法恢复）。
7. **口令安全边界**：随机盐 + SHA-256 用于本地隐私门禁，能避免明文落盘，但不能抵御能读取本机 IndexedDB 或修改前端代码的人；主人解锁仅存于内存、刷新回访客；无速率限制/无退避；**没有修改口令入口**——`state-qa` 终稿把这列为唯一失败断言 **B16（P2，非阻断，领队决定本轮不新增）**，6 个主人菜单按钮为“锁上/手记/胶囊/书架/导出/导入”。**A8 已部分修复（11:43:32，`roomState.ts`）**：`importBackup` 开头现在先检查 `get().ownerUnlocked`，未解锁直接返回 `{ok:false, error:'请先解锁主人模式，再导入备份。'}`，连解析/校验/写库都不进入；UI 入口与 store 层双保险。**仍保留的设计取舍/已知边界**：解锁后校验通过，若 `importRoomBackup` 的 `replaceAll`（单事务）失败或抛错，store 仍把已解析并规范化的数据载入内存、返回 `ok:true`，同时设 `storageWarning`“当前环境无法写入 IndexedDB，导入的内容只保留在内存里。”——在离线/受限/内存回退或存储失败时优先保可用；`replaceAll` 不会部分写库，原磁盘数据不被破坏，界面显示存储警告并按提示导出。该极端路径未被自动化全部覆盖，不宣称“回滚/失败返回语义已修”。
8. **时间与数据细节**：`focusSeconds` 每约 1 秒节流持久化，并在 `visibilitychange`/`pagehide`/卸载时补写 `flushRoomMeta()`；但纯前端无法在关页/强杀/休眠时保证 100% 不丢最近一段计时，也**不会在关页期间继续计时**（本轮 `elapsedSec/running` 仍重置）。胶囊到期按本机系统时间判断（改系统时间可提前揭晓）；删除胶囊/里程碑永久，里程碑槽位可复用但已有记录不会重排；超过 6 条的记录留在“成长清单”。`deleteMilestone` 后槽位不回填；`sealed → revealed` 的 `openedAt` 在终稿已持久化（state-qa 复验 T18/T19/T26 与 R01–R09 通过）。
9. **3D 表现与样式现状（最终冻结源码 + 报告核实）**：① **A2 已修（11:43:32，`RoomStage.ts` 70,465 B）**：`applyMaterials(atmosphere, lampOn, blend = 1)` 把 `blend` 传给 `applyGlbAtmosphere` / `applyWhiteRoomAtmosphere`；store 订阅不再对 GLB/白模材质自发光即时 snap（仅 reduced-motion 单帧模式仍即时）；`updateAtmosphere(dt)` 每帧用与灯光、光晕、曝光、背景相同的 `k = 1 - exp(-2.6 * dt)` 调 `applyMaterials(s.atmosphere, s.lampOn, k)`；初始载入、白模回退、切模型仍立即对齐。因此自发光不再瞬跳，指数时间常数约 0.385 s（final-qa 报告 §2.1：过半约 0.35 s、90% ≈ 0.99 s、95% ≈ 1.26 s），受 reduced-motion 即时生效路径保护。最终新包由领队回归（`qa-lead-fixes-final2.out` 24/24 无 console/http error、`qa-lead-a11y-prod-final2.out` 22/22）与 final-qa 重验覆盖；**final-qa 的 A2 探针（`.tmp/reports/final-qa-emissive.log`/`-raw.log`，11:51:53）在 GLB 正常态拦截到 1,070 次 emissive `uniform3f` 上传（含逐帧中间向量），reduce 对照直接上传终态目标值（如 3.4/2.4/1.8），探针 errors/consoleErr/consoleWarn/failed 均为空**；白模路径由源码共用 `blend` 分支核对，未单独做 uniform 探针。② 帮助/页面提示仍写“滚轮或双指缩放”，但 `RoomStage` 只有一个 `activePointerId`，**没有双指捏合缩放**；帮助 Esc 文案仍写“回到全景并关上打开的面板”，实际是“面板 → 弹层 → overview”逐级——文案不一致仍开放。③ 标签避让与夜间便签停靠已实作。`stage-eng` 最终矩阵（11:20，`cam-final3-summary.txt`）：72 组 65 过、7 项为 **320 宽夜间便签主动隐藏**（320×360 夜间 4 机位全部、320×568 夜间 overview/desk/top；`shown:[]` 或 `note:"absent"` 属设计取舍，非重叠/裁切/UI 命中），360×640、844×390、667×375 夜间已显示并位于框内；1440×900、1024×768 的 day/night 与 320×360 白天全过；雨天 1440×900 四机位 4/4（`cam-rain-summary.txt`）；`style-eng` 11:15 的 final2 日志曾记录 360×640 等 4 小视口夜间便签不显示，冻结后以 stage-eng 最终矩阵的 3 个 320 视口 7 组为准，两套探针口径差异如实保留。桌面鼠标下锚点约 27px 高（`coarse: pointer` 触屏媒体查询补到 36px），`night-note`、`capsule-entry`、白模提示等仍有小于 44px 的触控目标。④ 标签按钮点击后 `blur()` 把焦点落回 BODY（键盘可达但焦点不保持）；`inert` 未设；无 skip link；未做真机读屏。⑤ `HomePage.tsx` 本轮未改，首页 H1 移动端孤字（V-09）与首页主题/灯光联动（F-04 相关）为**未修/未闭环**。⑥ `room.css` 在 11:13:32 冻结（101,097 B）；`RoomStage.ts` 于 11:43:32 最后落盘（70,465 B），`roomState.ts` 于 11:43:32 最后落盘（720 行 / 24,656 B）；最终 `dist` 由这些版本构建。
10. **工程细节**：`pnpm` 12 对 `package.json` 的 `pnpm` 字段与 esbuild 构建脚本给出警告（见 §2），不影响 `tsc`；`dist/draco/draco_encoder.js`（954 KB）随 `public/` 复制进产物但运行时不需要；`@react-three/fiber` / `drei` 仍在依赖里但源码未使用；没有 lint 脚本；`vite.config.ts` 无 `base`、无自定义 `manualChunks`，子路径部署需改 `base` 后重建；未知前端路由（如 `/nope`）由 `*` 路由回到首页，静态服务器仍需配置对 `/room` 的 SPA fallback。`dist/`、`.tmp/` 不进版本库（`.gitignore`）。**交付提交 `15c929e` 已在验收源码/产物冻结后于 12:03:24 落盘**：`git show --stat` 显示 20 文件（15 个源码/样式文件修改 + 新增 `README.md`、三份 `docs/` 文档、`ROOM_3D_SPEC.md` 共 5 个新文件），3190 insertions / 155 deletions；`git status --short` 干净。`.tmp/reports/final-qa.md` 顶部的 `__GIT_COMMIT_NOTE__` 属过程报告的备注占位，由 final-qa 在验收过程目录自行回填，不随仓交付；交付仓库状态以 `git log -1` 为准（后续 docs-only 状态收尾提交如有，同样以 `git log` 为准）。
