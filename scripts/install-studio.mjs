#!/usr/bin/env node
// Unified installer for Antigravity OpenCode Prism Studio (zero external dependencies)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const DEFAULT_REPO_DIR = path.resolve(__dirname, '..');
export const PLUGIN_DIR_NAME = 'antigravity-opencode-prism-studio';
export const DCP_PLUGIN_SPEC = '@tarquinen/opencode-dcp@latest';

const REQUIRED_ROOT_FILES = [
  'plugin.json',
  'package.json',
  'LICENSE',
  'NOTICE',
  'THIRD_PARTY_NOTICES.md',
  'cdp.js',
  'inject.js',
  'remove.js',
  'config.example.json',
  'llm-profiles.json',
  'style.css',
  'ui-runtime.js',
];

const SYNC_SUBDIRS = [
  'assets',
  'src',
  'vendor',
  'sidecars',
  'rules',
  'skills',
  'opencode-config',
];

const WORKER_SCRIPTS = [
  'scripts/opencode-state.mjs',
  'scripts/opencode-parallel.mjs',
];

const LEGACY_CONFLICT_PLUGINS = ['obsidian-prism', 'opencode-master'];
const EXCLUDED_NAMES = new Set([
  '.ds_store',
  '__pycache__',
  '.daemon.pid',
  '.watch.pid',
  '.watch.lock',
]);
const EXCLUDED_PREFIXES = ['assets/screenshots'];
const TEST_FILE_RE = /\.(?:test|spec)\.(?:mjs|cjs|js)$/i;
const TMP_FILE_RE = /\.tmp(?:\.[a-z0-9._-]+)?$/i;

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function normalizeRelPosix(relPath) {
  return String(relPath || '')
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '');
}

function isExcludedRelPath(relPath) {
  const norm = normalizeRelPosix(relPath);
  if (!norm) return true;
  const lower = norm.toLowerCase();
  if (lower === 'config.json') return true;
  for (const prefix of EXCLUDED_PREFIXES) {
    if (lower === prefix || lower.startsWith(`${prefix}/`)) return true;
  }
  const segments = norm.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..') return true;
    const segLower = seg.toLowerCase();
    if (EXCLUDED_NAMES.has(segLower)) return true;
    if (seg.startsWith('.')) return true;
    if (TEST_FILE_RE.test(seg) || TMP_FILE_RE.test(seg)) return true;
  }
  return false;
}

