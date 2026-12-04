import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const temp = mkdtempSync(join(tmpdir(), 'mrz-react-package-'));
function run(command, args, cwd = root) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.error?.message ?? result.stdout + result.stderr);
  return result.stdout;
}
try {
  run('npm', ['run', 'prepack']);
  const [pack] = JSON.parse(run('npm', ['pack', '--ignore-scripts', '--json', '--pack-destination', temp]));
  const paths = pack.files.map(file => file.path);
  for (const path of ['dist/web-mrz-reader-react.js', 'dist/index.d.ts', 'dist/MRZReader.d.ts', 'LICENSE']) {
    assert.ok(paths.includes(path), path);
  }
  assert.ok(paths.every(path => !/^(public|demo-dist|dist\/demo)\//.test(path)));
  assert.ok(pack.size < 20_000, 'React and OCR must remain external');
  run('tar', ['-xzf', join(temp, pack.filename), '-C', temp]);
  const pkg = join(temp, 'package');
  symlinkSync(join(root, 'node_modules'), join(pkg, 'node_modules'), 'dir');
  assert.ok(readFileSync(join(pkg, 'dist/web-mrz-reader-react.js'), 'utf8').startsWith('"use client";'));
  run(process.execPath, ['--input-type=module', '-e', `
    import assert from 'node:assert/strict';
    import { createElement } from 'react';
    import { renderToString } from 'react-dom/server';
    import { MRZReader, parseMrz } from 'web-mrz-reader-react';
    assert.ok(renderToString(createElement(MRZReader, { autoScan: true })).startsWith('<div'));
    const parsed = parseMrz('P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<\\nL898902C36UTO7408122F1204159ZE184226B<<<<<10');
    assert.equal(parsed.Validation.isValid, true);
  `], pkg);
  writeFileSync(join(pkg, 'consumer.mts'), `
    import type { MRZReaderHandle, MRZReaderProps, ScanRegion } from 'web-mrz-reader-react';
    declare const reader: MRZReaderHandle;
    const pending: Promise<void> = reader.capture();
    reader.start(); reader.startScanning(); reader.pauseScanning(); reader.stop();
    const region: ScanRegion = { left: 0, top: 0.5, width: 1, height: 0.5 };
    const props: MRZReaderProps = { autoScan: true, scanRegion: region, scanIntervalMs: 100, timeoutMs: 30000 };
    void pending; void props;
  `);
  run(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '--noEmit', '--strict', '--skipLibCheck',
    '--module', 'NodeNext', '--moduleResolution', 'NodeNext', 'consumer.mts'], pkg);
  console.log(`Package verified: ${pack.name}@${pack.version}, ${pack.size} bytes packed; SSR, client boundary, and consumer types passed.`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
