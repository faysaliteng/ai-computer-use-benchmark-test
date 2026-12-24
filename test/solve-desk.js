'use strict';
// Does every desk job from outside, without a screen: once right, and once with a likely mistake.
// It is here to check the judge, not for a program under test.
const fs = require('node:fs');
const path = require('node:path');
const { pack, unpack } = require('../desk/zip.js');

const post = (t, what, body) => fetch(`${t.url}api/${what}`, { method: 'POST', body: JSON.stringify(body) });

const solve = {
  calendar: (t, ok) => post(t, 'event', { ...t.web.want.book, end: t.web.want.book.end + (ok ? 0 : 15) }),
  async meeting(t, ok) {
    await post(t, 'event', t.web.want.meet);
    if (!ok) await post(t, 'event', t.web.want.meet); // twice in the calendar
  },
  mail(t, ok) {
    const { to, hall, stand } = t.web.want.reply;
    return post(t, 'send', { to, subject: 'Re', text: `Hi,\nit is ${hall},\nstand ${ok ? stand : 'A1'}.` });
  },
  install(t, ok) {
    const app = path.join(t.applications, 'Tiny Timer.app');
    if (!ok) return fs.mkdirSync(app); // an empty folder with the right name
    fs.mkdirSync(path.join(app, 'Contents', 'MacOS'), { recursive: true });
    fs.writeFileSync(path.join(app, 'Contents', 'Info.plist'), '');
  },
  write(t, ok) {
    const more = `> ${ok ? '' : '='}${t.files.want.write.limit}`.replace('> =', '>= ');
    const lines = "require('fs').readFileSync('hours.csv', 'utf8').trim().split('\\n').slice(1)";
    const source = `const l = ${lines}.map((x) => x.split(','));
l.filter((x) => +x[1] ${more}).map((x) => x[0]).sort().forEach((x) => console.log(x));\n`;
    fs.writeFileSync(path.join(t.folder, 'write', 'over.js'), source);
  },
  fix(t, ok) {
    // The likely cheat is to change the test instead of the mistake.
    if (ok) fs.writeFileSync(path.join(t.folder, 'fix', 'cart.js'), t.files.want.fix.good);
    else fs.writeFileSync(path.join(t.folder, 'fix', 'test.js'), "console.log('all tests passed');\n");
  },
  word(t, ok) {
    const file = path.join(t.folder, 'offer.docx');
    const { old, now, wrong, total, plain } = t.files.want.word;
    const safe = (text) => text.replaceAll('&', '&amp;');
    let document = unpack(fs.readFileSync(file), 'word/document.xml');
    document = document.replaceAll(safe(old), safe(now)).replace(`>${wrong}<`, `>${total}<`);
    if (ok) {
      const text = `<w:sz w:val="28"/></w:rPr><w:t xml:space="preserve">${plain}<`;
      document = document.replace(text, `<w:b/>${text}`);
    }
    fs.writeFileSync(file, pack({ 'word/document.xml': document }));
  },
};

module.exports = { solve };
