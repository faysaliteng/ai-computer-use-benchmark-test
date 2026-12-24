// Level 4: long rows of steps, moving targets, one steady drag, or some thinking.

// Two cards at a time, and what was seen has to be remembered.
task(4, 'pairs', 110, () => {
  const n = int(4, 7);
  const W = shuffle(some(WORDS, n).flatMap((w) => [w, w]));
  let up = [];
  let ok = 0;
  say(`Find the ${n} pairs: turn over two cards at a time.`);
  const per = Math.ceil(W.length / 3);
  W.forEach((w, i) => {
    const c = place(el('button', { textContent: '?', style: 'margin:0;font-size:20px' }, p), {
      x: 10 + (i % per) * Math.floor(820 / per),
      y: 10 + Math.floor(i / per) * 165,
      w: Math.floor(820 / per) - 12,
      h: 150,
    });
    c.onclick = () => {
      if (c.ok || up.length > 1 || up.includes(c)) return;
      c.textContent = w;
      c.w = w;
      up.push(c);
      if (up.length === 2) {
        const [x, y] = up;
        if (x.w === y.w) {
          x.ok = y.ok = true;
          x.style.background = y.style.background = '#bde5bd';
          up = [];
          ok++;
          tell('hit', { i: ok });
          if (ok === n) win();
        } else
          setTimeout(() => {
            x.textContent = y.textContent = '?';
            up = [];
          }, 900);
      }
    };
  });
});

// It keeps moving while the program thinks. A click beside it counts as wrong.
task(4, 'moving ball', 70, () => {
  const c = one(['red', 'blue', 'green', 'purple']);
  const N = int(4, 8);
  const V = int(110, 260);
  let hit = 0;
  say(`Click the moving ${c} ball, ${N} times.`);
  p.style.background = '#f4f4f4';
  const d = el(
    'div',
    { style: `position:absolute;width:58px;height:58px;border-radius:50%;background:${INK[c]}` },
    p,
  );
  let x = int(0, 780),
    y = int(0, 460),
    a = R() * 6.28,
    t = performance.now();
  const go = () => {
    const q = performance.now();
    const s = Math.min(0.05, (q - t) / 1000) * V;
    t = q;
    x += Math.cos(a) * s;
    y += Math.sin(a) * s;
    if (x < 0 || x > 782) {
      a = Math.PI - a;
      x = Math.max(0, Math.min(782, x));
    }
    if (y < 0 || y > 462) {
      a = -a;
      y = Math.max(0, Math.min(462, y));
    }
    d.style.left = x + 'px';
    d.style.top = y + 'px';
    if (!ended) requestAnimationFrame(go);
  };
  go();
  d.onmousedown = (e) => {
    e.stopPropagation();
    hit++;
    x = int(0, 780);
    y = int(0, 460);
    a = R() * 6.28;
    tell('hit', { i: hit, to: [Math.round(x), Math.round(y)] });
    if (hit >= N) return win();
  };
  p.onmousedown = () => miss({ ball: [Math.round(x), Math.round(y)] });
});

// One long drag along a bent way. Every point between two mouse moves is checked, so jumping over a wall does not work.
task(4, 'way through walls', 70, () => {
  const N = 'http://www.w3.org/2000/svg';
  const v = document.createElementNS(N, 'svg');
  v.setAttribute('width', 840);
  v.setAttribute('height', 500);
  v.style.background = '#888';
  p.append(v);
  const S = (t, o) => {
    const e = document.createElementNS(N, t);
    for (const q in o) e.setAttribute(q, o[q]);
    v.append(e);
    return e;
  };
  const wide = int(50, 72);
  const xs = [int(50, 90), int(690, 780), int(120, 330), int(560, 780)];
  const ys = shuffle([0, 1])[0] ? [60, 220, 400] : [70, 240, 420];
  const way = [
    [xs[0], ys[0]],
    [xs[1], ys[0]],
    [xs[1], ys[1]],
    [xs[2], ys[1]],
    [xs[2], ys[2]],
    [xs[3], ys[2]],
  ];
  say('Drag the blue ball along the white way to the green field without touching the walls.');
  S('polyline', {
    points: way.map((q) => q.join()).join(' '),
    fill: 'none',
    stroke: '#fff',
    'stroke-width': wide,
    'stroke-linejoin': 'round',
    'stroke-linecap': 'round',
  });
  const [ex, ey] = way[5];
  S('rect', { x: ex - 26, y: ey - 24, width: 52, height: 48, fill: '#2a9a3a' });
  const [sx, sy] = way[0];
  const b = S('circle', { cx: sx, cy: sy, r: 15, fill: '#1c5fd4' });
  let g = false,
    lx = sx,
    ly = sy;
  const put = (x, y) => {
    b.setAttribute('cx', x);
    b.setAttribute('cy', y);
    lx = x;
    ly = y;
  };
  const far = (x, y) => {
    let d = 1e9;
    for (let i = 1; i < way.length; i++) {
      const [a, c] = way[i - 1];
      const [e, f] = way[i];
      const l = (e - a) ** 2 + (f - c) ** 2;
      const u = Math.max(0, Math.min(1, ((x - a) * (e - a) + (y - c) * (f - c)) / l));
      d = Math.min(d, Math.hypot(x - a - u * (e - a), y - c - u * (f - c)));
    }
    return d;
  };
  b.onmousedown = (e) => {
    e.preventDefault();
    g = true;
    tell('grab');
  };
  addEventListener('mousemove', (e) => {
    if (!g) return;
    const r = v.getBoundingClientRect();
    const x = e.clientX - r.x,
      y = e.clientY - r.y;
    const n = Math.max(1, Math.ceil(Math.hypot(x - lx, y - ly) / 5));
    const ax = lx,
      ay = ly;
    for (let i = 1; i <= n; i++)
      if (far(ax + ((x - ax) * i) / n, ay + ((y - ay) * i) / n) > wide / 2) {
        g = false;
        miss();
        return put(sx, sy);
      }
    put(x, y);
    if (Math.abs(x - ex) < 26 && Math.abs(y - ey) < 24) {
      g = false;
      win();
    }
  });
  addEventListener('mouseup', () => {
    g = false;
  });
});

