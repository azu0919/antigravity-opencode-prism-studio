<div align="center">

<img src="./assets/logo.svg" width="84" height="84" alt="Antigravity OpenCode Prism Studio Logo" />

# Antigravity OpenCode Prism Studio

**All-in-One Antigravity Optical UI Suite + Ch27 OpenCode Studio + WallpaperMachine Scheme 2 + OpenCode Master-Controller Plugin**

<p>
  <a href="./README.md">简体中文</a> ·
  <a href="./README.en.md"><strong>English</strong></a> ·
  <a href="./docs/AI_INSTALL.md">AI-Assisted Install Runbook</a> ·
  <a href="./NOTICE">GPL-3.0 Derivative Notice</a>
</p>

<p>
  <img src="https://img.shields.io/badge/Version-1.0.9-0f172a?style=flat-square" alt="Version 1.0.9" />
  <img src="https://img.shields.io/badge/License-GPL--3.0--only-2563eb?style=flat-square" alt="License GPL-3.0-only" />
  <img src="https://img.shields.io/badge/Platform-macOS%20%7C%20Windows%2010%2F11%20%7C%20Linux-4f46e5?style=flat-square" alt="Platform: macOS, Windows 10/11, Linux" />
  <img src="https://img.shields.io/badge/Node-%3E%3D20%20(22%20rec.)-16a34a?style=flat-square" alt="Node >= 20" />
  <img src="https://img.shields.io/badge/Runtime_Deps-0-0d9488?style=flat-square" alt="Zero Runtime Dependencies" />
</p>

<img src="./docs/assets/hero-studio.png" alt="Antigravity OpenCode Prism Studio Hero Preview" width="960" />

</div>

---

## 1. All-in-One Unified Plugin Overview

**Antigravity OpenCode Prism Studio** bundles the Obsidian Prism optical UI & motion engine together with OpenCode Studio, WallpaperMachine Scheme 2, and OpenCode master-controller rules/skills/parallel dispatchers into **one single plugin** installed at `~/.gemini/config/plugins/antigravity-opencode-prism-studio`.

> **No separate Obsidian Prism or `opencode-master` install is needed.** One command installs the unified runtime, configures OpenCode (`AGENTS.md`, `agy-fast` MCP, and `@tarquinen/opencode-dcp@latest`), and validates your environment.
>
> **Full Windows 10/11 Support (plus macOS & Linux)**: Includes **PowerShell-safe delegation** (`--session` CLI flags with zero bash-only syntax), built-in **`node:sqlite`** on Node.js 22+ LTS (no `sqlite3.exe` needed), and native **Steam Wallpaper Engine** support (including the Windows Scene Engine extension pack) inside Obsidian Prism's Wallpaper panel. `WallpaperMachine` is macOS-only and cleanly skipped on Windows.

### What Is Included

| Module | Highlights |
| :--- | :--- |
| **Ch27 OpenCode Studio** | Native dual-robot collaboration UI with live thinking & coding stream (including Chinese translation) plus mid-run **Steer** and **Stop** controls. |
| **Cross-Platform Live Wallpapers** | Native **Steam Wallpaper Engine** (including the Windows Scene Engine extension pack) on Windows; macOS-only **WallpaperMachine Scheme 2** (sandboxed WebGL CORS + Retina 2x DPR shim + scene preview fallback); cross-platform partial browser-hole clipping. |
| **OpenCode Master Controller** | Cross-platform (macOS/Linux zsh/bash & Windows PowerShell) bundled `rules/AGENTS.md`, `skills/delegate/SKILL.md`, `opencode-config/AGENTS.md`, and parallel worker scripts (`scripts/opencode-state.mjs`, `scripts/opencode-parallel.mjs`). |
| **Obsidian Prism Optical Core** | Zero external runtime dependencies, modular channel architecture, smooth glassmorphic UI, and host-safe CDP rendering. |

---

## 2. Full Feature & Visual Showcase

