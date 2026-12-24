// What sits behind the timer: a colour, gradient, picture, video or animation.

function createBackdrop() {
  const backdrop = document.getElementById('backdrop');
  const dim = document.getElementById('backdrop-dim');
  let key = '';
  let frame = null;
  let canvas = null;

  function stopAnimation() {
    cancelAnimationFrame(frame);
    frame = null;
    canvas = null;
  }

  const seed = (count) => Array.from({ length: count }, () => ({ x: Math.random(), y: Math.random(), z: 0.2 + Math.random() * 0.8 }));

  const scenes = {
    aurora(draw, width, height, time) {
      ['#22d3ee', '#4ade80', '#a78bfa'].forEach((color, at) => {
        const x = width * (0.5 + 0.35 * Math.sin(time / (7 + at * 2) + at * 2));
        const y = height * (0.3 + 0.15 * Math.cos(time / (5 + at) + at));
        const glow = draw.createRadialGradient(x, y, 0, x, y, width * 0.45);
        glow.addColorStop(0, `${color}55`);
        glow.addColorStop(1, `${color}00`);
        draw.fillStyle = glow;
        draw.fillRect(0, 0, width, height);
      });
    },
    particles(draw, width, height, time, dots) {
      draw.fillStyle = '#93c5fd';
      dots.forEach(({ x, y, z }) => {
        draw.globalAlpha = z * 0.8;
        draw.beginPath();
        draw.arc(((x + Math.sin(time / 9 + y * 9) * 0.03 + 1) % 1) * width, ((y - time * z * 0.02 + 1000) % 1) * height, z * height * 0.006, 0, Math.PI * 2);
        draw.fill();
      });
      draw.globalAlpha = 1;
    },
    waves(draw, width, height, time) {
      ['#1d4ed833', '#2563eb33', '#38bdf833'].forEach((color, at) => {
        draw.fillStyle = color;
        draw.beginPath();
        draw.moveTo(0, height);
        for (let x = 0; x <= width + 20; x += 20) {
          draw.lineTo(x, height * (0.65 + at * 0.08) + Math.sin(x / (width / 9) + time * (0.6 + at * 0.25) + at) * height * 0.05);
        }
        draw.lineTo(width, height);
        draw.fill();
      });
    },
    starfield(draw, width, height, time, dots) {
      draw.fillStyle = '#fff';
      dots.forEach(({ x, y, z }) => {
        const depth = (z - time * 0.04 + 1000) % 1;
        const scale = 0.15 / (depth + 0.05);
        draw.globalAlpha = 1 - depth;
        draw.fillRect(width / 2 + (x - 0.5) * width * scale, height / 2 + (y - 0.5) * height * scale, 2 + (1 - depth) * 2, 2 + (1 - depth) * 2);
      });
      draw.globalAlpha = 1;
    },
    snow(draw, width, height, time, dots) {
      draw.fillStyle = '#e0f2fe';
      dots.forEach(({ x, y, z }) => {
        draw.globalAlpha = z;
        draw.beginPath();
        draw.arc(((x + Math.sin(time * z + y * 20) * 0.02 + 1) % 1) * width, ((y + time * z * 0.05) % 1) * height, z * height * 0.008, 0, Math.PI * 2);
        draw.fill();
      });
      draw.globalAlpha = 1;
    },
    rain(draw, width, height, time, dots) {
      draw.strokeStyle = '#60a5fa';
      dots.forEach(({ x, y, z }) => {
        const top = ((y + time * (0.5 + z)) % 1) * height;
        draw.globalAlpha = z * 0.7;
        draw.beginPath();
        draw.moveTo(x * width, top);
        draw.lineTo(x * width - z * 3, top + z * height * 0.06);
        draw.stroke();
      });
      draw.globalAlpha = 1;
    },
    bubbles(draw, width, height, time, dots) {
      draw.strokeStyle = '#67e8f9';
      draw.lineWidth = 2;
      dots.slice(0, 40).forEach(({ x, y, z }, at) => {
        draw.globalAlpha = z * 0.6;
        draw.beginPath();
        draw.arc((x + Math.sin(time + at) * 0.01) * width, ((y - time * z * 0.07 + 1000) % 1) * height, z * height * 0.04, 0, Math.PI * 2);
        draw.stroke();
      });
      draw.globalAlpha = 1;
    },
    fireflies(draw, width, height, time, dots) {
      dots.slice(0, 45).forEach(({ x, y, z }, at) => {
        const left = ((x + Math.sin(time * z * 0.3 + at) * 0.08 + 1) % 1) * width;
        const top = ((y + Math.cos(time * z * 0.4 + at * 2) * 0.08 + 1) % 1) * height;
        const size = height * 0.025 * z;
        const glow = draw.createRadialGradient(left, top, 0, left, top, size);
        glow.addColorStop(0, '#fef08a');
        glow.addColorStop(1, '#fef08a00');
        draw.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(time * z + at));
        draw.fillStyle = glow;
        draw.fillRect(left - size, top - size, size * 2, size * 2);
      });
      draw.globalAlpha = 1;
    },
    confetti(draw, width, height, time, dots) {
      dots.slice(0, 90).forEach(({ x, y, z }, at) => {
        draw.save();
        draw.translate(x * width, ((y + time * z * 0.08) % 1) * height);
        draw.rotate(time * (at % 2 ? 2 : -2) * z + at);
        draw.fillStyle = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#c084fc'][at % 5];
        draw.fillRect(-z * height * 0.008, -z * height * 0.004, z * height * 0.016, z * height * 0.008);
        draw.restore();
      });
    },
    ripples(draw, width, height, time) {
      draw.strokeStyle = '#38bdf8';
      draw.lineWidth = 3;
      for (let ring = 0; ring < 8; ring++) {
        const size = (time * 0.12 + ring / 8) % 1;
        draw.globalAlpha = (1 - size) * 0.6;
        draw.beginPath();
        draw.arc(width / 2, height / 2, size * width * 0.6, 0, Math.PI * 2);
        draw.stroke();
      }
      draw.globalAlpha = 1;
    },
    grid(draw, width, height, time) {
      const horizon = height * 0.55;
      draw.strokeStyle = '#d946ef88';
      draw.lineWidth = 1.5;
      draw.beginPath();
      for (let column = -12; column <= 12; column++) {
        draw.moveTo(width / 2 + column * width * 0.02, horizon);
        draw.lineTo(width / 2 + column * width * 0.16, height);
      }
      for (let row = 0; row < 12; row++) {
        const depth = ((row + time) % 12) / 12;
        const y = horizon + depth * depth * (height - horizon);
        draw.moveTo(0, y);
        draw.lineTo(width, y);
      }
      draw.stroke();
    },
    nebula(draw, width, height, time) {
      ['#7c3aed', '#db2777', '#2563eb', '#0d9488', '#9333ea'].forEach((color, at) => {
        const x = width * (0.5 + 0.4 * Math.cos(time / (11 + at) + at * 1.3));
        const y = height * (0.5 + 0.35 * Math.sin(time / (9 + at) + at * 2.1));
        const glow = draw.createRadialGradient(x, y, 0, x, y, width * (0.22 + 0.04 * Math.sin(time / 3 + at)));
        glow.addColorStop(0, `${color}66`);
        glow.addColorStop(1, `${color}00`);
        draw.fillStyle = glow;
        draw.fillRect(0, 0, width, height);
      });
    },
    rays(draw, width, height, time) {
      const reach = Math.hypot(width, height);
      draw.fillStyle = '#fbbf2418';
      for (let ray = 0; ray < 14; ray++) {
        const angle = (ray / 14) * Math.PI * 2 + time * 0.08;
        draw.beginPath();
        draw.moveTo(width / 2, height / 2);
        draw.arc(width / 2, height / 2, reach, angle, angle + 0.2);
        draw.fill();
      }
    },
    constellation(draw, width, height, time, dots) {
      const points = dots.slice(0, 60).map(({ x, y, z }, at) => [
        (x + Math.sin(time * z * 0.1 + at) * 0.05) * width,
        (y + Math.cos(time * z * 0.12 + at) * 0.05) * height,
      ]);
      draw.fillStyle = '#e2e8f0';
      draw.strokeStyle = '#94a3b8';
      points.forEach(([x, y], at) => {
        draw.globalAlpha = 1;
        draw.fillRect(x - 1.5, y - 1.5, 3, 3);
        points.slice(at + 1).forEach(([otherX, otherY]) => {
          const distance = Math.hypot(x - otherX, y - otherY);
          if (distance > width * 0.12) return;
          draw.globalAlpha = 1 - distance / (width * 0.12);
          draw.beginPath();
          draw.moveTo(x, y);
          draw.lineTo(otherX, otherY);
          draw.stroke();
        });
      });
      draw.globalAlpha = 1;
    },
    bokeh(draw, width, height, time, dots) {
      dots.slice(0, 24).forEach(({ x, y, z }, at) => {
        draw.fillStyle = ['#f472b622', '#60a5fa22', '#fbbf2422'][at % 3];
        draw.beginPath();
        draw.arc((x + Math.sin(time / 11 + at) * 0.05) * width, (y + Math.cos(time / 13 + at) * 0.05) * height, z * height * 0.13, 0, Math.PI * 2);
        draw.fill();
      });
    },
  };

  function animate(name) {
    canvas = document.createElement('canvas');
    backdrop.appendChild(canvas);
    const draw = canvas.getContext('2d');
    const scene = scenes[name] || scenes.aurora;
    const dots = seed(140);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let last = -1000;
    const step = (now) => {
      // Around 30 frames a second is plenty, and easier on the host.
      if (now - last >= 32) {
        last = now;
        const width = Math.round(backdrop.clientWidth / 2);
        const height = Math.round(backdrop.clientHeight / 2);
        if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
        draw.clearRect(0, 0, width, height);
        scene(draw, width, height, now / 1000, dots);
      }
      if (!still) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  function apply(background = {}, mediaBase = '') {
    const { type = 'color', color = '#000000', color2 = '#1e3a8a', angle = 160, file = '', animation = 'aurora' } = background;
    dim.style.opacity = Math.min(90, Math.max(0, background.dim || 0)) / 100;
    const blur = Math.min(40, Math.max(0, background.blur || 0));
    backdrop.style.filter = blur ? `blur(${blur / 10}vmin)` : '';
    // Grow past the edges so blurring does not fade them.
    backdrop.style.inset = blur ? `-${blur / 5}vmin` : '0';

    const next = JSON.stringify([type, color, color2, angle, file, animation, mediaBase]);
    if (next === key) return;
    key = next;
    stopAnimation();
    backdrop.replaceChildren();
    backdrop.style.background = type === 'gradient' ? `linear-gradient(${angle}deg, ${color}, ${color2})` : color;

    const url = file ? `${mediaBase}/media/${encodeURIComponent(file)}` : '';
    if (type === 'image' && url) {
      const image = document.createElement('img');
      image.src = url;
      image.alt = '';
      backdrop.appendChild(image);
    } else if (type === 'video' && url) {
      const video = document.createElement('video');
      Object.assign(video, { src: url, muted: true, loop: true, autoplay: true, playsInline: true });
      backdrop.appendChild(video);
      video.play().catch(() => {});
    } else if (type === 'animation') {
      animate(animation);
    }
  }

  return { apply };
}
