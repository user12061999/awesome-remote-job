import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { root } from '../scripts/generate-data.mjs';

test('serves the UI and assets while keeping repository files and traversal paths private', { timeout: 15000 }, async (t) => {
  const child = spawn(process.execPath, ['scripts/serve.mjs'], {
    cwd: root,
    env: { ...process.env, PORT: '0' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  t.after(() => child.kill());
  const address = await new Promise((resolve, reject) => {
    let output = '';
    let errors = '';
    child.stderr.on('data', (chunk) => { errors += chunk; });
    child.stdout.on('data', (chunk) => {
      output += chunk;
      const match = output.match(/http:\/\/localhost:(\d+)/);
      if (match) resolve(`http://127.0.0.1:${match[1]}`);
    });
    child.once('error', reject);
    child.once('exit', (code) => reject(new Error(`Server exited with ${code}: ${errors}`)));
  });

  const paths = [
    ['/', 200, 'text/html'],
    ['/index.html', 200, 'text/html'],
    ['/assets/app.mjs', 200, 'text/javascript'],
    ['/assets/catalog.json', 200, 'application/json'],
    ['/assets/styles.css', 200, 'text/css'],
    ['/assets/fonts/be-vietnam-pro-400.ttf', 200, 'font/ttf'],
    ['/.git/config', 404],
    ['/package.json', 404],
    ['/scripts/serve.mjs', 404],
    ['/assets/../scripts/serve.mjs', 404],
    ['/assets/%2e%2e%5cpackage.json', 404],
    ['/assets/%2e%2e%5c.git%5cconfig', 404],
    ['/missing', 404],
  ];
  const checks = await Promise.all(paths.map(async ([path, expected, mime]) => {
    const response = await fetch(`${address}${path}`);
    assert.equal(response.status, expected, path);
    if (mime) assert.ok(response.headers.get('content-type')?.startsWith(mime), `${path}: correct MIME type`);
    return response;
  }));
  assert.match(await checks[0].text(), /Remote Atlas/);
  const head = await fetch(address, { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  const post = await fetch(address, { method: 'POST' });
  assert.equal(post.status, 405);
  assert.equal(post.headers.get('allow'), 'GET, HEAD');
});
