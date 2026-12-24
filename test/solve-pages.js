'use strict';
// Plays every page without a screen: once right, and once with a likely mistake. This is not for a program under
// test. It is here to check the referee: what is right has to count, what is wrong must not.

const text = (page) => page.ids.title.textContent;
const by = (page, tag) => page.all(page.ids.p).filter((e) => e.tag === tag);
const button = (page, name) => page.find('button', name);
const quoted = (s) => [...s.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const ink = (page, name) => page.value(`INK[${JSON.stringify(name)}]`);
const painted = (page, name) => by(page, 'div').filter((e) => e.style.background === ink(page, name));
const over = (page) => page.value('ended');
/** Do this until the page is over; a page that gets nowhere is a fault of this file. */
const repeat = (page, step) => {
  for (let i = 0; !over(page); i++) {
    if (i > 2000) throw new Error('gets nowhere: ' + text(page));
    step();
  }
};
const fill = (page, value) => {
  page.set(by(page, 'input')[0], value);
  page.click(button(page, 'Send'));
};
/** Press on `e`, go over all these points, and let go. */
const drag = (page, e, from, ...way) => {
  page.fire(e, 'mousedown', { clientX: from[0], clientY: from[1] });
  for (const [x, y] of way) page.fire(null, 'mousemove', { clientX: x, clientY: y });
  page.fire(null, 'mouseup', {});
};
const middle = (e) => [
  e.offsetLeft + parseFloat(e.style.width) / 2,
  e.offsetTop + parseFloat(e.style.height) / 2,
];
const until = (page, ready, step = 50) => {
  for (let i = 0; i < 4000 && !over(page); i++) {
    const found = ready();
    if (found) return found;
    page.advance(step);
  }
};

const PLAY = {
  button(page, ok) {
    const [name] = quoted(text(page));
    page.click(ok ? button(page, name) : by(page, 'button').find((b) => b.textContent !== name));
  },
  'odd colour'(page, ok) {
    const it = painted(page, /the (\w+) circle/.exec(text(page))[1])[0];
    page.click(ok ? it : by(page, 'div').find((d) => d !== it));
  },
  type: (page, ok) => fill(page, /Type (\S+)/.exec(text(page))[1] + (ok ? '' : '0')),
  choose(page, ok) {
    const name = /Choose (\w+)/.exec(text(page))[1];
    page.set(by(page, 'select')[0], ok ? name : by(page, 'option').find((o) => o.value !== name).value);
  },
  form(page, ok) {
    const rows = by(page, 'p');
    for (const r of rows) page.set(r.children[1], r.children[2].textContent.trim());
    if (!ok) rows[1].children[1].value = '';
    page.click(button(page, 'Send'));
  },
  'moving square'(page, ok) {
    const colour = /the (\w+) square/.exec(text(page))[1];
    if (!ok) return page.click(by(page, 'div').find((d) => d.style.background === '#e4e4e4'));
    repeat(page, () => page.click(painted(page, colour)[0]));
  },
  drag(page, ok) {
    const boxes = by(page, 'div').filter((d) => d.style.border);
    for (const disc of by(page, 'div').filter((d) => d.style.cursor === 'grab')) {
      const box = boxes.find((b) => (b.textContent === disc.textContent) === ok);
      drag(page, disc, middle(disc), middle(box));
    }
  },
  boxes(page, ok) {
    const names = /only: (.+)\. Then/.exec(text(page))[1].split(', ');
    if (!ok) names.pop();
    for (const l of by(page, 'label')) page.set(l.children[0], names.includes(l.textContent.trim()));
    page.click(button(page, 'Done'));
  },
  'long press'(page, ok) {
    const b = button(page, quoted(text(page))[0]);
    page.fire(b, 'mousedown');
    page.advance(ok ? parseFloat(/for ([\d.]+) seconds/.exec(text(page))[1]) * 1000 : 200);
    page.fire(b, 'mouseup');
  },
  surprise(page, ok) {
    if (!ok) return;
    repeat(page, () => {
      page.click(until(page, () => by(page, 'div')[0]));
    });
  },
  'do and leave'(page, ok) {
    const good = ink(page, /every (\w+) circle/.exec(text(page))[1]);
    repeat(page, () => {
      const d = until(page, () => by(page, 'div')[0]);
      if (d && (d.style.background === good) === ok) page.click(d);
      else page.advance(100);
    });
  },
  table(page, ok) {
    const [, what, town] = /the (sum|largest|smallest).* (\w+)\? Type/.exec(text(page));
    const cells = by(page, 'tr').map((r) => r.children.map((c) => c.textContent));
    const n = cells.filter((c) => c[2] === town).map((c) => +c[3]);
    const sum = n.reduce((a, b) => a + b, 0);
    fill(page, { sum, largest: Math.max(...n), smallest: Math.min(...n) }[what] + (ok ? 0 : 1));
  },
  'painted word'(page, ok) {
    const word = by(page, 'div')[0];
    const colour = () => by(page, 'button').find((b) => ink(page, b.textContent) === word.style.color);
    if (!ok) page.click(button(page, word.textContent.toLowerCase()));
    if (ok) repeat(page, () => page.click(colour()));
  },
  sliders(page, ok) {
    const want = text(page).match(/\d+/g);
    by(page, 'input').forEach((s, i) => page.set(s, +want[i] + (ok ? 0 : 1)));
  },
  menu(page, ok) {
    const [, a, b, c] = /Choose (\w+), then (\w+), then (\w+)/.exec(text(page));
    const last = () => page.ids.p.children.at(-1).children;
    page.click(last().find((e) => e.textContent === a));
    page.click(last().find((e) => e.textContent === b));
    page.click(last().find((e) => (e.textContent === c) === ok));
  },
  'under the pointer'(page, ok) {
    const [name] = quoted(text(page));
    const word = by(page, 'div').find((d) => (d.textContent === name) === ok);
    page.fire(word, 'mouseenter');
    page.advance(500);
    const code = page.ids.p.children.at(-1).textContent;
    page.fire(word, 'mouseleave');
    fill(page, code);
  },
  pairs(page, ok) {
    const cards = by(page, 'button');
    const known = {};
    for (let i = 0; ok && i < cards.length; i += 2) {
      for (const c of [cards[i], cards[i + 1]]) {
        page.click(c);
        (known[c.textContent] ||= []).push(c);
      }
      page.advance(1000);
    }
    for (const [a, b] of Object.values(known)) if (!a.ok) [a, b].forEach((c) => page.click(c));
  },
  'moving ball'(page, ok) {
    if (ok) repeat(page, () => page.click(by(page, 'div')[0]));
    page.click(page.ids.p);
  },
  'way through walls'(page, ok) {
    const line = page.all().find((e) => e.tag === 'polyline');
    const ball = page.all().find((e) => e.tag === 'circle');
    const way = line.attributes.points.split(' ').map((p) => p.split(',').map(Number));
    drag(page, ball, way[0], ...(ok ? way.slice(1) : [way.at(-1)]));
  },
  order(page, ok) {
    const cards = by(page, 'div').sort((a, b) => a.textContent - b.textContent);
    if (/largest/.test(text(page)) === ok) cards.reverse();
    cards.forEach((c, i) => over(page) || drag(page, c, [300, c.offsetTop], [300, i * 70]));
  },
  thinking(page, ok) {
    const q = text(page);
    const n = (q.match(/\d+/g) || []).map(Number);
    let answer;
    if (/older/.test(q)) {
      const [young, old, oldest] = [/(\w+) is younger/, /^(\w+)/, /younger than \w+\. (\w+)/].map(
        (r) => r.exec(q)[1],
      );
      answer = /second/.test(q) ? old : /youngest/.test(q) ? young : oldest;
    } else if (/bus/.test(q)) {
      const m = n[0] * 60 + n[1] + n[2] * 60 + n[3];
      answer = `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`;
    } else if (/Today/.test(q)) {
      const days = 'Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split(' ');
      answer = days[(days.indexOf(/Today is (\w+)/.exec(q)[1]) + n[0]) % 7];
    } else if (/How much/.test(q)) answer = String(n[0] * n[1] - n[2]);
    else answer = [...quoted(q)[0]].reverse().join('');
    page.click(by(page, 'button').find((b) => (b.textContent === answer) === ok));
  },
  'in the picture'(page, ok) {
    const town = /train to (\w+)/.exec(text(page))[1];
    const board = by(page, 'canvas')[0].painted;
    const y = board.find((x) => x[0] === town)[2];
    const row = board.filter((x) => x[2] === y);
    fill(page, row[/time/.test(text(page)) === ok ? 1 : 2][0]);
  },
  crowded(page, ok) {
    const [yes, name] = quoted(text(page));
    const [a, b] = by(page, 'button').slice(-2);
    page.click([a, b].find((x) => (x.textContent === yes) === ok));
    if (ok) page.click(button(page, name));
  },
  lively(page, ok) {
    const [, town, thing, code] = /Choose (\w+), tick (\w+), type (\S+), then/.exec(text(page));
    page.set(by(page, 'select')[0], town);
    page.set(by(page, 'label').find((l) => l.textContent.trim() === thing).children[0], ok);
    page.set(by(page, 'p')[0].children[0], code);
    page.click(button(page, 'Order'));
  },
  interruptions(page, ok) {
    const [, seats, mail] = /Book (\d+) seats for (\S+):/.exec(text(page));
    const no = () => ['Decline', 'No, thanks', 'Stay here'].map((x) => button(page, x)).find(Boolean);
    if (!ok)
      return page.click(['Accept all', 'Sign up', 'Open the app'].map((x) => button(page, x)).find(Boolean));
    page.click(no());
    const field = (name) => by(page, 'input').find((i) => i.attributes['aria-label'] === name);
    page.set(field('E-mail'), mail);
    page.click(until(page, no));
    page.set(field('Seats'), seats);
    page.set(by(page, 'label')[0].children[0], true);
    page.click(until(page, () => !button(page, 'Book').disabled && button(page, 'Book')));
    page.click(button(page, 'Book'));
  },
  tiles(page, ok) {
    const at = (e) => (e.offsetTop / 130) * 3 + e.offsetLeft / 130;
    const start = Array(9).fill(0);
    for (const b of by(page, 'button')) start[at(b)] = +b.textContent;
    const near = (g) =>
      [g % 3 ? g - 1 : -1, g % 3 < 2 ? g + 1 : -1, g - 3, g + 3].filter((x) => x >= 0 && x < 9);
    const gap = start.indexOf(0);
    if (!ok)
      return page.click(
        button(
          page,
          start.find((v, i) => v && !near(gap).includes(i)),
        ),
      );
    const ways = new Map([[start.join(''), []]]);
    for (const [state, way] of ways) {
      if (state === '123456780') return way.forEach((v) => page.click(button(page, v)));
      const g = state.indexOf('0');
      for (const i of near(g)) {
        const next = [...state];
        [next[g], next[i]] = [next[i], next[g]];
        if (!ways.has(next.join(''))) ways.set(next.join(''), [...way, state[i]]);
      }
    }
  },
  snake(page, ok) {
    const field = by(page, 'div')[0];
    const [W, H] = [parseFloat(field.style.width) / 50, parseFloat(field.style.height) / 50];
    const spot = (e) => `${e.offsetLeft / 50},${e.offsetTop / 50}`;
    const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    if (!ok) {
      page.fire(null, 'keydown', { key: 'ArrowUp' });
      return page.advance(3000);
    }
    repeat(page, () => {
      const [apple, ...body] = field.children.map(spot);
      const first = new Map([[body[0], '']]);
      for (const [here, key] of first) {
        const [x, y] = here.split(',').map(Number);
        for (const [k, [dx, dy]] of Object.entries(KEYS)) {
          const to = `${x + dx},${y + dy}`;
          const free = x + dx >= 0 && y + dy >= 0 && x + dx < W && y + dy < H && !body.includes(to);
          if (free && !first.has(to)) first.set(to, key || k);
        }
      }
      page.fire(null, 'keydown', { key: first.get(apple) || [...first.values()][1] });
      until(page, () => spot(field.children[1]) !== body[0], 10);
    });
  },
  'nearly the same'(page, ok) {
    const odd = () => {
      const all = by(page, 'span');
      return all.find((s) => all.filter((x) => x.textContent === s.textContent).length === 1);
    };
    if (!ok) return page.click(by(page, 'span').find((s) => s !== odd()));
    repeat(page, () => page.click(odd()));
  },
  'stop at'(page, ok) {
    const sec = parseFloat(/at ([\d.]+) seconds/.exec(text(page))[1]);
    for (let i = 0; i < (ok ? 2 : 1); i++) {
      page.click(button(page, 'Start'));
      page.advance(sec * 1000);
      page.click(button(page, 'Stop'));
    }
  },
  remember(page, ok) {
    const light = by(page, 'div')[0];
    const row = [];
    let was = '#eee';
    while (!/^Now/.test(text(page))) {
      page.advance(50);
      if (light.style.background !== was && light.style.background !== '#eee')
        row.push(light.style.background);
      was = light.style.background;
    }
    const of = (colour) => by(page, 'button').find((b) => ink(page, b.textContent) === colour);
    if (!ok) return page.click(of(row.find((c) => c !== row[0])));
    row.forEach((c) => page.click(of(c)));
  },
};

/** Plays the page that is open, and lets its clock run out when it was not solved. */
function play(page, ok) {
  const { task } = page.told.find((x) => x.k === 'task') || {};
  PLAY[task](page, ok);
  page.advance(130_000);
}

module.exports = { play, PLAY };
