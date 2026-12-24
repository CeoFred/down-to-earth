/**
 * NDI output: renders a page offscreen and sends it over the network,
 * independently of any physical window. Each output needs its own source name
 * and session partition.
 */
const path = require('path');
const { BrowserWindow, screen } = require('electron');

const WIDTH = 1920;
const HEIGHT = 1080;
const FRAME_RATE = 30;
const STATUS_POLL_MS = 1000;

function createNdiOutput({
  onStatus,
  sourceName = 'Down to Earth',
  page = 'projector.html',
  partition = 'ndi-output',
}) {
  let wanted = false;
  let session = null;
  let status = { enabled: false, sending: false, receivers: 0, sourceName, error: null };
  let queue = Promise.resolve();

  function setStatus(patch) {
    const next = { ...status, ...patch };
    if (JSON.stringify(next) === JSON.stringify(status)) return;
    status = next;
    onStatus(status);
  }

  async function sendFrames(current) {
    while (!current.stopped) {
      if (!current.frame) {
        await new Promise((resolve) => setTimeout(resolve, 20));
        continue;
      }
      const { data, width, height } = current.frame;
      // clockVideo makes this resolve at the frame rate, which paces the loop.
      await current.sender.video({
        xres: width,
        yres: height,
        frameRateN: FRAME_RATE * 1000,
        frameRateD: 1000,
        pictureAspectRatio: width / height,
        fourCC: current.fourCC,
        frameFormatType: current.progressive,
        lineStrideBytes: width * 4,
        data,
      });
    }
  }

  function createRenderWindow(current) {
    // Offscreen windows render at the primary display's scale (2x on Retina), so
    // shrink the window and zoom out to get a 1920x1080 layout and picture.
    const scale = screen.getPrimaryDisplay().scaleFactor || 1;
    const win = new BrowserWindow({
      width: Math.round(WIDTH / scale),
      height: Math.round(HEIGHT / scale),
      useContentSize: true,
      enableLargerThanScreen: true,
      show: false,
      frame: false,
      backgroundColor: '#000000',
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        backgroundThrottling: false,
        offscreen: true,
        // Its own session, so this zoom never reaches a physical window.
        partition,
      },
    });

    // The controller and physical projector already play the alarms.
    win.webContents.setAudioMuted(true);
    win.webContents.setFrameRate(FRAME_RATE);
    win.webContents.on('did-finish-load', () => win.webContents.setZoomFactor(1 / scale));
    // Offscreen windows only repaint on change, so keep the latest picture to resend.
    win.webContents.on('paint', (_event, _dirty, image) => {
      let { width, height } = image.getSize();
      if (!width || !height) return;
      let picture = image;
      // Fractional display scales can leave the size a few pixels off.
      if (width !== WIDTH || height !== HEIGHT) {
        picture = image.resize({ width: WIDTH, height: HEIGHT });
        ({ width, height } = picture.getSize());
      }
      current.frame = { data: picture.toBitmap(), width, height };
    });
    win.webContents.on('render-process-gone', () => {
      if (!current.stopped) win.webContents.reload();
    });
    win.loadFile(path.join(__dirname, page));
    return win;
  }

  async function start() {
    try {
      const { default: grandi } = await import('grandi');
      if (!grandi.isSupportedCPU() || !grandi.initialize()) {
        throw new Error('NDI is not supported on this computer');
      }

      const current = {
        stopped: false,
        frame: null,
        fourCC: grandi.FourCC.BGRX,
        progressive: grandi.FrameType.Progressive,
        sender: await grandi.send({ name: sourceName, clockVideo: true, clockAudio: false }),
      };
      session = current;
      current.window = createRenderWindow(current);
      current.loop = sendFrames(current).catch((err) => {
        console.error('[ndi] Sending failed:', err);
        setStatus({ sending: false, error: err.message });
      });
      current.poll = setInterval(() => {
        setStatus({ receivers: current.sender.connections() });
      }, STATUS_POLL_MS);
      setStatus({ sending: true, error: null });
    } catch (err) {
      console.error('[ndi] Unable to start:', err);
      await stop();
      setStatus({ error: err.message });
    }
  }

  async function stop() {
    const current = session;
    if (!current) return;
    session = null;
    current.stopped = true;
    clearInterval(current.poll);
    // Never destroy the sender while a frame is still in flight.
    await current.loop;
    if (current.window && !current.window.isDestroyed()) current.window.destroy();
    current.sender.destroy();
    setStatus({ sending: false, receivers: 0 });
  }

  // Calls are queued so that quick on/off toggles cannot overlap.
  function setEnabled(enabled) {
    wanted = Boolean(enabled);
    queue = queue.then(async () => {
      setStatus({ enabled: wanted, error: wanted ? status.error : null });
      if (wanted && !session) await start();
      else if (!wanted && session) await stop();
    }).catch((err) => console.error('[ndi]', err));
    return queue;
  }

  return { setEnabled, getStatus: () => status };
}

module.exports = { createNdiOutput };
