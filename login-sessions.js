/**
 * Remembers devices that have entered the PIN. A device holds a random token;
 * only its hash is stored here.
 */
const fs = require('fs');
const { createHash, randomBytes } = require('crypto');

const HOUR = 60 * 60 * 1000;
const MAX_HOURS = 30 * 24;
const hash = (token) => createHash('sha256').update(String(token)).digest('hex');

function createLoginSessions(file, { now = Date.now, getHours = () => 24 } = {}) {
  let sessions = [];
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (Array.isArray(saved)) sessions = saved;
  } catch {
    // No sessions yet.
  }

  const lifetime = () => Math.min(MAX_HOURS, Math.max(1, Number(getHours()) || 24)) * HOUR;

  function save(next) {
    // Expired entries are dropped whenever the file is written.
    sessions = next.filter((session) => now() - session.issuedAt < MAX_HOURS * HOUR);
    try {
      fs.writeFileSync(file, JSON.stringify(sessions));
    } catch (err) {
      console.error('Error saving logins:', err);
    }
  }

  function issue(deviceId, role) {
    const token = randomBytes(32).toString('hex');
    const others = sessions.filter((session) => session.deviceId !== deviceId || session.role !== role);
    save([...others, { hash: hash(token), deviceId, role, issuedAt: now() }]);
    return token;
  }

  // Shortening the time in settings applies to devices already signed in.
  function verify(token, deviceId, role) {
    const wanted = hash(token);
    return sessions.some(
      (session) =>
        session.hash === wanted && session.deviceId === deviceId && session.role === role && now() - session.issuedAt < lifetime(),
    );
  }

  return {
    issue,
    verify,
    revokeDevice: (deviceId) => save(sessions.filter((session) => session.deviceId !== deviceId)),
    revokeAll: () => save([]),
  };
}

module.exports = { createLoginSessions };
