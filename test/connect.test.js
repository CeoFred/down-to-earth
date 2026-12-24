const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { listAddresses, pickAddress } = require('../network');
const { createLoginSessions } = require('../login-sessions');

const ip = (address, extra = {}) => ({ family: 'IPv4', internal: false, address, ...extra });

test('Wi-Fi and Ethernet come before VPNs, and dead addresses are dropped', () => {
  const list = listAddresses({
    lo0: [ip('127.0.0.1', { internal: true })],
    utun3: [ip('10.8.0.2')],
    en0: [{ family: 'IPv6', internal: false, address: 'fe80::1' }, ip('192.168.1.20')],
    en5: [ip('169.254.10.1')],
  });
  assert.deepStrictEqual(list.map((entry) => entry.address), ['192.168.1.20', '10.8.0.2']);
  assert.strictEqual(pickAddress(list), '192.168.1.20');
  assert.strictEqual(pickAddress(list, '10.8.0.2'), '10.8.0.2');
  assert.strictEqual(pickAddress(list, '192.168.9.9'), '192.168.1.20');
  assert.strictEqual(pickAddress(listAddresses({})), null);
});

test('a login lasts for the chosen time and belongs to one device and role', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'dte-login-')), 'logins.json');
  let time = 1000;
  let hours = 24;
  const open = () => createLoginSessions(file, { now: () => time, getHours: () => hours });
  const token = open().issue('phone', 'controller');

  // Survives a restart, and the token itself is not written down.
  assert.strictEqual(open().verify(token, 'phone', 'controller'), true);
  assert.ok(!fs.readFileSync(file, 'utf8').includes(token));
  assert.strictEqual(open().verify(token, 'other', 'controller'), false);
  assert.strictEqual(open().verify(token, 'phone', 'projector'), false);

  time += 2 * 60 * 60 * 1000;
  assert.strictEqual(open().verify(token, 'phone', 'controller'), true);
  hours = 1;
  assert.strictEqual(open().verify(token, 'phone', 'controller'), false);
});

test('a login ends when the device or everyone is signed out', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'dte-login-')), 'logins.json');
  const sessions = createLoginSessions(file);
  const phone = sessions.issue('phone', 'controller');
  const tablet = sessions.issue('tablet', 'projector');
  sessions.revokeDevice('phone');
  assert.strictEqual(sessions.verify(phone, 'phone', 'controller'), false);
  assert.strictEqual(sessions.verify(tablet, 'tablet', 'projector'), true);
  sessions.revokeAll();
  assert.strictEqual(sessions.verify(tablet, 'tablet', 'projector'), false);
});
