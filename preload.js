const { contextBridge, ipcRenderer } = require('electron');

// Tell the main process when the projector page is covered or uncovered.
if (/\/(projector|countdown)\.html$/.test(window.location.pathname)) {
  const report = () => ipcRenderer.send('projector:visibility', document.visibilityState === 'visible');
  document.addEventListener('visibilitychange', report);
  window.addEventListener('DOMContentLoaded', report);
}

// The event countdown, for its own page and the controller.
contextBridge.exposeInMainWorld('eventAPI', {
  getState: () => ipcRenderer.invoke('event:getState'),
  getStatus: () => ipcRenderer.invoke('event:getStatus'),
  save: (change) => ipcRenderer.invoke('event:save', change),
  control: (command) => ipcRenderer.invoke('event:output', command),
  onUpdate: (cb) => ipcRenderer.on('event:update', (_e, data) => cb(data)),
  onStatus: (cb) => ipcRenderer.on('event:status', (_e, data) => cb(data)),
});

contextBridge.exposeInMainWorld('timerAPI', {
  copyText: (text) => ipcRenderer.invoke('clipboard:write', text),
  start: (ms) => ipcRenderer.invoke('timer:start', ms),
  pause: () => ipcRenderer.invoke('timer:pause'),
  reset: () => ipcRenderer.invoke('timer:reset'),
  resume: () => ipcRenderer.invoke('timer:resume'),
  seek: (ms) => ipcRenderer.invoke('timer:seek', ms),
  setTitle: (title) => ipcRenderer.invoke("timer:setTitle", title),
  onTitle: (cb) => ipcRenderer.on("timer:title", (_e, data) => cb(data)),
  getState: () => ipcRenderer.invoke('timer:getState'),
  onUpdate: (cb) => ipcRenderer.on('timer:update', (_e, data) => cb(data)),
  mediaToken: () => ipcRenderer.invoke('timer:mediaToken'),
  listMedia: () => ipcRenderer.invoke('timer:listMedia'),
  deleteMedia: (name) => ipcRenderer.invoke('timer:deleteMedia', name),
  onNetwork: (cb) => ipcRenderer.on('timer:network', (_e, network) => cb(network)),
  signOutAll: () => ipcRenderer.invoke('timer:signOutAll'),
  openExternal: (url) => ipcRenderer.invoke('app:openExternal', url),
  onFinished: (cb) => ipcRenderer.on('timer:finished', (_e, data) => cb(data)),
  savePreset: (preset) => ipcRenderer.invoke("timer:savePreset", preset),
  deletePreset: (id) => ipcRenderer.invoke("timer:deletePreset", id),
  saveSettings: (settings) => ipcRenderer.invoke("timer:saveSettings", settings),
  setNotes: (notes) => ipcRenderer.invoke("timer:setNotes", notes),
  onConfigUpdate: (cb) => ipcRenderer.on("timer:configUpdate", (_e, data) => cb(data)),
  onNotes: (cb) => ipcRenderer.on("timer:notes", (_e, data) => cb(data)),
  onServerInfo: (cb) => ipcRenderer.on('server:info', (_e, data) => cb(data)),
  startTunnel: () => ipcRenderer.invoke('timer:startTunnel'),
  stopTunnel: () => ipcRenderer.invoke('timer:stopTunnel'),
  blockDevice: (socketId, deviceId) => ipcRenderer.invoke('timer:blockDevice', { socketId, deviceId }),
  unblockDevice: (deviceId) => ipcRenderer.invoke('timer:unblockDevice', deviceId),
  onDevicesUpdate: (cb) => ipcRenderer.on('timer:devicesUpdate', (_e, data) => cb(data)),
  getDevices: () => ipcRenderer.invoke('timer:getDevices'),
  refreshPin: () => ipcRenderer.invoke('timer:refreshPin'),
  flash: (options) => ipcRenderer.invoke('timer:flash', options),
  stopFlash: () => ipcRenderer.invoke('timer:stopFlash'),
  onFlash: (cb) => ipcRenderer.on('timer:flash', (event, options) => cb(options)),
  skipTransition: () => ipcRenderer.invoke('timer:skipTransition'),
  toggleHold: () => ipcRenderer.invoke('timer:toggleHold'),
  previewTransition: () => ipcRenderer.invoke('timer:previewTransition'),
  onPreviewTransition: (cb) => ipcRenderer.on('timer:previewTransition', () => cb()),
  onSpeak: (cb) => ipcRenderer.on('timer:speak', (_e, data) => cb(data)),
  onNdiStatus: (cb) => ipcRenderer.on('timer:ndiStatus', (_e, data) => cb(data)),
  onProjectorStatus: (cb) => ipcRenderer.on('timer:projectorStatus', (_e, data) => cb(data)),
  controlProjector: (action, data) => ipcRenderer.invoke('timer:controlProjector', action, data),
  getUpdateState: () => ipcRenderer.invoke('updates:getState'),
  checkForUpdates: () => ipcRenderer.invoke('updates:check'),
  installUpdate: () => ipcRenderer.invoke('updates:install'),
  onUpdateState: (cb) => {
    const listener = (_e, data) => cb(data);
    ipcRenderer.on('updates:state', listener);
    return () => ipcRenderer.removeListener('updates:state', listener);
  }
});
