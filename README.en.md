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
  <img src="https://img.shields.io/badge/Node-%3E%3D20%20(22%20rec.)-16a34a?style=flat-square" alt="Node >= 20" />
  <img src="https://img.shields.io/badge/Runtime_Deps-0-0d9488?style=flat-square" alt="Zero Runtime Dependencies" />
</p>

<img src="./docs/assets/hero-studio.png" alt="Antigravity OpenCode Prism Studio Hero Preview" width="960" />

</div>

---

## 1. All-in-One Unified Plugin Overview

**Antigravity OpenCode Prism Studio** bundles the Obsidian Prism optical UI & motion engine together with OpenCode Studio, WallpaperMachine Scheme 2, and OpenCode master-controller rules/skills/parallel dispatchers into **one single plugin** installed at `~/.gemini/config/plugins/antigravity-opencode-prism-studio`.

> **No separate Obsidian Prism or `opencode-master` install is needed.** One command installs the unified runtime, configures OpenCode (`AGENTS.md`, `agy-fast` MCP, and `@tarquinen/opencode-dcp@latest`), and validates your environment.

### What Is Included

| Module | Highlights |
| :--- | :--- |
| **Ch27 OpenCode Studio** | Native dual-robot collaboration UI with live thinking & coding stream (including Chinese translation) plus mid-run **Steer** and **Stop** controls. |
| **WallpaperMachine Scheme 2** | Sandboxed WebGL CORS and Retina 2x DPR shim, partial browser-hole clipping, and automatic scene preview fallback. |
| **OpenCode Master Controller** | Bundled `rules/AGENTS.md`, `skills/delegate/SKILL.md`, `opencode-config/AGENTS.md`, and parallel worker scripts (`scripts/opencode-state.mjs`, `scripts/opencode-parallel.mjs`). |
| **Obsidian Prism Optical Core** | Zero external runtime dependencies, modular channel architecture, smooth glassmorphic UI, and host-safe CDP rendering. |

---

## 2. Visual Showcase

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/assets/control-popover.png" alt="OpenCode Studio Control Popover and Live Stream" width="100%" />
      <br />
      <sub><strong>Control Popover & Live Stream</strong>: dual-robot telemetry, translated thinking stream, mid-run steer/stop</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/assets/architecture-wallpaper.png" alt="WallpaperMachine Scheme 2 and Unified Architecture" width="100%" />
      <br />
      <sub><strong>WallpaperMachine Scheme 2</strong>: WebGL CORS/Retina 2x shim, partial browser-hole clipping, scene preview fallback</sub>
    </td>
  </tr>
</table>

---

## 3. Quick Install & Environment Diagnostics

### Option A: Paste to Your AI Assistant (Recommended)

Share this repository URL and [`./docs/AI_INSTALL.md`](./docs/AI_INSTALL.md) with your AI assistant (Antigravity, Claude Code, Codex, or OpenCode) to run the guided, non-destructive setup automatically.

### Option B: Manual CLI Install

Requirements: **Node.js >= 20** (Node 22+ recommended), `git`, and the OpenCode CLI (plus optional `agy-fast` and `ripgrep`).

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
- `node scripts/install-studio.mjs --reload-prism` — send a verified `SIGTERM` only to a running unified studio daemon for clean reload.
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