### 1. Dual-Tab Control Center & 4-State Dual-Robot Choreography (Ch27)

<div align="center">
  <img src="./docs/assets/control-popover.png" alt="Dual-Tab Control Center and 4-State Robot Choreography" width="960" />
</div>

- **Strict per-session isolation**: Independent `ON/OFF` toggle, model/effort preset, robot choreography, and live SQLite task feed for every Antigravity conversation.
- **4-state choreography**: `Idle` standby → `AGY` planning & review → `Handoff` energy beam dispatch → `Collab` parallel co-execution.

### 2. Live Thinking & Coding Stream + Chinese Translation + Mid-Run Steer

<div align="center">
  <img src="./docs/assets/live-stream-card.png" alt="OpenCode Live Thinking and Coding Stream Card with Translation and Steer" width="960" />
</div>

- **Real-time visibility**: Click the OpenCode robot to toggle the floating live card; prioritizes translating the newest 3 reasoning blocks with caching and automatic secret redaction.
- **Mid-run steer & safe stop**: Send a corrective instruction directly from the live card to safely stop the worker and resume the exact OpenCode session with updated constraints.

### 3. macOS WallpaperMachine Live Wallpaper Engine & Partial Browser-Hole Clipping

> [!IMPORTANT]
> **macOS-only prerequisite**: **WallpaperMachine desktop auto-follow** and **sandboxed HTML5 / WebGL / Spine / Live2D web wallpapers** require **macOS (Apple Silicon + macOS 15+)** with open-source [**WallpaperMachine**](https://github.com/MMFoundation/WallpaperMachine/releases) installed (`brew install --cask wallpapermachine` — or let your AI assistant ask and install it automatically via [`docs/AI_INSTALL.md`](./docs/AI_INSTALL.md)) and wallpapers imported into `~/Library/Application Support/WallpaperMachine/Library`.
> **Windows 10/11 users**: Skip macOS-only `WallpaperMachine` — Windows natively supports **Steam Wallpaper Engine** (including the Windows Scene Engine extension pack) plus local image/video wallpapers inside Obsidian Prism's Wallpaper panel.

<div align="center">
  <img src="./docs/assets/wallpaper-showcase.png" alt="macOS WallpaperMachine Sandboxed WebGL Wallpaper and Partial Browser-Hole Clipping" width="960" />
</div>

| Wallpaper Type | Platform | Highlights |
| :--- | :--- | :--- |
| **WebGL / Spine / Live2D Web** | **macOS only** (requires WallpaperMachine) | `127.0.0.1` path-jailed loopback + zero-egress `<iframe sandbox="allow-scripts">`; auto `crossOrigin="anonymous"` texture shim; **Retina 2x auto-DPR** sharpening without double-scaling DPR-aware canvases. |
| **MP4 / WebM Video** | macOS / Windows | Hardware-accelerated playback, auto-mute, soft rAF blur pause (keeps last frame), VRAM unload after 30s hidden. |
| **Workshop Scene** | Windows native / **macOS preview fallback** | Automatically falls back to high-res `preview.jpg/.gif` on macOS when Windows-only Scene DLC is unavailable. |
| **Auto-Follow & Partial Clip** | **macOS** (follow) / Cross-platform (clip) | Syncs desktop wallpaper via `status.json`; manual gallery selection auto-pauses follow; right-side Antigravity browser pane uses `clip-path` so left sidebar + chat keep live wallpaper while the browser stays 100% clear. |

### 4. Built-In Obsidian Prism Optical Suite (No Separate Install Required)

<div align="center">
  <img src="./docs/assets/prism-optics-suite.png" alt="Obsidian Prism Built-In Optical Themes, Pixel Mascots, Translation, and Telemetry Vial" width="960" />
</div>

- Ships natively with **Obsidian Night / Daylight Porcelain themes**, **composer pixel mascots** (respecting Ch27 `leftReserveWidth`), **Zero-ASAR host localization & thought translation**, and the **512K context telemetry vial + reasoning effort slider**.

### 5. Unified Single-Plugin Architecture & Sandbox Security

<div align="center">
  <img src="./docs/assets/architecture-wallpaper.png" alt="Unified Single-Plugin Architecture and macOS Sandbox Security" width="960" />
</div>

---

## 3. Quick Install & Environment Diagnostics

### Option A: Paste to Your AI Assistant (Recommended)

Share this repository URL and [`./docs/AI_INSTALL.md`](./docs/AI_INSTALL.md) with your AI assistant (Antigravity, Claude Code, Codex, or OpenCode) to run the guided, non-destructive setup automatically.

### Option B: Manual CLI Install

Requirements: **Node.js >= 20** (Node 22+ LTS recommended for built-in `node:sqlite` — no `sqlite3.exe` needed on Windows), `git`, and the OpenCode CLI (plus optional `agy-fast` and `ripgrep`). All commands below work natively in macOS/Linux shells and **Windows PowerShell**.

```bash
git clone https://github.com/azu0919/antigravity-opencode-prism-studio.git
cd antigravity-opencode-prism-studio

# 1. Dry-run preview (writes zero files)
npm run install:dry-run

# 2. Install unified plugin & merge ~/.config/opencode config safely
npm run install-studio

# 3. Verify environment health
npm run doctor
```

Useful flags:

- `node scripts/install-studio.mjs --dry-run` — preview synced files and warnings without writing to disk.
- `node scripts/install-studio.mjs --skip-opencode` — sync only the Antigravity plugin and skip `~/.config/opencode/`.
- `node scripts/install-studio.mjs --reload-prism` — send a verified `SIGTERM` only to a running unified studio daemon for clean reload (macOS/Linux; skipped on Windows — restart Antigravity instead).
- `node scripts/doctor.mjs --json` — emit machine-readable JSON diagnostics.

> All OpenCode config writes are atomic (`tmp` + `rename`). Existing `~/.config/opencode/AGENTS.md` is backed up to `AGENTS.md.bak` before replacement, and `~/.gemini/config/config.json` is **never** modified.

---

## 4. Migrating from Legacy `obsidian-prism` / `opencode-master`

If you previously installed standalone `obsidian-prism` or `opencode-master` plugins:

1. **Non-destructive by design**: `npm run install-studio` **never** auto-deletes legacy plugin folders and **never** edits `~/.gemini/config/config.json`.
2. **Automatic conflict detection**: Both the installer and `npm run doctor` warn if `~/.gemini/config/plugins/obsidian-prism` or `~/.gemini/config/plugins/opencode-master` exist.
3. **Finish migration**: Disable or remove the legacy `obsidian-prism` and `opencode-master` entries in **Antigravity Customizations** to prevent duplicate daemon/rules conflicts, then reload or restart Antigravity.

---

## 5. GPL-3.0 License & Upstream Attribution

This derivative work as a whole is licensed under the **GNU General Public License v3.0 (`GPL-3.0-only`)**:

- Full license text: [`./LICENSE`](./LICENSE)
- Derivative work notice & preserved upstream copyright: [`./NOTICE`](./NOTICE)
- Third-party notices: [`./THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)
- Changelog & docs: [`./CHANGELOG.md`](./CHANGELOG.md) · [`./docs/ROADMAP.md`](./docs/ROADMAP.md) · [`./docs/host-compat/matrix.md`](./docs/host-compat/matrix.md)

### Upstream Credit & Non-Affiliation

- **Upstream Origin**: Derived from [`RMvdesi/obsidian-prism`](https://github.com/RMvdesi/obsidian-prism) (`v1.0.9`, `GPL-3.0-only`). All original RMvdesi copyright notices and upstream credits are retained intact in [`./NOTICE`](./NOTICE).
- **Independence**: `Antigravity OpenCode Prism Studio` is an independent community derivative work and is **not** affiliated with or endorsed by RMvdesi or Google LLC.
