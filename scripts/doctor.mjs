#!/usr/bin/env node
// Environment diagnostics for Antigravity OpenCode Prism Studio (zero external dependencies)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  resolveOpenCodeCandidates,
  needsWindowsShell,
  isAbsolutePlatformPath,
  hasBuiltinNodeSqliteSync,
} from '../src/daemon/opencode-platform.mjs';

const __filename = fileURLToPath(import.meta.url);
const PLUGIN_DIR_NAME = 'antigravity-opencode-prism-studio';
const UNIFIED_REQUIRED_FILES = [
  'plugin.json',
  'vendor/opencode-studio/opencode-studio-client.js',
  'rules/AGENTS.md',
  'scripts/opencode-parallel.mjs',
];

function redactHome(text, homeDir) {
  if (!text || !homeDir) return String(text || '');
  return String(text).split(homeDir).join('~');
}

function probeCommand(candidates, args = ['--version'], platform = process.platform) {
  for (const bin of candidates) {
    if (isAbsolutePlatformPath(bin) && !fs.existsSync(bin)) continue;
    const res = spawnSync(bin, args, {
      encoding: 'utf8',
      timeout: 5000,
      windowsHide: true,
      shell: needsWindowsShell(bin, platform),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    if (!res.error && res.status === 0) {
      const firstLine = (res.stdout || res.stderr || '').trim().split(/\r?\n/)[0] || '';
      return { found: true, bin, output: firstLine, fullOutput: `${res.stdout || ''}\n${res.stderr || ''}` };
    }
  }
  return { found: false, bin: '', output: '', fullOutput: '' };
}

export function runDoctor(opts = {}) {
  const homeDir = path.resolve(opts.homeDir || os.homedir());
  const platform = opts.platform || process.platform;
  const checks = [];

  // 1. node (>=20)
  const nodeVer = process.versions.node || '0.0.0';
  const nodeMajor = Number(nodeVer.split('.')[0]) || 0;
  checks.push({
    id: 'node',
    status: nodeMajor >= 20 ? 'ok' : 'fail',
    detail: nodeMajor >= 20 ? `v${nodeVer}` : `v${nodeVer} (Node >= 20 required; Node 22+ recommended)`,
  });

  // 2. ripgrep
  const rg = probeCommand(
    platform === 'win32' ? ['rg.exe', 'rg'] : ['rg', '/opt/homebrew/bin/rg', '/usr/local/bin/rg'],
    ['--version'],
    platform
  );
  checks.push({
    id: 'ripgrep',
    status: rg.found ? 'ok' : 'warn',
    detail: rg.found ? rg.output : 'rg not found in PATH (recommended for fast agy-fast search)',
  });

  // 3. sqlite3
  const sqlite = probeCommand(
    platform === 'win32' ? ['sqlite3.exe', 'sqlite3'] : ['sqlite3', '/usr/bin/sqlite3', '/opt/homebrew/bin/sqlite3'],
    ['--version'],
    platform
  );
  const builtinSqlite = hasBuiltinNodeSqliteSync();
  checks.push({
    id: 'sqlite3',
    status: sqlite.found || builtinSqlite ? 'ok' : 'warn',
    detail: sqlite.found
      ? builtinSqlite
        ? `${sqlite.output} (+ built-in node:sqlite available)`
        : sqlite.output
      : builtinSqlite
        ? 'built-in node:sqlite available (sqlite3 CLI optional)'
        : 'sqlite3 CLI not found and built-in node:sqlite unavailable (upgrade to Node 22+)',
  });

  // 4. opencode
  const opencode = probeCommand(resolveOpenCodeCandidates({ homeDir, platform }), ['--version'], platform);
  checks.push({
    id: 'opencode',
    status: opencode.found ? 'ok' : 'fail',
    detail: opencode.found
      ? `${opencode.output || 'installed'} (${redactHome(opencode.bin, homeDir)})`
      : 'opencode CLI not found (install OpenCode CLI to enable worker delegation)',
  });

  // 5. opencode-auth (Google AI Ultra)
  if (!opencode.found) {
    checks.push({
      id: 'opencode-auth',
      status: 'warn',
      detail: 'skipped (opencode CLI not installed)',
    });
  } else {
    const authRes = probeCommand([opencode.bin], ['auth', 'list'], platform);
    const authText = authRes.fullOutput || '';
    const hasGoogleUltra = /google-ai-plan|google\s*ai|google\s*ultra/i.test(authText);
    checks.push({
      id: 'opencode-auth',
      status: hasGoogleUltra ? 'ok' : 'warn',
      detail: hasGoogleUltra
        ? 'Google AI Ultra provider detected'
        : 'Google AI Ultra auth not detected (run "opencode auth login")',
    });
  }

  // 6. opencode-mcp-agy-fast
  const opencodeJsonPath = path.join(homeDir, '.config', 'opencode', 'opencode.json');
  if (!fs.existsSync(opencodeJsonPath)) {
    checks.push({
      id: 'opencode-mcp-agy-fast',
      status: 'warn',
      detail: '~/.config/opencode/opencode.json not found (run npm run install-studio)',
    });
  } else {
    try {
      const cfg = JSON.parse(fs.readFileSync(opencodeJsonPath, 'utf8').replace(/^\uFEFF/, ''));
      const agyFast = cfg?.mcp?.servers?.['agy-fast'];
      const hasDcp = Array.isArray(cfg?.plugins) && cfg.plugins.some((p) => String(p).includes('opencode-dcp'));
      if (agyFast && Array.isArray(agyFast.command) && agyFast.command.length >= 2) {
        const scriptPath = agyFast.command[1];
        const scriptExists = typeof scriptPath === 'string' && fs.existsSync(scriptPath);
        checks.push({
          id: 'opencode-mcp-agy-fast',
          status: scriptExists ? 'ok' : 'warn',
          detail: scriptExists
            ? `mounted (${redactHome(scriptPath, homeDir)})${hasDcp ? ', opencode-dcp enabled' : ', opencode-dcp missing'}`
            : `mounted but target missing: ${redactHome(scriptPath, homeDir)}`,
        });
      } else {
        checks.push({
          id: 'opencode-mcp-agy-fast',
          status: 'warn',
          detail: `agy-fast MCP not configured in ~/.config/opencode/opencode.json${hasDcp ? ' (opencode-dcp enabled)' : ''}`,
        });
      }
    } catch (err) {
      checks.push({
        id: 'opencode-mcp-agy-fast',
        status: 'fail',
        detail: `Invalid JSON in ~/.config/opencode/opencode.json: ${err?.message || err}`,
      });
    }
  }

  // 7. plugin-agy-fast
  const agyFastMcp = path.join(homeDir, '.gemini', 'config', 'plugins', 'agy-fast', 'dist', 'mcp-server.mjs');
  checks.push({
    id: 'plugin-agy-fast',
    status: fs.existsSync(agyFastMcp) ? 'ok' : 'warn',
    detail: fs.existsSync(agyFastMcp)
      ? '~/.gemini/config/plugins/agy-fast/dist/mcp-server.mjs present'
      : 'agy-fast plugin not installed (optional but strongly recommended for fast OpenCode batch edits)',
  });

  // 8. plugin-ponytail (optional)
  const pluginsRoot = path.join(homeDir, '.gemini', 'config', 'plugins');
  const ponytailFound = ['ponytail', 'antigravity-ponytail'].find((name) =>
    fs.existsSync(path.join(pluginsRoot, name))
  );
  checks.push({
    id: 'plugin-ponytail',
    status: ponytailFound ? 'ok' : 'info',
    optional: true,
    detail: ponytailFound
      ? `installed (~/.gemini/config/plugins/${ponytailFound})`
      : 'not installed (optional code-review companion plugin)',
  });

  // 9. unified-plugin
  const unifiedDir = path.join(pluginsRoot, PLUGIN_DIR_NAME);
  const missingUnified = UNIFIED_REQUIRED_FILES.filter((rel) => !fs.existsSync(path.join(unifiedDir, rel)));
  checks.push({
    id: 'unified-plugin',
    status: missingUnified.length === 0 ? 'ok' : 'fail',
    detail:
      missingUnified.length === 0
        ? `installed (~/.gemini/config/plugins/${PLUGIN_DIR_NAME})`
        : `missing files in ~/.gemini/config/plugins/${PLUGIN_DIR_NAME}: ${missingUnified.join(', ')}`,
  });

  // 10. legacy-plugin-conflicts
  const legacyFound = ['obsidian-prism', 'opencode-master'].filter((name) =>
    fs.existsSync(path.join(pluginsRoot, name))
  );
  checks.push({
    id: 'legacy-plugin-conflicts',
    status: legacyFound.length === 0 ? 'ok' : 'warn',
    detail:
      legacyFound.length === 0
        ? 'no legacy obsidian-prism or opencode-master directories found'
        : `legacy plugin(s) detected: ${legacyFound.join(', ')} — disable or remove in Antigravity Customizations`,
  });

  // 11. opencode-agents-md
  const agentsMdPath = path.join(homeDir, '.config', 'opencode', 'AGENTS.md');
  if (!fs.existsSync(agentsMdPath)) {
    checks.push({
      id: 'opencode-agents-md',
      status: 'warn',
      detail: '~/.config/opencode/AGENTS.md not found (run npm run install-studio)',
    });
  } else {
    const content = fs.readFileSync(agentsMdPath, 'utf8');
    const hasAgyFastRules = content.includes('agy-fast');
    checks.push({
      id: 'opencode-agents-md',
      status: hasAgyFastRules ? 'ok' : 'warn',
      detail: hasAgyFastRules
        ? '~/.config/opencode/AGENTS.md present with agy-fast rules'
        : '~/.config/opencode/AGENTS.md present (missing agy-fast speed rules; run npm run install-studio)',
    });
  }

  // 12. wallpaper-machine-library (macOS optional)
  if (platform === 'win32') {
    checks.push({
      id: 'wallpaper-machine-library',
      status: 'info',
      optional: true,
      detail: 'Steam Wallpaper Engine is supported natively on Windows (WallpaperMachine is macOS-only)',
    });
  } else if (platform !== 'darwin') {
    checks.push({
      id: 'wallpaper-machine-library',
      status: 'info',
      optional: true,
      detail: 'skipped (macOS optional check)',
    });
  } else {
    const wmDir = path.join(homeDir, 'Library', 'Application Support', 'WallpaperMachine');
    const wmExists = fs.existsSync(wmDir);
    const hasStatus = fs.existsSync(path.join(wmDir, 'status.json'));
    checks.push({
      id: 'wallpaper-machine-library',
      status: wmExists ? 'ok' : 'info',
      optional: true,
      detail: wmExists
        ? `detected (~/Library/Application Support/WallpaperMachine, status.json=${hasStatus ? 'yes' : 'no'})`
        : 'not installed (macOS optional WallpaperMachine integration)',
    });
  }

  const summary = {
    ok: checks.filter((c) => c.status === 'ok').length,
    warn: checks.filter((c) => c.status === 'warn').length,
    fail: checks.filter((c) => c.status === 'fail').length,
    info: checks.filter((c) => c.status === 'info').length,
  };

  return {
    ok: summary.fail === 0,
    platform,
    summary,
    checks,
  };
}

function formatHuman(report) {
  const badge = { ok: 'OK  ', warn: 'WARN', fail: 'FAIL', info: 'INFO' };
  const lines = ['Antigravity OpenCode Prism Studio — Doctor', ''];
  for (const c of report.checks) {
    lines.push(`  [${badge[c.status] || c.status.toUpperCase()}] ${c.id.padEnd(26)} ${c.detail}`);
  }
  lines.push('');
  lines.push(
    `Summary: ${report.summary.ok} ok, ${report.summary.warn} warn, ${report.summary.fail} fail, ${report.summary.info} info`
  );
  return `${lines.join('\n')}\n`;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const argv = process.argv.slice(2);
  let json = false;
  let homeDir = '';
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--json') json = true;
    else if (argv[i] === '--home-dir') homeDir = argv[++i] || '';
    else if (argv[i].startsWith('--home-dir=')) homeDir = argv[i].slice('--home-dir='.length);
  }
  const report = runDoctor({ homeDir: homeDir || undefined });
  if (json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    process.stdout.write(formatHuman(report));
  }
  process.exit(report.ok ? 0 : 1);
}
