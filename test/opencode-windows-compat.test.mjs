import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import {
  resolveOpenCodeDbPath,
  resolveOpenCodeCandidates,
  resolveOpenCodeBinary,
  needsWindowsShell,
  hasBuiltinNodeSqlite,
  hasBuiltinNodeSqliteSync,
  querySqliteWithNodeBuiltin,
  isOpenCodeProcessRunning,
  readProcessCommandLine,
  killProcessSafe,
} from '../src/daemon/opencode-platform.mjs';
import { createOpenCodeStudioService } from '../src/daemon/opencode-studio-rpc.mjs';
import { runDoctor } from '../scripts/doctor.mjs';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');

test('resolveOpenCodeDbPath supports win32 (LOCALAPPDATA/APPDATA/XDG) and darwin', () => {
  const winEnv = {
    USERPROFILE: 'C:\\Users\\Alice',
    LOCALAPPDATA: 'C:\\Users\\Alice\\AppData\\Local',
    APPDATA: 'C:\\Users\\Alice\\AppData\\Roaming',
  };
  assert.equal(
    resolveOpenCodeDbPath({ platform: 'win32', env: winEnv, existsSync: () => false }),
    'C:\\Users\\Alice\\AppData\\Local\\opencode\\opencode.db'
  );
  assert.equal(
    resolveOpenCodeDbPath({
      platform: 'win32',
      env: winEnv,
      existsSync: (p) => p === 'C:\\Users\\Alice\\AppData\\Roaming\\opencode\\opencode.db',
    }),
    'C:\\Users\\Alice\\AppData\\Roaming\\opencode\\opencode.db'
  );
  assert.equal(
    resolveOpenCodeDbPath({
      platform: 'win32',
      env: { ...winEnv, XDG_DATA_HOME: 'D:\\data' },
      existsSync: (p) => p === 'D:\\data\\opencode\\opencode.db',
    }),
    'D:\\data\\opencode\\opencode.db'
  );
  assert.equal(
    resolveOpenCodeDbPath({ platform: 'win32', homedir: () => 'C:\\Users\\Bob', env: {}, existsSync: () => false }),
    'C:\\Users\\Bob\\.local\\share\\opencode\\opencode.db'
  );
  assert.equal(
    resolveOpenCodeDbPath({ platform: 'darwin', homedir: () => '/Users/alice', env: {}, existsSync: () => false }),
    '/Users/alice/.local/share/opencode/opencode.db'
  );
});

test('resolveOpenCodeCandidates, resolveOpenCodeBinary, and needsWindowsShell', () => {
  const winEnv = {
    USERPROFILE: 'C:\\Users\\Alice',
    LOCALAPPDATA: 'C:\\Users\\Alice\\AppData\\Local',
    APPDATA: 'C:\\Users\\Alice\\AppData\\Roaming',
  };
  const winCands = resolveOpenCodeCandidates({ platform: 'win32', env: winEnv });
  assert.ok(winCands.includes('C:\\Users\\Alice\\.opencode\\bin\\opencode.exe'));
  assert.ok(winCands.includes('C:\\Users\\Alice\\AppData\\Local\\opencode\\opencode.exe'));
  assert.ok(winCands.includes('C:\\Users\\Alice\\AppData\\Local\\Programs\\opencode\\opencode.exe'));
  assert.ok(winCands.includes('C:\\Users\\Alice\\AppData\\Roaming\\npm\\opencode.cmd'));
  assert.ok(winCands.includes('C:\\Users\\Alice\\scoop\\shims\\opencode.cmd'));

  const macCands = resolveOpenCodeCandidates({ platform: 'darwin', homedir: () => '/Users/alice', env: {} });
  assert.deepEqual(macCands, [
    '/Users/alice/.local/bin/opencode',
    '/opt/homebrew/bin/opencode',
    '/usr/local/bin/opencode',
    'opencode',
  ]);

  assert.equal(
    resolveOpenCodeBinary({
      platform: 'win32',
      env: winEnv,
      existsSync: (p) => p === 'C:\\Users\\Alice\\AppData\\Roaming\\npm\\opencode.cmd',
    }),
    'C:\\Users\\Alice\\AppData\\Roaming\\npm\\opencode.cmd'
  );
  assert.equal(resolveOpenCodeBinary({ platform: 'win32', env: winEnv, existsSync: () => false }), 'opencode');
  assert.equal(
    resolveOpenCodeBinary({
      platform: 'darwin',
      homedir: () => '/Users/alice',
      existsSync: (p) => p === '/opt/homebrew/bin/opencode',
    }),
    '/opt/homebrew/bin/opencode'
  );

  assert.equal(needsWindowsShell('C:\\Users\\Alice\\AppData\\Roaming\\npm\\opencode.cmd', 'win32'), true);
  assert.equal(needsWindowsShell('opencode.bat', 'win32'), true);
  assert.equal(needsWindowsShell('opencode', 'win32'), true);
  assert.equal(needsWindowsShell('C:\\Users\\Alice\\.opencode\\bin\\opencode.exe', 'win32'), false);
  assert.equal(needsWindowsShell('opencode.exe', 'win32'), false);
  assert.equal(needsWindowsShell('opencode', 'darwin'), false);
});

