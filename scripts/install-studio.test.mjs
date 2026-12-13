import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { DCP_PLUGIN_SPEC, DEFAULT_REPO_DIR, installStudio } from './install-studio.mjs';

function makeTempHome(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'install-studio-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

function walkFiles(dir, base = dir, acc = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, ent.name);
    if (ent.isDirectory()) walkFiles(abs, base, acc);
    else acc.push(path.relative(base, abs).replace(/\\/g, '/'));
  }
  return acc;
}

test('installStudio dryRun writes zero files', (t) => {
  const homeDir = makeTempHome(t);
  const targetDir = path.join(homeDir, '.gemini', 'config', 'plugins', 'antigravity-opencode-prism-studio');

  const res = installStudio({
    repoDir: DEFAULT_REPO_DIR,
    homeDir,
    targetDir,
    dryRun: true,
    reloadPrism: true,
  });

  assert.equal(res.ok, true);
  assert.equal(res.dryRun, true);
  assert.ok(res.copiedFiles.includes('plugin.json'));
  assert.ok(res.copiedFiles.includes('rules/AGENTS.md'));
  assert.ok(res.copiedFiles.includes('skills/delegate/SKILL.md'));
  assert.ok(res.copiedFiles.includes('scripts/opencode-parallel.mjs'));
  assert.equal(fs.existsSync(targetDir), false, 'dryRun must not create targetDir');
  assert.equal(
    fs.existsSync(path.join(homeDir, '.config', 'opencode')),
    false,
    'dryRun must not create ~/.config/opencode'
  );
});

test('installStudio copies unified runtime, skips *.test.mjs, backs up AGENTS.md, and merges opencode.json idempotently', (t) => {
  const homeDir = makeTempHome(t);
  const targetDir = path.join(homeDir, '.gemini', 'config', 'plugins', 'antigravity-opencode-prism-studio');

  // Seed agy-fast MCP server so opencode.json mounts it
  const agyFastServer = path.join(homeDir, '.gemini', 'config', 'plugins', 'agy-fast', 'dist', 'mcp-server.mjs');
  fs.mkdirSync(path.dirname(agyFastServer), { recursive: true });
  fs.writeFileSync(agyFastServer, '// stub\n', 'utf8');

  // Seed prior AGENTS.md and custom opencode.json
  const opencodeDir = path.join(homeDir, '.config', 'opencode');
  fs.mkdirSync(opencodeDir, { recursive: true });
  const priorAgents = '# Prior custom agents\n';
  fs.writeFileSync(path.join(opencodeDir, 'AGENTS.md'), priorAgents, 'utf8');
  fs.writeFileSync(
    path.join(opencodeDir, 'opencode.json'),
    JSON.stringify(
      {
        mcp: { servers: { custom: { type: 'local', command: ['echo', 'ok'] } } },
        plugins: ['custom-plugin@1.0.0'],
      },
      null,
      2
    ) + '\n',
    'utf8'
  );

  const first = installStudio({
    repoDir: DEFAULT_REPO_DIR,
    homeDir,
    targetDir,
    nodeBin: '/usr/bin/env-node-test',
  });

  assert.equal(first.ok, true);
  assert.equal(first.dryRun, false);

  // Required unified files must be present
  for (const rel of [
    'plugin.json',
    'package.json',
    'LICENSE',
    'NOTICE',
    'THIRD_PARTY_NOTICES.md',
    'cdp.js',
    'inject.js',
    'remove.js',
    'config.example.json',
    'style.css',
    'ui-runtime.js',
    'rules/AGENTS.md',
    'skills/delegate/SKILL.md',
    'scripts/opencode-state.mjs',
    'scripts/opencode-parallel.mjs',
    'sidecars/daemon/sidecar.json',
    'vendor/opencode-studio/opencode-studio-client.js',
  ]) {
    assert.equal(fs.existsSync(path.join(targetDir, rel)), true, `expected copied file: ${rel}`);
  }

  // Worker scripts executable on POSIX
  if (process.platform !== 'win32') {
    const mode = fs.statSync(path.join(targetDir, 'scripts/opencode-parallel.mjs')).mode & 0o777;
    assert.equal((mode & 0o111) !== 0, true, 'scripts/opencode-parallel.mjs should be executable');
  }

  // Ensure *.test.mjs, .DS_Store, *.tmp are excluded
  const allInstalled = walkFiles(targetDir);
  assert.deepEqual(
    allInstalled.filter((f) => /\.test\.mjs$/i.test(f) || f.endsWith('.DS_Store') || f.endsWith('.tmp')),
    [],
    'installed target must exclude *.test.mjs, .DS_Store, and *.tmp'
  );

  // AGENTS.md updated & backed up
  assert.equal(first.opencode.agentsMd.action, 'updated');
  assert.equal(fs.readFileSync(path.join(opencodeDir, 'AGENTS.md.bak'), 'utf8'), priorAgents);
  assert.equal(
    fs.readFileSync(path.join(opencodeDir, 'AGENTS.md'), 'utf8'),
    fs.readFileSync(path.join(DEFAULT_REPO_DIR, 'opencode-config', 'AGENTS.md'), 'utf8')
  );

  // opencode.json merged non-destructively
  const mergedJson = JSON.parse(fs.readFileSync(path.join(opencodeDir, 'opencode.json'), 'utf8'));
  assert.deepEqual(mergedJson.mcp.servers.custom, { type: 'local', command: ['echo', 'ok'] });
  assert.deepEqual(mergedJson.mcp.servers['agy-fast'], {
    type: 'local',
    command: ['/usr/bin/env-node-test', agyFastServer],
  });
  assert.deepEqual(mergedJson.plugins, ['custom-plugin@1.0.0', DCP_PLUGIN_SPEC]);

  // Second run is strictly idempotent
  const second = installStudio({
    repoDir: DEFAULT_REPO_DIR,
    homeDir,
    targetDir,
    nodeBin: '/usr/bin/env-node-test',
  });
  assert.equal(second.opencode.agentsMd.action, 'unchanged');
  assert.equal(second.opencode.opencodeJson.action, 'unchanged');
  const mergedJson2 = JSON.parse(fs.readFileSync(path.join(opencodeDir, 'opencode.json'), 'utf8'));
  assert.equal(mergedJson2.plugins.filter((p) => p === DCP_PLUGIN_SPEC).length, 1);
});

