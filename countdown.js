/**
 * The event countdown page: shown in its own window, sent over NDI and served to
 * remote viewers at /countdown.
 */
(function (root) {
  const pad = (number) => String(number).padStart(2, '0');

  // Leading units are dropped as they reach zero: "7d 01:11:09", "01:11:09", "11:09".
  function formatRemaining(ms) {
    const total = Math.ceil(Math.max(0, ms) / 1000);
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const tail = `${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
    if (days) return `${days}d ${pad(hours)}:${tail}`;
    return hours ? `${pad(hours)}:${tail}` : tail;
  }

  // What the screen shows once the time has arrived. `ended` says a video that
  // plays once has finished. Null leaves the numbers up at zero.
  function atZeroScene(atZero, ended = false) {
    const { type = 'none', text = '', file = '', loop = true, after = 'black' } = atZero || {};
    const scene = { media: null, file: '', loop: false, text: '', black: false };
    if (type === 'text') return { ...scene, text };
    if (type === 'image' && file) return { ...scene, media: 'image', file, text };
    if (type !== 'video' || !file) return null;
    if (!ended || loop) return { ...scene, media: 'video', file, loop, black: true };
    if (after === 'frame') return { ...scene, media: 'video', file, black: true };
    if (after === 'text') return { ...scene, text };
    return { ...scene, black: true };
  }

  if (typeof module !== 'undefined') {
    module.exports = { formatRemaining, atZeroScene };
    return;
  }

  const byId = (id) => document.getElementById(id);

  // A remote viewer has no preload bridge, so it talks to the host over the network.
  function connectRemote(onUnlocked) {
    const socket = root.io();
    const form = byId('unlock');
    const remembered = () => localStorage.getItem('projector_session');

    let deviceId = localStorage.getItem('remote_device_id');
    if (!deviceId) {
      deviceId = `dev-${Math.random().toString(36).slice(2, 11)}`;
      localStorage.setItem('remote_device_id', deviceId);
    }
    const register = (proof) =>
      socket.emit('register', { ...proof, clientType: 'projector', deviceId, userAgent: navigator.userAgent });

    socket.on('connect', () => {
      socket.emit('timer:identify', { deviceId, userAgent: navigator.userAgent });
      socket.emit('timer:getState', (state) => {
        if (state?.config?.settings?.requirePinProjector === false) register({ pin: '' });
        else if (remembered()) register({ token: remembered() });
        else form.hidden = false;
      });
    });
    socket.on('registered', (result) => {
      // Kept so a refresh does not ask for the PIN again.
      if (result.token) localStorage.setItem('projector_session', result.token);
      else if (!result.success) localStorage.removeItem('projector_session');
      form.hidden = result.success;
      if (result.error) byId('unlock-message').textContent = result.error;
      if (result.success) onUnlocked();
    });
    socket.on('auth:error', () => {
      localStorage.removeItem('projector_session');
      form.hidden = false;
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      register({ pin: byId('pin').value });
      byId('pin').value = '';
    });

    return {
      getState: () => new Promise((resolve) => socket.emit('event:getState', resolve)),
      onUpdate: (callback) => socket.on('event:update', callback),
    };
  }

  window.addEventListener('DOMContentLoaded', () => {
    const backdrop = root.createBackdrop();
    const container = byId('countdown');
    const label = byId('label');
    const numbers = byId('numbers');
    let view = { phase: 'idle' };

    function size(key, value) {
      return root.DTELayout.boxed(root.DTETextSize.sizeToCss(key, value ?? 50));
    }

    // Shrinks an element until it fits the width it is allowed.
    function fitWidth(element) {
      const available = container.clientWidth * 0.92;
      const width = element.scrollWidth;
      if (width > available) element.style.fontSize = `${(parseFloat(getComputedStyle(element).fontSize) * available) / width}px`;
    }

    const layer = byId('at-zero');
    const message = byId('message');
    let playing = ''; // which at-zero content is up, so updates do not restart it
    let ended = false;
    let media = null;

    function removeMedia() {
      media?.remove();
      media = null;
    }

    function addMedia(scene) {
      const base = location.protocol === 'file:' ? view.hostUrl : '';
      const element = document.createElement(scene.media === 'video' ? 'video' : 'img');
      element.src = `${base}/media/${encodeURIComponent(scene.file)}`;
      layer.prepend(element);
      media = element;
      if (scene.media !== 'video') return;

      Object.assign(element, { loop: scene.loop, playsInline: true });
      element.addEventListener('ended', () => {
        ended = true;
        render();
      });
      // A file that cannot be played counts as finished, so the screen moves on.
      element.addEventListener('error', () => {
        ended = true;
        render();
      });
      // Browsers only allow sound after a tap; a remote viewer plays silently instead.
      element.play().catch(() => {
        element.muted = true;
        element.play().catch(() => {});
      });
    }

    function renderAtZero() {
      const arrived = view.phase === 'finished';
      const key = arrived ? JSON.stringify([view.id, view.targetAt, view.atZero]) : '';
      if (key !== playing) {
        playing = key;
        ended = false;
        removeMedia();
      }
      const scene = arrived ? atZeroScene(view.atZero, ended) : null;
      layer.hidden = !scene;
      document.body.classList.toggle('arrived', Boolean(scene));
      document.body.classList.toggle('blackout', Boolean(scene?.black));
      if (!scene) return removeMedia();

      if (!scene.media) removeMedia();
      else if (!media) addMedia(scene);
      layer.classList.toggle('over-picture', scene.media === 'image');

      const look = view.look || {};
      message.textContent = scene.text;
      message.style.setProperty('--message-size', `calc(${size('titleSize', look.labelSize)} * ${scene.media ? 1 : 2})`);
      Object.assign(message.style, {
        color: look.labelColor || '#ffffff',
        fontFamily: root.DTETextSize.resolveFontStack(look.labelFont),
      });
      root.DTELayout.fitBlock(message, window.innerHeight * 0.8);
    }

    function render() {
      document.body.classList.toggle('idle', view.phase === 'idle');
      if (view.phase === 'idle') return renderAtZero();

      const look = view.look || {};
      const { resolveFontStack } = root.DTETextSize;
      root.DTELayout.setScreenUnits();
      backdrop.apply(look.background, location.protocol === 'file:' ? view.hostUrl : '');
      container.classList.toggle('label-below', view.labelPosition === 'below');

      label.textContent = view.label || '';
      Object.assign(label.style, {
        fontSize: size('titleSize', look.labelSize),
        color: look.labelColor || 'rgba(255, 255, 255, 0.85)',
        fontFamily: resolveFontStack(look.labelFont),
      });

      numbers.textContent = formatRemaining(view.remainingMs);
      Object.assign(numbers.style, {
        fontSize: size('timerSize', look.numberSize),
        color: look.numberColor || '#ffffff',
        fontFamily: resolveFontStack(look.numberFont),
      });
      fitWidth(numbers);
      renderAtZero();
    }

    const show = (next) => {
      view = next || { phase: 'idle' };
      render();
    };

    const api = root.eventAPI || connectRemote(() => api.getState().then(show));
    api.onUpdate(show);
    if (root.eventAPI) api.getState().then(show);
    window.addEventListener('resize', render);
  });
})(this);
