const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { loadConfigFile, saveConfigFile, ensureItemIds, CONFIG_VERSION } = require('../config-store');

const DEFAULTS = {
  customPresets: [],
  settings: { autoAdvance: false, securityPin: '1111', playlists: [], wrapUp: { yellowMs: 60000, redMs: 30000 } },
  localUrl: 'http://127.0.0.1:8321',
};
const SILENT = { error: () => {} };

function tempConfig(contents) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'dte-config-'));
  const file = path.join(directory, 'countdown-config.json');
  if (contents !== undefined) fs.writeFileSync(file, contents);
  return { directory, file };
}

test('no file gives the defaults and writes nothing', () => {
  const { directory, file } = tempConfig();
  assert.deepStrictEqual(loadConfigFile(file, DEFAULTS), DEFAULTS);
  assert.deepStrictEqual(fs.readdirSync(directory), []);
});

test('an older file is backed up, upgraded and keeps its settings', () => {
  const original = JSON.stringify({ settings: { securityPin: '4821', wrapUp: { redMs: 5000 } }, playlists: [{ title: 'A' }] });
  const { file } = tempConfig(original);
  const config = loadConfigFile(file, DEFAULTS);

  assert.strictEqual(config.settings.securityPin, '4821');
  assert.deepStrictEqual(config.settings.wrapUp, { yellowMs: 60000, redMs: 5000 });
  assert.strictEqual(config.settings.playlists[0].title, 'A');
  assert.ok(config.settings.playlists[0].id);
  assert.strictEqual(fs.readFileSync(`${file}.backup-v0`, 'utf8'), original);
  assert.strictEqual(JSON.parse(fs.readFileSync(file, 'utf8')).configVersion, CONFIG_VERSION);
});

test('a current file is not backed up again', () => {
  const { directory, file } = tempConfig();
  saveConfigFile(file, DEFAULTS);
  loadConfigFile(file, DEFAULTS);
  assert.deepStrictEqual(fs.readdirSync(directory), ['countdown-config.json']);
});

test('an unreadable file is copied aside before the defaults are used', () => {
  const { directory, file } = tempConfig('{ broken');
  assert.deepStrictEqual(loadConfigFile(file, DEFAULTS, SILENT), DEFAULTS);
  const copy = fs.readdirSync(directory).find((name) => name.includes('.unreadable-'));
  assert.strictEqual(fs.readFileSync(path.join(directory, copy), 'utf8'), '{ broken');
});

test('playlist items get unique ids and keep the ones they have', () => {
  const [first, copy, fresh] = ensureItemIds([{ id: 'x' }, { id: 'x' }, {}]);
  assert.strictEqual(first.id, 'x');
  assert.notStrictEqual(copy.id, 'x');
  assert.ok(fresh.id);
});

test('typed text sizes become slider positions', () => {
  const { file } = tempConfig(JSON.stringify({ settings: { appearance: { titleSize: '6vh', barHeight: '12px' } } }));
  const { appearance } = loadConfigFile(file, DEFAULTS).settings;
  assert.strictEqual(appearance.titleSize, 50);
  assert.strictEqual(appearance.barHeight, 50);
});
