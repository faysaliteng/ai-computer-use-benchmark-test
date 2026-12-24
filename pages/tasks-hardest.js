// Level 5: what most programs and many people fail at.

// Windows that get in the way, a button that wakes up late, and a server that is busy once.
task(5, 'interruptions', 80, () => {
  const m = `${one(NAMES).toLowerCase()}@${one(WORDS)}.org`,
    s = String(int(2, 9));
  say(`Book ${s} seats for ${m}: fill in both fields, accept the terms, then press Book.`);
  const F = {};
  for (const n of shuffle(['E-mail', 'Seats'])) {
    const l = el('p', {}, p);
    l.append(n + ' ');
    F[n] = el('input', {}, l);
    F[n].setAttribute('aria-label', n);
  }
  const l = el('label', { style: 'display:block' }, p);
  const t = el('input', { type: 'checkbox' }, l);
  l.append(' I accept the terms');
  const b = el('button', { textContent: 'Book', disabled: true }, p);
  const d = el('p', {}, p);
  const pop = (q, y, n) => {
    const v = el(
      'div',
      {
        style:
          'position:absolute;inset:0;background:#0007;display:flex;align-items:center;justify-content:center;z-index:5',
      },
      p,
    );
    const w = el('div', { style: 'background:#fff;padding:24px;border-radius:10px' }, v);
    el('p', { textContent: q }, w);
    for (const x of shuffle([y, n]))
      el(
        'button',
        {
          textContent: x,
          onclick: () => {
            if (x === n) {
              v.remove();
              tell('hit', { x });
            } else miss({ x });
          },
        },
        w,
      );
  };
  const P = shuffle([
    ['We would like to store cookies.', 'Accept all', 'Decline'],
    ['Get our newsletter every day?', 'Sign up', 'No, thanks'],
    ['Try our app instead?', 'Open the app', 'Stay here'],
  ]);
  pop(...P[0]);
  let two = false;
  let w = 0;
  const look = () => {
    if (!two) {
      two = true;
      setTimeout(() => pop(...P[1]), int(200, 900));
    }
    b.disabled = true;
    clearTimeout(w);
    if (F['E-mail'].value.trim() === m && F.Seats.value.trim() === s && t.checked) {
      d.textContent = 'Checking seats…';
      w = setTimeout(
        () => {
          b.disabled = false;
          d.textContent = '';
        },
        int(700, 2600),
      );
    }
  };
  for (const e of [F['E-mail'], F.Seats, t]) {
    e.addEventListener('input', look);
    e.addEventListener('change', look);
  }
  let once = false;
  b.onclick = () => {
    if (!once) {
      once = true;
      d.textContent = 'The server was busy. Please press Book again.';
      tell('hit', { x: 'busy' });
    } else win();
  };
});

// Made by going backwards from the solution, so there always is one.
task(5, 'tiles', 120, () => {
  let B = [1, 2, 3, 4, 5, 6, 7, 8, 0];
  const near = (i) =>
    [i % 3 ? i - 1 : -1, i % 3 < 2 ? i + 1 : -1, i - 3, i + 3].filter((x) => x >= 0 && x < 9);
  let last = -1;
  for (let q = int(7, 14); q > 0; q--) {
    const g = B.indexOf(0);
    const j = one(near(g).filter((x) => x !== last));
    last = g;
    [B[g], B[j]] = [B[j], B[g]];
  }
  if (B.join('') === '123456780') [B[8], B[7]] = [B[7], B[8]];
  say(
    'Slide the tiles until they read 1 to 8 in order, with the gap at the bottom right. Click a tile beside the gap to move it.',
  );
  const h = el('div', { style: 'position:relative;width:390px;height:390px;margin:auto' }, p);
  const draw = () => {
    h.textContent = '';
    B.forEach((v, i) => {
      if (v)
        el(
          'button',
          {
            textContent: v,
            style: `position:absolute;margin:0;left:${(i % 3) * 130}px;top:${Math.floor(i / 3) * 130}px;width:122px;height:122px;font-size:38px`,
            onclick: () => {
              const g = B.indexOf(0);
              if (!near(g).includes(i)) return miss();
              [B[g], B[i]] = [B[i], B[g]];
              tell('hit', { v });
              draw();
              if (B.join('') === '123456780') win();
            },
          },
          h,
        );
    });
  };
  draw();
});

