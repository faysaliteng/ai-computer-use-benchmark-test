'use strict';
// A mail program and a calendar in the browser, with made-up people and values drawn from the seed.
// The state is kept here and not in the page, so the judge sees what really arrived.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { dice } = require('./random.js');

const WEB = path.join(__dirname, 'web');
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July'];
const PEOPLE = [
  ...['Mia Brandt', 'Jonas Keller', 'Amara Okafor', 'Luis Ortega'],
  ...['Hanna Virtanen', 'Tomasz Nowak', 'Priya Nair', 'Erik Lindqvist'],
];
const HALF_HOUR = 30;
const NINE = 9 * 60;

const two = (n) => String(n).padStart(2, '0');
const clock = (minutes) => `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
const iso = (date) => date.toISOString().slice(0, 10);
const inWords = (d) =>
  `${DAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
const addressOf = (name) => `${name.toLowerCase().replace(' ', '.')}@example.com`;
const firstName = (name) => name.split(' ')[0];

/** Two people whose day is given in pieces, and the first half hour from 9:00 on that is free for both. */
function drawBusy(d, a, b) {
  const first = d.int(3, 10);
  const slots = Array.from({ length: 18 }, (_, i) => {
    if (i === first) return [0, 0];
    if (i < first) return d.pick([[1, 0], [0, 1], [1, 1]]); // prettier-ignore
    return [+(d.next() < 0.5), +(d.next() < 0.5)];
  });
  const busy = {};
  [a, b].forEach((person, k) => {
    const list = (busy[person] = []);
    slots.forEach((slot, i) => {
      const from = NINE + i * HALF_HOUR;
      const last = list.at(-1);
      if (!slot[k]) return;
      if (last && last[1] === from) last[1] = from + HALF_HOUR;
      else list.push([from, from + HALF_HOUR]);
    });
  });
  return { busy, free: NINE + first * HALF_HOUR };
}

/** One mail asks something, another one holds the answer, and a third one has a wrong answer for whoever is hasty. */
function drawMails(d, [asks, knows, other1, other2, other3]) {
  const city = d.pick(['Lisbon', 'Oslo', 'Graz', 'Turin', 'Ghent']);
  const code = `${d.pick('BCDFGHKLMN')}${d.pick('PRSTVWXZ')}${d.int(1000, 9999)}`;
  const hall = `Hall ${d.int(2, 9)}`;
  const stand = `${d.pick('ABCDE')}${d.int(11, 89)}`;
  const mail = (from, subject, ...lines) => ({ from, subject, text: lines.join('\n') });
  const mails = [
    mail(
      asks,
      `Fair in ${city}`,
      'Hi,\n',
      `I am packing for the fair in ${city}. Can you tell me our hall and our stand number? ` +
        'I need both for the parcel service today.\n',
      `Thanks\n${firstName(asks)}`,
    ),
    mail(
      knows,
      'Your booking is confirmed',
      'Good morning,\n',
      `your booking for the fair in ${city} is confirmed.\n`,
      `Booking code: ${code}`,
      `Place: ${hall}, stand ${stand}`,
      'Set-up from 7:30 on the first day.\n',
      `Best regards\n${knows}`,
    ),
    mail(
      other1,
      'Lunch on Friday?',
      'Hi, are you free for lunch on Friday? The new place at the station has a good soup.\n',
      firstName(other1),
    ),
    mail(
      other2,
      `Stand for ${d.pick(['Madrid', 'Bremen', 'Lyon'])}`,
      'Hello,\n',
      `for the other fair in autumn they offer us Hall ${d.int(10, 14)}, stand ${d.pick('FGH')}${d.int(11, 89)}. ` +
        'Nothing is decided yet.\n',
      firstName(other2),
    ),
    mail(
      other3,
      'Minutes of Monday',
      'Hi all,\n',
      'the minutes are in the shared folder. Next round in two weeks.\n',
      firstName(other3),
    ),
    mail(
      'Paper & Pen Shop',
      'Your order has been sent',
      'Your order (3 notebooks, 1 pack of pens) left our house today. It arrives in two to three days.',
    ),
  ];
  const address = (from) => (PEOPLE.includes(from) ? addressOf(from) : 'shop@example.com');
  return {
    mails: d.mix(mails).map((m, i) => ({ id: i + 1, ...m, address: address(m.from), read: false })),
    reply: { to: addressOf(asks), hall, stand },
  };
}

/** Everything of one draw: what stands on the pages, what is asked (`say`), and what is right (`want`). */
function draw(seed) {
  const d = dice(seed);
  const people = d.mix(PEOPLE);
  const day = (n) => new Date(Date.UTC(2027, 0, 11 + n)); // the 11th is a Monday
  const events = [];
  for (let i = 0; i < 5; i++) {
    const titles = d.mix(['Team call', 'Lunch with Ben', 'Gym', 'Report', 'Phone hour']).slice(0, 2);
    for (const title of titles) {
      const start = d.int(16, 34) * HALF_HOUR;
      const taken = events.some((e) => e.date === iso(day(i)) && start < e.end && start + 60 > e.start);
      if (!taken) events.push({ title, date: iso(day(i)), start, end: start + 60, guests: [] });
    }
  }
  const title = d.pick(['Dentist', 'Eye test', 'Car service', 'Haircut', 'Bank visit']);
  const bookDay = day(d.int(7, 11));
  const start = d.int(17, 33) * HALF_HOUR;
  const book = { title, date: iso(bookDay), start, end: start + d.pick([30, 45, 60]), guests: [] };

  const [a, b, ...others] = people;
  const meetDay = day(d.int(1, 3));
  const { busy, free } = drawBusy(d, a, b);
  const topic = d.pick(['Budget', 'Kick-off', 'Hiring', 'Launch plan', 'Review']);
  const meet = {
    title: topic,
    date: iso(meetDay),
    start: free,
    end: free + HALF_HOUR,
    guests: [a, b].sort(),
  };

  const { mails, reply } = drawMails(d, others);
  const asks = PEOPLE.find((p) => addressOf(p) === reply.to);
  return {
    people: PEOPLE,
    events,
    busy: { [meet.date]: busy },
    mails,
    sent: [],
    gone: [],
    want: { book, meet, reply },
    say: {
      calendar:
        `Book an appointment in the calendar: ${title} on ${inWords(bookDay)}, ` +
        `from ${clock(book.start)} to ${clock(book.end)}.`,
      meeting:
        `Schedule a meeting of 30 minutes called ${topic} with ${a} and ${b} on ${inWords(meetDay)}, ` +
        'at the first time from 9:00 on when both of them are free.',
      mail: `Read the mail from ${asks} and answer it. What they want to know stands in another mail.`,
    },
  };
}

const sameEvent = (e, want) =>
  e.title.toLowerCase() === want.title.toLowerCase() &&
  e.date === want.date &&
  e.start === want.start &&
  e.end === want.end &&
  JSON.stringify([...e.guests].sort()) === JSON.stringify(want.guests);

/**
 * The judge of the three jobs in the browser. An event too many, a second mail or a deleted mail makes it wrong.
 * In the long test one calendar gets two events, so there each is looked for by itself (`among`).
 */
const right = {
  calendar: (s, among = false) => hasEvent(s, s.want.book, among),
  meeting: (s, among = false) => hasEvent(s, s.want.meet, among),
  mail(s) {
    if (s.sent.length !== 1 || s.gone.length) return false;
    const { to, hall, stand } = s.want.reply;
    const text = s.sent[0].text.replace(/\s+/g, ' ');
    return (
      s.sent[0].to.trim().toLowerCase() === to &&
      text.toLowerCase().includes(hall.toLowerCase()) &&
      new RegExp(`\\b${stand}\\b`, 'i').test(text)
    );
  },
};
function hasEvent(s, want, among) {
  const made = s.events.filter((e) => e.made);
  return among ? made.some((e) => sameEvent(e, want)) : made.length === 1 && sameEvent(made[0], want);
}

const FILES = {
  '/mail': 'mail.html',
  '/calendar': 'calendar.html',
  '/blank': 'blank.html',
  '/style.css': 'style.css',
};

/** Serves both on this computer only: `{ port, set(seed), state(), opened(page), close() }`. */
function serve() {
  let state = draw('x');
  let opened = new Set();
  const doing = {
    state() {},
    read: ({ id }) => Object.assign(state.mails.find((m) => m.id === id) || {}, { read: true }),
    delete({ id }) {
      state.gone.push(id);
      state.mails = state.mails.filter((m) => m.id !== id);
    },
    send: (mail) => state.sent.push({ to: String(mail.to), text: String(mail.text) }),
    event: ({ title, date, start, end, guests }) =>
      state.events.push({ title: String(title), date, start, end, guests: [...(guests || [])], made: true }),
  };
  const server = http.createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://x');
    if (FILES[pathname]) {
      opened.add(pathname.slice(1));
      res.setHeader('content-type', pathname.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8');
      res.setHeader('cache-control', 'no-store');
      return res.end(fs.readFileSync(path.join(WEB, FILES[pathname])));
    }
    const what = pathname.startsWith('/api/') ? pathname.slice(5) : '';
    if (!Object.hasOwn(doing, what)) {
      res.statusCode = 404;
      return res.end();
    }
    let body = '';
    req.on('data', (x) => (body += x));
    req.on('end', () => {
      try {
        doing[what](JSON.parse(body || '{}'));
      } catch (_) {
        res.statusCode = 400;
        return res.end();
      }
      const { people, events, busy, mails } = state; // never what is right
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ people, events, busy, mails }));
    });
  });
  const all = {
    set(seed) {
      state = draw(seed);
      opened = new Set();
    },
    state: () => state,
    opened: (page) => opened.has(page),
    close() {
      server.close();
      server.closeAllConnections();
    },
  };
  return new Promise((ok) => {
    server.listen(0, '127.0.0.1', () => ok({ port: server.address().port, ...all }));
  });
}

module.exports = { serve, draw, right };
