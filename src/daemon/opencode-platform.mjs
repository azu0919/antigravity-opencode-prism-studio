// Cross-platform helpers for OpenCode CLI, SQLite (node:sqlite), and zero-AV process probing.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile as nodeExecFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { promisify } from 'node:util';

const defaultExecFileAsync = promisify(nodeExecFile);
const requireFromHere = createRequire(import.meta.url);

let cachedDatabaseSync = undefined;
let cachedBuiltinSqliteAsync = null;

function resolveHomeDir({ homedir, homeDir, env, platform } = {}) {
  if (typeof homeDir === 'string' && homeDir) return homeDir;
  if (typeof homedir === 'function' && homedir !== os.homedir) return homedir();
  if (typeof homedir === 'string' && homedir) return homedir;
  if (platform === 'win32' && env?.USERPROFILE) return env.USERPROFILE;
  return typeof homedir === 'function' ? homedir() : os.homedir();
}

const extractStdout = (res) => (typeof res === 'string' ? res : String(res?.stdout || ''));

export function isAbsolutePlatformPath(bin) {
  return Boolean(bin && (path.isAbsolute(bin) || /^[A-Za-z]:[\\/]/.test(bin) || bin.startsWith('\\\\')));
}

export function resolveOpenCodeDbPath(opts = {}) {
  const { homedir = os.homedir, homeDir, env = process.env, platform = process.platform, existsSync = fs.existsSync } = opts;
  const p = platform === 'win32' ? path.win32 : path.posix;
  const home = resolveHomeDir({ homedir, homeDir, env, platform });
  const xdgDb = env?.XDG_DATA_HOME ? p.join(env.XDG_DATA_HOME, 'opencode', 'opencode.db') : '';
  const localAppDb = platform === 'win32' && env?.LOCALAPPDATA ? p.join(env.LOCALAPPDATA, 'opencode', 'opencode.db') : '';
  const roamingDb = platform === 'win32' && env?.APPDATA ? p.join(env.APPDATA, 'opencode', 'opencode.db') : '';
  const posixDb = p.join(home, '.local', 'share', 'opencode', 'opencode.db');
  const candidates = [xdgDb, localAppDb, roamingDb, posixDb].filter(Boolean);
  for (const cand of candidates) {
    try {
      if (existsSync(cand)) return cand;
    } catch {}
  }
  return xdgDb || localAppDb || posixDb;
}

export function resolveOpenCodeCandidates(opts = {}) {
  const { homedir = os.homedir, homeDir, env = process.env, platform = process.platform } = opts;
  const p = platform === 'win32' ? path.win32 : path.posix;
  const home = resolveHomeDir({ homedir, homeDir, env, platform });
  if (platform !== 'win32') {
    return [p.join(home, '.local', 'bin', 'opencode'), '/opt/homebrew/bin/opencode', '/usr/local/bin/opencode', 'opencode'];
  }
  return [
    p.join(home, '.opencode', 'bin', 'opencode.exe'),
    p.join(home, '.local', 'bin', 'opencode.exe'),
    ...(env?.LOCALAPPDATA
      ? [p.join(env.LOCALAPPDATA, 'opencode', 'opencode.exe'), p.join(env.LOCALAPPDATA, 'Programs', 'opencode', 'opencode.exe')]
      : []),
    ...(env?.APPDATA ? [p.join(env.APPDATA, 'npm', 'opencode.cmd')] : []),
    p.join(home, '.bun', 'bin', 'opencode.exe'),
    p.join(home, 'scoop', 'shims', 'opencode.exe'),
    p.join(home, 'scoop', 'shims', 'opencode.cmd'),
    'opencode.exe',
    'opencode.cmd',
    'opencode',
  ];
}

export function resolveOpenCodeBinary(opts = {}) {
  const { existsSync = fs.existsSync } = opts;
  for (const bin of resolveOpenCodeCandidates(opts)) {
    if (!isAbsolutePlatformPath(bin)) continue;
    try {
      if (existsSync(bin)) return bin;
    } catch {}
  }
  return 'opencode';
}

export function needsWindowsShell(bin, platform = process.platform) {
  return Boolean(
    platform === 'win32' &&
      (!bin || /\.(?:cmd|bat)$/i.test(bin) || (!bin.includes('\\') && !bin.includes('/') && !/\.exe$/i.test(bin)))
  );
}