test('installStudio detects legacy obsidian-prism & opencode-master conflicts without deleting them or touching config.json', (t) => {
  const homeDir = makeTempHome(t);
  const geminiCfgDir = path.join(homeDir, '.gemini', 'config');
  const pluginsDir = path.join(geminiCfgDir, 'plugins');
  const legacyPrism = path.join(pluginsDir, 'obsidian-prism');
  const legacyMaster = path.join(pluginsDir, 'opencode-master');
  const userConfigJson = path.join(geminiCfgDir, 'config.json');
  const sentinelConfig = '{"sentinel":true,"doNotTouch":"keep"}\n';

  fs.mkdirSync(legacyPrism, { recursive: true });
  fs.mkdirSync(legacyMaster, { recursive: true });
  fs.writeFileSync(path.join(legacyPrism, 'plugin.json'), '{"name":"obsidian-prism"}\n', 'utf8');
  fs.writeFileSync(path.join(legacyMaster, 'plugin.json'), '{"name":"opencode-master"}\n', 'utf8');
  fs.writeFileSync(userConfigJson, sentinelConfig, 'utf8');

  const res = installStudio({
    repoDir: DEFAULT_REPO_DIR,
    homeDir,
    skipOpencode: true,
  });

  assert.equal(res.ok, true);
  assert.equal(res.opencode.skipped, true);
  const conflictNames = res.conflicts.map((c) => c.name).sort();
  assert.deepEqual(conflictNames, ['obsidian-prism', 'opencode-master']);
  assert.equal(fs.existsSync(path.join(legacyPrism, 'plugin.json')), true, 'legacy obsidian-prism must not be deleted');
  assert.equal(fs.existsSync(path.join(legacyMaster, 'plugin.json')), true, 'legacy opencode-master must not be deleted');
  assert.equal(
    fs.readFileSync(userConfigJson, 'utf8'),
    sentinelConfig,
    '~/.gemini/config/config.json must never be modified'
  );
});
