/**
 * Sizes the projector to whatever screen it is on. Sizes chosen in the app are
 * read against a "screen box" instead of the raw window, then anything that
 * would not fit is shrunk. Loaded by the projector.
 */
(function (root) {
  // Very wide screens size like 16:9, and tall ones are not sized by height alone.
  function screenBox(width, height) {
    const tall = height > width ? Math.min(1.5, height / width) : 1;
    return { width: Math.min(width, (height * 16) / 9) * tall, height: Math.min(height, width * 1.25) };
  }

  // "min(24vw, 75vh)" in terms of the box. Other units are left alone.
  const boxed = (css) => String(css).replace(/(\d*\.?\d+)(vw|vh)\b/g, 'calc($1 * var(--u$2))');

  // The largest factor between low and high that fits, or low if none does.
  function largestFit(fits, low, high) {
    if (fits(high)) return high;
    let best = low;
    let top = high;
    for (let i = 0; i < 10; i++) {
      const middle = (best + top) / 2;
      if (fits(middle)) best = middle;
      else top = middle;
    }
    return best;
  }

  // Too tall: notes give way first, then the titles, then everything together.
  const STAGES = [
    { ids: ['notes-content'], floor: 0.35 },
    { ids: ['title', 'label'], floor: 0.5 },
    { floor: 0.55 },
    { ids: ['notes-content'], floor: 0.05 },
    { floor: 0.05 },
  ];

  function fitStages(ids, fits) {
    const scales = Object.fromEntries(ids.map((id) => [id, 1]));
    for (const stage of STAGES) {
      if (fits(scales)) break;
      const group = ids.filter((id) => !stage.ids || stage.ids.includes(id));
      const at = (factor) => ({ ...scales, ...Object.fromEntries(group.map((id) => [id, Math.min(scales[id], factor)])) });
      Object.assign(scales, at(largestFit((factor) => fits(at(factor)), stage.floor, 1)));
    }
    return scales;
  }

  const number = (value) => parseFloat(value) || 0;
  const visible = (element) => Boolean(element && element.offsetParent !== null && element.textContent.trim());

  function setScreenUnits() {
    const box = screenBox(window.innerWidth, window.innerHeight);
    document.documentElement.style.setProperty('--uvw', `${box.width / 100}px`);
    document.documentElement.style.setProperty('--uvh', `${box.height / 100}px`);
  }

  // Shrinks one block of wrapping text until its words and lines fit.
  function fitBlock(element, maxHeight) {
    element.style.fontSize = '';
    if (!visible(element)) return;
    const full = number(getComputedStyle(element).fontSize);
    const height = maxHeight || number(getComputedStyle(element).maxHeight) || window.innerHeight;
    const scale = largestFit(
      (factor) => {
        element.style.fontSize = `${full * factor}px`;
        const words = [...element.children];
        if (!words.length) return element.scrollWidth <= element.clientWidth + 1 && element.scrollHeight <= height + full * factor * 0.15;
        // Measured word by word: letters that are still flying in would inflate the scroll size.
        const last = words[words.length - 1];
        return (
          words.every((word) => word.offsetWidth <= element.clientWidth + 1) &&
          last.offsetTop + last.offsetHeight - words[0].offsetTop <= height + 1
        );
      },
      0.05,
      1,
    );
    element.style.fontSize = `${Math.floor(full * scale * 10) / 10}px`;
  }

  let lastSignature = '';

  // Fits the running timer screen. Does nothing until something has changed.
  function fitScreen() {
    const wrapper = document.querySelector('.content-wrapper');
    if (!wrapper) return;
    const byId = (id) => document.getElementById(id);
    const elements = ['title', 'label', 'time', 'clock', 'notes-content'].map(byId);
    const signature = [
      window.innerWidth,
      window.innerHeight,
      wrapper.clientHeight,
      document.body.className,
      document.documentElement.style.cssText,
      ...elements.map((element) => {
        if (!visible(element)) return '';
        // Digits are all one width, so only their number matters.
        return element.id === 'time' || element.id === 'clock' ? element.textContent.length : element.textContent + element.className;
      }),
    ].join('|');
    if (signature === lastSignature) return;
    lastSignature = signature;

    elements.forEach((element) => (element.style.fontSize = ''));
    const shown = elements.filter(visible);
    const style = getComputedStyle(wrapper);
    const width = wrapper.clientWidth - number(style.paddingLeft) - number(style.paddingRight);
    const height = wrapper.clientHeight - number(style.paddingTop) - number(style.paddingBottom);
    const focused = (element) => element.closest('.focused-item');
    const messageFocus = document.body.classList.contains('message-focus-notes');
    const full = new Map(shown.map((element) => [element, number(getComputedStyle(element).fontSize)]));
    const set = (element, scale) => (element.style.fontSize = `${Math.floor(full.get(element) * scale * 10) / 10}px`);

    // Width first: digits stay on one line, words are never split.
    const widest = new Map(
      shown.map((element) => {
        const id = element.id;
        const share = id === 'title' ? height * (document.body.classList.contains('has-notes') ? 0.3 : 0.45) : height;
        const scale = largestFit(
          (factor) => {
            set(element, factor);
            if (id === 'time' || id === 'clock') {
              // Room for the pulse and the focus zoom.
              return element.scrollWidth * (focused(element) ? 1.25 : 1.1) <= width;
            }
            return element.scrollWidth <= element.clientWidth + 1 && element.offsetHeight <= share;
          },
          0.05,
          1,
        );
        return [element, scale];
      }),
    );

    const blocks = [byId('title'), document.querySelector('.timer-stack'), byId('notes-container')];
    const used = () => {
      const parts = blocks
        .filter((block) => block && block.offsetParent !== null)
        .map((block) => {
          if (block.id !== 'notes-container') return block.offsetHeight;
          const padding = number(getComputedStyle(block).paddingTop) * 2;
          return (byId('notes-content').offsetHeight + padding) * (messageFocus ? 1.3 : 1);
        })
        .filter(Boolean);
      return parts.reduce((sum, part) => sum + part, 0) + number(style.rowGap) * Math.max(0, parts.length - 1);
    };

    const apply = (scales) => shown.forEach((element) => set(element, widest.get(element) * scales[element.id]));
    apply(
      fitStages(
        shown.map((element) => element.id),
        (scales) => {
          apply(scales);
          return used() <= height;
        },
      ),
    );
  }

  const api = { screenBox, boxed, largestFit, fitStages, setScreenUnits, fitBlock, fitScreen };
  if (typeof module !== 'undefined') module.exports = api;
  else root.DTELayout = api;
})(this);