test('isOpenCodeProcessRunning, readProcessCommandLine, and killProcessSafe on win32', async () => {
  const calls = [];
  const mockExecFile = async (cmd, args, opts) => {
    calls.push({ cmd, args, opts });
    if (args.includes('IMAGENAME eq opencode.exe')) {
      return { stdout: '"opencode.exe","4242","Console","1","32,000 K"\r\n"opencode.exe","9001","Console","1","48,000 K"' };
    }
    if (args.includes('PID eq 9001')) return { stdout: '"opencode.exe","9001","Console","1","48,000 K"\r\n' };
    return { stdout: 'INFO: No tasks are running which match the specified criteria.\r\n' };
  };

  assert.equal(await isOpenCodeProcessRunning({ execFile: mockExecFile, platform: 'win32', currentPid: 4242 }), true);
  assert.equal(calls[0].cmd, 'tasklist');
  assert.equal(calls[0].opts.windowsHide, true);
  assert.equal(
    await isOpenCodeProcessRunning({
      execFile: async () => ({ stdout: '"opencode.exe","4242","Console","1","32,000 K"' }),
      platform: 'win32',
      currentPid: 4242,
    }),
    false
  );

  assert.equal(await readProcessCommandLine(9001, { execFile: mockExecFile, platform: 'win32' }), 'opencode.exe');
  assert.equal(await readProcessCommandLine(1, { execFile: mockExecFile, platform: 'win32' }), '');
  assert.equal(await readProcessCommandLine(-5, { execFile: mockExecFile, platform: 'win32' }), '');

  const killed = [];
  killProcessSafe(9001, 'SIGKILL', { platform: 'win32', kill: (pid, sig) => killed.push([pid, sig]) });
  assert.deepEqual(killed, [[9001, 'SIGKILL']]);
  assert.throws(() => killProcessSafe(0, 'SIGTERM', { platform: 'win32', kill: () => {} }), RangeError);
});

test('querySqliteWithNodeBuiltin and RPC read real SQLite DB without sqlite3 CLI', async () => {
  assert.equal(await hasBuiltinNodeSqlite(), true);
  assert.equal(hasBuiltinNodeSqliteSync(), true);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'prism-win-sqlite-'));
  const dbPath = path.join(tmpDir, 'opencode.db');
  const stateDir = path.join(tmpDir, 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  const nowMs = Date.now();
  const db = new DatabaseSync(dbPath);
  try {
    db.exec(
      'CREATE TABLE session_v2 (id TEXT PRIMARY KEY, title TEXT, directory TEXT, model TEXT, ' +
        'tokens_input INTEGER, tokens_output INTEGER, tokens_reasoning INTEGER, tokens_cache_read INTEGER, ' +
        'time_created INTEGER, time_updated INTEGER, time_busy INTEGER, time_idle INTEGER, idle_outcome TEXT, time_archived INTEGER);' +
        'CREATE TABLE session_part (id TEXT PRIMARY KEY, session_id TEXT, message_id TEXT, ordinal INTEGER, ' +
        'type TEXT, call_id TEXT, data TEXT, time_created INTEGER, time_updated INTEGER);'
    );
    const insSess = db.prepare('INSERT INTO session_v2 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
    insSess.run(
      'ses_win_compat_01', 'Windows SQLite Active Task', tmpDir, 'google-ai-plan/gemini-4-neon#xhigh',
      1200, 450, 80, 200, nowMs - 4000, nowMs - 500, nowMs - 1000, 0, null, null
    );
    insSess.run(
      'ses_win_recent_02', 'Windows SQLite Recent Task', tmpDir, 'google-ai-plan/gemini-4-neon#xhigh',
      300, 100, 20, 50, nowMs - 20000, nowMs - 10000, nowMs - 18000, nowMs - 10000, 'completed', null
    );
    db.prepare('INSERT INTO session_part VALUES (?,?,?,?,?,?,?,?,?)').run(
      'prt_01', 'ses_win_compat_01', 'msg_01', 0, 'text', null,
      JSON.stringify({ text: 'Verified node:sqlite zero-dependency read path' }), nowMs - 1000, nowMs - 500
    );
  } finally {
    db.close();
  }

  try {
    const directRows = await querySqliteWithNodeBuiltin(dbPath, 'SELECT id, tokens_input FROM session_v2 ORDER BY id;');
    assert.equal(directRows.length, 2);
    assert.deepEqual(directRows[0], { id: 'ses_win_compat_01', tokens_input: 1200 });

    const svc = createOpenCodeStudioService({
      stateDir,
      dbPath,
      sqliteBin: path.join(tmpDir, 'nonexistent-sqlite3'),
      now: () => nowMs,
    });
    const status = await svc.getStatus();
    assert.equal(status.ok, true);
    assert.ok(status.tasks.active.some((t) => t.id === 'ses_win_compat_01'));
    assert.ok(status.tasks.recent.some((t) => t.id === 'ses_win_recent_02'));
    assert.equal(status.tasks.todayTokens, 2400);

    const stream = await svc.getSessionStream({ sessionId: 'ses_win_compat_01', translate: false });
    assert.equal(stream.ok, true);
    assert.equal(stream.session.id, 'ses_win_compat_01');
    assert.ok(stream.items.some((it) => it.body.includes('Verified node:sqlite')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('runDoctor on win32 reports sqlite3 ok via built-in node:sqlite and skips WallpaperMachine', () => {
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'prism-win-doctor-'));
  try {
    const report = runDoctor({ platform: 'win32', homeDir: tmpHome });
    const sqliteCheck = report.checks.find((c) => c.id === 'sqlite3');
    const wpCheck = report.checks.find((c) => c.id === 'wallpaper-machine-library');
    assert.equal(sqliteCheck?.status, 'ok');
    assert.match(sqliteCheck.detail, /node:sqlite/i);
    assert.equal(wpCheck?.status, 'info');
    assert.equal(wpCheck?.optional, true);
    assert.match(wpCheck.detail, /Steam Wallpaper Engine/i);
  } finally {
    fs.rmSync(tmpHome, { recursive: true, force: true });
  }
});
