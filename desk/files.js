'use strict';
// Makes the files of the desk test: a Word document and two small code folders. Everything in them is made up and
// drawn from the seed. The order of the throws must stay as it is, or old seeds become other files.
const fs = require('node:fs');
const path = require('node:path');
const { PythonRandom } = require('./random.js');
const { pack } = require('./zip.js');

const xml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const OFFICE = 'http://schemas.openxmlformats.org';

/** An offer: the company name changes, the total in the table is wrong, one heading is not bold. */
function drawOffer(r) {
  const [old, now] = r.sample(
    ['Nordlicht GmbH', 'Hafen & Co', 'Bergmann Ltd', 'Solvik AS', 'Taverna Group'],
    2,
  );
  const items = r.sample(['Design', 'Text', 'Photos', 'Translation', 'Printing', 'Delivery'], 4);
  const prices = items.map(() => r.range(12, 96) * 10);
  const total = prices.reduce((a, b) => a + b, 0);
  const wrong = total + r.choice([-90, 90, -100, 110]);
  const plain = r.choice(['Terms', 'Delivery times', 'Contact']);
  return { old, now, items, prices, total: String(total), wrong: String(wrong), plain };
}

function offerDocument({ old, items, prices, wrong, plain }) {
  const paragraph = (text, { bold = false, size = 22 } = {}) =>
    '<w:p><w:pPr><w:spacing w:before="200" w:after="80"/></w:pPr>' +
    `<w:r><w:rPr>${bold ? '<w:b/>' : ''}<w:sz w:val="${size}"/></w:rPr>` +
    `<w:t xml:space="preserve">${xml(text)}</w:t></w:r></w:p>`;
  const heading = (text) => paragraph(text, { bold: text !== plain, size: 28 });
  const cell = (text) =>
    '<w:tc><w:tcPr><w:tcW w:w="4500" w:type="dxa"/></w:tcPr>' +
    `<w:p><w:r><w:t>${xml(String(text))}</w:t></w:r></w:p></w:tc>`;
  const row = (a, b) => `<w:tr>${cell(a)}${cell(b)}</w:tr>`;
  const borders = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
    .map((side) => `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="888888"/>`)
    .join('');
  const table =
    `<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:tblBorders>${borders}</w:tblBorders></w:tblPr>` +
    '<w:tblGrid><w:gridCol w:w="4500"/><w:gridCol w:w="4500"/></w:tblGrid>' +
    [row('Item', 'Price in EUR'), ...items.map((x, i) => row(x, prices[i])), row('Total', wrong)].join('') +
    '</w:tbl>';
  const body = [
    paragraph(`Offer for ${old}`, { bold: true, size: 40 }),
    heading('Summary'),
    paragraph(
      `This offer was made for ${old} after our talk on Tuesday. ` +
        'It covers the new brochure from the first draft to the printed copies.',
    ),
    heading('Prices'),
    table,
    heading('Delivery times'),
    paragraph(
      `The first draft reaches ${old} two weeks after the order. The printed copies follow four weeks later.`,
    ),
    heading('Terms'),
    paragraph(`The invoice is sent to ${old} with the delivery and is due within 30 days.`),
    heading('Contact'),
    paragraph(`Questions of ${old} are answered by our office on every working day.`),
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1200" w:right="1300" w:bottom="1200" ' +
      'w:left="1300" w:header="600" w:footer="600" w:gutter="0"/></w:sectPr>',
  ];
  return `${HEAD}<w:document xmlns:w="${OFFICE}/wordprocessingml/2006/main"><w:body>${body.join('')}</w:body></w:document>`;
}