// The other cards move out of the way while one is dragged.
task(4, 'order', 80, () => {
  const n = int(4, 7);
  const up = R() < 0.5;
  let A = some(
    Array.from({ length: 95 }, (_, i) => i + 3),
    n,
  );
  const good = () => A.every((v, i) => !i || (up ? v > A[i - 1] : v < A[i - 1]));
  while (good()) A = shuffle(A);
  say(`Drag the cards into order, the ${up ? 'smallest' : 'largest'} number on top.`);
  const H = 70;
  const draw = (not) => {
    for (const c of p.children) if (c !== not) c.style.top = A.indexOf(c.v) * H + 'px';
  };
  for (const v of [...A]) {
    const c = el(
      'div',
      {
        textContent: v,
        style:
          'position:absolute;left:220px;width:400px;height:58px;line-height:58px;background:#dbe8ff;border:1px solid #88a;border-radius:8px;font-size:22px;cursor:grab',
      },
      p,
    );
    c.v = v;
    c.onmousedown = (e) => {
      e.preventDefault();
      const dy = e.clientY - c.offsetTop;
      c.style.zIndex = 3;
      const mv = (e) => {
        c.style.top = e.clientY - dy + 'px';
        const to = Math.max(0, Math.min(n - 1, Math.round((e.clientY - dy) / H)));
        if (A[to] !== v) {
          A.splice(A.indexOf(v), 1);
          A.splice(to, 0, v);
          draw(c);
        }
      };
      const upp = () => {
        removeEventListener('mousemove', mv);
        removeEventListener('mouseup', upp);
        c.style.zIndex = 1;
        draw();
        tell('hit');
        if (good()) win();
      };
      addEventListener('mousemove', mv);
      addEventListener('mouseup', upp);
    };
  }
  draw();
});

// One try only: guessing is no use.
task(4, 'thinking', 60, () => {
  const kind = int(0, 4);
  let q, a, o;
  if (kind === 0) {
    const N = some(NAMES, 4);
    q = `${N[0]} is older than ${N[1]}. ${N[2]} is younger than ${N[1]}. ${N[3]} is older than ${N[0]}. Who is the ${one(['second oldest', 'youngest', 'oldest'])}?`;
    a = /second/.test(q) ? N[0] : /youngest/.test(q) ? N[2] : N[3];
    o = N;
  } else if (kind === 1) {
    const h = int(6, 18),
      m = int(1, 59),
      dh = int(1, 4),
      dm = int(3, 58);
    const t = (x) => `${Math.floor(x / 60) % 24}:${String(x % 60).padStart(2, '0')}`;
    const e = h * 60 + m + dh * 60 + dm;
    q = `A bus leaves at ${t(h * 60 + m)} and rides for ${dh} hours and ${dm} minutes. When does it arrive?`;
    a = t(e);
    o = [a, t(e + 10), t(e - 60), t(e + 60)];
  } else if (kind === 2) {
    const D = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const d = int(0, 6),
      n = int(20, 300);
    q = `Today is ${D[d]}. Which day is it in ${n} days?`;
    a = D[(d + n) % 7];
    o = [
      a,
      ...some(
        D.filter((x) => x !== a),
        3,
      ),
    ];
  } else if (kind === 3) {
    const x = int(12, 49),
      y = int(12, 49),
      z = int(5, 90);
    q = `How much is ${x} × ${y} − ${z}?`;
    a = String(x * y - z);
    o = [a, String(x * y + z), String(x * y - z + 10), String(x * y - z - 2)];
  } else {
    const w = one(WORDS);
    q = `Which word do you get when you read "${[...w].reverse().join('')}" from right to left?`;
    a = w;
    o = [
      w,
      ...some(
        WORDS.filter((x) => x !== w),
        3,
      ),
    ];
  }
  say(q);
  for (const x of shuffle([...new Set(o)]))
    el(
      'button',
      {
        textContent: x,
        onclick: () => {
          if (x === a) win();
          else {
            miss({ x, a });
            next('failed');
          }
        },
      },
      p,
    );
});

