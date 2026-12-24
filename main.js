const { app, BrowserWindow, clipboard, ipcMain, nativeImage, screen, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const os = require('os');
const { listAddresses, pickAddress } = require('./network');
const { createLoginSessions } = require('./login-sessions');
const { spawn } = require('child_process');
const { createNdiOutput } = require('./ndi');
const { createOutputWindow } = require('./output-window');
const { createEventOutput } = require('./event-output');
const { setupUpdates } = require('./updater');
const { createTimerEngine } = require('./timer-engine');
const { createMediaStore } = require('./media-store');
const { normalizeAttention, DEFAULT_ATTENTION } = require('./attention');
const { loadConfigFile, saveConfigFile, ensureItemIds } = require('./config-store');
// tunnelmole is an ES module, we will dynamic import it in the handler

const APP_NAME = 'Down to Earth';
const APP_ID = 'com.codemon.downtoearth';
const appIconPng = path.join(__dirname, 'build', 'icon.png');
const appIconIco = path.join(__dirname, 'build', 'icon.ico');
const appIconPath = process.platform === 'win32' ? appIconIco : appIconPng;

app.setName(APP_NAME);
app.setAppUserModelId(APP_ID);

if (!app.isPackaged) {
  try {
    require('electron-reload')(__dirname, {
      electron: path.join(__dirname, 'node_modules', '.bin', 'electron')
    });
  } catch (err) {
    console.warn('[dev] electron-reload is unavailable:', err.message);
  }
}

let mainWindow = null;
const ndiOutput = createNdiOutput({ onStatus: (status) => broadcast('timer:ndiStatus', status) });
let updates = null;
// Electron's screen module cannot be used before the app is ready.
const lazyScreen = {
  getAllDisplays: () => screen.getAllDisplays(),
  getPrimaryDisplay: () => screen.getPrimaryDisplay(),
  getDisplayMatching: (bounds) => screen.getDisplayMatching(bounds),
};
const projector = createOutputWindow({
  BrowserWindow,
  screen: lazyScreen,
  isTaken: (displayId) => eventOutput.occupies(displayId),
  page: path.join(__dirname, 'projector.html'),
  preload: path.join(__dirname, 'preload.js'),
  icon: appIconPath,
  isLive: () => {
    const { isRunning, isPaused } = timer.getState();
    return isRunning && !isPaused;
  },
  onStatus: (status) => broadcast('timer:projectorStatus', status),
});

// The event countdown has its own window and NDI source.
const eventWindow = createOutputWindow({
  BrowserWindow,
  screen: lazyScreen,
  page: path.join(__dirname, 'countdown.html'),
  preload: path.join(__dirname, 'preload.js'),
  icon: appIconPath,
  requireDisplay: true,
  isLive: () => eventOutput.isOnAir(),
  onStatus: () => broadcastEventStatus(),
});
const eventNdi = createNdiOutput({
  sourceName: 'Down to Earth Countdown',
  page: 'countdown.html',
  partition: 'ndi-countdown',
  onStatus: () => broadcastEventStatus(),
});
const eventOutput = createEventOutput({
  getSaved: () => config.settings.eventCountdown,
  save: (patch) => {
    config.settings.eventCountdown = { ...config.settings.eventCountdown, ...patch };
    const result = saveConfig();
    broadcast('timer:configUpdate', config);
    return result;
  },
  window: eventWindow,
  ndi: eventNdi,
  getMainDisplayId: () => (projector.exists() ? projector.getStatus().displayId : null),
  getHostUrl: () => config.hostUrl,
  onView: (view) => broadcast('event:update', view),
});

function getEventStatus() {
  return { window: eventWindow.getStatus(), ndi: eventNdi.getStatus() };
}

function broadcastEventStatus() {
  broadcast('event:status', getEventStatus());
}

let customTitle = "";
let customNotes = "";
let activeTunnelProcess = null;
const remoteDevices = new Map();

const mediaDir = path.join(app.getPath('userData'), 'media');
const media = createMediaStore(mediaDir);
const mediaActions = {
  'timer:mediaToken': () => ({ ok: true, token: media.issueToken() }),
  'timer:listMedia': () => ({ ok: true, files: media.list() }),
  'timer:deleteMedia': (name) => media.remove(name),
};

/* ---------------- CONFIG STORAGE ---------------- */
const configPath = path.join(app.getPath('userData'), 'countdown-config.json');
let config = {
  customPresets: [],
  settings: {
    autoAdvance: false,
    startDelaySec: 0,            // Countdown before a timer starts; 0 = none
    show: {
      transitionSec: 10,          // Time between playlist items when auto-advancing
      timeUpMessage: "Time's up",
      showTransition: true,       // Screen between items when auto-advancing
      endMessage: "Thank you",
      theme: "cinematic"          // "cinematic", "bold", "minimal"
    },
    attention: DEFAULT_ATTENTION,
    attentionFavorites: [],
    ndiEnabled: false,
    eventCountdown: { items: [], liveId: null, displayId: null, ndiEnabled: false },
    ttsEnabled: true,
    alarmSound: 'pulse',
    alarm: { volume: 80, repeat: 1, output: 'controller' },  // output: controller, projector, both
    playlists: [],               // The scheduled rundown lineup
    milestones: [600, 300, 120, 60, 30], // Defaults: 10m, 5m, 2m, 1m, 30s
    readPlaylistTitle: true,
    appearance: {
      timerSize: 50,
      timerColor: "#ffffff",
      timerFont: "Outfit",
      titleSize: 50,
      titleColor: "rgba(255, 255, 255, 0.8)",
      titleFont: "Outfit",
      notesSize: 50,
      notesColor: "#ffffff",
      notesFont: "Outfit",
      clockSize: 50,
      clockColor: "rgba(255, 255, 255, 0.83)",
      barColor: "#3b82f6",
      barHeight: 50,
      background: {
        type: "color",            // "color", "gradient", "image", "video", "animation"
        color: "#000000",
        color2: "#1e3a8a",
        angle: 160,
        file: "",
        animation: "aurora",
        dim: 0,
        blur: 0
      }
    },
    visibility: {
      showTimer: true,
      showBar: true,
      showClock: false,
      showTitle: true,
      showNotes: true
    },
    focusMode: {
      enabled: false,
      focusedItem: "timer" // Options: "timer", "notes", "title"
    },
    wrapUp: {
      yellowMs: 60000, 
      redMs: 30000,
      flashOnRed: true,
      flashOnOvertime: true,
      soundOnYellow: false,
      soundOnRed: true
    },
    securityPin: Math.floor(1000 + Math.random() * 9000).toString(), // Generate random 4-digit PIN
    requirePinController: true,  // Whether remote controllers need PIN auth
    requirePinProjector: true,   // Whether remote projectors need PIN auth
    blockedDevices: [],
    loginHours: 24,              // How long a device stays signed in after the PIN
    networkAddress: "",          // Preferred address; empty picks automatically
    messages: [],                // Library of pre-written stage messages
    activeMessageId: null        // ID of the currently active message (if any)
  },
  localUrl: "",                                  // For other devices; empty when offline
  hostUrl: "http://127.0.0.1:8321"               // For windows on this computer
};

function loadConfig() {
  try {
    config = loadConfigFile(configPath, config);
  } catch (err) {
    console.error('Error loading config:', err);
  }
}

function saveConfig() {
  try {
    saveConfigFile(configPath, config);
    return { ok: true };
  } catch (err) {
    console.error('Error saving config:', err);
    return { ok: false, error: `Could not write the settings file: ${err.message}` };
  }
}

function setProjectorNotes(notes) {
  customNotes = notes || "";
  broadcast("timer:notes", { notes: customNotes });
}

function applySettingsUpdate(settings = {}) {
  const previousActiveMessageId = config.settings.activeMessageId || null;
  // The event countdown is only changed through its own, checked, command.
  const { eventCountdown, ...changes } = settings;
  config.settings = { ...config.settings, ...changes };

  let itemMoved = false;
  if (Array.isArray(settings.playlists)) {
    config.settings.playlists = ensureItemIds(settings.playlists);
    itemMoved = timer.playlistChanged(config.settings.playlists);
  }

  if (
    Object.prototype.hasOwnProperty.call(settings, 'messages') ||
    Object.prototype.hasOwnProperty.call(settings, 'activeMessageId')
  ) {
    const messages = Array.isArray(config.settings.messages) ? config.settings.messages : [];
    const activeMessageId = config.settings.activeMessageId || null;
    const activeMessage = activeMessageId ? messages.find(message => message.id === activeMessageId) : null;

    if (activeMessage) {
      setProjectorNotes(activeMessage);
    } else {
      config.settings.activeMessageId = null;
      if (previousActiveMessageId) {
        setProjectorNotes("");
      }
    }
  }

  const result = saveConfig();
  if (Object.prototype.hasOwnProperty.call(settings, 'networkAddress')) refreshNetwork();
  broadcast('timer:configUpdate', config);
  // A paused timer sends no ticks, so push the new position now.
  if (itemMoved) broadcast('timer:update', getTimerState());

  if (Object.prototype.hasOwnProperty.call(settings, 'ndiEnabled')) {
    ndiOutput.setEnabled(config.settings.ndiEnabled);
  }

  return result;
}

function savePreset(preset) {
  config.customPresets.push(preset);
  const result = saveConfig();
  broadcast('timer:configUpdate', config);
  return result;
}

function deletePreset(id) {
  config.customPresets = config.customPresets.filter(p => p.id !== id);
  const result = saveConfig();
  broadcast('timer:configUpdate', config);
  return result;
}

function blockDevice(socketId, deviceId) {
  if (deviceId && !config.settings.blockedDevices.includes(deviceId)) {
    config.settings.blockedDevices.push(deviceId);
  }
  const result = saveConfig();
  logins.revokeDevice(deviceId);
  const target = io.sockets.sockets.get(socketId);
  if (target) {
    target.emit('auth:error', 'Access revoked by production director');
    target.disconnect(true);
  }
  broadcast('timer:configUpdate', config);
  broadcastDevices();
  return result;
}

function unblockDevice(deviceId) {
  config.settings.blockedDevices = config.settings.blockedDevices.filter(id => id !== deviceId);
  const result = saveConfig();
  broadcast('timer:configUpdate', config);
  broadcastDevices();
  return result;
}

// Initial Load
loadConfig();

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
  process.exit(0);
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
});

