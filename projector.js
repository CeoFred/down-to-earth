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
      submitPin: (pin) => socket.emit('register', { pin, clientType: 'projector', deviceId: getDeviceId(), userAgent: navigator.userAgent }),
      onAuth: (cb) => socket.on('registered', (res) => cb(res.success)),
      onFlash: (cb) => socket.on('timer:flash', cb)
    };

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
        socket.emit('register', { pin: '', clientType: 'projector', deviceId: getDeviceId(), userAgent: navigator.userAgent });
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
    let isFlashActive = false;
    let fitRaf = null;
    let lastCountdownSecond = null;
    let fittedTimeLength = 0;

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

    // The 3, 2, 1 before a delayed timer starts, with a beep on the last three.
    function renderCountdown(startsInMs, config) {
      const second = Math.ceil(startsInMs / 1000);
      label.style.display = 'none';
      timeDisplay.style.display = 'block';
      setTimeHTML(String(second));
      if (second !== lastCountdownSecond && second <= 3 && config?.settings?.startBeep !== false) {
        playBeep(660, 0.15);
      }
      lastCountdownSecond = second;
    }

    function render({ remainingMs, totalMs, isOvertime, overtimeMs, isPaused, isRunning, currentPlaylistIndex, currentTitle, activeWrapUp, isStarting, startsInMs }) {
      const config = (window.lastConfig || state.config);
      const vis = config?.settings?.visibility || { showTimer: true, showBar: true, showTitle: true, showNotes: true, showClock: false };
      const wrapUp = activeWrapUp || config?.settings?.wrapUp || { yellowMs: 60000, redMs: 30000, flashOnRed: true, flashOnOvertime: true };

      const clockEl = document.getElementById('clock');
      if (clockEl) clockEl.style.display = vis.showClock ? 'block' : 'none';

      const container = document.querySelector('.progress-container');
      const timerStack = document.querySelector('.timer-stack');

      if (isOvertime) {
        if (titleEl) titleEl.style.display = 'none';
        if (timerStack) timerStack.style.display = (vis.showTimer || vis.showClock) ? 'flex' : 'none';
        label.style.display = 'none';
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

        // Auto-Advance High Fidelity Transition
        const isAutoAdvance = config?.settings?.autoAdvance;
        const isTransitioning = isOvertime && isAutoAdvance && currentPlaylistIndex >= 0 && overtimeMs < 10000;
        const nextIdx = (currentPlaylistIndex !== undefined ? currentPlaylistIndex : -1) + 1;
        const nextItem = config?.settings?.playlists?.[nextIdx];

        if (isTransitioning) {
          document.body.classList.add('transition-mode');
          const nextTextEl = document.getElementById('next-title-text');
          if (nextTextEl) {
            nextTextEl.textContent = nextItem ? nextItem.title : "End of Show";
            scheduleLayoutFit();
          }

          // Update transition progress bar
          const progressFill = document.getElementById('transition-progress-fill');
          if (progressFill) {
            const percent = Math.min(100, (overtimeMs / 10000) * 100);
            progressFill.style.width = `${percent}%`;
          }
        } else {
          document.body.classList.remove('transition-mode');
          // Safety: reset progress bar when not transitioning
          const progressFill = document.getElementById('transition-progress-fill');
          if (progressFill) progressFill.style.width = '0%';
        }
      } else {
        if (titleEl) {
          titleEl.style.display = vis.showTitle ? 'block' : 'none';
          if (currentTitle !== undefined) titleEl.textContent = currentTitle;
          scheduleLayoutFit();
        }
        if (timerStack) timerStack.style.display = (vis.showTimer || vis.showClock) ? 'flex' : 'none';
        label.style.display = vis.showTimer ? 'block' : 'none';
        label.textContent = '';
        timeDisplay.style.display = vis.showTimer ? 'block' : 'none';
        if (isStarting) {
          renderCountdown(startsInMs, config);
        } else {
          setTimeHTML(formatTimeHTML(remainingMs));
          // A short beep marks the start after a countdown.
          if (lastCountdownSecond !== null) {
            if (isRunning && config?.settings?.startBeep !== false) playBeep(990, 0.4);
            lastCountdownSecond = null;
          }
        }
        timeDisplay.classList.remove('overtime');
        timeDisplay.classList.remove('overtime-pulse');
        
        document.body.classList.remove('transition-mode');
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

        // Apply Flash Persistent State
        if (isFlashActive) {
          timeDisplay.classList.add('flash-active');
          const notesContainer = document.getElementById('notes-container');
          if (notesContainer) notesContainer.classList.add('notes-flash');
        } else {
          timeDisplay.classList.remove('flash-active');
          const notesContainer = document.getElementById('notes-container');
          if (notesContainer) notesContainer.classList.remove('notes-flash');
        }

        // Restore lastZone if we reset to high time
        if (remainingMs > wrapUp.yellowMs) lastZone = 'green';

        // Progress Bar Visibility
        if (container) container.style.display = vis.showBar ? 'flex' : 'none';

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

    function fitTransitionTitleText() {
      const nextTitle = document.getElementById('next-title-text');
      if (!nextTitle || nextTitle.offsetParent === null || nextTitle.textContent.trim() === '') return;
      fitTextToBox(nextTitle, {
        parent: nextTitle,
        minPx: 24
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
      fitTransitionTitleText();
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
        root.style.setProperty('--timer-size', app.timerSize);
        root.style.setProperty('--timer-color', app.timerColor);
        root.style.setProperty('--timer-font', resolveFontStack(app.timerFont));
        root.style.setProperty('--title-size', app.titleSize);
        root.style.setProperty('--title-color', app.titleColor);
        root.style.setProperty('--title-font', resolveFontStack(app.titleFont, 'Outfit'));
        root.style.setProperty('--notes-size', app.notesSize);
        root.style.setProperty('--notes-color', app.notesColor);
        root.style.setProperty('--notes-font', resolveFontStack(app.notesFont, 'Outfit'));
        root.style.setProperty('--bar-color', app.barColor);
        root.style.setProperty('--bar-height', app.barHeight);
        root.style.setProperty('--clock-size', app.clockSize || '17vh');
        root.style.setProperty('--clock-color', app.clockColor || 'rgba(255,255,255,0.83)');
      }
      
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

    if (window.timerAPI.onFlash) {
      window.timerAPI.onFlash(() => {
        // Activate persistent flash state
        isFlashActive = true;
        
        // Immediate physical blast effect (Flash the entire background white)
        document.body.classList.add('flash-blast');
        setTimeout(() => document.body.classList.remove('flash-blast'), 200);

        // Immediate manual render to apply styles instantly
        if (window.lastState || state) {
          render(window.lastState || state);
        }

        // Auto-clear after production-safe interval (3s)
        setTimeout(() => {
          isFlashActive = false;
          // Render again to clear styles
          if (window.lastState || state) {
            render(window.lastState || state);
          }
        }, 3000);
        
        // Trigger high-attention signaling beep
        playBeep(1200, 0.1); 
        setTimeout(() => playBeep(1200, 0.1), 150);
      });
    }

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
