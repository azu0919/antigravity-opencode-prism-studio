<div align="center">

<img src="./assets/logo.svg" width="84" height="84" alt="Antigravity OpenCode Prism Studio Logo" />

# Antigravity OpenCode Prism Studio

**一体化 Antigravity 光学渲染 UI + OpenCode Studio 双机器人工作台 + WallpaperMachine 动效壁纸 + 主控编排单插件套件**

<p>
  <a href="./README.md"><strong>简体中文</strong></a> ·
  <a href="./README.en.md">English</a> ·
  <a href="./docs/AI_INSTALL.md">AI 一键安装指南</a> ·
  <a href="./NOTICE">GPL-3.0 衍生声明 (NOTICE)</a>
</p>

<p>
  <img src="https://img.shields.io/badge/Version-1.0.9-0f172a?style=flat-square" alt="Version 1.0.9" />
  <img src="https://img.shields.io/badge/License-GPL--3.0--only-2563eb?style=flat-square" alt="License GPL-3.0-only" />
  <img src="https://img.shields.io/badge/Platform-macOS%20%7C%20Windows%2010%2F11%20%7C%20Linux-4f46e5?style=flat-square" alt="Platform: macOS, Windows 10/11, Linux" />
  <img src="https://img.shields.io/badge/Node-%3E%3D20%20(22%20rec.)-16a34a?style=flat-square" alt="Node >= 20" />
  <img src="https://img.shields.io/badge/Runtime_Deps-0-0d9488?style=flat-square" alt="Zero Runtime Dependencies" />
</p>

<img src="./docs/assets/hero-studio.png" alt="Obsidian Prism v1.0.9 showcase" width="960" />

</div>

---

## 一、一体化单插件总览

**Antigravity OpenCode Prism Studio** 是基于上游 **Obsidian Prism (`v1.0.9`)** 深度整合的 **单一一体化 Antigravity 插件**（安装路径：`~/.gemini/config/plugins/antigravity-opencode-prism-studio`）。

> **无需再单独安装 `obsidian-prism` 或 `opencode-master`** —— 一条命令即可同时获得光学玻璃 UI 套件、内置 OpenCode Studio 实时观测与交互控制面、跨平台动态壁纸渲染，以及 OpenCode 主控规则 / 技能 / 并行调度脚本。
>
> **完整支持 Windows 10/11（以及 macOS / Linux）**：Windows 开箱支持 **PowerShell 安全主控调度**（`--session` 参数，零 bash 语法依赖）、Node.js 22+ 内置 **`node:sqlite`**（免装 `sqlite3.exe`），以及 Obsidian Prism 壁纸面板内的 **Steam Wallpaper Engine 原生支持**（含 Windows Scene Engine 场景扩展包）；`WallpaperMachine` 仅限 macOS 专属，Windows 自动跳过。

### 核心能力一览

| 模块 | 能力说明 |
| :--- | :--- |
| **Ch27 OpenCode Studio** | 原生内嵌双机器人协作界面，实时展示 OpenCode 子代理思考流与代码流（支持中文翻译），支持运行中随时 **Steer（纠偏指令）** 与 **Stop（紧急中止）**。 |
| **跨平台动态壁纸引擎** | **Windows** 原生支持 Steam Wallpaper Engine（含 Windows Scene Engine 场景扩展包）与本地视频/图片；**macOS** 专属支持 WallpaperMachine Scheme 2（沙盒化 WebGL CORS + Retina 2x DPR 补丁 + 场景封面回退）；全平台支持局部浏览器开孔裁切。 |
| **OpenCode 主控编排套件** | 跨平台（macOS/Linux zsh/bash 与 Windows PowerShell 原生兼容）内置 `rules/AGENTS.md`、`skills/delegate/SKILL.md`、`opencode-config/AGENTS.md` 与并行调度脚本 `scripts/opencode-state.mjs` / `scripts/opencode-parallel.mjs`，自动挂载 `agy-fast` MCP 与 `@tarquinen/opencode-dcp@latest`。 |
| **Obsidian Prism 光学渲染内核** | 完整继承零外部运行期依赖的光学玻璃主题、动画调度、模块按需启停与多语种控制面板。 |

---

## 二、全模块界面与功能展示

### 1. 双标签控制台 & 4 态双机器人动画（Ch27 OpenCode Studio）

<div align="center">
  <img src="./docs/assets/control-popover.png" alt="双标签控制台与 4 态双机器人动画" width="960" />
</div>