/* ---------------- PIN PRIVACY ---------------- */
// Only authenticated controllers may see the security PIN.
const CONTROLLER_ROOM = 'controllers';

function getPublicConfig() {
  const { securityPin, ...settings } = config.settings;
  // Of the saved countdowns, devices that have not unlocked see only the live one.
  const { items = [], liveId = null } = settings.eventCountdown || {};
  const eventCountdown = { items: items.filter((item) => item.id === liveId), liveId };
  return { ...config, settings: { ...settings, eventCountdown } };
}

/* ---------------- PIN ATTEMPT LIMIT ---------------- */
// A 4-digit PIN is guessable without a cap. The overall cap covers guessers who
// switch addresses. Public tunnel visitors may all share one local address.
const PIN_ATTEMPT_WINDOW_MS = 5 * 60 * 1000;
const MAX_PIN_FAILURES_PER_IP = 5;
const MAX_PIN_FAILURES_TOTAL = 20;
let pinFailures = []; // { ip, at }

function getPinLockoutMs(ip) {
  const now = Date.now();
  pinFailures = pinFailures.filter(failure => now - failure.at < PIN_ATTEMPT_WINDOW_MS);
  const fromIp = pinFailures.filter(failure => failure.ip === ip);

  let blockingFailure = null;
  if (fromIp.length >= MAX_PIN_FAILURES_PER_IP) blockingFailure = fromIp[0];
  else if (pinFailures.length >= MAX_PIN_FAILURES_TOTAL) blockingFailure = pinFailures[0];

  return blockingFailure ? blockingFailure.at + PIN_ATTEMPT_WINDOW_MS - now : 0;
}