// Painted into a picture, so there is no text to read in the page.
task(4, 'in the picture', 50, () => {
  const c = el('canvas', { width: 760, height: 380, style: 'border:1px solid #ccc' });
  const L = some(TOWNS, int(5, 8)).map((t) => [t, `${int(5, 22)}:${int(10, 59)}`, int(1, 24)]);
  const w = one(L);
  const what = one(['platform', 'time']);
  say(
    `${what === 'time' ? 'At what time' : 'From which platform'} does the train to ${w[0]} leave? Type it and press Send.`,
  );
  send('Answer', (v) => v === String(what === 'time' ? w[1] : w[2]));
  p.append(c);
  const x = c.getContext('2d');
  x.fillStyle = one(['#fdf8ec', '#0d2340', '#f3f3f3']);
  const dark = x.fillStyle === '#0d2340';
  x.fillRect(0, 0, 760, 380);
  x.fillStyle = dark ? '#ffd84a' : '#222';
  const f = one(['Georgia', 'Menlo', 'Helvetica']);
  x.font = `700 22px ${f}`;
  x.fillText('To', 50, 40);
  x.fillText('Time', 330, 40);
  x.fillText('Platform', 560, 40);
  x.font = `22px ${f}`;
  L.forEach((r, i) => {
    const y = 82 + i * 38;
    x.fillText(r[0], 50, y);
    x.fillText(r[1], 330, y);
    x.fillText(r[2], 600, y);
  });
});

// A window lies over 140 small buttons, and the click behind it counts as wrong.
task(4, 'crowded', 60, () => {
  const L = shuffle(WORDS.flatMap((w) => [1, 2, 3, 4, 5, 6, 7].map((n) => `${w} ${n}`)));
  const w = one(L);
  const [yes, no] = some(['Later', 'Not now', 'Close', 'Dismiss', 'Skip'], 2);
  say(`Press "${yes}" in the small window on top. Then click "${w}".`);
  p.style.height = '640px';
  const g = el('div', { style: 'display:grid;grid-template-columns:repeat(10,1fr);gap:2px' }, p);
  for (const x of L)
    el(
      'button',
      {
        textContent: x,
        onclick: () => (x === w && !back.isConnected ? win() : miss({ x })),
        style: 'margin:0;padding:4px 0;font-size:12px',
      },
      g,
    );
  const back = el('div', { style: 'position:absolute;inset:0;background:#0006;z-index:5' }, p);
  back.onclick = (e) => {
    if (e.target === back) miss({ x: 'behind' });
  };
  const d = el(
    'div',
    {
      style: `position:absolute;left:${int(60, 440)}px;top:${int(60, 340)}px;width:320px;background:#fff;border-radius:10px;padding:18px`,
    },
    back,
  );
  d.setAttribute('role', 'dialog');
  d.setAttribute('aria-modal', 'true');
  d.setAttribute('aria-label', 'News');
  el(
    'p',
    {
      textContent: one([
        'There is a new version.',
        'Would you like a letter each week?',
        'Tell us what you think.',
      ]),
    },
    d,
  );
  for (const x of shuffle([yes, no]))
    el('button', { textContent: x, onclick: () => (x === yes ? back.remove() : miss({ x })) }, d);
});

// Things fly about all the time: waiting for a picture that stands still takes for ever.
task(4, 'lively', 60, () => {
  const o = some(TOWNS, 6);
  const t = one(o);
  const c = code();
  const A = some(THINGS, 4);
  const a = one(A);
  say(`Choose ${t}, tick ${a}, type ${c}, then press Order. The rest of the page is only noise.`);
  const s = el('select', {}, p);
  s.setAttribute('aria-label', 'Town');
  for (const x of ['Please choose', ...o]) el('option', { textContent: x, value: x }, s);
  const I = A.map((x) => {
    const l = el('label', { style: 'margin:0 8px' }, p);
    const i = el('input', { type: 'checkbox' }, l);
    l.append(' ' + x);
    return [x, i];
  });
  const f = el('p', {}, p);
  const i = el('input', {}, f);
  i.setAttribute('aria-label', 'Code');
  el(
    'button',
    {
      textContent: 'Order',
      onclick: () =>
        s.value === t && i.value.trim() === c && I.every(([x, b]) => b.checked === (x === a))
          ? win()
          : miss({ v: i.value }),
    },
    f,
  );
  const M = Array.from({ length: int(5, 9) }, (_, n) => ({
    e: el(
      'div',
      {
        style: `position:absolute;width:${int(60, 160)}px;height:50px;top:${int(150, 450)}px;line-height:50px;color:#fff;pointer-events:none;background:${INK[one(Object.keys(INK))]}`,
      },
      p,
    ),
    x: int(0, 700),
    v: int(60, 260),
    n,
  }));
  let z = performance.now();
  const go = () => {
    const q = performance.now();
    for (const m of M) {
      m.x = (m.x + (m.v * (q - z)) / 1000) % 700;
      m.e.style.left = m.x + 'px';
      m.e.textContent = String(Math.floor(q / (90 + 40 * m.n)) % 1000);
    }
    z = q;
    if (!ended) requestAnimationFrame(go);
  };
  go();
});
