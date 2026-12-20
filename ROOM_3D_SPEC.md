# Autonomous Engineering Spec: `/room` 3D 情绪陪伴与成长空间

## 0. 无人值守执行协议（STRICT AUTONOMOUS RULES）
你正在无人值守模式下连续执行本任务。必须严格遵守以下铁律：
1. **禁止中途停下提问**：遇到细节歧义时，基于现有仓库技术栈做出最合理的工程决策，并将决策记录在 `docs/room-decisions.md`，继续推进。
2. **禁止破坏主站现有功能**：除注册懒加载路由 `/room`（及可选导航入口）外，不得修改主站其他页面的业务逻辑与样式。
3. **分阶段原子提交**：每完成一个阶段（Phase 0 ~ Phase 3）并通过全部验收门禁（Verification Gates）后，必须更新 `docs/room-progress.md` 并执行一次清晰的 `git commit`。
4. **自愈循环**：若 `typecheck`、`lint` 或 `build` 失败，必须自行读取报错、定位修复并重新验证，直到全部通过为止，不得跳过检查。
5. **零外部失效依赖**：禁止硬编码外部音频 URL、外部图床或需要付费 API Key 的服务。所有环境白噪音必须通过浏览器原生 **Web Audio API 程序化合成**，确保离线 100% 可用。

---

## 1. Phase 0：仓库探测与架构对齐（必须首先执行）
在写任何业务代码前，先只读检查当前仓库：
- 识别包管理器（pnpm / npm / yarn）、前端框架（React+Vite / Next.js / Vue 等）、路由方案、样式方案（Tailwind / CSS Modules / 原生 CSS）以及现有的深浅色主题机制。
- 将探测结果与技术选型写入 `docs/room-progress.md`。
- 安装最小必要依赖：
  - React 生态首选：`three`, `@types/three`, `@react-three/fiber`, `@react-three/drei`（注意严格匹配当前 React 主版本号，避免 peerDependencies 冲突）。
  - 动画优先使用原生 `useFrame` + 阻尼插值（`THREE.MathUtils.damp`）或轻量库，避免引入冗余重型依赖。
- 在主站路由中注册懒加载子页面 `/room`（`React.lazy` + `Suspense`），确保访问主站其他页面时不加载 Three.js 任何代码。

**Phase 0 验收门禁**：空壳 `/room` 路由可访问，主站原有构建（`build`）和类型检查（`typecheck`）0 报错。

---

## 2. 资产契约与零阻塞回退机制（Asset Contract）
- 期望模型路径：`public/models/dorm.glb`（支持 Draco 解码，解码器配置本地化或稳定 CDN，同时支持未压缩 `.glb`）。
- **节点自动绑定器（`src/features/room/scene/meshBinder.ts`）**：
  - 加载 `.glb` 后遍历 `scene.traverse`，按精确名称匹配上述约定节点（`Ceiling_Group`, `Wall_*`, `Interactive_Lamp`, `Interactive_Drawer`, `Interactive_Notebook`, `Interactive_Window`, `Interactive_Plant`, `Interactive_Bookshelf`）；同时支持大小写不敏感的模糊回退匹配。
  - 支持 URL 参数 `?debug=1`：开启后在右上角显示轻量浮层，列出当前 `.glb` 所有节点名及成功绑定状态，方便作者后续核对。
- **白模回退（Fallback Scene）**：
  - 若 `public/models/dorm.glb` 尚未存在或加载失败，**不得白屏报错**。自动渲染一个程序化构建的六人间原木风宿舍白模（包含完全一致的布局、台灯、抽屉、笔记本、窗户、盆栽和可隐藏天花板），确保所有交互、动画和 UI 在无 `.glb` 状态下也能完整运行和验收。

---

## 3. Phase 1（V0.1）：微缩舞台、日夜光影与程序化声音引擎
**视觉基调**：
- 日间模式：背景暖米色 `#F5F0E6`，原木柔光，自然窗光柔和漫射。
- 深夜熄灯模式：背景深蓝灰 `#0E1117`，顶灯熄灭，窗外转暗，仅书桌台灯亮起暖黄光晕（`#FFCC88` PointLight + 灯罩自发光）。
- **主题联动**：自动读取主站当前浅色/深色主题作为初始状态，同时页面内提供独立的「晴日 / 阴雨 / 深夜熄灯」三态切换器。

**相机与空间体验**：
- 默认视角为 45° 轴测“娃娃屋”视角，限制 `OrbitControls` 的最小/最大缩放距离与极角（`minPolarAngle`, `maxPolarAngle`），严禁穿入地板或墙体外部。
- 室内漫游视角时自动淡入 `Ceiling_Group`，轴测高视角时自动隐藏 `Ceiling_Group`；靠近镜头的遮挡外墙按相机方位自动隐藏。

**程序化 Web Audio 氛围混音器（`src/features/room/audio/ambientEngine.ts`）**：
- 使用 Web Audio API 实时合成 4 轨独立可调音量的环境音：
  1. `rain`：粉红噪声 + 带通滤波模拟窗外细雨；
  2. `wind`：低通缓慢 LFO 调制模拟微风；
  3. `night`：极低频柔和夜色底噪；
  4. `foley`：极轻的开关灯咔哒声、抽屉木质滑动声、翻页声。