/* ---------------- SERVER SETUP ---------------- */
const preferredPort = 8321;
// Null while there is no network.
let serverUrl = null;
let serverStarted = false;
let network = { addresses: [], address: null, reachable: false, checkedAt: null };
const NETWORK_CHECK_MS = 5000;

// Addresses change when Wi-Fi does, so links and QR codes follow.
function refreshNetwork() {
  const addresses = listAddresses(os.networkInterfaces());
  const address = pickAddress(addresses, config.settings.networkAddress);
  const url = address ? `http://${address}:${activePort}` : null;
  const changed = url !== serverUrl;
  serverUrl = url;
  config.localUrl = url || '';
  config.hostUrl = `http://127.0.0.1:${activePort}`;
  if (changed) broadcast('timer:configUpdate', config);

  const report = (reachable) => {
    network = { addresses, address, reachable, checkedAt: Date.now() };
    broadcast('timer:network', network);
  };
  if (!url || !serverStarted) return report(false);
  // Confirms the server answers there; it cannot see a firewall in between.
  http.get(`${url}/health`, { timeout: 2000 }, (response) => {
    response.resume();
    report(response.statusCode === 200);
  }).on('timeout', function () {
    this.destroy();
  }).on('error', () => report(false));
}

const logins = createLoginSessions(path.join(app.getPath('userData'), 'logins.json'), {
  getHours: () => config.settings.loginHours,
});

const expressApp = express();
const server = http.createServer(expressApp);
const io = new Server(server);
server.on('error', (err) => {
  if (serverStarted) {
    console.error('Remote control server error:', err);
  }
});
const controllerOutPath = path.join(__dirname, 'controller', 'controller', 'out');
const hasControllerBuild = fs.existsSync(path.join(controllerOutPath, 'index.html'));

expressApp.get('/health', (request, response) => response.send('ok'));

// Uploaded backgrounds and sounds
expressApp.post('/media', media.upload);
expressApp.use('/media', express.static(mediaDir, {
  setHeaders: (response) => response.setHeader('X-Content-Type-Options', 'nosniff'),
}));

// Serve project files for remote web clients
if (hasControllerBuild) {
  expressApp.use(express.static(controllerOutPath));
}
expressApp.use(express.static(__dirname));

// Route root to renderer.html
expressApp.get('/', (req, res) => {
  if (hasControllerBuild) {
    res.sendFile(path.join(controllerOutPath, 'index.html'));
  } else {
    res.sendFile(path.join(__dirname, 'renderer.html'));
  }
});

expressApp.get('/countdown', (request, response) => {
  response.sendFile(path.join(__dirname, 'countdown.html'));
});

// Route for remote viewer
expressApp.get('/projector', (req, res) => {
  res.sendFile(path.join(__dirname, 'projector.html'));
});

function broadcastDevices() {
  const deviceList = Array.from(remoteDevices.values());
  mainWindow?.webContents.send('timer:devicesUpdate', deviceList);
  io.to(CONTROLLER_ROOM).emit('timer:devicesUpdate', deviceList);
}

