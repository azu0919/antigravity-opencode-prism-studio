---
name: delegate
description: >-
  Antigravity local master-controller workflow: plan a coding task, isolate it on a
  Git branch, dispatch implementation to local OpenCode (Google AI Ultra), then run
  tests and /ponytail-review before handing back for merge. Use for "/delegate",
  "派给 opencode", "让 opencode 写", "交给工人写代码", or explicit delegation tweaks.
---

# Local Master-Controller Delegation (`/delegate`)

Detailed procedure for dispatching coding work to OpenCode (automatically via `opencode-master` rules or manually via `/delegate`).

## 1. Pointer-Only Scope & Task Brief

- Locate targets with **one** lightweight `batch_search` (`files_with_matches`/`symbol`) or `quick_outline` — do **not** pre-read full files or paste large code blocks into the brief (let OpenCode read on its own quota via mounted `tools["agy-fast"]`).
- Write a concise brief to `<TMP>/delegate-task-<slug>.md` (`/tmp` on macOS/Linux, `$env:TEMP` on Windows; keep it out of the repo):
  1. **Goal**: concrete behavior to implement or fix.
  2. **In scope**: exact `file:line` / symbol pointers to touch.
  3. **Out of scope**: files/APIs not to touch, Ponytail minimalism, no unrequested refactors or new dependencies.
  4. **Verification**: exact build/typecheck/test commands the worker must pass.

## 2. Check Toggle & Isolate in Git (One Command)

- Combine the live per-conversation switch check with `git status --short` in one shell call (avoid burning a standalone turn):
  ```bash
  node "$HOME/.gemini/config/plugins/antigravity-opencode-prism-studio/scripts/opencode-state.mjs" --session "<your Conversation ID>" enabled && git status --short
  ```
- **Windows PowerShell note**:
  - Use `$env:USERPROFILE` instead of `$HOME`, `$env:TEMP` instead of `/tmp`, and `$PID` instead of `$$`.
  - Always pass `node ... --session "<your Conversation ID>"` directly — never emit bash `export VAR=...` or inline `VAR=... cmd` prefixes in PowerShell.
  - Example: `node "$env:USERPROFILE\.gemini\config\plugins\antigravity-opencode-prism-studio\scripts\opencode-state.mjs" --session "<your Conversation ID>" enabled`
- If `off` (unless `/delegate` was explicitly invoked), edit directly in Antigravity.
- If unrelated uncommitted changes overlap the task, ask before proceeding. Otherwise branch first (`git checkout -b delegate/<slug>`) or use `git worktree`.

## 3. Dispatch to OpenCode

- Verify `which opencode` (or `Get-Command opencode` on Windows) and `opencode auth list` if unsure; if unauthenticated, ask the user to run `opencode auth login` (official **Google AI Ultra**).
- Read this conversation's selected model dynamically via `opencode-state.mjs --session "<your Conversation ID>" model` (defaults to **`google-ai-plan/gemini-4-neon#xhigh`**). Never downgrade unless requested.
- **Parallel fan-out (2+ independent repos/modules, OR large backend + frontend split with disjoint file scopes)**: Write per-job briefs (define the shared RPC/API contract explicitly so both workers code against the same schema) + `<TMP>/delegate-batch-<slug>.json` (`{ "task", "concurrency": 3, "jobs": [{ "name", "cwd", "brief", "tier": "high", "worktree": false }] }`) and run:
  ```bash
  node "$HOME/.gemini/config/plugins/antigravity-opencode-prism-studio/scripts/opencode-parallel.mjs" --session "<your Conversation ID>" --manifest "/tmp/delegate-batch-<slug>.json" [--idle-timeout-sec 240]
  ```
  - Optional per-job `"tier"`: `"high"` (routine docs/tests/UI), `"fast"` (`#medium`), or `"xhigh"` (default for complex/core tasks; explicit `"model"` overrides `"tier"`).
  - Idle timeout (`--idle-timeout-sec`, default `240`s) resets on every stdout/stderr chunk so active workers aren't prematurely cut off at 600s (safety ceiling `--max-wall-sec`, default `1800`s).
- **Single job** (`NotificationTimeoutSeconds: 180`+, reusing warm `opencode service`, tagging `--title` with `$TAG`):
  ```bash
  CID="<your Conversation ID>"
  STATE_JS="$HOME/.gemini/config/plugins/antigravity-opencode-prism-studio/scripts/opencode-state.mjs"
  [ "$(node "$STATE_JS" --session "$CID" enabled)" = "off" ] && { echo "OPENCODE_DISABLED"; exit 0; }
  MODEL=$(node "$STATE_JS" --session "$CID" model)
  TAG=$(node "$STATE_JS" --session "$CID" tag)
  node "$STATE_JS" --session "$CID" start "<short task>" "$MODEL" "<branch>" $$
  opencode run --auto -m "$MODEL" --title "<short task> $TAG" \
    --file /tmp/delegate-task-<slug>.md \
    "Implement the attached task brief strictly within scope. Use execute + tools['agy-fast'] to read target lines, batch edits, and run the verification commands."
  RC=$?; node "$STATE_JS" --session "$CID" done $([ $RC -eq 0 ] && echo "" || echo "exit_$RC"); exit $RC
  ```
  (On HTTP `429` / quota exhaustion, run `node "$STATE_JS" --session "$CID" done quota_429`.)
- **Review follow-up fixes** (same repo directory, wrapping with `node "$STATE_JS" --session "$CID" collab ...` / `node "$STATE_JS" --session "$CID" done`):
  ```bash
  opencode run --auto -m "$MODEL" -c "<numbered concrete fixes>"
  ```
- If the user explicitly asks for Hermes Agent instead: `hermes chat --query-file /tmp/delegate-task-<slug>.md`.
- Never include secrets/credentials or destructive deploy/prod DB actions.

## 4. Compact Verify & Review

- Run **one batched `run_checks` (`outputMode: "compact"`)** combining `git status --short`, `git diff --stat`, and build/lint/test commands.
- Read targeted diff hunks only when checks fail or edits touch security, persistence, or high-risk logic — avoid dumping full diffs or verbose worker logs into Antigravity's main context.
- Review with `/ponytail-review` rigor; send at most **2** revision rounds via `-c`.

## 5. Hand Back

- Remove `<TMP>/delegate-task-<slug>.md`.
- Never auto-merge into main or push without user approval.
- Report concisely: branch name, `git diff --stat`, check results, review verdict, and next action.