- 严格遵循浏览器自动播放策略：首次用户点击页面或开启音频按钮时初始化/resume `AudioContext`。

**极简专注陪伴条（HUD）**：
- 底部居中悬浮毛玻璃极简控制条（不遮挡主体房间）：场景氛围切换、声音混音弹出面板、极简番茄/正计时专注钟（启动专注时可选择自动切入深夜台灯模式）。

**Phase 1 验收门禁**：
- `typecheck` & `build` 通过；
- `/room` 页面在桌面端与移动端视口均无横向滚动条、无布局重叠；
- 控制台无 Uncaught Error；切换主题、拖拽视角、开关音频均正常工作。

---

## 4. Phase 2（V0.2）：平滑运镜、物体微动画与双模式隔离
**多机位平滑运镜（Camera Director）**：
- 预设 4 个机位并支持快捷切换：`全景轴测 (Overview)`、`书桌特写 (Desk)`、`走廊漫游 (Corridor)`、`俯视平面 (TopPlan)`。
- 使用平滑阻尼插值过渡相机位置与 `OrbitControls.target`，用户手动拖拽时立即交还控制权，不产生镜头抢夺卡顿。
- 按 `Esc` 或点击返回按钮平滑退回 `Overview`。

**核心物体交互与呼吸感动画**：
- 鼠标悬停在 `Interactive_*` 物体上时：指针变为 `pointer`，触发柔和的高亮/微缩放反馈与轻量空间提示标签。
- `Interactive_Lamp`：点击切换开关状态，灯光亮度与自发光做 0.4s 缓动过渡（模拟钨丝暖光渐亮）。
- `Interactive_Drawer`：点击沿局部轴平滑抽出/推回；抽出后底部浮现“打开时间胶囊抽屉”入口。
- `Interactive_Notebook`：点击镜头推近至书桌俯拍视角，打开 2D 纸质感笔记面板。
- `Interactive_Window`：点击在「晴朗 / 细雨 / 深夜」间循环切换，雨天在窗外叠加轻量 3D 雨丝粒子。
- `Interactive_Plant`：持续运行极轻微的正弦微风摇曳动画。

**访客模式 vs 主人模式（隐私隔离）**：
- 默认进入 **访客模式（Visitor）**：可自由旋转、切换光影、听白噪音、拉抽屉看动画、查看标记为 `public` 的公开成长记录与书单，**不可编辑且看不到私密内容**。
- **主人模式（Owner）**：设计隐藏解锁入口（连续点击台灯 5 次，或按下 `Ctrl+Shift+K` / `Cmd+Shift+K` 弹出极简口令框）。首次进入由用户设置本地口令（使用 Web Crypto API SHA-256 哈希存入本地，不存明文），验证通过后解锁全部写入、私密日记与时间锁管理功能。

**Phase 2 验收门禁**：
- 所有 4 个机位切换丝滑无卡死；
- 所有交互物体点击与动画状态机闭环（开/关、抽/合可反复触发）；
- 访客/主人权限隔离在代码中严格生效；`typecheck` & `build` 通过。

---

## 5. Phase 3（V0.3）：本地持久化、时间胶囊与成长系统
**数据层（`src/features/room/storage/roomStore.ts`）**：
- 使用 `IndexedDB`（或轻量封装）持久化所有数据，支持一键 **导出 JSON 备份 / 导入恢复**（防止清理浏览器缓存丢失数据）。
- 数据模型包含 3 张逻辑表：
  1. `notes`（桌面笔记本随笔）：`id, title, content, mood, visibility('private'|'public'), createdAt, updatedAt`。
  2. `capsules`（抽屉时间胶囊）：`id, title, content, imageDataUrl?, unlockAt, createdAt`。未到 `unlockAt` 时卡片呈磨砂封印状态并显示倒计时，严禁提前渲染正文；到期后点击触发解锁动画。
  3. `milestones`（成长里程碑 & 房间解锁物）：`id, title, category('book'|'project'|'life'|'focus'), unlockedAt, slotId, meshType, color`。

**空间成长反馈**：
- 在书架和桌面预留至少 6 个 `slotId` 锚点。
- 主人模式下每新增一条 `milestone`，或累计专注时长跨过阈值（如 25m / 2h / 10h），房间内对应槽位会动态“生长”或摆上一个精致的 3D 小摆件（如彩色精装书、纪念相框、小灯饰），同时 `Interactive_Plant` 根据累计专注小时数呈现 3 阶段高度成长。
- 深夜彩蛋：当现实本地时间在 `00:30 - 05:00` 之间打开 `/room` 时，桌面笔记本旁自动出现一张微光便签，显示一句克制温暖的晚安提示。

**Phase 3 验收门禁**：
- 刷新页面后，笔记、时间锁胶囊、成长摆件、累计专注时长、光影偏好 100% 持久化保留；
- 导入/导出 JSON 闭环可用；
- 最终运行完整 `typecheck`、`lint`（若仓库存在）、`build` 全部通过；
- 生成 `docs/room-handoff.md`，说明文件结构、如何替换 `public/models/dorm.glb`、如何用 `?debug=1` 校验节点以及如何切换主人模式。