io.on('connection', (socket) => {
  const isController = () => socket.data.role === 'controller';
  const getClientConfig = () => (isController() ? config : getPublicConfig());

  // 3. Registry Initial Entry (Visible even before login)
  const currentDevice = {
    id: socket.id,
    deviceId: 'anonymous',
    userAgent: socket.handshake.headers['user-agent'] || 'Unknown-Device',
    ip: socket.handshake.address,
    isAuthenticated: false,
    connectedAt: new Date().toISOString()
  };
  remoteDevices.set(socket.id, currentDevice);
  broadcastDevices();

    socket.emit('timer:state', getTimerState({
      config: getPublicConfig(),
      projectorStatus: projector.getStatus(), // Add initial hardware status
      ndiStatus: ndiOutput.getStatus()
    }));

    socket.on('timer:controlProjector', async (action, incomingData) => {
      if (!isController()) return socket.emit('auth:error', 'Authentication required');
      
      const data = incomingData || {};
      console.log(`[Remote] Projector Command: ${action}`, data);
      let success = false;
      const displayId = data.displayId;

      if (displayId && (action === 'open' || action === 'setDisplay') && eventOutput.occupies(displayId)) {
        return socket.emit('timer:controlResult', { action, success: false });
      }

      switch (action) {
        case 'open':
          projector.open(displayId);
          projector.keepOnScreen();
          success = true;
          break;
        case 'close':
          projector.close();
          success = true;
          break;
        case 'fullscreen':
          projector.toggleFullscreen();
          success = true;
          break;
        case 'reload':
          projector.reload();
          success = true;
          break;
        case 'focus': // Changed from bringToFront to match renderer
          projector.bringToFront();
          success = true;
          break;
        case 'setDisplay':
          if (displayId) {
            projector.open(displayId);
            projector.keepOnScreen();
            success = true;
          }
          break;
      }
      
      // Return result to the specific remote client for toast feedback
      socket.emit('timer:controlResult', { action, success });
    });

  socket.on('register', ({ pin, token, deviceId, userAgent, clientType }) => {
    // 1. Mandatory Identity Update (Even for blocked devices)
    const dev = remoteDevices.get(socket.id);
    if (dev) {
      dev.deviceId = deviceId || dev.deviceId;
      dev.userAgent = userAgent || dev.userAgent;
      dev.clientType = clientType || 'controller';
      remoteDevices.set(socket.id, dev);
    }

    // 2. Blacklist Check
    if (config.settings.blockedDevices?.includes(deviceId)) {
      broadcastDevices();
      return socket.emit('registered', { success: false, error: 'Access Blocked' });
    }

    // 3. Authentication — check if PIN is required for this client type
    const role = clientType === 'projector' ? 'projector' : 'controller';
    const pinRequired = role === 'controller'
      ? config.settings.requirePinController
      : config.settings.requirePinProjector;

    const ip = socket.handshake.address;
    // A device that already entered the PIN shows its token instead.
    const remembered = Boolean(token) && logins.verify(token, deviceId, role);
    const lockoutMs = pinRequired && !remembered ? getPinLockoutMs(ip) : 0;
    const isSuccess = !pinRequired || remembered || (!lockoutMs && pin === config.settings.securityPin);
    if (pinRequired && !lockoutMs && !isSuccess && pin) {
      pinFailures.push({ ip, at: Date.now() });
    }

    if (isSuccess) {
      socket.data.role = role;
      const issued = pinRequired && !remembered ? logins.issue(deviceId, role) : undefined;
      socket.emit('registered', { success: true, token: issued });
      if (role === 'controller') {
        socket.join(CONTROLLER_ROOM);
        // State fetched before login had no PIN, so send the full config now.
        socket.emit('timer:configUpdate', config);
        socket.emit('timer:network', network);
      } else {
        socket.leave(CONTROLLER_ROOM);
      }
    } else {
      const minutes = Math.ceil(lockoutMs / 60000);
      // An old login is not a wrong PIN, so it just asks again.
      const error = lockoutMs
        ? `Too many wrong PIN attempts. Try again in ${minutes} min.`
        : pin ? 'Invalid PIN' : '';
      socket.emit('registered', { success: false, error });
    }

    // 4. Update Auth Status for Monitor
    if (dev) {
      dev.isAuthenticated = isSuccess;
      remoteDevices.set(socket.id, dev);
    }
    
    broadcastDevices();
  });

  socket.on('disconnect', () => {
    if (remoteDevices.has(socket.id)) {
      remoteDevices.delete(socket.id);
      broadcastDevices();
    }
  });

  socket.on('timer:start', (data) => {
    if (!isController()) return socket.emit('auth:error', 'Authentication required');
    
    const ms = (typeof data === 'object' && data !== null) ? data.ms : data;
    const wrapUp = (typeof data === 'object' && data !== null) ? data.wrapUp : null;
    const index = (typeof data === 'object' && data !== null) ? data.index : -1;
    const title = (typeof data === 'object' && data !== null) ? data.title : "";
    const notes = (typeof data === 'object' && data !== null) ? data.notes : "";

    if (title) {
      customTitle = title;
      broadcast('timer:title', { title });
    }
    if (notes !== undefined) {
      customNotes = notes;
      broadcast('timer:notes', { notes });
    }

    timer.start(ms, wrapUp, index);
  });

  socket.on('timer:pause', () => {
    if (!isController()) return socket.emit('auth:error', 'Authentication required');
    timer.pause();
  });

  socket.on('timer:resume', () => {
    if (!isController()) return socket.emit('auth:error', 'Authentication required');
    timer.resume();
  });

  socket.on('timer:reset', () => {
    if (!isController()) return socket.emit('auth:error', 'Authentication required');
    timer.reset();
  });

  socket.on('timer:seek', (ms) => {
    if (!isController()) return socket.emit('auth:error', 'Authentication required');
    timer.seek(ms);
  });

  socket.on('timer:setTitle', (title) => {
    if (!isController()) return socket.emit('auth:error', 'Authentication required');
    customTitle = title || "";
    broadcast("timer:title", { title: customTitle });
  });

  socket.on('timer:getState', (callback) => {
    const state = getTimerState({
      config: getClientConfig(),
      projectorStatus: projector.getStatus(),
      ndiStatus: ndiOutput.getStatus(),
      authRequired: !socket.data.role
    });

    // 1. Support Socket.io Callback pattern (Modern)
    if (typeof callback === 'function') {
      callback(state);
    }
    
    // 2. Support Separate Event pattern (Backwards compatibility with current renderer)
    socket.emit('timer:state', state);
  });

  // Runs a change for an unlocked controller and tells it how that went.
  const onChange = (event, run) => {
    socket.on(event, (payload, reply) => {
      const respond = typeof reply === 'function' ? reply : () => {};
      if (!isController()) {
        respond({ ok: false, error: 'Authentication required' });
        return socket.emit('auth:error', 'Authentication required');
      }
      respond(run(payload));
    });
  };

  Object.entries(mediaActions).forEach(([event, run]) => onChange(event, run));
  onChange('timer:savePreset', savePreset);
  onChange('timer:deletePreset', deletePreset);
  onChange('timer:saveSettings', applySettingsUpdate);
  onChange('event:save', eventOutput.update);
  onChange('event:output', eventOutput.control);
  socket.on('event:getState', (reply) => typeof reply === 'function' && reply(eventOutput.getView()));
  socket.on('event:getStatus', (reply) => typeof reply === 'function' && reply(getEventStatus()));
  onChange('timer:blockDevice', ({ socketId, deviceId }) => blockDevice(socketId, deviceId));
  onChange('timer:unblockDevice', unblockDevice);

  socket.on('timer:refreshPin', (callback) => {
    if (!isController()) return socket.emit('auth:error', 'Authentication required');
    const newPin = refreshSecurityPin();
    if (typeof callback === 'function') callback(newPin);
  });

  socket.on('timer:identify', ({ deviceId, userAgent }) => {
    const dev = remoteDevices.get(socket.id);
    if (dev) {
      dev.deviceId = deviceId || dev.deviceId;
      dev.userAgent = userAgent || dev.userAgent;
      remoteDevices.set(socket.id, dev);
      broadcastDevices();
    }
  });

  const controls = {
    'timer:signOutAll': () => signOutRemotes('Signed out. Enter the PIN again.'),
    'timer:flash': getAttention,
    'timer:stopFlash': stopAttention,
    'timer:skipTransition': () => timer.skipTransition(),
    'timer:toggleHold': () => timer.toggleHold(),
    'timer:previewTransition': () => broadcast('timer:previewTransition'),
  };
  Object.entries(controls).forEach(([event, run]) => {
    socket.on(event, (payload) => {
      if (!isController()) return socket.emit('auth:error', 'Authentication required');
      run(payload);
    });
  });

  socket.on('timer:setNotes', (notes) => {
    if (!isController()) return socket.emit('auth:error', 'Authentication required');
    setProjectorNotes(notes);
  });

  socket.on('timer:getDevices', () => {
    // Controllers ask for this while still logging in. An auth:error here would
    // make them discard the saved PIN, so ignore it; login broadcasts the list.
    if (!isController()) return;
    socket.emit('timer:devicesUpdate', Array.from(remoteDevices.values()));
  });

  socket.on('timer:startTunnel', async () => {
    if (!isController()) return socket.emit('auth:error', 'Authentication required');
    if (activeTunnelProcess) {
      return socket.emit('timer:tunnelResult', { success: true, url: config.tunnelUrl });
    }
    try {
      activeTunnelProcess = spawn('npx', ['-y', 'tunnelmole', String(activePort)]);
      let tunnelUrl = null;
      activeTunnelProcess.stdout.on('data', (data) => {
        const output = data.toString();
        const match = output.match(/https:\/\/[a-z0-9-]+\.tunnelmole\.net/);
        if (match && !tunnelUrl) {
          tunnelUrl = match[0];
          config.tunnelUrl = tunnelUrl;
          broadcast('timer:configUpdate', config);
          saveConfig();
          socket.emit('timer:tunnelResult', { success: true, url: tunnelUrl });
        }
      });
      activeTunnelProcess.on('close', () => {
        activeTunnelProcess = null;
        config.tunnelUrl = null;
        broadcast('timer:configUpdate', config);
        saveConfig();
      });
      setTimeout(() => {
        if (!tunnelUrl) {
          if (activeTunnelProcess) activeTunnelProcess.kill();
          socket.emit('timer:tunnelResult', { success: false, error: 'Tunnel timeout' });
        }
      }, 20000);
    } catch (err) {
      socket.emit('timer:tunnelResult', { success: false, error: err.message });
    }
  });

  socket.on('timer:stopTunnel', () => {
    if (!isController()) return socket.emit('auth:error', 'Authentication required');
    if (activeTunnelProcess) {
      activeTunnelProcess.kill();
      activeTunnelProcess = null;
      config.tunnelUrl = null;
      broadcast('timer:configUpdate', config);
      saveConfig();
    }
    socket.emit('timer:tunnelStopped');
  });

});

