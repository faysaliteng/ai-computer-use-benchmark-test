'use strict';
// Does the office job without a screen, only with what stands on the page, and leaves out job number `leave`.

const DO = {
  status(o, [, who, status, note]) {
    o.order(who, status, note);
  },
  sum(o, [, town]) {
    const sum = o.rows(town).filter((r) => r[2] === town).reduce((n, r) => n + +r[4], 0); // prettier-ignore
    o.go('Reports');
    o.set('Total', sum);
    o.press('Save report');
  },
  board(o) {
    o.go('Board');
    const urgent = () =>
      o.page
        .all()
        .find(
          (e) => e.className === 'card' && /urgent$/.test(e.textContent) && e.parent.dataset.col !== 'Today',
        );
    for (let card = urgent(); card; card = urgent()) {
      o.page.under = o.page.all().find((e) => e.dataset.col === 'Today');
      o.page.fire(card, 'pointerdown');
      o.page.fire(card, 'pointermove', { clientX: 100, clientY: 10 });
      o.page.fire(card, 'pointerup', { clientX: 200, clientY: 10 });
    }
  },
  spam(o) {
    o.go('Mail');
    for (let m = o.mail(/^Prize Office/); m; m = o.mail(/^Prize Office/)) {
      o.page.click(m);
      o.press('Delete');
    }
  },
  reply(o, [, who]) {
    const number = o.rows(who)[0][0];
    o.go('Mail');
    o.page.click(o.mail(new RegExp(`^${who}:`)));
    o.set('Your answer', number);
    o.press('Send');
  },
  meet(o, [, title, day]) {
    o.go('Calendar');
    const [head, ...hours] = o.page.all().filter((e) => e.tag === 'tr').map((r) => r.children.map((c) => c.textContent)); // prettier-ignore
    const free = hours.find((r) => r[head.indexOf(day)] === 'free')[0];
    o.press('New entry');
    o.set('Title', title);
    o.set('Day', day);
    o.set('Time', free);
    o.press('Book');
  },
  settings(o, [, sound, backup, volume, language]) {
    o.go('Settings');
    o.page.set(o.field('Sound'), sound === 'on');
    o.page.set(o.field('Backup'), backup === 'on');
    o.set('Volume', volume);
    o.set('Language', language);
    o.press('Save settings');
  },
  cheap(o, [, town, status]) {
    const [first] = o.rows(town).filter((r) => r[2] === town).sort((a, b) => b[4] - a[4]); // prettier-ignore
    o.order(first[1], status);
  },
};
const ASKED = {
  status: /^Set the order of (.+) to “(.+)” and write the note “(.+)” in it/,
  sum: /^Add up the amounts of all orders from (\w+) /,
  board: /^On the Board/,
  spam: /^Delete all mails/,
  reply: /^Answer the mail from (.+) with the number/,
  meet: /^In the Calendar, book “(.+)” at the first free time on (\w+)/,
  settings:
    /^In Settings turn Sound (\w+) and Backup (\w+), set the volume to exactly (\d+) and the language to (\w+)/,
  cheap: /^Of all orders from (\w+), set the one with the largest amount to “(.+)”/,
};

function solveOffice(page, leave = -1) {
  const o = {
    page,
    press: (name) => page.click(page.find('button', name)),
    go: (view) => o.press(view),
    field(name) {
      const label = page.all().findLast((e) => e.tag === 'label' && e.textContent.trim() === name);
      return page.all().findLast((e) => e.id === label.htmlFor);
    },
    set: (name, value) => page.set(o.field(name), value),
    mail: (r) => page.all().find((e) => e.className === 'mail' && r.test(e.textContent)),
    /** All rows of the list that hold this word, page after page. */
    rows(word) {
      o.go('Orders');
      o.set('Search', word);
      const rows = [];
      for (;;) {
        rows.push(
          ...page
            .all()
            .filter((e) => e.className === 'row')
            .map((r) => r.children.map((c) => c.textContent)),
        );
        const next = page.find('button', 'Next');
        if (next.disabled) return rows;
        page.click(next);
      }
    },
    order(who, status, note) {
      o.rows(who);
      page.click(page.all().find((e) => e.className === 'row' && e.textContent.includes(who)));
      o.set('Status', status);
      if (note) o.set('Note', note);
      o.press('Save');
    },
  };
  const jobs = page.ids.jobs.children.map((x) => x.textContent);
  o.press('Start');
  // The largest order is meant as the list stands at the beginning, so nothing here depends on the order.
  jobs.forEach((text, i) => {
    if (i === leave) return;
    const [kind, asked] = Object.entries(ASKED).find(([, r]) => r.test(text));
    DO[kind](o, asked.exec(text));
  });
  o.press('Finish');
}

module.exports = { solveOffice };