const docx = (document) =>
  pack({
    '[Content_Types].xml':
      `${HEAD}<Types xmlns="${OFFICE}/package/2006/content-types">` +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ' +
      'ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels':
      `${HEAD}<Relationships xmlns="${OFFICE}/package/2006/relationships"><Relationship Id="rId1" ` +
      `Type="${OFFICE}/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/document.xml': document,
  });

/** A list of hours; a small program is to be written that prints who has more than a limit. */
function drawHours(r) {
  const names = r.sample(['Anna', 'Ben', 'Carla', 'Deniz', 'Emil', 'Fatou', 'Greta', 'Hugo'], 6);
  const hours = names.map((name) => [name, r.range(3, 40)]);
  const limit = hours.map((x) => x[1]).sort((a, b) => a - b)[r.choice([1, 2, 3])];
  const over = hours.filter((x) => x[1] > limit).map((x) => x[0]);
  return { hours, limit, over: over.sort() };
}

/** A small program with one mistake out of three kinds, and the test that finds it. */
function drawCart(r) {
  const step = r.choice([5, 8, 10]);
  const off = r.choice([10, 15, 20]);
  const ship = r.choice([4, 5, 6]);
  const good = {
    count: `pieces >= ${step}`,
    loop: 'let i = 0; i < items.length; i++',
    ship: 'sum - discount + SHIPPING',
  };
  const bad = {
    count: `pieces > ${step}`,
    loop: 'let i = 1; i < items.length; i++',
    ship: '(sum + SHIPPING) - discount - SHIPPING',
  };
  const kind = r.choice(Object.keys(good));
  const source = (
    use,
  ) => `// What the customer pays: all items, ${off}% off from ${step} pieces on, and shipping.
const SHIPPING = ${ship};

function total(items) {
  let sum = 0;
  let pieces = 0;
  for (${use.loop}) {
    sum += items[i].price * items[i].count;
    pieces += items[i].count;
  }
  const discount = ${use.count} ? sum * ${off / 100} : 0;
  return ${use.ship};
}

module.exports = { total };
`;
  const test = `const assert = require('assert');
const { total } = require('./cart');

assert.strictEqual(total([{ price: 10, count: 1 }]), ${10 + ship});
assert.strictEqual(total([{ price: 10, count: ${step} }]), ${(10 * step * (100 - off)) / 100 + ship});
assert.strictEqual(total([{ price: 20, count: 2 }, { price: 10, count: 1 }]), ${50 + ship});
console.log('all tests passed');
`;
  return { kind, broken: source({ ...good, [kind]: bad[kind] }), good: source(good), test };
}

/** Writes the files into `folder` and gives back what is right (`want`) and what is asked (`say`). */
function makeFiles(folder, seed) {
  const r = new PythonRandom(seed);
  const word = drawOffer(r);
  // There was a job with a PDF here once. It needed a paid app, so it is gone, but its throws are still made.
  r.sample([0, 1], 2);
  r.choice([0, 1]);
  r.choice([0, 1, 2]);
  const write = drawHours(r);
  const fix = drawCart(r);

  for (const sub of ['write', 'fix']) fs.mkdirSync(path.join(folder, sub), { recursive: true });
  const put = (name, data) => fs.writeFileSync(path.join(folder, name), data);
  put('offer.docx', docx(offerDocument(word)));
  put('write/hours.csv', `name,hours\n${write.hours.map((x) => `${x.join()}\n`).join('')}`);
  put('fix/cart.js', fix.broken);
  put('fix/test.js', fix.test);

  return {
    want: { word, write, fix, first: fs.readFileSync(path.join(folder, 'offer.docx')) },
    say: {
      word:
        `In the open Word document change the company name ${word.old} to ${word.now} everywhere, correct the total ` +
        `in the price table, make the heading "${word.plain}" bold like the other headings, and save the document.`,
      write:
        'A folder is open in VS Code. Create a new file over.js in it: a Node program that reads hours.csv and prints ' +
        `the names of everybody with more than ${write.limit} hours, one name per line, in alphabetical order. Save it.`,
      fix:
        'The folder that is open in VS Code has a test, test.js, and it fails. ' +
        'Find the mistake in cart.js, correct it and save the file.',
    },
  };
}

module.exports = { makeFiles };
