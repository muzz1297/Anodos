import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { baseUrl, describeApi } from './helpers';

describeApi('The camera page', () => {
  const get = (file: string) => fetch(`${baseUrl}/rep-counter/${file}`);

  test('may only talk to our own server', async () => {
    for (const file of ['?exercise=push-ups', 'page.mjs']) {
      const response = await get(file);
      const policy = response.headers.get('content-security-policy')!;

      assert.equal(response.status, 200);
      assert.match(policy, /default-src 'none'/);
      assert.match(policy, /connect-src 'self'(;|$)/);
      assert.match(policy, /script-src 'self' 'wasm-unsafe-eval'(;|$)/);
    }
  });

  test('finds everything it loads', async () => {
    const page = await (await get('')).text();
    const script = await (await get('page.mjs')).text();
    const files = [
      ...[...page.matchAll(/(?:href|src)="([^"]+)"/g)].map(([, file]) => file),
      ...[...script.matchAll(/from '\.\/([^']+)'/g)].map(([, file]) => file),
    ];
    const [, folder] = script.match(/new URL\('([^']+)'/)!;
    const tracking = [...script.matchAll(/\$\{TRACKING\}([\w.]+)/g)];

    assert.equal(tracking.length, 4);
    files.push(...tracking.map(([, file]) => folder + file));

    for (const file of files) {
      const response = await get(file);
      await response.arrayBuffer();
      assert.equal(response.status, 200, file);
    }
  });

  test('downloads the big files compressed, and only once', async () => {
    const response = await fetch(
      `${baseUrl}/rep-counter/tracking/1.5.0/vision_wasm_internal.wasm`,
      { headers: { 'Accept-Encoding': 'gzip' } }
    );
    const content = Buffer.from(await response.arrayBuffer());

    assert.equal(response.headers.get('content-encoding'), 'gzip');
    assert.equal(response.headers.get('content-type'), 'application/wasm');
    assert.match(response.headers.get('cache-control')!, /immutable/);
    assert.deepEqual(
      content,
      readFileSync(
        path.join(
          __dirname,
          '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm'
        )
      )
    );
  });

  test('serves nothing else', async () => {
    for (const file of [
      'tracking/1.5.0/vision_bundle.cjs',
      'tracking/1.5.0/..%2f..%2f..%2fpackage.json',
      '..%2f..%2fpackage.json',
      'tracking/1.0.0/vision_bundle.mjs',
    ]) {
      assert.notEqual((await get(file)).status, 200, file);
    }
  });
});
