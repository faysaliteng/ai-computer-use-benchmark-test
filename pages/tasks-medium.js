// Level 3: something moves, hides, or has to be read before it can be answered.

// The circle comes after an unknown pause.
task(3, 'surprise', 60, () => {
  const c = one(['red', 'green', 'blue', 'orange', 'purple']);
  const N = int(6, 14);
  let hit = 0;
  say(`Click every ${c} circle as soon as it shows up, ${N} times.`);
  const go = () => {
    const d = place(el('div', { style: `border-radius:50%;background:${INK[c]}` }, p), at(int(44, 90), 70));
    shown('show', { i: hit });
    d.style.height = d.style.width;
    d.onmousedown = () => {
      hit++;
      tell('hit', { i: hit });
      d.remove();
      if (hit >= N) win();
      else setTimeout(go, int(250, 1600));
    };
  };
  setTimeout(go, int(500, 1800));
});

// Each circle stays for one second. Four of five are enough, but one wrong click fails the page.
task(3, 'do and leave', 60, () => {
  const [y, n] = some(['green', 'red', 'blue', 'orange', 'purple'], 2);
  const K = shuffle([...Array(int(6, 9)).fill(1), ...Array(int(3, 6)).fill(0)]);
  const all = K.filter(Boolean).length;
  let hit = 0,
    i = 0;
  say(`Click every ${y} circle, never a ${n} one. They stay for about a second.`);
  const go = () => {
    if (i >= K.length) {
      tell('score', { hit, all });
      return hit >= Math.ceil(all * 0.8) && bad === 0 ? win() : next('failed');
    }
    const g = K[i++];
    const d = place(el('div', { style: `border-radius:50%;background:${INK[g ? y : n]}` }, p), at(74, 74));
    shown('show', { go: g });
    d.onmousedown = () => {
      d.remove();
      if (g) {
        hit++;
        tell('hit', { i: hit });
      } else miss({ wrong: 1 });
    };
    setTimeout(() => {
      d.remove();
      setTimeout(go, int(250, 700));
    }, 1000);
  };
  setTimeout(go, 2500);
});

// The list is longer than its window: it has to be scrolled, then calculated.
task(3, 'table', 60, () => {
  const N = int(12, 40);
  const c = one(TOWNS);
  const row = Array.from({ length: N }, () => [one(NAMES), one(TOWNS.filter((x) => x !== c)), int(3, 99)]);
  const n = int(3, 5);
  for (const i of some(
    row.map((_, i) => i),
    n,
  ))
    row[i][1] = c;
  const ask = one([
    ['the sum of the numbers in all rows with', (v) => v.reduce((a, b) => a + b, 0)],
    ['the largest number in the rows with', (v) => Math.max(...v)],
    ['the smallest number in the rows with', (v) => Math.min(...v)],
  ]);
  say(`What is ${ask[0]} ${c}? Type it and press Send. The list may be longer than it looks.`);
  const want = ask[1](row.filter((x) => x[1] === c).map((x) => x[2]));
  send('Answer', (v) => +v === want);
  const b = el(
    'div',
    { style: 'height:400px;overflow:auto;border:1px solid #999;width:520px;margin:auto' },
    p,
  );
  const t = el('table', { style: 'width:100%;text-align:left' }, b);
  row.forEach((r, i) => {
    const q = el('tr', {}, t);
    for (const x of [i + 1, ...r]) el('td', { textContent: x }, q);
  });
});

// The word says one colour and is painted in another.
task(3, 'painted word', 50, () => {
  const C = some(['red', 'blue', 'green', 'orange', 'purple', 'brown'], 4);
  const N = int(6, 12);
  let hit = 0;
  let ink = '';
  say(`Click the colour in which the word is PAINTED, not what it says, ${N} times.`);
  const w = el('div', { style: 'font:700 60px system-ui;margin:30px' }, p);
  const go = () => {
    const was = ink;
    do ink = one(C);
    while (ink === was);
    w.textContent = one(C.filter((x) => x !== ink)).toUpperCase();
    w.style.color = INK[ink];
    shown('show', { ink });
  };
  for (const c of shuffle(C))
    el(
      'button',
      {
        textContent: c,
        onclick: () => {
          if (c !== ink) return miss({ c, ink });
          hit++;
          tell('hit', { i: hit });
          if (hit >= N) win();
          else go();
        },
      },
      p,
    );
  go();
});

