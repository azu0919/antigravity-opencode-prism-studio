import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createWallpaperService } from '../vendor/wallpaper/wallpaper-service.mjs';

test('daemon restart seeds monotonic configMutSeq so reused clients accept new mediaUrl port', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prism-wp-seq-'));
  const cfgPath = path.join(dir, 'wallpaper.json');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const svc1 = createWallpaperService({ configPath: cfgPath });
  const s1 = svc1.getMutationSeq();
  assert.ok(s1 >= Date.now() - 5000, 'initial configMutSeq should be epoch-seeded, got ' + s1);
  await svc1.dispose();

  await new Promise((r) => setTimeout(r, 5));
  const svc2 = createWallpaperService({ configPath: cfgPath });
  const s2 = svc2.getMutationSeq();
  assert.ok(s2 > s1, `restarted service seq (${s2}) must exceed previous seq (${s1})`);
  await svc2.dispose();
});