function listenOnPort(port) {
  return new Promise((resolve, reject) => {
    const handleError = (err) => {
      server.off('listening', handleListening);
      reject(err);
    };

    const handleListening = () => {
      server.off('error', handleError);
      resolve(port);
    };

    server.once('error', handleError);
    server.once('listening', handleListening);
    server.listen(port);
  });
}

async function startRemoteServer() {
  const maxFallbackPort = preferredPort + 20;

  for (let port = preferredPort; port <= maxFallbackPort; port += 1) {
    try {
      const listeningPort = await listenOnPort(port);
      activePort = listeningPort;
      serverStarted = true;
      refreshNetwork();
      setInterval(refreshNetwork, NETWORK_CHECK_MS);
      console.log(`Remote control server running at ${serverUrl || config.hostUrl}`);
      console.log(`-------------------------------------------`);
      console.log(`SECURITY PIN: ${config.settings.securityPin}`);
      console.log(`-------------------------------------------`);
      return true;
    } catch (err) {
      if (err.code === 'EADDRINUSE' && port < maxFallbackPort) {
        console.warn(`Port ${port} is busy; trying ${port + 1}.`);
        continue;
      }

      console.error('Remote control server failed to start:', err);
      return false;
    }
  }

  return false;
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    fullscreen: true,
    frame: true,
    autoHideMenuBar: true,
    backgroundColor: '#1414147d',
    icon: appIconPath,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (serverStarted && hasControllerBuild) {
    // Loopback works whatever the network is doing.
    mainWindow.loadURL(config.hostUrl);
  } else {
    mainWindow.loadFile('renderer.html');
  }

  // Send server info to local renderer when ready
  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.send('server:info', { url: serverUrl || config.hostUrl });
  });

    mainWindow.on('closed', () => {
    mainWindow = null;
    // The hidden NDI window would otherwise keep the app running.
    ndiOutput.setEnabled(false);

    projector.close();
    eventOutput.stop();
  });
}

