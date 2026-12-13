# AI-Assisted Installation Runbook — Antigravity OpenCode Prism Studio

> Paste this repository URL (`https://github.com/azu0919/antigravity-opencode-prism-studio`) or this file directly to your AI coding assistant (Antigravity, Claude Code, Codex, or OpenCode).

## Agent Guardrails (MUST FOLLOW)

1. **NEVER** edit or overwrite `~/.gemini/config/config.json`.
2. **NEVER** auto-delete existing user plugins (such as `~/.gemini/config/plugins/obsidian-prism` or `~/.gemini/config/plugins/opencode-master`). Report them to the user and ask them to disable/remove them in Antigravity Customizations.
3. **NEVER** ask for, print, or store API tokens, OAuth secrets, or credentials.
4. Prefer the repository's built-in `npm run install:dry-run`, `npm run install-studio`, and `npm run doctor` commands instead of ad-hoc copy scripts.

---

## Step-by-Step Execution Plan for the AI Assistant

### Step 1 — Check Prerequisites

Verify Node.js (>= 20, Node 22+ recommended) and `git`:

```bash
node -v
git --version
```

If Node.js < 20, stop and guide the user to install Node.js 22 LTS first.

### Step 2 — Clone (or Update) the Repository

Choose a clean workspace directory (for example `~/Projects/antigravity-opencode-prism-studio`), clone the repo if absent, or pull latest `main` if present:

```bash
git clone https://github.com/azu0919/antigravity-opencode-prism-studio.git
cd antigravity-opencode-prism-studio
```

### Step 3 — Dry-Run Preview

Run the non-destructive preview first and inspect planned files and any legacy plugin warnings:

```bash
npm run install:dry-run
```

### Step 4 — Install Unified Plugin & OpenCode Config

Execute the unified installer (syncs `~/.gemini/config/plugins/antigravity-opencode-prism-studio`, backs up and updates `~/.config/opencode/AGENTS.md`, and atomically merges `~/.config/opencode/opencode.json` with `agy-fast` MCP when installed and `@tarquinen/opencode-dcp@latest`):

```bash
npm run install-studio
```

Optional flags if requested by the user:
- `--skip-opencode`: skip modifying `~/.config/opencode/`.
- `--reload-prism`: send verified `SIGTERM` to an existing unified studio daemon.

### Step 5 — Run Environment Diagnostics

Run the doctor script in JSON or human mode to verify all components:

```bash
npm run doctor
```

Inspect the report:
- **`opencode` missing**: instruct the user to install the OpenCode CLI, then re-run `npm run doctor`.
- **`opencode-auth` warning**: ask the user to run `opencode auth login` interactively in their own terminal to connect Google AI Ultra.
- **`legacy-plugin-conflicts` warning**: list the detected legacy directories (`obsidian-prism` and/or `opencode-master`) and instruct the user to disable/remove them in **Antigravity Customizations** (do not delete automatically).
- **`plugin-agy-fast` warning (optional)**: let the user know installing the `agy-fast` plugin enables fast batch edits/search via MCP; once installed, re-run `npm run install-studio` to mount it automatically.
- **`wallpaper-machine-library` info/warning (macOS only, optional)**: WallpaperMachine desktop auto-follow and sandboxed HTML5/WebGL live wallpapers are **macOS-only** and require installing **WallpaperMachine** first (library path: `~/Library/Application Support/WallpaperMachine/Library`). Skip on Windows/Linux — local image/video wallpapers still work out of the box.

### Step 6 — Final Handoff to User

Summarize concisely:
1. Unified plugin installed at `~/.gemini/config/plugins/antigravity-opencode-prism-studio`.
2. `npm run doctor` summary counts (`ok` / `warn` / `fail` / `info`).
3. Any manual follow-up required (e.g., `opencode auth login`, disabling legacy plugins in Antigravity Customizations, optional macOS WallpaperMachine setup for HTML5/WebGL live wallpapers, and restarting/reloading Antigravity).

---

## License Notice

This project is a **GPL-3.0-only** derivative of `RMvdesi/obsidian-prism v1.0.9`. See [`LICENSE`](../LICENSE), [`NOTICE`](../NOTICE), and [`THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md).