function writeAtomic(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}.tmp`;
  fs.writeFileSync(tmpPath, content, 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function copyFileSafe(srcPath, dstPath) {
  fs.mkdirSync(path.dirname(dstPath), { recursive: true });
  fs.copyFileSync(srcPath, dstPath);
}

function readCdpSyncRootFiles(repoDir) {
  const cdpPath = path.join(repoDir, 'cdp.js');
  if (!fs.existsSync(cdpPath)) return [];
  try {
    const req = createRequire(import.meta.url);
    const mod = req(cdpPath);
    if (Array.isArray(mod?.SYNC_ROOT_FILES)) {
      return mod.SYNC_ROOT_FILES.filter((item) => typeof item === 'string');
    }
  } catch {}
  return [];
}

function collectSubdirFiles(repoDir, subDir, outSet) {
  const absSub = path.join(repoDir, subDir);
  let startStat;
  try {
    startStat = fs.lstatSync(absSub);
  } catch {
    return;
  }
  if (startStat.isSymbolicLink() || !startStat.isDirectory()) return;

  const walk = (curAbs, curRel) => {
    let entries = [];
    try {
      entries = fs.readdirSync(curAbs, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      if (!ent.name || ent.isSymbolicLink()) continue;
      const nextRel = `${curRel}/${ent.name}`;
      if (isExcludedRelPath(nextRel)) continue;
      const nextAbs = path.join(curAbs, ent.name);
      let st;
      try {
        st = fs.lstatSync(nextAbs);
      } catch {
        continue;
      }
      if (st.isSymbolicLink()) continue;
      if (st.isDirectory()) {
        walk(nextAbs, nextRel);
      } else if (st.isFile()) {
        outSet.add(nextRel);
      }
    }
  };

  walk(absSub, normalizeRelPosix(subDir));
}

function collectFilesToSync(repoDir) {
  const files = new Set();

  const candidateRootFiles = [...readCdpSyncRootFiles(repoDir), ...REQUIRED_ROOT_FILES, ...WORKER_SCRIPTS];
  for (const rawRel of candidateRootFiles) {
    const rel = normalizeRelPosix(rawRel);
    if (!rel || isExcludedRelPath(rel)) continue;
    const abs = path.join(repoDir, ...rel.split('/'));
    try {
      const st = fs.lstatSync(abs);
      if (!st.isSymbolicLink() && st.isFile()) {
        files.add(rel);
      }
    } catch {}
  }

  for (const subDir of SYNC_SUBDIRS) {
    collectSubdirFiles(repoDir, subDir, files);
  }

  return [...files].sort();
}

function detectLegacyConflicts(homeDir) {
  const pluginsDir = path.join(homeDir, '.gemini', 'config', 'plugins');
  const conflicts = [];
  for (const name of LEGACY_CONFLICT_PLUGINS) {
    const legacyDir = path.join(pluginsDir, name);
    if (fs.existsSync(legacyDir)) {
      conflicts.push({
        name,
        path: legacyDir,
        message: `Legacy plugin "${name}" found at ${legacyDir}. Please disable or remove it in Antigravity Customizations to avoid duplicate daemon/rules conflicts. (Never auto-deleted.)`,
      });
    }
  }
  return conflicts;
}

function syncOpencodeConfig({ repoDir, homeDir, dryRun, nodeBin }) {
  const opencodeDir = path.join(homeDir, '.config', 'opencode');
  const agentsSrc = path.join(repoDir, 'opencode-config', 'AGENTS.md');
  const agentsDst = path.join(opencodeDir, 'AGENTS.md');
  const agentsBak = path.join(opencodeDir, 'AGENTS.md.bak');
  const opencodeJsonPath = path.join(opencodeDir, 'opencode.json');
  const agyFastMcpPath = path.join(homeDir, '.gemini', 'config', 'plugins', 'agy-fast', 'dist', 'mcp-server.mjs');

  const result = {
    skipped: false,
    agentsMd: { path: agentsDst, action: 'skipped', backupPath: null },
    opencodeJson: { path: opencodeJsonPath, action: 'unchanged', mountedAgyFast: false, hasDcpPlugin: false },
  };

  if (fs.existsSync(agentsSrc)) {
    const nextAgents = fs.readFileSync(agentsSrc, 'utf8');
    const hasExisting = fs.existsSync(agentsDst);
    const prevAgents = hasExisting ? fs.readFileSync(agentsDst, 'utf8') : null;
    if (prevAgents === nextAgents) {
      result.agentsMd = { path: agentsDst, action: 'unchanged', backupPath: null };
    } else {
      const action = hasExisting ? 'updated' : 'created';
      const backupPath = hasExisting ? agentsBak : null;
      if (!dryRun) {
        if (hasExisting) {
          writeAtomic(agentsBak, prevAgents);
        }
        writeAtomic(agentsDst, nextAgents);
      }
      result.agentsMd = { path: agentsDst, action, backupPath };
    }
  }

  const existedJson = fs.existsSync(opencodeJsonPath);
  let prevRaw = '';
  let parsed = {};
  if (existedJson) {
    prevRaw = fs.readFileSync(opencodeJsonPath, 'utf8');
    try {
      const data = JSON.parse(prevRaw.replace(/^\uFEFF/, ''));
      if (!isPlainObject(data)) {
        throw new Error('Root JSON value must be an object');
      }
      parsed = data;
    } catch (err) {
      throw new Error(`Invalid JSON in ${opencodeJsonPath}: ${err?.message || err}`);
    }
  }

  const next = structuredClone(parsed);
  let mountedAgyFast = false;
  if (fs.existsSync(agyFastMcpPath)) {
    if (!isPlainObject(next.mcp)) next.mcp = {};
    if (!isPlainObject(next.mcp.servers)) next.mcp.servers = {};
    const existingServer = isPlainObject(next.mcp.servers['agy-fast']) ? next.mcp.servers['agy-fast'] : {};
    next.mcp.servers['agy-fast'] = {
      ...existingServer,
      type: 'local',
      command: [nodeBin, agyFastMcpPath],
    };
    mountedAgyFast = true;
  }

  if (!Array.isArray(next.plugins)) {
    next.plugins = [];
  }
  if (!next.plugins.includes(DCP_PLUGIN_SPEC)) {
    next.plugins.push(DCP_PLUGIN_SPEC);
  }

  const nextRaw = `${JSON.stringify(next, null, 2)}\n`;
  const changed = !existedJson || prevRaw !== nextRaw;
  if (changed && !dryRun) {
    writeAtomic(opencodeJsonPath, nextRaw);
  }

  result.opencodeJson = {
    path: opencodeJsonPath,
    action: changed ? (existedJson ? 'merged' : 'created') : 'unchanged',
    mountedAgyFast,
    hasDcpPlugin: next.plugins.includes(DCP_PLUGIN_SPEC),
  };

  return result;
}

function readProcessCwdPosix(pid) {
  if (process.platform === 'linux') {
    try {
      return fs.readlinkSync(`/proc/${pid}/cwd`);
    } catch {
      return '';
    }
  }
  if (process.platform === 'darwin') {
    try {
      const out = execFileSync('lsof', ['-a', '-p', String(pid), '-d', 'cwd', '-Fn'], {
        encoding: 'utf8',
        timeout: 3000,
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      for (const line of out.split(/\r?\n/)) {
        if (line.startsWith('n') && line.length > 1) {
          return line.slice(1).trim();
        }
      }
    } catch {
      return '';
    }
  }
  return '';
}

function safeRealpath(p) {
  try {
    return fs.realpathSync(p);
  } catch {
    return path.resolve(p);
  }
}

function reloadUnifiedStudioDaemon(targetDir) {
  if (process.platform === 'win32') {
    return { attempted: false, reloadedPids: [], note: 'Reload signal skipped on Windows; restart Antigravity to reload daemon.' };
  }
  const expectedDaemonDir = safeRealpath(path.join(targetDir, 'sidecars', 'daemon'));
  const expectedTargetDir = safeRealpath(targetDir);

  let psOut = '';
  try {
    psOut = execFileSync('ps', ['-eo', 'pid=,args='], {
      encoding: 'utf8',
      timeout: 3000,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return { attempted: true, reloadedPids: [], note: 'Unable to inspect running processes via ps.' };
  }

  const reloadedPids = [];
  for (const rawLine of psOut.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = /^(\d+)\s+(.+)$/.exec(line);
    if (!match) continue;
    const pid = Number(match[1]);
    const args = match[2];
    if (!Number.isSafeInteger(pid) || pid <= 1 || pid === process.pid) continue;
    if (!/\bmain\.mjs\b/.test(args)) continue;

    const cwd = readProcessCwdPosix(pid);
    if (!cwd) continue;
    const realCwd = safeRealpath(cwd);
    const isDaemonCwd =
      realCwd === expectedDaemonDir ||
      (realCwd === expectedTargetDir && /sidecars[\\/]daemon[\\/]main\.mjs/.test(args));
    if (!isDaemonCwd) continue;

    try {
      process.kill(pid, 'SIGTERM');
      reloadedPids.push(pid);
    } catch {}
  }

  return {
    attempted: true,
    reloadedPids,
    note: reloadedPids.length > 0 ? `Sent SIGTERM to daemon PID(s): ${reloadedPids.join(', ')}` : 'No running unified studio daemon found.',
  };
}

export function installStudio(opts = {}) {
  const repoDir = path.resolve(opts.repoDir || opts.sourceDir || DEFAULT_REPO_DIR);
  const homeDir = path.resolve(opts.homeDir || os.homedir());
  const targetDir = path.resolve(
    opts.targetDir || path.join(homeDir, '.gemini', 'config', 'plugins', PLUGIN_DIR_NAME)
  );
  const dryRun = Boolean(opts.dryRun);
  const skipOpencode = Boolean(opts.skipOpencode);
  const reloadPrism = Boolean(opts.reloadPrism);
  const nodeBin = opts.nodeBin || process.execPath;

  const relFiles = collectFilesToSync(repoDir);
  const copiedFiles = [];
  const chmodFiles = [];

  for (const rel of relFiles) {
    const src = path.join(repoDir, ...rel.split('/'));
    const dst = path.join(targetDir, ...rel.split('/'));
    if (!dryRun) {
      copyFileSafe(src, dst);
    }
    copiedFiles.push(rel);
  }

  if (process.platform !== 'win32') {
    for (const rel of WORKER_SCRIPTS) {
      if (!copiedFiles.includes(rel)) continue;
      const dst = path.join(targetDir, ...rel.split('/'));
      if (!dryRun) {
        fs.chmodSync(dst, 0o755);
      }
      chmodFiles.push(rel);
    }
  }

  const opencode = skipOpencode
    ? { skipped: true, agentsMd: null, opencodeJson: null }
    : syncOpencodeConfig({ repoDir, homeDir, dryRun, nodeBin });

  const conflicts = detectLegacyConflicts(homeDir);
  const reload =
    reloadPrism && !dryRun
      ? reloadUnifiedStudioDaemon(targetDir)
      : { attempted: false, reloadedPids: [], note: dryRun && reloadPrism ? 'Skipped reload in dry-run mode.' : '' };

  return {
    ok: true,
    dryRun,
    repoDir,
    homeDir,
    targetDir,
    copiedFiles,
    chmodFiles,
    opencode,
    conflicts,
    reload,
  };
}

export function parseCliArgs(argv) {
  const opts = {
    dryRun: false,
    skipOpencode: false,
    reloadPrism: false,
    targetDir: '',
    homeDir: '',
    json: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--skip-opencode') opts.skipOpencode = true;
    else if (arg === '--reload-prism') opts.reloadPrism = true;
    else if (arg === '--json') opts.json = true;
    else if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--target-dir') opts.targetDir = argv[++i] || '';
    else if (arg.startsWith('--target-dir=')) opts.targetDir = arg.slice('--target-dir='.length);
    else if (arg === '--home-dir') opts.homeDir = argv[++i] || '';
    else if (arg.startsWith('--home-dir=')) opts.homeDir = arg.slice('--home-dir='.length);
  }
  return opts;
}

function formatHumanReport(res) {
  const lines = [];
  lines.push(res.dryRun ? '[dry-run] Antigravity OpenCode Prism Studio install preview' : 'Antigravity OpenCode Prism Studio installed');
  lines.push(`  Target: ${res.targetDir}`);
  lines.push(`  Files:  ${res.copiedFiles.length} ${res.dryRun ? 'planned' : 'synced'}`);
  if (res.chmodFiles.length > 0) {
    lines.push(`  Chmod:  ${res.chmodFiles.join(', ')} (0755)`);
  }
  if (res.opencode.skipped) {
    lines.push('  OpenCode config: skipped (--skip-opencode)');
  } else {
    if (res.opencode.agentsMd) {
      const bak = res.opencode.agentsMd.backupPath ? ` (backup: ${res.opencode.agentsMd.backupPath})` : '';
      lines.push(`  AGENTS.md:     ${res.opencode.agentsMd.action}${bak}`);
    }
    if (res.opencode.opencodeJson) {
      lines.push(
        `  opencode.json: ${res.opencode.opencodeJson.action} (agy-fast=${res.opencode.opencodeJson.mountedAgyFast ? 'mounted' : 'not-found'}, dcp=${res.opencode.opencodeJson.hasDcpPlugin ? 'enabled' : 'missing'})`
      );
    }
  }
  if (res.reload.note) {
    lines.push(`  Reload: ${res.reload.note}`);
  }
  if (res.conflicts.length > 0) {
    lines.push('');
    lines.push('Warnings (legacy plugins detected — NOT deleted automatically):');
    for (const c of res.conflicts) {
      lines.push(`  - ${c.message}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const cli = parseCliArgs(process.argv.slice(2));
  if (cli.help) {
    process.stdout.write(
      'Usage: node scripts/install-studio.mjs [--dry-run] [--skip-opencode] [--reload-prism] [--target-dir <dir>] [--home-dir <dir>] [--json]\n'
    );
    process.exit(0);
  }
  const result = installStudio({
    dryRun: cli.dryRun,
    skipOpencode: cli.skipOpencode,
    reloadPrism: cli.reloadPrism,
    targetDir: cli.targetDir || undefined,
    homeDir: cli.homeDir || undefined,
  });
  if (cli.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    process.stdout.write(formatHumanReport(result));
  }
}