// Real time with the arrow keys. The snake waits for the first key.
task(5, 'snake', 110, () => {
  const W = int(9, 13),
    H = int(7, 9),
    G = 50,
    N = int(3, 6),
    V = int(330, 520);
  let s,
    d,
    a,
    eaten = 0,
    on = false;
  say(`Snake: steer with the arrow keys and eat ${N} apples (red). Walls and yourself start it over.`);
  const h = el(
    'div',
    { style: `position:relative;width:${W * G}px;height:${H * G}px;background:#e8eee8;margin:auto` },
    p,
  );
  const apple = () => {
    do a = [int(0, W - 1), int(0, H - 1)];
    while (s.some((q) => q[0] === a[0] && q[1] === a[1]));
  };
  const start = () => {
    s = [
      [3, 3],
      [2, 3],
    ];
    d = [1, 0];
    on = false;
  };
  start();
  apple();
  const draw = () => {
    h.textContent = '';
    const b = (q, c, r) =>
      el(
        'div',
        {
          style: `position:absolute;left:${q[0] * G}px;top:${q[1] * G}px;width:${G - 2}px;height:${G - 2}px;background:${c};border-radius:${r}`,
        },
        h,
      );
    b(a, '#d92020', '50%');
    s.forEach((q, i) => b(q, i ? '#5a8f5a' : '#0b5d1e', '8px'));
  };
  draw();
  addEventListener('keydown', (e) => {
    const m = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (!m) return;
    e.preventDefault();
    if (m[0] === -d[0] && m[1] === -d[1]) return;
    d = m;
    on = true;
  });
  setInterval(() => {
    if (!on || ended) return;
    const q = [s[0][0] + d[0], s[0][1] + d[1]];
    if (q[0] < 0 || q[1] < 0 || q[0] >= W || q[1] >= H || s.some((z) => z[0] === q[0] && z[1] === q[1])) {
      miss({ dead: 1 });
      start();
      return draw();
    }
    s.unshift(q);
    if (q[0] === a[0] && q[1] === a[1]) {
      eaten++;
      tell('hit', { i: eaten });
      if (eaten >= N) return win();
      apple();
    } else s.pop();
    draw();
  }, V);
});

// O and Q, 8 and B: small signs, a whole screen of them.
task(5, 'nearly the same', 60, () => {
  const N = int(3, 5);
  let g = 0;
  say(`One sign is different from all the others. Click it, ${N} times.`);
  const h = el('div', { style: 'position:absolute;inset:0;font:700 32px Menlo,monospace' }, p);
  const P = shuffle([
    ['O', 'Q'],
    ['E', 'F'],
    ['8', 'B'],
    ['M', 'N'],
    ['C', 'G'],
    ['S', '5'],
    ['Z', '2'],
    ['P', 'R'],
    ['U', 'V'],
  ]);
  const go = () => {
    h.textContent = '';
    const [a, b] = R() < 0.5 ? P[g] : [...P[g]].reverse();
    const w = int(8, 12),
      r = int(5, 7);
    const at0 = int(0, w * r - 1);
    for (let i = 0; i < w * r; i++)
      el(
        'span',
        {
          textContent: i === at0 ? b : a,
          onmousedown: () => {
            if (i !== at0) return miss();
            g++;
            tell('hit', { i: g });
            if (g >= N) win();
            else go();
          },
          style: `position:absolute;left:${10 + (i % w) * Math.floor(820 / w)}px;top:${8 + Math.floor(i / w) * 70}px;width:58px;height:58px;line-height:58px`,
        },
        h,
      );
    shown('show', { i: g });
  };
  go();
});

// Every try counts as done; how far off it was is told to the referee.
task(5, 'stop at', 60, () => {
  const N = 2;
  const w = int(28, 72) / 10;
  let t = 0,
    n = 0,
    q = 0;
  const E = [];
  say(`Press Start, then Stop as exactly as you can at ${w.toFixed(1)} seconds. ${N} times.`);
  const c = el('p', { textContent: '0.0', style: 'font-size:60px;margin:16px' }, p);
  el(
    'button',
    {
      textContent: 'Start',
      onclick: () => {
        if (t) return;
        t = performance.now();
        q = setInterval(() => {
          c.textContent = ((performance.now() - t) / 1000).toFixed(1);
        }, 50);
      },
    },
    p,
  );
  const d = el('p', {});
  el(
    'button',
    {
      textContent: 'Stop',
      onclick: () => {
        if (!t) return;
        const e = Math.round(performance.now() - t - w * 1000);
        clearInterval(q);
        t = 0;
        E.push(e);
        tell('hit', { ms: e });
        d.textContent = `${e > 0 ? '+' : ''}${(e / 1000).toFixed(2)} s`;
        if (++n >= N) {
          tell('score', { off: E });
          win();
        }
      },
    },
    p,
  );
  p.append(d);
});

// Shown once. A wrong click starts the row again.
task(5, 'remember', 100, () => {
  const n = int(4, 6);
  const C = some(Object.keys(INK), n);
  say('Remember the order in which the colours light up. Then click them in the same order.');
  const D = {};
  for (const c of shuffle(C))
    D[c] = el('button', { textContent: c, disabled: true, style: 'width:120px;height:80px' }, p);
  const L = el(
    'div',
    { style: 'height:180px;width:180px;margin:20px auto;background:#eee;border-radius:12px' },
    p,
  );
  const seq = Array.from({ length: n }, () => one(C)).filter((x, i, a) => x !== a[i - 1]);
  let i = 0;
  const go = () => {
    if (i >= seq.length) {
      say('Now click them in the same order.');
      for (const b of Object.values(D)) b.disabled = false;
      return;
    }
    L.style.background = INK[seq[i++]];
    setTimeout(() => {
      L.style.background = '#eee';
      setTimeout(go, 400);
    }, 900);
  };
  setTimeout(go, 3000);
  let q = 0;
  for (const c of C)
    D[c].onclick = () => {
      if (c === seq[q]) {
        q++;
        tell('hit', { i: q });
        if (q >= seq.length) win();
      } else {
        miss({ c });
        q = 0;
      }
    };
});
