// For every page of the small tests: a few helpers, and what the page tells the referee (this computer only).
const Q = new URLSearchParams(location.search);
document.title = 'Test row';

// The referee hears of it in small packets, ten times a second.
const box = [];
const tell = (k, more = {}) => {
  box.push({ t: Math.round((performance.timeOrigin + performance.now()) * 10) / 10, k, ...more });
};
setInterval(() => {
  if (box.length) fetch('/log', { method: 'POST', body: JSON.stringify(box.splice(0)) }).catch(() => {});
}, 100);

// Told only after it was painted, so that nobody is timed on something that cannot be seen yet.
const shown = (k, more) => requestAnimationFrame(() => setTimeout(() => tell(k, more), 0));
addEventListener('mousedown', (e) => tell('down', { x: e.clientX, y: e.clientY }), true);
addEventListener('keydown', () => tell('key'), true);

const el = (tag, { style, ...more } = {}, parent) => {
  const e = Object.assign(document.createElement(tag), more);
  if (style) e.style.cssText = style;
  if (parent) parent.append(e);
  return e;
};