- **按会话独立隔离**：每个对话拥有独立的 OpenCode 开关（`ON/OFF`）、模型与推理强度选择、双机器人动画与任务列表。
- **4 态生动协同**：`Idle` 休眠待命 → `AGY` 反重力规划审查 → `Handoff` 能量束派发 OpenCode 写码 → `Collab` 双机并行协同。

### 2. OpenCode 实时思考/写码实况卡 · 自动中文翻译 · 中途一键纠偏

<div align="center">
  <img src="./docs/assets/live-stream-card.png" alt="OpenCode 实时思考与写码实况卡、中文翻译与中途纠偏" width="960" />
</div>

- **实时透视思考与写码过程**：点击 OpenCode 机器人即可秒开/收起实况浮卡，优先翻译最新 3 条英文思考（复用 Prism 内置翻译通道并缓存，不阻塞实时刷新），自动脱敏 API Key / Token。
- **中途一键纠偏与安全停止**：发现工人偏离预期无需干等，直接在实况卡底栏发送纠偏指令，自动安全终止旧进程并在原 OpenCode 会话原地续跑。

### 3. macOS 动态壁纸引擎（WallpaperMachine）与侧边浏览器局部裁剪

> [!IMPORTANT]
> **仅 macOS 专属前提**：**WallpaperMachine 桌面自动跟随** 与 **HTML5 / WebGL / Spine / Live2D 网页动态壁纸沙箱渲染** 仅支持 **macOS（Apple Silicon + macOS 15+）**，使用前需先安装开源应用 [**WallpaperMachine**](https://github.com/MMFoundation/WallpaperMachine/releases)（支持 `brew install --cask wallpapermachine` 一键安装，或在交给 AI 按 [`docs/AI_INSTALL.md`](./docs/AI_INSTALL.md) 安装时由 AI 询问同意后自动帮你装好），并导入 Steam Workshop / 本地壁纸至 `~/Library/Application Support/WallpaperMachine/Library`。
> **Windows 10/11 用户无需安装 WallpaperMachine**：可直接在 Obsidian Prism 壁纸面板中使用原生 **Steam Wallpaper Engine**（含 Windows Scene Engine 场景引擎扩展包）及本地图片 / 视频壁纸。

<div align="center">
  <img src="./docs/assets/wallpaper-showcase.png" alt="macOS WallpaperMachine 沙箱动态壁纸与侧边浏览器局部裁剪" width="960" />
</div>

| 壁纸类型 | 支持平台 | 效果与优化说明 |
| :--- | :--- | :--- |
| **WebGL / Spine / Live2D 网页壁纸** | **仅 macOS**（需 WallpaperMachine） | `127.0.0.1` 路径隔离 + `sandbox="allow-scripts"` 无外网沙箱；自动注入 `crossOrigin="anonymous"` 解决贴图跨域报错；**Retina 2x 自动 DPR 清晰度增强**（不再模糊，且不对已有 2x 的 Spine Player 4.1 双重缩放）。 |
| **MP4 / WebM 视频壁纸** | macOS / Windows | 原生硬件解码、自动静音、失焦 rAF 软暂停保末帧、最小化 ≥30s 释放显存。 |
| **Scene 场景壁纸** | Windows 原生 / **macOS 自动封面回退** | macOS 无 Windows 专有 Scene DLC 时自动回退展示高清 `preview.jpg/.gif` 动态封面，不再报「设置失败」。 |
| **桌面自动跟随 & 侧边浏览器局部裁剪** | **仅 macOS**（跟随） / 全平台（局部裁剪） | 开启「跟随 WallpaperMachine」可实时同步桌面壁纸；在 Prism 图库手动选图时自动关闭跟随不被覆盖；打开右侧内置浏览器预览面板时通过 `clip-path` 仅裁除右侧浏览器区域，左侧边栏和聊天区继续流畅播放壁纸。 |

### 4. 合体自带 Obsidian Prism 原生光学视觉套件

<div align="center">
  <img src="./docs/assets/prism-optics-suite.png" alt="Obsidian Prism 原生光学主题、像素桌宠、思维链翻译与 512K 遥测瓶" width="960" />
</div>

- 无需另装前置插件，直接内置 **黑曜 / 瓷白双光学主题**、**输入框像素桌宠微生态**（自动避让左侧双机器人保留区）、**宿主中文汉化 + 思维链流式翻译**，以及 **512K 上下文遥测瓶 + 推理强度滑块**。

### 5. 全合体单插件架构 & 沙箱安全边界

<div align="center">
  <img src="./docs/assets/architecture-wallpaper.png" alt="全合体单插件架构与 macOS 沙箱安全边界" width="960" />
</div>

---

## 三、快速安装与环境自检

### 方式 A：交给 AI 助手一键安装（推荐给团队成员）

直接把仓库地址和 [`AI_INSTALL.md`](./docs/AI_INSTALL.md) 粘贴给你的 AI 助手（Antigravity / Claude Code / Codex / OpenCode），AI 会按安全规范自动完成克隆、试跑检查、安装与 `doctor` 验收。

### 方式 B：命令行手动安装

要求：**Node.js >= 20**（推荐 Node 22+ LTS，自带 `node:sqlite`，Windows 无需额外安装 `sqlite3.exe`）、`git`，以及已安装的 OpenCode CLI（可选配合 `agy-fast` 与 `ripgrep`）。以下命令同时兼容 macOS/Linux 与 **Windows PowerShell**。

```bash
git clone https://github.com/azu0919/antigravity-opencode-prism-studio.git
cd antigravity-opencode-prism-studio

# 1. 先试跑预览（零写入，查看将同步的文件与冲突提示）
npm run install:dry-run

# 2. 执行一体化安装（同步统一插件、配置 ~/.config/opencode/AGENTS.md 与 opencode.json）
npm run install-studio

# 3. 运行环境诊断自检
npm run doctor
```

常用安装参数：

- `node scripts/install-studio.mjs --dry-run`：只读演练，不写入任何文件。
- `node scripts/install-studio.mjs --skip-opencode`：仅同步统一插件，跳过 `~/.config/opencode/` 配置写入。
- `node scripts/install-studio.mjs --reload-prism`：同步完成后向当前统一插件守护进程安全发送 `SIGTERM` 触发热重载（仅 macOS/Linux；Windows 安装或更新后直接重启 Antigravity 即可）。
- `node scripts/doctor.mjs --json`：输出结构化 JSON 诊断报告。

> 安装脚本采用原子写入（先写临时文件再 `rename`），覆盖 `~/.config/opencode/AGENTS.md` 前会自动备份为 `AGENTS.md.bak`，且**绝不修改** `~/.gemini/config/config.json`。

---

## 四、旧版 `obsidian-prism` / `opencode-master` 用户迁移指南

如果你之前已经安装过独立的 `obsidian-prism` 或 `opencode-master` 插件：

1. **安全不破坏**：`npm run install-studio` **绝不会自动删除**你的旧插件目录，也**绝不会触碰** `~/.gemini/config/config.json`。
2. **冲突检测提示**：安装器与 `npm run doctor` 均会检测 `~/.gemini/config/plugins/obsidian-prism` 与 `~/.gemini/config/plugins/opencode-master` 并输出清晰警告。
3. **完成切换**：安装新一体化插件后，请在 Antigravity 的 **Customizations（自定义插件）** 中停用或移除旧版 `obsidian-prism` 与 `opencode-master`，避免重复守护进程与规则冲突，随后重启或重载 Antigravity 即可。

---

## 五、开源许可与 GPL-3.0 上游归属声明

本项目以整体形式遵循 **GNU General Public License v3.0 (`GPL-3.0-only`)** 开源，完整条款与上游致谢请参阅：

- 许可证全文：[`./LICENSE`](./LICENSE)
- 衍生作品变更声明与完整上游版权：[`./NOTICE`](./NOTICE)
- 第三方开源组件声明：[`./THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)
- 变更日志与路线图：[`./CHANGELOG.md`](./CHANGELOG.md) · [`./docs/ROADMAP.md`](./docs/ROADMAP.md) · [`./docs/host-compat/matrix.md`](./docs/host-compat/matrix.md)

### 上游来源与独立性声明

- **上游项目**：衍生自 [`RMvdesi/obsidian-prism`](https://github.com/RMvdesi/obsidian-prism)（`obsidian-prism@1.0.9`，GPL-3.0-only），保留全部原作者版权声明与上游鸣谢。
- **独立声明**：`Antigravity OpenCode Prism Studio` 为独立维护的社区衍生作品，与 RMvdesi 及 Google LLC 无隶属、官方合作或背书关系。

```bibtex
@software{obsidian_prism_studio,
  title = {Antigravity OpenCode Prism Studio (derived from Obsidian Prism)},
  author = {RMvdesi and Antigravity OpenCode Prism Studio Contributors},
  version = {1.0.9},
  year = {2026},
  license = {GPL-3.0-only},
  url = {https://github.com/azu0919/antigravity-opencode-prism-studio}
}
```
