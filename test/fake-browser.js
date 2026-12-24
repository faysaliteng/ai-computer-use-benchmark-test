'use strict';
// A tiny stand-in for a browser: just enough to load the test pages without a screen, play them with a clock
// that only moves when it is told to, and take down everything that stands on them.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const camel = (name) => name.trim().replace(/-(\w)/g, (_, c) => c.toUpperCase());

class Style {
  set cssText(text) {
    for (const key of Object.keys(this)) delete this[key];
    for (const part of text.split(';').filter((x) => x.includes(':'))) {
      const cut = part.indexOf(':');
      this[camel(part.slice(0, cut))] = part.slice(cut + 1).trim();
    }
  }
}

class Element {
  constructor(tag) {
    Object.assign(this, { tag, nodes: [], parent: null, look: new Style(), attributes: {}, dataset: {} });
    this.heard = {};
    this.className = '';
    if (tag === 'input' || tag === 'textarea') Object.assign(this, { value: '', checked: false });
  }
  get style() {
    return this.look;
  }
  set style(text) {
    this.look.cssText = text;
  }
  get children() {
    return this.nodes.filter((n) => n instanceof Element);
  }
  get textContent() {
    return this.nodes.map((n) => (n instanceof Element ? n.textContent : n)).join('');
  }
  set textContent(text) {
    this.replaceChildren();
    if (String(text)) this.nodes.push(String(text));
  }
  append(...nodes) {
    for (const n of nodes) {
      if (n instanceof Element) n.parent = this;
      this.nodes.push(n instanceof Element ? n : String(n));
      if (this.tag === 'select' && this.value === undefined) this.value = n.value ?? n.textContent;
    }
  }
  replaceChildren() {
    for (const c of this.children) c.parent = null;
    this.nodes = [];
  }
  remove() {
    if (this.parent) this.parent.nodes = this.parent.nodes.filter((n) => n !== this);
    this.parent = null;
  }
  get isConnected() {
    return this.tag === 'body' || (!!this.parent && this.parent.isConnected);
  }
  closest(selector) {
    if (this.className.split(' ').includes(selector.slice(1))) return this;
    return this.parent && this.parent.closest(selector);
  }
  get offsetLeft() {
    return parseFloat(this.style.left) || 0;
  }
  get offsetTop() {
    return parseFloat(this.style.top) || 0;
  }
  setAttribute(name, value) {
    if (name === 'style') this.style.cssText = value;
    else this.attributes[name] = String(value);
  }
  addEventListener(type, f) {
    (this.heard[type] ||= []).push(f);
  }
  getBoundingClientRect() {
    return { x: 0, y: 0 };
  }
  setPointerCapture() {}
  getContext() {
    this.painted = [];
    return { fillRect() {}, fillText: (text, x, y) => this.painted.push([String(text), x, y]) };
  }
  /** Everything a viewer could see of it, and what a program could read. */
  dump() {
    const style = Object.fromEntries(Object.entries(this.style).sort());
    const seen = {};
    for (const k of ['type', 'value', 'min', 'max', 'checked', 'disabled', 'className', 'width', 'height'])
      if (this[k]) seen[k] = String(this[k]);
    const inside = this.nodes.map((n) => (n instanceof Element ? n.dump() : n));
    return [this.tag, style, seen, this.attributes, this.painted || 0, inside];
  }
}

/** Opens one page file with this query: `{ told, find, all, click, … }`. */
function open(file, query) {
  const html = fs.readFileSync(file, 'utf8');
  const told = []; // what the page told the referee
  const body = new Element('body');
  const ids = {};
  for (const [, tag, id] of html.split('<script')[0].matchAll(/<(\w+)[^>]*\bid="?(\w+)"?/g)) {
    ids[id] = new Element(tag);
    body.append(ids[id]);
  }

  let clock = 1000;
  let timers = [];
  let count = 0;
  const later = (f, ms = 0, every = 0) => {
    timers.push({ id: ++count, at: clock + Math.max(ms, 1), f, every });
    return count;
  };
  const advance = (ms) => {
    const end = clock + ms;
    for (;;) {
      const next = timers.filter((t) => t.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0];
      if (!next) break;
      clock = next.at;
      if (next.every) next.at += next.every;
      else timers = timers.filter((t) => t !== next);
      next.f(clock);
    }
    clock = end;
  };
  const stop = (id) => {
    timers = timers.filter((t) => t.id !== id);
  };
  const hear = (text) => told.push(...JSON.parse(text));

  const page = { told, body, ids, advance, left: '' };
  const windowHeard = {};
  const world = {
    ...ids,
    document: {
      title: '',
      hidden: false,
      body,
      hasFocus: () => true,
      createElement: (tag) => new Element(tag),
      createElementNS: (_, tag) => new Element(tag),
      getElementById: (id) => ids[id] || page.all().find((e) => e.id === id) || null,
      elementFromPoint: () => page.under,
    },
    location: {
      search: '?' + new URLSearchParams(query),
      pathname: '/' + path.basename(file),
      set href(to) {
        page.left ||= to;
      },
    },
    performance: { timeOrigin: 0, now: () => clock },
    navigator: { sendBeacon: (_, text) => (hear(text), true) },
    fetch: (_, o) => (hear(o.body), Promise.resolve()),
    setTimeout: later,
    setInterval: (f, ms) => later(f, ms, ms),
    clearTimeout: stop,
    clearInterval: stop,
    requestAnimationFrame: (f) => later(f, 16),
    addEventListener: (type, f) => (windowHeard[type] ||= []).push(f),
    removeEventListener: (type, f) => {
      windowHeard[type] = (windowHeard[type] || []).filter((x) => x !== f);
    },
    URLSearchParams,
  };
  vm.createContext(world);
  // The pages use it for names of fields only, never for the draw: that is what the digests show.
  vm.runInContext('{ let n = 0; Math.random = () => (n = (n + 0.618034) % 1); }', world);
  for (const [, src, text] of html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g))
    vm.runInContext(src ? fs.readFileSync(path.join(path.dirname(file), src), 'utf8') : text, world);

  const fire = (target, type, more = {}) => {
    let go = true;
    const event = { clientX: 0, clientY: 0, ...more, type, target };
    event.preventDefault = () => {};
    event.stopPropagation = () => (go = false);
    for (const f of [...(windowHeard[type] || [])]) f(event);
    if (target && target.disabled) return;
    for (let e = target; e && go; e = e.parent) {
      for (const f of e.heard[type] || []) f(event);
      if (e['on' + type]) e['on' + type](event);
    }
  };
  Object.assign(page, {
    fire,
    value: (code) => vm.runInContext(code, world),
    all: (inside = body) => inside.children.flatMap((e) => [e, ...page.all(e)]),
    /** The element of this kind with exactly this text; the last one when there are several. */
    find: (tag, text) => page.all().findLast((e) => e.tag === tag && e.textContent.trim() === String(text)),
    click: (e, at) => ['mousedown', 'mouseup', 'click'].forEach((type) => fire(e, type, at)),
    set: (e, value) => {
      e[typeof value === 'boolean' ? 'checked' : 'value'] =
        typeof value === 'boolean' ? value : String(value);
      fire(e, 'input');
      fire(e, 'change');
    },
    digest: () => crypto.createHash('sha256').update(JSON.stringify(body.dump())).digest('hex').slice(0, 16),
  });
  return page;
}

module.exports = { open };
