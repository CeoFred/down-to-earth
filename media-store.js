/**
 * Uploaded backgrounds and sounds. Only an unlocked controller can get the
 * token an upload needs.
 */
const fs = require('fs');
const path = require('path');
const { randomBytes } = require('crypto');

const MB = 1024 * 1024;
const KINDS = {
  image: { extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp'], maxBytes: 20 * MB },
  video: { extensions: ['mp4', 'webm'], maxBytes: 300 * MB },
  audio: { extensions: ['mp3', 'wav', 'ogg', 'm4a'], maxBytes: 10 * MB },
};
const TOKEN_LIFETIME_MS = 10 * 60 * 1000;

const extensionOf = (name) => path.extname(name).slice(1).toLowerCase();
const kindOf = (name) => Object.keys(KINDS).find((kind) => KINDS[kind].extensions.includes(extensionOf(name)));
// Names are made here, so anything else is not ours to touch.
const isStoredName = (name) => /^[a-z0-9-]+\.[a-z0-9]+$/.test(name) && Boolean(kindOf(name));

function createMediaStore(directory, { now = Date.now } = {}) {
  const tokens = new Map();

  function issueToken() {
    const token = randomBytes(24).toString('hex');
    tokens.set(token, now() + TOKEN_LIFETIME_MS);
    return token;
  }

  // Each token works once.
  function useToken(token) {
    const expires = tokens.get(token);
    tokens.delete(token);
    return Boolean(expires && expires > now());
  }

  function list() {
    if (!fs.existsSync(directory)) return [];
    return fs.readdirSync(directory).filter(isStoredName).sort().map((name) => ({ name, kind: kindOf(name) }));
  }

  function remove(name) {
    if (!isStoredName(String(name))) return { ok: false, error: 'No such file.' };
    fs.rmSync(path.join(directory, name), { force: true });
    return { ok: true };
  }

  // Express handler for POST /media?name=<original name>, with the file as the body.
  function upload(request, response) {
    let done = false;
    const reply = (status, body) => {
      if (done) return;
      done = true;
      // Drain whatever is left so the browser still receives the answer.
      request.resume();
      response.writeHead(status, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify(body));
    };

    if (!useToken(request.headers['x-upload-token'])) return reply(401, { ok: false, error: 'Unlock the controller and try again.' });

    const original = String(new URL(request.url, 'http://host').searchParams.get('name') || '');
    const kind = kindOf(original);
    if (!kind) return reply(415, { ok: false, error: 'That file type is not supported.' });

    const { maxBytes } = KINDS[kind];
    const tooBig = { ok: false, error: `The file is too large. The limit is ${maxBytes / MB} MB.` };
    if (Number(request.headers['content-length']) > maxBytes) return reply(413, tooBig);

    const slug = path.parse(original).name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || kind;
    const name = `${slug}-${randomBytes(4).toString('hex')}.${extensionOf(original)}`;
    const target = path.join(directory, name);
    const partial = `${target}.part`;
    fs.mkdirSync(directory, { recursive: true });
    const file = fs.createWriteStream(partial);
    let received = 0;

    const abandon = (status, body) => {
      file.destroy();
      fs.rm(partial, { force: true }, () => {});
      reply(status, body);
    };

    file.on('error', (error) => abandon(500, { ok: false, error: error.message }));
    request.on('aborted', () => abandon(400, { ok: false, error: 'The upload was interrupted.' }));
    request.on('data', (chunk) => {
      if (done) return;
      received += chunk.length;
      if (received > maxBytes) return abandon(413, tooBig);
      file.write(chunk);
    });
    request.on('end', () => {
      if (done) return;
      file.end(() => {
        fs.renameSync(partial, target);
        reply(200, { ok: true, name, kind });
      });
    });
  }

  return { issueToken, list, remove, upload };
}

module.exports = { createMediaStore, KINDS };
