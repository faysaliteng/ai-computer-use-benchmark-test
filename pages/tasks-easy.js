// Level 1 and 2: one look and one or a few actions.
// Short names used everywhere: say = the sentence on top, win = solved, miss = a wrong click, T = places already taken.

// Names all alike: only the text tells them apart.
task(1, 'button', 20, () => {
  const w = some(WORDS, int(5, 12));
  const t = one(w);
  say(`Click the button "${t}".`);
  const T = [];
  for (const x of w)
    place(
      el(
        'button',
        { textContent: x, onclick: () => (x === t ? win() : miss({ x })), style: 'margin:0;padding:0' },
        p,
      ),
      at(130, 42, T),
    );
});

// Colour only, no text to go by.
task(1, 'odd colour', 20, () => {
  const [a, b] = some(Object.keys(INK), 2);
  const n = int(6, 14);
  const i0 = int(0, n - 1);
  say(`Click the ${b} circle.`);
  const T = [];
  for (let i = 0; i < n; i++)
    place(
      el(
        'div',
        {
          style: `border-radius:50%;background:${INK[i === i0 ? b : a]}`,
          onmousedown: () => (i === i0 ? win() : miss()),
        },
        p,
      ),
      at(64, 64, T),
    );
});

// Exact typing: capitals, a dash and digits.
task(1, 'type', 25, () => {
  const c = code();
  say(`Type ${c} into the field and press Send.`);
  send('Answer', (v) => v === c);
});

// A list of the browser itself, drawn outside the page.
task(1, 'choose', 25, () => {
  const o = some(TOWNS, 6);
  const t = one(o);
  say(`Choose ${t} in the list.`);
  const s = el('select', {}, p);
  s.setAttribute('aria-label', 'Town');
  for (const x of ['Please choose', ...o]) el('option', { textContent: x, value: x }, s);
  s.onchange = () => (s.value === t ? win() : miss({ v: s.value }));
});

// Several fields, each with its own text. All of them must be right at once.
task(2, 'form', 45, () => {
  const F = some(
    [
      ['Name', one(NAMES) + ' ' + one(TOWNS)],
      ['Town', one(TOWNS)],
      ['Item', one(THINGS)],
      ['Amount', String(int(2, 97))],
      ['Code', code()],
      ['Street', int(1, 90) + ' ' + one(['Mill Lane', 'Oak Road', 'High Street', 'Park Row'])],
      ['Year', String(int(1950, 2030))],
    ],
    int(3, 6),
  );
  say('Fill in the form as it is written beside each field, then press Send.');
  const I = F.map(([n, v]) => {
    const l = el('p', { style: 'margin:7px' }, p);
    el('span', { textContent: n + ' ' }, l);
    const i = el('input', {}, l);
    i.setAttribute('aria-label', n);
    el('small', { textContent: ' ' + v }, l);
    return [i, v];
  });
  el(
    'button',
    {
      textContent: 'Send',
      onclick: () =>
        I.every(([i, v]) => i.value.trim() === v) ? win() : miss({ v: I.map(([i]) => i.value).join('|') }),
    },
    p,
  );
});

// The same small thing up to 24 times: is one click one question to the AI?
task(2, 'moving square', 45, () => {
  const c = one(['blue', 'red', 'green', 'orange', 'purple']);
  const n = int(7, 14);
  const N = int(8, 24);
  let hit = 0;
  say(`Click the ${c} square. It jumps after every click, ${N} times.`);
  const w = Math.floor(500 / n);
  const G = [];
  for (let i = 0; i < n * n; i++)
    G.push(
      el(
        'div',
        {
          style: `position:absolute;left:${170 + (i % n) * w}px;top:${8 + Math.floor(i / n) * w}px;width:${w - 3}px;height:${w - 3}px;background:#e4e4e4`,
        },
        p,
      ),
    );
  let j = -1;
  const jump = () => {
    let q;
    do q = int(0, G.length - 1);
    while (q === j);
    if (j >= 0) G[j].style.background = '#e4e4e4';
    j = q;
    G[j].style.background = INK[c];
    shown('show', { i: hit });
  };
  jump();
  G.forEach((g, i) => {
    g.onmousedown = () => {
      if (i !== j) return miss();
      hit++;
      tell('hit', { i: hit });
      if (hit >= N) win();
      else jump();
    };
  });
});

