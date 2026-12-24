const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { sizeToCss, cssToSize } = require('../text-size');
const { createMediaStore } = require('../media-store');

test('the middle of each size slider is the old default', () => {
  assert.strictEqual(sizeToCss('timerSize', 50), 'min(24vw, 75vh)');
  assert.strictEqual(sizeToCss('titleSize', 50), '6vh');
  assert.strictEqual(cssToSize('timerSize', '24vw'), 50);
  assert.strictEqual(cssToSize('notesSize', '4.5vh'), 50);
  assert.strictEqual(cssToSize('barHeight', '12px'), 50);
});

test('old sizes convert, and CSS from the old controller still works', () => {
  assert.strictEqual(cssToSize('titleSize', '64.8px'), cssToSize('titleSize', '6vh'));
  assert.strictEqual(cssToSize('titleSize', '90vh'), 100);
  assert.strictEqual(cssToSize('titleSize', 'huge'), 50);
  assert.strictEqual(sizeToCss('titleSize', '9vh'), '9vh');
  assert.strictEqual(sizeToCss('titleSize', 'auto'), 'min(9vh, 7vw)');
});

async function withServer(run) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'dte-media-'));
  const store = createMediaStore(directory);
  const server = http.createServer(store.upload);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const send = (name, body, token = store.issueToken()) =>
    fetch(`http://127.0.0.1:${server.address().port}/media?name=${encodeURIComponent(name)}`, {
      method: 'POST',
      headers: { 'x-upload-token': token },
      body,
    }).then(async (response) => ({ status: response.status, ...(await response.json()) }));
  try {
    await run({ store, directory, send });
  } finally {
    server.close();
  }
}

test('an upload is stored under a safe name and can be removed', () =>
  withServer(async ({ store, directory, send }) => {
    const result = await send('../My Stage Photo!.PNG', 'picture');
    assert.strictEqual(result.ok, true);
    assert.match(result.name, /^my-stage-photo-[0-9a-f]{8}\.png$/);
    assert.strictEqual(fs.readFileSync(path.join(directory, result.name), 'utf8'), 'picture');
    assert.deepStrictEqual(store.list(), [{ name: result.name, kind: 'image' }]);
    assert.strictEqual(store.remove('../../etc/passwd').ok, false);
    assert.strictEqual(store.remove(result.name).ok, true);
    assert.deepStrictEqual(store.list(), []);
  }));

test('uploads need a fresh token, a known type and a size within limits', () =>
  withServer(async ({ store, send }) => {
    const token = store.issueToken();
    assert.strictEqual((await send('a.png', 'x', 'wrong')).status, 401);
    assert.strictEqual((await send('a.png', 'x', token)).status, 200);
    assert.strictEqual((await send('a.png', 'x', token)).status, 401);
    assert.strictEqual((await send('a.svg', 'x')).status, 415);
    assert.strictEqual((await send('a.mp3', Buffer.alloc(11 * 1024 * 1024))).status, 413);
    assert.strictEqual(store.list().length, 1);
  }));