function getDatabaseSyncSync() {
  if (cachedDatabaseSync !== undefined) return cachedDatabaseSync;
  try {
    const mod = requireFromHere('node:sqlite');
    cachedDatabaseSync = typeof mod?.DatabaseSync === 'function' ? mod.DatabaseSync : null;
  } catch {
    cachedDatabaseSync = null;
  }
  return cachedDatabaseSync;
}

export function hasBuiltinNodeSqliteSync() {
  return Boolean(getDatabaseSyncSync());
}

export async function hasBuiltinNodeSqlite() {
  if (cachedBuiltinSqliteAsync !== null) return cachedBuiltinSqliteAsync;
  try {
    const mod = await import('node:sqlite');
    const ctor = typeof mod?.DatabaseSync === 'function' ? mod.DatabaseSync : null;
    if (ctor) cachedDatabaseSync = ctor;
    cachedBuiltinSqliteAsync = Boolean(ctor);
  } catch {
    cachedBuiltinSqliteAsync = false;
  }
  return cachedBuiltinSqliteAsync;
}

function normalizeSqliteRow(row) {
  const out = {};
  for (const [key, val] of Object.entries(row || {})) {
    out[key] = typeof val === 'bigint' ? Number(val) : val;
  }
  return out;
}

export async function querySqliteWithNodeBuiltin(dbPath, sql) {
  const DatabaseSync = (await hasBuiltinNodeSqlite()) ? getDatabaseSyncSync() : null;
  if (!DatabaseSync) {
    const err = new Error('node:sqlite DatabaseSync unavailable');
    err.code = 'NODE_SQLITE_UNAVAILABLE';
    throw err;
  }
  const db = new DatabaseSync(dbPath, { open: true, readOnly: true, timeout: 200 });
  try {
    const rows = db.prepare(sql).all();
    return Array.isArray(rows) ? rows.map(normalizeSqliteRow) : [];
  } finally {
    db.close();
  }
}

export function parseTasklistCsvRows(stdout) {
  const rows = [];
  for (const rawLine of String(stdout || '').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith('"')) continue;
    const fields = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"' && inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        fields.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    fields.push(cur);
    const pid = Number.parseInt(String(fields[1] || '').trim(), 10);
    if (fields.length >= 2 && Number.isSafeInteger(pid) && pid > 0) {
      rows.push({ imageName: String(fields[0] || '').trim(), pid });
    }
  }
  return rows;
}

export async function isOpenCodeProcessRunning(opts = {}) {
  const { execFile = defaultExecFileAsync, platform = process.platform, currentPid = process.pid } = opts;
  try {
    if (platform === 'win32') {
      const res = await execFile('tasklist', ['/FI', 'IMAGENAME eq opencode.exe', '/FO', 'CSV', '/NH'], {
        timeout: 1500, maxBuffer: 64 * 1024, windowsHide: true,
      });
      return parseTasklistCsvRows(extractStdout(res)).some(
        (row) => row.pid !== currentPid && /^opencode(?:\.exe)?$/i.test(row.imageName)
      );
    }
    const res = await execFile('pgrep', ['-f', 'opencode run'], { timeout: 800, maxBuffer: 64 * 1024 });
    return extractStdout(res)
      .split(/\r?\n/)
      .map((line) => Number.parseInt(line.trim(), 10))
      .some((pid) => Number.isSafeInteger(pid) && pid > 0 && pid !== currentPid);
  } catch {
    return false;
  }
}

export async function readProcessCommandLine(pid, opts = {}) {
  const { execFile = defaultExecFileAsync, platform = process.platform } = opts;
  if (!Number.isSafeInteger(pid) || pid <= 1) return '';
  try {
    if (platform === 'win32') {
      const res = await execFile('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], {
        timeout: 1200, maxBuffer: 16 * 1024, windowsHide: true,
      });
      return parseTasklistCsvRows(extractStdout(res)).find((row) => row.pid === pid)?.imageName || '';
    }
    const res = await execFile('ps', ['-p', String(pid), '-o', 'command='], { timeout: 1000, maxBuffer: 16 * 1024 });
    return extractStdout(res).trim();
  } catch {
    return '';
  }
}

export function killProcessSafe(pid, signal = 'SIGTERM', { platform = process.platform, kill = process.kill } = {}) {
  if (!Number.isSafeInteger(pid) || pid <= 0) throw new RangeError(`Invalid PID: ${pid}`);
  if (platform !== 'win32') return kill(pid, signal);
  try {
    kill(pid, signal);
  } catch (err) {
    if (err?.code === 'EINVAL') return kill(pid);
    throw err;
  }
}
