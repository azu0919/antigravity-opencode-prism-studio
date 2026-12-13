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
  <img src="https://img.shields.io/badge/Node-%3E%3D20%20(22%20rec.)-16a34a?style=flat-square" alt="Node >= 20" />
  <img src="https://img.shields.io/badge/Runtime_Deps-0-0d9488?style=flat-square" alt="Zero Runtime Dependencies" />
</p>

<img src="./docs/assets/hero-studio.png" alt="Obsidian Prism v1.0.9 showcase" width="960" />

</div>

---

## 一、一体化单插件总览

**Antigravity OpenCode Prism Studio** 是基于上游 **Obsidian Prism (`v1.0.9`)** 深度整合的 **单一一体化 Antigravity 插件**（安装路径：`~/.gemini/config/plugins/antigravity-opencode-prism-studio`）。

> **无需再单独安装 `obsidian-prism` 或 `opencode-master`** —— 一条命令即可同时获得光学玻璃 UI 套件、内置 OpenCode Studio 实时观测与交互控制面、WallpaperMachine Scheme 2 动态壁纸渲染，以及 OpenCode 主控规则 / 技能 / 并行调度脚本。

### 核心能力一览

| 模块 | 能力说明 |
| :--- | :--- |
| **Ch27 OpenCode Studio** | 原生内嵌双机器人协作界面，实时展示 OpenCode 子代理思考流与代码流（支持中文翻译），支持运行中随时 **Steer（纠偏指令）** 与 **Stop（紧急中止）**。 |
| **WallpaperMachine Scheme 2** | 沙盒化 WebGL CORS 桥接与 Retina 2x DPR 清晰度补丁、局部浏览器开孔裁切（Partial Browser-Hole Clipping）以及场景预览兜底机制。 |
| **OpenCode 主控编排套件** | 内置 `rules/AGENTS.md`、`skills/delegate/SKILL.md`、`opencode-config/AGENTS.md` 与并行调度脚本 `scripts/opencode-state.mjs` / `scripts/opencode-parallel.mjs`，自动挂载 `agy-fast` MCP 与 `@tarquinen/opencode-dcp@latest`。 |
| **Obsidian Prism 光学渲染内核** | 完整继承零外部运行期依赖的光学玻璃主题、动画调度、模块按需启停与多语种控制面板。 |

---

## 二、界面预览

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/assets/control-popover.png" alt="OpenCode Studio 控制浮层与实时思考流" width="100%" />
      <br />
      <sub><strong>控制浮层 & 实时思考/编码流</strong>：双机器人状态、中文翻译思考流、运行中 Steer/Stop</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/assets/architecture-wallpaper.png" alt="WallpaperMachine Scheme 2 与一体化架构" width="100%" />
      <br />
      <sub><strong>WallpaperMachine Scheme 2 & 架构</strong>：WebGL CORS/Retina 2x 垫片、局部开孔与场景预览兜底</sub>
    </td>
  </tr>
</table>

---

## 三、快速安装与环境自检

### 方式 A：交给 AI 助手一键安装（推荐给团队成员）

直接把仓库地址和 [`AI_INSTALL.md`](./docs/AI_INSTALL.md) 粘贴给你的 AI 助手（Antigravity / Claude Code / Codex / OpenCode），AI 会按安全规范自动完成克隆、试跑检查、安装与 `doctor` 验收。

### 方式 B：命令行手动安装

要求：**Node.js >= 20**（推荐 Node 22+）、`git`，以及已安装的 OpenCode CLI（可选配合 `agy-fast` 与 `ripgrep`）。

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
- `node scripts/install-studio.mjs --reload-prism`：同步完成后向当前统一插件守护进程安全发送 `SIGTERM` 触发热重载。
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