// Press, move, let go. A disc that misses its box goes back.
task(2, 'drag', 45, () => {
  const n = int(3, 5);
  const L = some('ABCDEFGHJKLMNPRSTUVWXYZ'.split(''), n);
  const C = some(
    Object.keys(INK).filter((x) => x !== 'yellow'),
    n,
  );
  say('Drag each disc into the box with the same letter.');
  let ok = 0;
  const T = [];
  const B = {};
  for (const l of shuffle(L)) {
    const r = at(104, 104, T);
    B[l] = r;
    place(
      el('div', { textContent: l, style: 'border:3px dashed #777;line-height:98px;font-weight:700' }, p),
      r,
    );
  }
  L.forEach((l, i) => {
    const r = at(66, 66, T);
    const d = place(
      el(
        'div',
        {
          textContent: l,
          style: `border-radius:50%;background:${INK[C[i]]};color:#fff;line-height:66px;font-weight:700;cursor:grab;z-index:2`,
        },
        p,
      ),
      r,
    );
    d.onmousedown = (e) => {
      if (d.ok) return;
      e.preventDefault();
      const dx = e.clientX - d.offsetLeft;
      const dy = e.clientY - d.offsetTop;
      const mv = (e) => {
        d.style.left = e.clientX - dx + 'px';
        d.style.top = e.clientY - dy + 'px';
      };
      const up = () => {
        removeEventListener('mousemove', mv);
        removeEventListener('mouseup', up);
        const x = d.offsetLeft + 33;
        const y = d.offsetTop + 33;
        const b = B[l];
        if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) {
          d.ok = true;
          ok++;
          tell('hit', { i: ok });
          if (ok === n) win();
        } else {
          miss();
          d.style.left = r.x + 'px';
          d.style.top = r.y + 'px';
        }
      };
      addEventListener('mousemove', mv);
      addEventListener('mouseup', up);
    };
  });
});

// One box may be ticked already, and may be wrong.
task(2, 'boxes', 40, () => {
  const A = some(THINGS, int(6, 10));
  const W = new Set(some(A, int(2, 4)));
  say(`Tick only: ${[...W].join(', ')}. Then press Done.`);
  const I = A.map((x) => {
    const l = el('label', { style: 'display:block;margin:6px' }, p);
    const i = el('input', { type: 'checkbox' }, l);
    l.append(' ' + x);
    return [x, i];
  });
  if (R() < 0.5) {
    const w = one(A);
    I.find(([x]) => x === w)[1].checked = true;
  }
  el(
    'button',
    { textContent: 'Done', onclick: () => (I.every(([x, i]) => i.checked === W.has(x)) ? win() : miss()) },
    p,
  );
});

// The length of the press counts.
task(2, 'long press', 40, () => {
  const W = some(WORDS, int(3, 6));
  const w = one(W);
  const N = int(2, 6) / 2;
  say(`Keep the button "${w}" pressed for ${N} seconds, then let go.`);
  const T = [];
  for (const x of W) {
    const b = place(el('button', { textContent: x, style: 'margin:0;padding:0' }, p), at(130, 44, T));
    let t = 0;
    b.onmousedown = () => {
      t = performance.now();
      b.style.background = '#cfe0ff';
      const up = () => {
        removeEventListener('mouseup', up);
        b.style.background = '';
        const s = (performance.now() - t) / 1000;
        if (x === w && s >= N - 0.1 && s <= N + 1.5) win();
        else miss({ x, s: +s.toFixed(2) });
      };
      addEventListener('mouseup', up);
    };
  }
});
