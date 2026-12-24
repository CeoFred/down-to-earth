// MM:SS, or H:MM:SS from an hour up.
function timeParts(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const parts = [minutes, totalSeconds % 60].map((part) => String(part).padStart(2, "0"));
  return hours ? [String(hours), ...parts] : parts;
}

function formatTimeHTML(ms) {
  return timeParts(ms).join('<span class="timer-symbol">:</span>');
}

window.addEventListener('DOMContentLoaded', async () => {
  const isRemote = (typeof window.timerAPI === 'undefined');
  
  if (isRemote) {
    if (typeof io === 'undefined') {
      const overlay = document.getElementById('remoteAuthOverlay');
      const title = overlay?.querySelector('h2');
      const message = overlay?.querySelector('p');
      const input = document.getElementById('remotePinInput');
      const submitBtn = document.getElementById('authSubmitBtn');
      const currentPath = window.location.pathname || '/projector';
      const servedUrl = `http://localhost:8321${currentPath.endsWith('/projector.html') ? '/projector' : currentPath}`;

      if (overlay) overlay.style.display = 'flex';
      if (title) title.textContent = 'Projector Not Connected';
      if (message) {
        message.textContent = `This page was opened directly from disk. Start Down to Earth, then open ${servedUrl}.`;
      }
      if (input) input.style.display = 'none';
      if (submitBtn) {
        submitBtn.textContent = 'Waiting for Host App';
        submitBtn.disabled = true;
      }
      return;
    }

    const socket = io();
    window.timerAPI = {
      getState: () => new Promise(resolve => {
        socket.emit('timer:getState', (state) => resolve(state));
      }),
      onUpdate: (cb) => socket.on('timer:update', cb),
      onTitle: (cb) => socket.on('timer:title', cb),
      onNotes: (cb) => socket.on('timer:notes', cb),
      onConfigUpdate: (cb) => socket.on('timer:configUpdate', cb),
      submitPin: (pin) => register({ pin }),
      onAuth: (cb) => socket.on('registered', (res) => {
        // Kept so a refresh does not ask for the PIN again.
        if (res.token) localStorage.setItem('projector_session', res.token);
        else if (!res.success) localStorage.removeItem('projector_session');
        cb(res.success);
      }),
      onFlash: (cb) => socket.on('timer:flash', cb),
      onFinished: (cb) => socket.on('timer:finished', cb),
      onPreviewTransition: (cb) => socket.on('timer:previewTransition', cb)
    };

    const register = (proof) =>
      socket.emit('register', { ...proof, clientType: 'projector', deviceId: getDeviceId(), userAgent: navigator.userAgent });
    socket.on('auth:error', () => {
      localStorage.removeItem('projector_session');
      document.getElementById('remoteAuthOverlay').style.display = 'flex';
    });

    const overlay = document.getElementById('remoteAuthOverlay');
    const pinInput = document.getElementById('remotePinInput');
    const submitBtn = document.getElementById('authSubmitBtn');

    const getDeviceId = () => {
      let id = localStorage.getItem('remote_device_id');
      if (!id) {
        id = 'dev-' + Math.random().toString(36).substr(2, 9);
        localStorage.setItem('remote_device_id', id);
      }
      return id;
    };

    socket.on('connect', () => {
      socket.emit('timer:identify', { deviceId: getDeviceId(), userAgent: navigator.userAgent });
      socket.emit('timer:getState');
    });

    if (submitBtn) {
      submitBtn.onclick = () => window.timerAPI.submitPin(pinInput.value);
    }
    if (pinInput) {
      pinInput.onkeypress = (e) => { if (e.key === 'Enter') window.timerAPI.submitPin(pinInput.value); };
    }

    // Check PIN requirement from current state
    const checkPinRequired = (state) => {
      const pinRequired = state?.config?.settings?.requirePinProjector !== false;
      if (!pinRequired) {
        // Auto-authenticate — no PIN needed
        register({ pin: '' });
      } else if (localStorage.getItem('projector_session')) {
        register({ token: localStorage.getItem('projector_session') });
      } else {
        // Show PIN overlay
        if (overlay) overlay.style.display = 'flex';
      }
    };

    // 1. Listen for broadcast (if it arrives after we set up)
    socket.once('timer:state', checkPinRequired);
    
    // 2. Proactively ask for it (if we missed the broadcast)
    window.timerAPI.getState().then(checkPinRequired);

    window.timerAPI.onAuth((success) => {
      if (success) {
        if (overlay) overlay.style.display = 'none';
        initProjector();
      } else {
        if (overlay) overlay.style.display = 'flex';
        if (pinInput) {
          pinInput.value = '';
          pinInput.style.borderColor = '#ef4444';
          setTimeout(() => pinInput.style.borderColor = 'rgba(255, 255, 255, 0.1)', 1000);
        }
      }
    });
  } else {
    initProjector();
  }

  async function initProjector() {
    const state = await window.timerAPI.getState();
    const label = document.getElementById('label');
    const timeDisplay = document.getElementById('time');
    const titleEl = document.getElementById('title');
    const bgLayer = document.getElementById('bg-layer');
    let lastZone = 'green';
    let audioCtx = null;
    let fitRaf = null;
    let wasOvertime = false;
    let showHadEnded = null;
    let fittedTimeLength = 0;

    const stage = createStage({
      playBeep: (freq, duration) => playBeep(freq, duration),
      fitText: (element, minPx) => {
        if (element.textContent.trim()) fitTextToBox(element, { parent: element, minPx });
      },
    });

    const backdrop = createBackdrop();
    // The projector window is a local file, so uploads come from the host's address.
    const mediaBase = () =>
      location.protocol === 'file:' ? (window.lastConfig || state.config).hostUrl : '';

    // Sounds on this screen, when the alarm is set to play here.
    const soundButton = document.getElementById('enable-sound');
    const playsHere = () => ['projector', 'both'].includes((window.lastConfig || state.config)?.settings?.alarm?.output);
    const offerSound = () => { soundButton.hidden = !(playsHere() && window.DTESounds.isBlocked()); };
    soundButton.onclick = () => window.DTESounds.unlock().then(offerSound);

    function playBeep(freq = 880, duration = 0.15) {
      try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
      } catch (e) { /* Audio Context may be blocked */ }
    }

    function setSegments(remainingMs, totalMs, wrapUp) {
      const greenSeg = document.getElementById('segment-green');
      const yellowSeg = document.getElementById('segment-yellow');
      const redSeg = document.getElementById('segment-red');
      const container = document.querySelector('.progress-container');
      if (!greenSeg || !yellowSeg || !redSeg || !container) return;

      const yellowLimit = wrapUp.yellowMs || 60000;
      const redLimit = wrapUp.redMs || 30000;

      const redMs = Math.min(totalMs, redLimit);
      const yellowMs = Math.max(0, Math.min(totalMs - redMs, yellowLimit - redMs));
      const greenMs = Math.max(0, totalMs - redMs - yellowMs);

      let currentZone = 'green';
      if (remainingMs <= redLimit) currentZone = 'red';
      else if (remainingMs <= yellowLimit) currentZone = 'yellow';

      if (currentZone !== lastZone) {
        if (currentZone === 'yellow' && wrapUp.soundOnYellow) playBeep(440, 0.2); 
        if (currentZone === 'red') {
          if (wrapUp.soundOnRed) playBeep(880, 0.3);
          if (wrapUp.flashOnRed) {
            container.classList.remove('flashing-3x');
            void container.offsetWidth; // Reflow
            container.classList.add('flashing-3x');
          }
        }
        lastZone = currentZone;
      }

      const redFill = Math.max(0, Math.min(redMs, remainingMs));
      const yellowFill = Math.max(0, Math.min(yellowMs, remainingMs - redMs));
      const greenFill = Math.max(0, Math.min(greenMs, remainingMs - redMs - yellowMs));

      const totalPercent = (remainingMs / totalMs) * 100;
      container.style.setProperty('--marker-pos', `${totalPercent}%`);

      greenSeg.style.width = `${(greenFill / totalMs) * 100}%`;
      yellowSeg.style.width = `${(yellowFill / totalMs) * 100}%`;
      redSeg.style.width = `${(redFill / totalMs) * 100}%`;
    }

    function updateProjectorClock() {
      const clockEl = document.getElementById('clock');
      if (!clockEl) return;
      const now = new Date();
      clockEl.textContent = now.toLocaleTimeString('en-US', { 
        hour: 'numeric', 
        minute: '2-digit', 
        second: '2-digit', 
        hour12: true 
      });
    }

    // Shrinks the digits when they would run off the screen, as with H:MM:SS.
    function fitTimeText() {
      if (!timeDisplay || timeDisplay.offsetParent === null) return;
      fittedTimeLength = timeDisplay.textContent.length;
      timeDisplay.style.fontSize = '';
      const focusScale = document.body.classList.contains('focus-timer') ? 1.15 : 1;
      const maxWidth = (window.innerWidth * 0.94) / focusScale;
      const width = timeDisplay.scrollWidth;
      if (width <= maxWidth) return;
      const basePx = parseFloat(getComputedStyle(timeDisplay).fontSize);
      timeDisplay.style.fontSize = `${Math.floor(basePx * (maxWidth / width))}px`;
    }

    function setTimeHTML(html) {
      timeDisplay.innerHTML = html;
      if (timeDisplay.textContent.length !== fittedTimeLength) fitTimeText();
    }

    // The 3, 2, 1 before a delayed timer starts. Silent.
    function renderCountdown(startsInMs) {
      label.style.display = 'none';
      timeDisplay.style.display = 'block';
      setTimeHTML(String(Math.ceil(startsInMs / 1000)));
    }

    function render({ remainingMs, totalMs, isOvertime, overtimeMs, isPaused, isRunning, currentPlaylistIndex, currentTitle, activeWrapUp, isStarting, startsInMs, transition, showEnded }) {
      const config = (window.lastConfig || state.config);
      const vis = config?.settings?.visibility || { showTimer: true, showBar: true, showTitle: true, showNotes: true, showClock: false };
      const wrapUp = activeWrapUp || config?.settings?.wrapUp || { yellowMs: 60000, redMs: 30000, flashOnRed: true, flashOnOvertime: true };

      const clockEl = document.getElementById('clock');
      if (clockEl) clockEl.style.display = vis.showClock && !isStarting ? 'block' : 'none';

      const container = document.querySelector('.progress-container');
      const timerStack = document.querySelector('.timer-stack');

      // Keep the alarm ringing when the show simply moves on or ends.
      if ((wasOvertime && !isOvertime && !showEnded) || (!isRunning && !showEnded)) window.DTESounds.stop();
      wasOvertime = isOvertime;

      // A real transition or countdown always replaces a preview.
      if (stage.isPreviewing() && (isRunning || (stage.isClosing() && !showEnded))) stage.stopPreview();
      // Only when it happens in front of us, not when a screen joins later.
      if (showEnded && showHadEnded === false) stage.playClosing(config);
      showHadEnded = Boolean(showEnded);
      if (transition) stage.show(transition, config, currentPlaylistIndex);
      else if (!stage.isPreviewing()) stage.hide();
      if (stage.renderRundown(config, currentPlaylistIndex ?? -1, !transition && !isStarting)) scheduleLayoutFit();

      if (isOvertime) {
        if (titleEl) titleEl.style.display = 'none';
        if (timerStack) timerStack.style.display = (vis.showTimer || vis.showClock) ? 'flex' : 'none';
        const message = config?.settings?.show?.timeUpMessage ?? "Time's up";
        label.textContent = message;
        label.style.display = vis.showTimer && message ? 'block' : 'none';
        timeDisplay.style.display = vis.showTimer ? 'block' : 'none';
        setTimeHTML(`<span class="timer-symbol">-</span>${formatTimeHTML(overtimeMs)}`);
        timeDisplay.classList.add('overtime');
        timeDisplay.classList.remove('pulsing');
        
        bgLayer.classList.add('overtime');
        bgLayer.classList.remove('urgency');
        timeDisplay.classList.add('overtime-pulse');

        if (wrapUp.flashOnOvertime) {
          container.classList.add('flashing-indefinite');
        }
        
        setSegments(0, totalMs, wrapUp);

      } else {
        if (titleEl) {
          titleEl.style.display = vis.showTitle && !isStarting ? 'block' : 'none';
          if (currentTitle !== undefined) titleEl.textContent = currentTitle;
          scheduleLayoutFit();
        }
        if (timerStack) timerStack.style.display = (vis.showTimer || vis.showClock) ? 'flex' : 'none';
        label.style.display = vis.showTimer ? 'block' : 'none';
        label.textContent = '';
        timeDisplay.style.display = vis.showTimer ? 'block' : 'none';
        if (isStarting) {
          renderCountdown(startsInMs);
        } else {
          setTimeHTML(formatTimeHTML(remainingMs));
        }
        timeDisplay.classList.remove('overtime');
        timeDisplay.classList.remove('overtime-pulse');
        
        bgLayer.classList.remove('overtime');

        // Segment Entrance Animation Trigger
        if (isRunning && !isStarting && remainingMs > 0 && !window.entranceTriggered) {
          window.entranceTriggered = true;
          const wrapper = document.querySelector('.content-wrapper');
          if (wrapper) {
            wrapper.classList.remove('new-segment-entrance');
            void wrapper.offsetWidth; // Force reflow
            wrapper.classList.add('new-segment-entrance');
          }
        } 
        
        // Reset trigger when timer stops or hits overtime (preparing for next segment)
        if (!isRunning || isOvertime) {
          window.entranceTriggered = false;
        }
        if (container) container.classList.remove('flashing-indefinite');

        // Urgency Logic (< 60s)
        if (!isStarting && remainingMs > 0 && remainingMs <= 60000) {
          timeDisplay.classList.add('pulsing');
          bgLayer.classList.add('urgency');
        } else {
          timeDisplay.classList.remove('pulsing');
          bgLayer.classList.remove('urgency');
        }

        // Restore lastZone if we reset to high time
        if (remainingMs > wrapUp.yellowMs) lastZone = 'green';

        // Progress Bar Visibility
        if (container) container.style.display = vis.showBar && !isStarting ? 'flex' : 'none';

        if (totalMs > 0 && !isStarting) {
          setSegments(remainingMs, totalMs, wrapUp);
        } else {
          setSegments(0, 1, wrapUp);
        }
      }
    }

    function updateNotes(notes) {
      const notesContainer = document.getElementById('notes-container');
      const content = document.getElementById('notes-content');
      if (!notesContainer || !content) return;

      const config = (window.lastConfig || state.config);
      const vis = config?.settings?.visibility || { showNotes: true };

      // Reset rich styles
      content.className = '';
      content.style.color = '';
      content.style.fontSize = '';
      document.body.classList.remove('message-focus-notes', 'has-notes');

      if (notes && vis.showNotes) {
        let text = "";
        
        if (typeof notes === 'object') {
          text = notes.text || "";
          if (notes.bold) content.classList.add('msg-bold');
          if (notes.caps) content.classList.add('msg-caps');
          if (notes.flash) content.classList.add('msg-flash');
          if (notes.focus) document.body.classList.add('message-focus-notes');
          if (notes.color) content.style.color = notes.color;
        } else {
          text = notes;
        }

        if (text.trim() !== "") {
          content.textContent = text;
          notesContainer.classList.add('active');
          document.body.classList.add('has-notes');
          scheduleLayoutFit();
        } else {
          notesContainer.classList.remove('active');
          scheduleLayoutFit();
        }
      } else {
        notesContainer.classList.remove('active');
        scheduleLayoutFit();
      }
    }

    function parsePixelValue(value) {
      const parsed = parseFloat(value);
      return Number.isFinite(parsed) ? parsed : 0;
    }

    function fitTextToBox(el, options = {}) {
      if (!el || el.offsetParent === null) return;

      const parent = options.parent || el.parentElement;
      if (!parent) return;

      el.style.fontSize = '';
      const computed = getComputedStyle(el);
      const basePx = parsePixelValue(computed.fontSize);
      if (!basePx) return;

      const minPx = options.minPx || 18;
      const maxPx = options.maxPx || basePx;
      const parentStyle = getComputedStyle(parent);
      const widthPadding = parsePixelValue(parentStyle.paddingLeft) + parsePixelValue(parentStyle.paddingRight);
      const heightPadding = parsePixelValue(parentStyle.paddingTop) + parsePixelValue(parentStyle.paddingBottom);
      const maxWidth = Math.max(1, parent.clientWidth - widthPadding);
      const maxHeight = Math.max(1, (options.maxHeight || parent.clientHeight) - heightPadding);

      let low = minPx;
      let high = Math.min(maxPx, basePx);
      let best = low;

      for (let i = 0; i < 14; i++) {
        const mid = (low + high) / 2;
        el.style.fontSize = `${mid}px`;

        const fitsWidth = el.scrollWidth <= maxWidth + 1;
        const fitsHeight = el.scrollHeight <= maxHeight + 1;

        if (fitsWidth && fitsHeight) {
          best = mid;
          low = mid;
        } else {
          high = mid;
        }
      }

      el.style.fontSize = `${Math.floor(best * 10) / 10}px`;
    }

    function fitTitleText() {
      const title = document.getElementById('title');
      if (!title || title.offsetParent === null || title.textContent.trim() === '') return;
      const maxHeightRatio = document.body.classList.contains('has-notes') ? 0.32 : 0.48;
      fitTextToBox(title, {
        parent: document.querySelector('.content-wrapper') || title,
        maxHeight: window.innerHeight * maxHeightRatio,
        minPx: 20
      });
    }

    function fitNotesText() {
      const content = document.getElementById('notes-content');
      const container = document.getElementById('notes-container');
      if (!content || !container || !container.classList.contains('active')) return;
      fitTextToBox(content, {
        parent: container,
        minPx: 18
      });
    }

    function fitProjectorLayout() {
      fitTimeText();
      fitTitleText();
      fitNotesText();
    }

    function scheduleLayoutFit() {
      if (fitRaf) cancelAnimationFrame(fitRaf);
      fitRaf = requestAnimationFrame(() => {
        fitRaf = null;
        fitProjectorLayout();
        setTimeout(fitProjectorLayout, 80);
      });
    }

    function resolveFontStack(fontName, fallback = 'Outfit') {
      const raw = String(fontName || fallback).trim() || fallback;
      const normalized = raw.replace(/^['"]|['"]$/g, '');
      const key = normalized.toLowerCase();

      const fontStacks = {
        outfit: '"Avenir Next", Avenir, "Trebuchet MS", "Segoe UI", system-ui, -apple-system, sans-serif',
        inter: '"Inter", "Segoe UI", Roboto, Helvetica, Arial, system-ui, -apple-system, sans-serif',
        'system-ui': 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        'ui-monospace': 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace',
        monospace: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace',
        georgia: 'Georgia, "Times New Roman", Times, serif',
        serif: 'Georgia, "Times New Roman", Times, serif',
        oswald: '"Arial Narrow", "Roboto Condensed", Impact, sans-serif-condensed, sans-serif',
        condensed: '"Arial Narrow", "Roboto Condensed", Impact, sans-serif-condensed, sans-serif',
        impact: 'Impact, "Arial Black", "Segoe UI Black", sans-serif',
        heavy: '"Arial Black", Impact, "Segoe UI Black", sans-serif',
        futura: 'Futura, "Avenir Next", Avenir, "Trebuchet MS", sans-serif'
      };

      if (fontStacks[key]) return fontStacks[key];
      if (raw.includes(',')) return raw;
      return `"${normalized.replace(/"/g, '\\"')}", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    }

    function applyAppearance(config) {
      if (!config || !config.settings) return;
      const settings = config.settings;
      
      window.lastConfig = config;

      if (settings.appearance) {
        const app = settings.appearance;
        const root = document.documentElement;
        const size = (key) => window.DTETextSize.sizeToCss(key, app[key]);
        backdrop.apply(app.background, mediaBase());
        root.style.setProperty('--timer-size', size('timerSize'));
        root.style.setProperty('--timer-color', app.timerColor);
        root.style.setProperty('--timer-font', resolveFontStack(app.timerFont));
        root.style.setProperty('--title-size', size('titleSize'));
        root.style.setProperty('--title-color', app.titleColor);
        root.style.setProperty('--title-font', resolveFontStack(app.titleFont, 'Outfit'));
        root.style.setProperty('--notes-size', size('notesSize'));
        root.style.setProperty('--notes-color', app.notesColor);
        root.style.setProperty('--notes-font', resolveFontStack(app.notesFont, 'Outfit'));
        root.style.setProperty('--bar-color', app.barColor);
        root.style.setProperty('--bar-height', size('barHeight'));
        root.style.setProperty('--clock-size', size('clockSize') || '17vh');
        root.style.setProperty('--clock-color', app.clockColor || 'rgba(255,255,255,0.83)');
      }
      
      offerSound();
      const nStr = window.currentNotes || state.customNotes || "";
      updateNotes(nStr);
      if (window.lastState) render(window.lastState);
      scheduleLayoutFit();
    }

    function applyFocusMode(config) {
      if (!config || !config.settings || !config.settings.focusMode) return;
      const focus = config.settings.focusMode;
      const body = document.body;
      const title = document.getElementById('title');
      const timer = document.getElementById('time');
      const notes = document.getElementById('notes-container');

      body.classList.remove('focus-mode', 'focus-timer', 'focus-notes', 'focus-title');
      [title, timer, notes].forEach(el => {
        if (el) el.classList.remove('focused-item', 'item-top', 'item-bottom');
      });

      if (!focus.enabled) {
        scheduleLayoutFit();
        return;
      }

      body.classList.add('focus-mode');
      
      if (focus.focusedItem === 'timer') {
        body.classList.add('focus-timer');
        if (title) title.classList.add('item-top');
        if (timer) timer.classList.add('focused-item');
        if (notes) notes.classList.add('item-bottom');
      } else if (focus.focusedItem === 'notes') {
        body.classList.add('focus-notes');
        if (title) title.classList.add('item-top');
        if (timer) timer.classList.add('item-bottom');
        if (notes) notes.classList.add('focused-item');
      } else if (focus.focusedItem === 'title') {
        body.classList.add('focus-title');
        if (title) title.classList.add('focused-item');
        if (timer) timer.classList.add('item-bottom');
        if (notes) notes.classList.add('item-bottom');
      }
      scheduleLayoutFit();
    }

    window.timerAPI.onUpdate((data) => {
      window.lastState = data;
      render(data);
    });

    window.timerAPI.onConfigUpdate((config) => {
      applyAppearance(config);
      applyFocusMode(config);
    });

    window.timerAPI.onTitle(({ title }) => {
      const titleElement = document.getElementById('title');
      if (titleElement) titleElement.textContent = title || "";
      scheduleLayoutFit();
    });

    window.timerAPI.onNotes(({ notes }) => {
      window.currentNotes = notes;
      updateNotes(notes);
    });

    window.timerAPI.onFinished?.(() => {
      if (!playsHere()) return;
      const { alarmSound, alarm } = (window.lastConfig || state.config).settings;
      window.DTESounds.play(alarmSound, { ...alarm, mediaBase: mediaBase() });
      offerSound();
    });

    window.timerAPI.onFlash?.((options) => stage.getAttention(options));
    window.timerAPI.onPreviewTransition?.(() => {
      if (!window.lastState?.isRunning) stage.playPreview(window.lastConfig || state.config);
    });

    // Initial setup
    if (state.customTitle) {
      if (titleEl) titleEl.textContent = state.customTitle;
    }
    if (state.customNotes) {
      updateNotes(state.customNotes);
    }
    if (state.config) {
      applyAppearance(state.config);
      applyFocusMode(state.config);
    }
    render(state);
    if (state.attention) stage.getAttention({ ...state.attention, sound: false });
    scheduleLayoutFit();
    window.addEventListener('resize', scheduleLayoutFit);
    window.addEventListener('orientationchange', scheduleLayoutFit);
    if (document.fonts?.ready) {
      document.fonts.ready.then(scheduleLayoutFit).catch(() => {});
    }

    updateProjectorClock();
    setInterval(updateProjectorClock, 1000);
  }
});
