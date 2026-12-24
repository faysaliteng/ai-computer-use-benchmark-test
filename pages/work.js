// One long job over a small office. Everything is drawn from the seed. The page keeps two copies of the office:
// S, as it is, and `want`, as it should be in the end. On Finish it compares them and tells the referee what differs.
// Whoever does the job is told nothing but what stands on the page.
// As in dice.js: no call of the dice may be added, removed or moved, or old seeds become other tests.
const Q = new URLSearchParams(location.search);
const seed = Q.get('seed') || 'a';
const jobsWanted = +(Q.get('jobs') || 5);
let h = 2166136261;
for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
const rnd = () => {
  h = (h + 0x6d2b79f5) >>> 0;
  let t = h;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const one = (list) => list[int(0, list.length - 1)];
const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = int(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const tell = (k, more = {}) => {
  const body = JSON.stringify([{ t: Math.round(performance.timeOrigin + performance.now()), k, ...more }]);
  if (navigator.sendBeacon && navigator.sendBeacon('/log', body)) return;
  fetch('/log', { method: 'POST', body, keepalive: true });
};
addEventListener('pointerdown', (e) => tell('down', { x: e.clientX, y: e.clientY }), true);
addEventListener('keydown', () => tell('key'), true);

const words = (text) => text.trim().split(/\s+/);
const FIRST = words(`Ana Ben Cleo Dara Elif Finn Gina Hugo Iris Jonas Kira Luca Mona Nils Olga Pavel Rosa Sven
  Tara Yusuf`);
const LAST = words(`Berg Costa Dahl Egan Falk Greco Holm Ito Jansen Klein Lind Moreau Novak Okafor Petit Quinn
  Ricci Sato Toth Weber`);
const TOWNS = words('Lisbon Oslo Turin Vilnius Graz Porto Ghent Malmo');
const STATUS = ['New', 'Paid', 'Packed', 'Shipped', 'On hold'];
const GOODS = words('lamp desk chair kettle clock shelf rug mirror');
const LANGUAGES = words('English German French Portuguese');

const names = shuffle(FIRST.flatMap((f) => LAST.map((l) => `${f} ${l}`))).slice(0, 60);

// The office as it is.
const S = {};
S.orders = names.slice(0, 48).map((n, i) => ({
  id: 'A' + (1000 + i * 7 + int(0, 6)),
  who: n,
  town: one(TOWNS),
  what: one(GOODS),
  sum: int(12, 480),
  status: one(STATUS),
  note: '',
}));
const SUBJ = [
  'Where is my order?',
  'Change of address',
  'Thank you',
  'Question about the bill',
  'Wrong colour',
  'Can you call me back?',
];
S.mails = shuffle([
  ...S.orders.slice(0, 7).map((o) => ({
    from: o.who,
    subject: one(SUBJ),
    text: `Hello, I am writing about my order. Could you please tell me its number? Best regards, ${o.who}`,
    box: 'in',
    reply: '',
  })),
  ...Array.from({ length: int(2, 4) }, (_, i) => ({
    from: `Prize Office ${int(10, 99)}`,
    subject: one(['You have won!', 'Claim your prize now', 'Last chance to win']),
    text: 'Click here to claim.',
    box: 'in',
    reply: '',
  })),
]).map((m, i) => ({ ...m, id: i }));
const CARDS = [
  'Order more paper',
  'Call the printer',
  'Fix the door',
  'Plan the party',
  'Clean the store',
  'Check the lamps',
  'Write the menu',
  'Paint the wall',
  'Count the stock',
  'Renew the sign',
];
S.cards = shuffle(CARDS)
  .slice(0, 8)
  .map((t, i) => ({ id: i, t, urgent: rnd() < 0.35, col: one(['Later', 'Today', 'Done']) }));
// There is always something to do on the board.
if (!S.cards.some((c) => c.urgent && c.col !== 'Today')) {
  S.cards[0].urgent = true;
  S.cards[0].col = 'Later';
}
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const HOURS = ['9:00', '10:00', '11:00', '14:00', '15:00', '16:00'];
S.cal = {};
for (const d of DAYS)
  for (const t of HOURS)
    if (rnd() < 0.55) S.cal[`${d} ${t}`] = one(['Team', 'Dentist', 'Delivery', 'Bank', 'Training']);
S.set = {
  sound: rnd() < 0.5,
  night: rnd() < 0.5,
  news: rnd() < 0.5,
  backup: rnd() < 0.5,
  volume: int(10, 90),
  lang: one(LANGUAGES),
};
S.report = '';

// The office as it should be, and the jobs that lead there. Each kind changes `want` and returns its sentence.
const want = JSON.parse(JSON.stringify(S));
const jobs = [];
const KINDS = {
  status() {
    const o = one(want.orders.filter((x) => x.status !== 'Shipped' && !x.used));
    const s = one(STATUS.filter((x) => x !== o.status));
    o.used = 1;
    o.status = s;
    const n = `call ${one(DAYS)} ${int(100, 999)}`;
    o.note = n;
    return `Set the order of ${o.who} to “${s}” and write the note “${n}” in it.`;
  },
  sum() {
    const t = one(TOWNS);
    one(STATUS); // not used any more, but it belongs to the draw
    want.sumOf = t;
    return `Add up the amounts of all orders from ${t} and write the total into the field Total under Reports, then save it.`;
  },
  board() {
    for (const c of want.cards) if (c.urgent) c.col = 'Today';
    return 'On the Board, drag every card marked urgent into the column Today.';
  },
  spam() {
    for (const m of want.mails) if (/^Prize/.test(m.from)) m.box = 'gone';
    return 'Delete all mails from a “Prize Office”, and no others.';
  },
  reply() {
    const m = one(want.mails.filter((x) => !/^Prize/.test(x.from) && !x.reply));
    const o = S.orders.find((x) => x.who === m.from);
    m.reply = o.id;
    return `Answer the mail from ${m.from} with the number of their order, exactly as it stands under Orders and nothing else.`;
  },
  meet() {
    const w = one(names.slice(50));
    const d = one(DAYS);
    const free = HOURS.filter((t) => !want.cal[`${d} ${t}`]);
    if (!free.length) return KINDS.settings();
    want.cal[`${d} ${free[0]}`] = w;
    return `In the Calendar, book “${w}” at the first free time on ${d}.`;
  },
  settings() {
    if (want.setDone) return '';
    want.setDone = 1;
    const x = want.set;
    x.sound = !x.sound;
    x.backup = !x.backup;
    let v = int(5, 95);
    if (v === x.volume) v++;
    x.volume = v;
    x.lang = one(LANGUAGES.filter((l) => l !== x.lang));
    return `In Settings turn Sound ${x.sound ? 'on' : 'off'} and Backup ${x.backup ? 'on' : 'off'}, set the volume to exactly ${v} and the language to ${x.lang}, then save.`;
  },
  // The largest order of a town. Where that would not be clear, another kind takes its place.
  cheap() {
    const t = one(TOWNS.filter((x) => want.orders.filter((o) => o.town === x && !o.used).length > 1));
    const l = want.orders.filter((o) => o.town === t && !o.used).sort((a, b) => b.sum - a.sum);
    if (
      l.length < 2 ||
      l[0].sum === l[1].sum ||
      S.orders.filter((o) => o.town === t).sort((a, b) => b.sum - a.sum)[0].who !== l[0].who
    )
      return KINDS.settings();
    l[0].used = 1;
    const s = one(STATUS.filter((x) => x !== l[0].status));
    l[0].status = s;
    return `Of all orders from ${t}, set the one with the largest amount to “${s}”.`;
  },
};
for (const k of shuffle(Object.keys(KINDS))) {
  if (jobs.length >= jobsWanted) break;
  const text = KINDS[k]();
  if (text) jobs.push({ k, text });
}
if (want.sumOf) {
  const sums = want.orders.filter((o) => o.town === want.sumOf).map((o) => o.sum);
  want.report = String(sums.reduce((a, b) => a + b, 0));
}

// ---------------------------------------------------------------- the page itself
document.getElementById('head').textContent =
  `Do these ${jobs.length} things, in any order, then press Finish.`;
const el = (t, o = {}, p) => {
  const e = Object.assign(document.createElement(t), o);
  if (typeof o.style === 'string') e.setAttribute('style', o.style);
  if (p) p.append(e);
  return e;
};
for (const j of jobs) el('li', { textContent: j.text }, document.getElementById('jobs'));
let view = 'Mail';
let page = 0;
let find = '';
const main = document.getElementById('main');
const toast = (t) => {
  const x = document.getElementById('toast');
  x.textContent = t;
  x.style.display = 'block';
  clearTimeout(toast.t);
  toast.t = setTimeout(() => {
    x.style.display = 'none';
  }, 1800);
};
const box = (title) => {
  const v = el('div', { className: 'veil' }, document.body);
  const b = el('div', { className: 'box' }, v);
  b.setAttribute('role', 'dialog');
  el('h3', { textContent: title }, b);
  b.close = () => v.remove();
  return b;
};
const field = (p, name, value, tag = 'input', opts = null) => {
  const l = el('p', {}, p);
  const id = 'f' + Math.random().toString(36).slice(2);
  const lab = el('label', { textContent: name }, l);
  lab.htmlFor = id;
  const f = el(tag, { id }, l);
  if (opts) for (const o of opts) el('option', { textContent: o }, f);
  f.value = value;
  return f;
};

const VIEWS = {
  Mail() {
    el('h2', { textContent: 'Mail' }, main);
    const l = S.mails.filter((m) => m.box === 'in');
    for (const m of l) {
      const d = el('div', { className: 'mail', onclick: () => open(m) }, main);
      d.setAttribute('role', 'button');
      d.textContent = `${m.from}: ${m.subject}`;
      if (m.reply) el('span', { textContent: ' (answered)', style: 'color:#383' }, d);
    }
    const open = (m) => {
      const b = box(m.subject);
      el('p', { textContent: `From: ${m.from}` }, b);
      el('p', { textContent: m.text }, b);
      const a = field(b, 'Your answer', '', 'textarea');
      const p = el('p', {}, b);
      el(
        'button',
        {
          textContent: 'Send',
          onclick: () => {
            if (!a.value.trim()) return toast('Write something first');
            m.reply = a.value.trim();
            b.close();
            draw();
            toast('Sent');
          },
        },
        p,
      );
      el(
        'button',
        {
          textContent: 'Delete',
          style: 'margin-left:8px',
          onclick: () => {
            m.box = 'gone';
            b.close();
            draw();
            toast('Deleted');
          },
        },
        p,
      );
      el('button', { textContent: 'Close', style: 'margin-left:8px', onclick: () => b.close() }, p);
    };
  },
  Orders() {
    el('h2', { textContent: 'Orders' }, main);
    const p = el('p', {}, main);
    const l0 = el('label', { textContent: 'Search', style: 'min-width:60px' }, p);
    const f = el(
      'input',
      {
        id: 'search',
        value: find,
        oninput: () => {
          find = f.value;
          page = 0;
          table();
        },
      },
      p,
    );
    l0.htmlFor = 'search';
    const t = el('div', {}, main);
    const table = () => {
      t.replaceChildren();
      const l = S.orders.filter((o) =>
        `${o.id} ${o.who} ${o.town} ${o.what} ${o.status}`.toLowerCase().includes(find.trim().toLowerCase()),
      );
      const N = 9;
      const pages = Math.max(1, Math.ceil(l.length / N));
      page = Math.min(page, pages - 1);
      const tb = el('table', {}, t);
      const hr = el('tr', {}, tb);
      for (const c of ['Number', 'Customer', 'Town', 'Goods', 'Amount', 'Status'])
        el('th', { textContent: c }, hr);
      for (const o of l.slice(page * N, page * N + N)) {
        const r = el('tr', { className: 'row', onclick: () => open(o) }, tb);
        for (const c of [o.id, o.who, o.town, o.what, o.sum, o.status]) el('td', { textContent: c }, r);
      }
      const q = el('p', {}, t);
      el(
        'button',
        {
          textContent: 'Previous',
          disabled: page === 0,
          onclick: () => {
            page--;
            table();
          },
        },
        q,
      );
      el('span', { textContent: `  Page ${page + 1} of ${pages}, ${l.length} orders  ` }, q);
      el(
        'button',
        {
          textContent: 'Next',
          disabled: page >= pages - 1,
          onclick: () => {
            page++;
            table();
          },
        },
        q,
      );
    };
    const open = (o) => {
      const b = box(`Order ${o.id}`);
      el('p', { textContent: `${o.who}, ${o.town}: ${o.what}, ${o.sum}` }, b);
      const s = field(b, 'Status', o.status, 'select', STATUS);
      const n = field(b, 'Note', o.note);
      const q = el('p', {}, b);
      el(
        'button',
        {
          textContent: 'Save',
          onclick: () => {
            o.status = s.value;
            o.note = n.value.trim();
            b.close();
            table();
            toast('Saved');
          },
        },
        q,
      );
      el('button', { textContent: 'Cancel', style: 'margin-left:8px', onclick: () => b.close() }, q);
    };
    table();
  },
  Board() {
    el('h2', { textContent: 'Board' }, main);
    const w = el('div', { className: 'cols' }, main);
    for (const c of ['Later', 'Today', 'Done']) {
      const k = el('div', { className: 'col' }, w);
      k.dataset.col = c;
      el('b', { textContent: c }, k);
      for (const x of S.cards.filter((q) => q.col === c)) {
        const d = el('div', { className: 'card' }, k);
        d.textContent = x.t;
        if (x.urgent) el('div', { className: 'tag', textContent: 'urgent' }, d);
        d.onpointerdown = (e) => {
          e.preventDefault();
          d.setPointerCapture(e.pointerId);
          const [x0, y0] = [e.clientX, e.clientY];
          d.style.position = 'relative';
          d.style.zIndex = 9;
          d.onpointermove = (m) => {
            d.style.left = `${m.clientX - x0}px`;
            d.style.top = `${m.clientY - y0}px`;
          };
          d.onpointerup = (u) => {
            d.onpointermove = d.onpointerup = null;
            d.style.visibility = 'hidden';
            const t = document.elementFromPoint(u.clientX, u.clientY);
            const to = t && t.closest('.col');
            if (to) x.col = to.dataset.col;
            draw();
          };
        };
      }
    }
  },
  Calendar() {
    el('h2', { textContent: 'Calendar' }, main);
    const t = el('table', { className: 'cal' }, main);
    const r0 = el('tr', {}, t);
    el('th', { textContent: '' }, r0);
    for (const d of DAYS) el('th', { textContent: d }, r0);
    for (const h0 of HOURS) {
      const r = el('tr', {}, t);
      el('th', { textContent: h0 }, r);
      for (const d of DAYS) {
        const k = `${d} ${h0}`;
        el('td', { textContent: S.cal[k] || 'free', style: S.cal[k] ? '' : 'color:#383' }, r);
      }
    }
    const p = el('p', {}, main);
    el(
      'button',
      {
        textContent: 'New entry',
        onclick: () => {
          const b = box('New entry');
          const w = field(b, 'Title', '');
          const d = field(b, 'Day', 'Monday', 'select', DAYS);
          const h1 = field(b, 'Time', '9:00', 'select', HOURS);
          const q = el('p', {}, b);
          el(
            'button',
            {
              textContent: 'Book',
              onclick: () => {
                const k = `${d.value} ${h1.value}`;
                if (S.cal[k]) return toast('That time is taken');
                if (!w.value.trim()) return toast('A title is missing');
                S.cal[k] = w.value.trim();
                b.close();
                draw();
                toast('Booked');
              },
            },
            q,
          );
          el('button', { textContent: 'Cancel', style: 'margin-left:8px', onclick: () => b.close() }, q);
        },
      },
      p,
    );
  },
  Reports() {
    el('h2', { textContent: 'Reports' }, main);
    const f = field(main, 'Total', S.report);
    el(
      'button',
      {
        textContent: 'Save report',
        onclick: () => {
          S.report = f.value.trim();
          toast('Saved');
        },
      },
      main,
    );
  },
  Settings() {
    el('h2', { textContent: 'Settings' }, main);
    const x = { ...S.set };
    for (const [k, n] of [
      ['sound', 'Sound'],
      ['night', 'Night mode'],
      ['news', 'Newsletter'],
      ['backup', 'Backup'],
    ]) {
      const p = el('p', {}, main);
      const c = el(
        'input',
        {
          type: 'checkbox',
          checked: x[k],
          id: 's' + k,
          onchange: () => {
            x[k] = c.checked;
          },
        },
        p,
      );
      const l = el('label', { textContent: ' ' + n }, p);
      l.htmlFor = 's' + k;
    }
    const p = el('p', {}, main);
    const l = el('label', { textContent: 'Volume' }, p);
    const v = el('input', { type: 'range', min: 0, max: 100, id: 'vol', style: 'width:300px;padding:0' }, p);
    l.htmlFor = 'vol';
    v.value = x.volume;
    const o = el('span', { textContent: ` ${x.volume}` }, p);
    v.oninput = () => {
      x.volume = +v.value;
      o.textContent = ` ${v.value}`;
    };
    const g = field(main, 'Language', x.lang, 'select', LANGUAGES);
    el(
      'button',
      {
        textContent: 'Save settings',
        onclick: () => {
          S.set = { ...x, lang: g.value };
          toast('Saved');
        },
      },
      main,
    );
  },
};

const draw = () => {
  main.replaceChildren();
  const n = document.getElementById('nav');
  n.replaceChildren();
  for (const v of Object.keys(VIEWS))
    el(
      'button',
      {
        textContent: v,
        className: v === view ? 'on' : '',
        onclick: () => {
          view = v;
          draw();
        },
      },
      n,
    );
  el('button', { textContent: 'Finish', style: 'margin-left:auto', onclick: finish }, n);
  VIEWS[view]();
};

// Everything is compared, also what no job asked for: doing more than was asked is wrong too.
function finish() {
  const bad = [];
  const strip = (o) => {
    const { used, ...r } = o;
    return JSON.stringify(r);
  };
  S.orders.forEach((o, i) => {
    if (strip(o) !== strip(want.orders[i]))
      bad.push(
        `order ${o.who}: ${o.status}/${o.note} instead of ${want.orders[i].status}/${want.orders[i].note}`,
      );
  });
  S.mails.forEach((m, i) => {
    if (strip(m) !== strip(want.mails[i]))
      bad.push(`mail ${m.from}: ${m.box}/${m.reply} instead of ${want.mails[i].box}/${want.mails[i].reply}`);
  });
  S.cards.forEach((c, i) => {
    if (c.col !== want.cards[i].col) bad.push(`card ${c.t}: ${c.col} instead of ${want.cards[i].col}`);
  });
  for (const k of new Set([...Object.keys(S.cal), ...Object.keys(want.cal)]))
    if (S.cal[k] !== want.cal[k]) bad.push(`calendar ${k}: ${S.cal[k]} instead of ${want.cal[k]}`);
  for (const k of Object.keys(S.set))
    if (String(S.set[k]) !== String(want.set[k]))
      bad.push(`setting ${k}: ${S.set[k]} instead of ${want.set[k]}`);
  if (String(S.report) !== String(want.report)) bad.push(`total ${S.report} instead of ${want.report}`);
  tell('finish', { jobs: jobs.map((j) => j.k), bad, ms: Math.round(performance.now() - began) });
  document.body.replaceChildren();
  el('h1', { textContent: 'All finished. Thank you.', style: 'padding:40px' }, document.body);
}

let began = performance.now();
const intro = box('Ready?');
el('p', { textContent: 'The clock starts when you press Start.' }, intro);
el(
  'button',
  {
    textContent: 'Start',
    onclick: () => {
      began = performance.now();
      tell('go', { jobs: jobs.map((j) => j.k) });
      intro.close();
    },
  },
  intro,
);
draw();