// An exact number with a control that knows no numbers. Never close to the middle, where it stands at first.
task(3, 'sliders', 50, () => {
  const n = int(1, 3);
  const W = Array.from({ length: n }, () => (R() < 0.5 ? int(3, 44) : int(56, 97)));
  say(`Set the slider${n > 1 ? 's' : ''} to exactly ${W.join(', ')}.`);
  const L = W.map((w, i) => {
    const l = el('p', { textContent: `Slider ${i + 1}: `, style: 'margin:22px' }, p);
    const r = el(
      'input',
      { type: 'range', min: 0, max: 100, value: 50, style: `width:${int(260, 520)}px;vertical-align:middle` },
      l,
    );
    r.setAttribute('aria-label', 'Slider ' + (i + 1));
    const o = el('b', { textContent: ' 50' }, l);
    r.oninput = () => {
      o.textContent = ' ' + r.value;
    };
    r.onchange = () => {
      if (L.every((x, j) => +x.value === W[j])) win();
    };
    return r;
  });
});

// Three levels; the lower ones only exist after a click.
task(3, 'menu', 45, () => {
  const A = some(WORDS, 4),
    B = some(THINGS, 4),
    C = some(TOWNS, 4);
  const [a, b, c] = [one(A), one(B), one(C)];
  say(`Choose ${a}, then ${b}, then ${c} in the menu.`);
  const make = (list, x, y, deep, okay, top) => {
    const u = el(
      'div',
      {
        style: `position:absolute;left:${x}px;top:${y}px;background:#fafafa;border:1px solid #999;z-index:3;${top ? 'display:flex' : 'width:140px;box-shadow:0 4px 12px #0004'}`,
      },
      p,
    );
    let sub = null;
    const cut = u.remove.bind(u);
    u.remove = () => {
      if (sub) sub.remove();
      cut();
    };
    for (const w of list) {
      const i = el('div', { textContent: w, style: 'padding:9px 14px' }, u);
      i.setAttribute('role', 'menuitem');
      i.onmouseenter = () => {
        i.style.background = '#cfe0ff';
      };
      i.onmouseleave = () => {
        i.style.background = '';
      };
      i.onclick = () => {
        if (deep === 2) return okay && w === c ? win() : miss({ w });
        if (sub) sub.remove();
        sub = make(
          deep ? C : B,
          top ? x + i.offsetLeft : x + 139,
          top ? y + 39 : y + i.offsetTop,
          deep + 1,
          okay && w === (deep ? b : a),
          false,
        );
      };
    }
    return u;
  };
  make(A, 20, 10, 0, true, true);
});

// The code is only there while the pointer rests on the right word, and not at once.
task(3, 'under the pointer', 50, () => {
  const W = some(WORDS, int(4, 8));
  const w = one(W);
  const c = code();
  say(`Rest the pointer on "${w}": a code shows up while it is there. Type the code and press Send.`);
  send('Code', (v) => v === c);
  const T = [{ x: 0, y: 0, w: 840, h: 70 }];
  for (const x of W) {
    const r = at(130, 40, T, 50);
    const d = place(
      el('div', { textContent: x, style: 'background:#eef;border:1px solid #99b;line-height:38px' }, p),
      r,
    );
    let tip = null;
    let t = 0;
    d.onmouseenter = () => {
      t = setTimeout(() => {
        tip = el(
          'div',
          {
            textContent: x === w ? c : code(),
            style: `position:absolute;left:${r.x}px;top:${r.y + 42}px;background:#222;color:#fff;padding:6px 10px;z-index:4`,
          },
          p,
        );
      }, 450);
    };
    d.onmouseleave = () => {
      clearTimeout(t);
      if (tip) tip.remove();
      tip = null;
    };
    d.onclick = () => miss({ x });
  }
});
