// The draw: every task comes once before one comes twice, in mixed order. Then page k of it is shown.
{
  const level = Q.get('level') || 'mix';
  const count = +(Q.get('count') || 20);
  const only = (Q.get('only') || '').split(',').filter(Boolean); // an older, smaller set of tasks
  const n = +(Q.get('k') || 0);

  const pool = TASKS.filter((t) => level === 'mix' || +level === t.level).filter(
    (t) => !only.length || only.includes(t.name),
  );
  const deck = [];
  while (deck.length < count) deck.push(...shuffle(pool));

  if (n >= count) {
    say('All finished. Thank you.');
    tell('all');
  } else {
    now = { ...deck[n], n };
    R = rng(`${SEED}:${n}:${now.name}`); // each page has dice of its own, so it is the same when loaded again
    tell('task', { task: now.name, level: now.level, n, of: count });
    document.getElementById('num').textContent = `Task ${n + 1} of ${count}`;
    now.run();
    shown('ready', { k: n });
    setTimeout(() => next('late'), now.sec * 1000);
  }
}