// The countdown goes first, so the projector never moves onto a display it keeps.
function handleDisplaysChanged() {
  eventWindow.displaysChanged();
  projector.displaysChanged();
  broadcastEventStatus();
}

app.whenReady().then(async () => {
  if (process.platform === 'darwin' && app.dock && fs.existsSync(appIconPng)) {
    app.dock.setIcon(nativeImage.createFromPath(appIconPng));
  }

  await startRemoteServer();
  updates = setupUpdates({ app, ipcMain, shell, getMainWindow: () => mainWindow, getTimerState });
  createMainWindow();
  projector.open();
  ndiOutput.setEnabled(config.settings.ndiEnabled);
  eventOutput.start();

  // Listen for display changes (e.g. plugging in a monitor)
  screen.on('display-added', handleDisplaysChanged);
  screen.on('display-removed', handleDisplaysChanged);
  screen.on('display-metrics-changed', handleDisplaysChanged);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
      projector.open();
      ndiOutput.setEnabled(config.settings.ndiEnabled);
      eventOutput.start();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

/* ---------------- TIMER LOGIC ---------------- */
function broadcast(channel, data) {
  // Update Electron windows (Local)
  BrowserWindow.getAllWindows().forEach((win) => {
    if (win.isDestroyed()) return;
    win.webContents.send(channel, data);
  });

  // Update Socket.io clients (Remote)
  if (channel === 'timer:update') {
    updates?.timerChanged();
    io.emit('timer:update', data);
  } else if (channel === 'timer:title') {
    io.emit('timer:title', data);
  } else if (channel === 'timer:finished') {
    io.emit('timer:finished', data);
  } else if (channel === 'timer:configUpdate') {
    io.to(CONTROLLER_ROOM).emit('timer:configUpdate', data);
    io.except(CONTROLLER_ROOM).emit('timer:configUpdate', getPublicConfig());
  } else if (channel === 'timer:notes') {
    io.emit('timer:notes', data);
  } else if (channel === 'timer:flash') {
    io.emit('timer:flash', data);
  } else if (channel === 'timer:previewTransition') {
    io.emit('timer:previewTransition');
  } else if (channel === 'timer:projectorStatus') {
    // Broadcast hardware status to all remote controllers
    io.emit('timer:projectorStatus', data);
  } else if (channel === 'timer:network') {
    io.to(CONTROLLER_ROOM).emit('timer:network', data);
  } else if (channel === 'event:update' || channel === 'event:status') {
    io.emit(channel, data);
  } else if (channel === 'timer:ndiStatus') {
    io.emit('timer:ndiStatus', data);
  }
}

/* ---------------- PROJECTOR STATUS MONITORING ---------------- */
ipcMain.on('projector:visibility', (event, visible) => {
  projector.setPageVisible(event.sender, visible);
  eventWindow.setPageVisible(event.sender, visible);
});

ipcMain.handle('event:getState', () => eventOutput.getView());
ipcMain.handle('event:getStatus', () => getEventStatus());
ipcMain.handle('event:save', (event, change) => eventOutput.update(change));
ipcMain.handle('event:output', (event, command) => eventOutput.control(command));

function requestSpeech(text) {
  const phrase = String(text || '').trim();
  if (!phrase || !config.settings.ttsEnabled) return;
  broadcast('timer:speak', { text: phrase });
}

function announcePlaylistItem(index) {
  if (!config.settings.readPlaylistTitle) return;
  if (index < 0) return;

  const itemTitle = config.settings.playlists?.[index]?.title || getRunningItemTitle();
  requestSpeech(itemTitle);
}

// The sockets stay connected, so the device can enter the PIN again straight away.
function signOutRemotes(message) {
  logins.revokeAll();
  io.sockets.sockets.forEach((socket) => {
    const role = socket.data.role;
    const pinRequired = role === 'controller' ? config.settings.requirePinController : config.settings.requirePinProjector;
    if (!role || !pinRequired) return;
    socket.data.role = null;
    socket.leave(CONTROLLER_ROOM);
    const device = remoteDevices.get(socket.id);
    if (device) device.isAuthenticated = false;
    socket.emit('auth:error', message);
  });
  broadcastDevices();
}

function refreshSecurityPin() {
  const newPin = Math.floor(1000 + Math.random() * 9000).toString();
  config.settings.securityPin = newPin;
  pinFailures = [];
  saveConfig();

  signOutRemotes('Security code has been refreshed. Please re-authenticate.');

  broadcast('timer:configUpdate', config);
  broadcastDevices();

  console.log(`-------------------------------------------`);
  console.log(`SECURITY PIN REFRESHED: ${newPin}`);
  console.log(`-------------------------------------------`);

  return newPin;
}

function getTimerState(extra = {}) {
  return {
    ...timer.getState(),
    customTitle,
    customNotes,
    currentTitle: getRunningItemTitle(),
    attention: activeAttention,
    network,
    ...extra
  };
}

function getRunningItemTitle() {
  const { currentPlaylistIndex } = timer.getState();
  return config.settings.playlists?.[currentPlaylistIndex]?.title ?? customTitle;
}

const timer = createTimerEngine({
  getSettings: () => config.settings,
  onUpdate: () => broadcast('timer:update', getTimerState()),
  onFinished: () => broadcast('timer:finished', {}),
  onStart: announcePlaylistItem,
  onAdvance: (item) => {
    customTitle = item.title || "";
    setProjectorNotes(item.notes || "");
  },
  onRunningChange: () => projector.keepOnScreen(),
});

ipcMain.handle('timer:start', (event, data) => {
  const ms = (typeof data === 'object' && data !== null) ? data.ms : data;
  const wrapUp = (typeof data === 'object' && data !== null) ? data.wrapUp : null;
  const index = (typeof data === 'object' && data !== null) ? data.index : -1;
  const title = (typeof data === 'object' && data !== null) ? data.title : "";
  const notes = (typeof data === 'object' && data !== null) ? data.notes : "";
  
  if (title) customTitle = title;
  if (notes !== undefined) customNotes = notes;
  
  timer.start(ms, wrapUp, index);
});

ipcMain.handle('timer:pause', () => {
  timer.pause();
});

ipcMain.handle('timer:resume', () => {
  timer.resume();
});

ipcMain.handle('timer:reset', () => {
  timer.reset();
});

ipcMain.handle('timer:seek', (event, ms) => {
  timer.seek(ms);
});

// The effect running now, so screens that join or reload can show and stop it.
let activeAttention = null;
let attentionTimeout = null;

function getAttention(options) {
  clearTimeout(attentionTimeout);
  activeAttention = normalizeAttention(options, config.settings.attention);
  broadcast('timer:flash', activeAttention);
  if (activeAttention.durationSec) {
    attentionTimeout = setTimeout(() => { activeAttention = null; }, activeAttention.durationSec * 1000);
  }
}

function stopAttention() {
  clearTimeout(attentionTimeout);
  activeAttention = null;
  broadcast('timer:flash', { stop: true });
}

Object.entries(mediaActions).forEach(([channel, run]) => {
  ipcMain.handle(channel, (event, payload) => run(payload));
});
ipcMain.handle('timer:signOutAll', () => signOutRemotes('Signed out. Enter the PIN again.'));
ipcMain.handle('app:openExternal', (event, url) => {
  if (/^https?:\/\//i.test(String(url))) return shell.openExternal(url);
});
ipcMain.handle('timer:flash', (event, options) => getAttention(options));
ipcMain.handle('timer:stopFlash', () => stopAttention());
ipcMain.handle('timer:skipTransition', () => timer.skipTransition());
ipcMain.handle('timer:toggleHold', () => timer.toggleHold());
ipcMain.handle('timer:previewTransition', () => broadcast('timer:previewTransition'));

ipcMain.handle("timer:getState", () => getTimerState({
  config,
  projectorStatus: projector.getStatus(),
  ndiStatus: ndiOutput.getStatus()
}));

// Pages served over plain HTTP have no clipboard API, so the app writes it here.
ipcMain.handle('clipboard:write', (event, text) => {
  clipboard.writeText(String(text));
  return true;
});

ipcMain.handle("timer:savePreset", (event, preset) => savePreset(preset));
ipcMain.handle("timer:deletePreset", (event, id) => deletePreset(id));

ipcMain.handle("timer:setTitle", (event, title) => {
  customTitle = title || "";
  broadcast("timer:title", { title: customTitle });
});
ipcMain.handle('timer:saveSettings', (event, settings) => applySettingsUpdate(settings));

ipcMain.handle("timer:setNotes", (event, notes) => {
  setProjectorNotes(notes);
});

ipcMain.handle('timer:controlProjector', (event, action, data) => {
  const displayId = data?.displayId;
  if (displayId && (action === 'open' || action === 'setDisplay') && eventOutput.occupies(displayId)) return false;

  if (action === 'open') {
    projector.open(displayId);
    projector.keepOnScreen();
    return true;
  }

  if (!projector.exists()) {
    if (action === 'setDisplay' && displayId) {
      projector.open(displayId);
      return true;
    }
    return false;
  }

  switch (action) {
    case 'close':
      projector.close();
      return true;
    case 'fullscreen':
      projector.toggleFullscreen();
      return true;
    case 'reload':
      projector.reload();
      return true;
    case 'focus':
      projector.bringToFront();
      return true;
    case 'setDisplay':
      if (displayId) {
        projector.open(displayId);
        projector.keepOnScreen();
        return true;
      }
      break;
  }
  return false;
});

// TUNNEL CONTROL IPCs
ipcMain.handle('timer:startTunnel', async () => {
  if (activeTunnelProcess) return config.tunnelUrl;

  return new Promise((resolve, reject) => {
    console.log(`Starting Tunnelmole for port ${activePort}...`);
    // We use npx to ensure we use the local version without global install
    activeTunnelProcess = spawn('npx', ['-y', 'tunnelmole', String(activePort)]);

    let tunnelUrl = null;

    activeTunnelProcess.stdout.on('data', (data) => {
      const output = data.toString();
      console.log('TM Data:', output);
      const match = output.match(/https:\/\/[a-z0-9-]+\.tunnelmole\.net/);
      if (match && !tunnelUrl) {
        tunnelUrl = match[0];
        config.tunnelUrl = tunnelUrl;
        broadcast('timer:configUpdate', config);
        saveConfig();
        resolve(tunnelUrl);
      }
    });

    activeTunnelProcess.stderr.on('data', (data) => {
      console.error('TM Error:', data.toString());
    });

    activeTunnelProcess.on('close', (code) => {
      console.log(`Tunnelmole exited with code ${code}`);
      activeTunnelProcess = null;
      config.tunnelUrl = null;
      broadcast('timer:configUpdate', config);
      saveConfig();
    });

    setTimeout(() => {
      if (!tunnelUrl) {
        if (activeTunnelProcess) activeTunnelProcess.kill();
        reject(new Error('Tunnel timeout'));
      }
    }, 20000);
  });
});

ipcMain.handle('timer:stopTunnel', () => {
  if (activeTunnelProcess) {
    activeTunnelProcess.kill();
    activeTunnelProcess = null;
    config.tunnelUrl = null;
    broadcast('timer:configUpdate', config);
    saveConfig();
    return true;
  }
  return false;
});

// DEVICE AUTHORITY IPCs
ipcMain.handle('timer:blockDevice', (event, { socketId, deviceId }) => blockDevice(socketId, deviceId));
ipcMain.handle('timer:unblockDevice', (event, deviceId) => unblockDevice(deviceId));

ipcMain.handle('timer:refreshPin', () => {
  return refreshSecurityPin();
});

ipcMain.handle('timer:getDevices', () => {
  return Array.from(remoteDevices.values());
});

process.on('exit', () => {
  if (activeTunnelProcess) activeTunnelProcess.kill();
});

// SAFETY ENGINE: Prevent "Uncaught Exception" crashes from network blips
process.on('uncaughtException', (err) => {
  console.error('CRITICAL: Uncaught Exception caught by Safety Engine:', err);
  // We log but don't quit to keep the timer running during production
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('CRITICAL: Unhandled Rejection at:', promise, 'reason:', reason);
});
