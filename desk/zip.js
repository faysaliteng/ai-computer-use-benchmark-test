'use strict';
// Just enough of the zip format to write a Word file and to read one that Word has saved.
const zlib = require('node:zlib');

const TABLE = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc32 = (data) => {
  let c = 0xffffffff;
  for (const byte of data) c = TABLE[(c ^ byte) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const numbers = (...pairs) =>
  Buffer.concat(
    pairs.map(([value, size]) => {
      const b = Buffer.alloc(size);
      b.writeUIntLE(value, 0, size);
      return b;
    }),
  );

/** `{ 'path/in/zip': text }` → the bytes of a zip file. */
function pack(files) {
  const parts = [];
  const index = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const path = Buffer.from(name);
    const data = Buffer.from(text);
    const small = zlib.deflateRawSync(data);
    // version, flags, deflate, time, date (1 January 1980), crc, sizes, length of the name, no extra field
    const about = [[20, 2], [0, 2], [8, 2], [0, 2], [33, 2], [crc32(data), 4], [small.length, 4], [data.length, 4], [path.length, 2], [0, 2]]; // prettier-ignore
    const head = Buffer.concat([numbers([0x04034b50, 4], ...about), path]);
    index.push(
      Buffer.concat([
        numbers([0x02014b50, 4], [20, 2], ...about, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]),
        path,
      ]),
    );
    parts.push(head, small);
    at += head.length + small.length;
  }
  const list = Buffer.concat(index);
  const end = numbers(
    [0x06054b50, 4],
    [0, 2],
    [0, 2],
    [index.length, 2],
    [index.length, 2],
    [list.length, 4],
    [at, 4],
    [0, 2],
  );
  return Buffer.concat([...parts, list, end]);
}

/** One file out of a zip, as text; '' when it is not in there. */
function unpack(zip, name) {
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (end < 0) return '';
  let at = zip.readUInt32LE(end + 16);
  for (let n = zip.readUInt16LE(end + 10); n > 0; n--) {
    const [nameLength, extra, comment] = [28, 30, 32].map((o) => zip.readUInt16LE(at + o));
    if (zip.toString('utf8', at + 46, at + 46 + nameLength) === name) {
      const from = zip.readUInt32LE(at + 42);
      const start = from + 30 + zip.readUInt16LE(from + 26) + zip.readUInt16LE(from + 28);
      const data = zip.subarray(start, start + zip.readUInt32LE(at + 20));
      return (zip.readUInt16LE(at + 10) === 8 ? zlib.inflateRawSync(data) : data).toString('utf8');
    }
    at += 46 + nameLength + extra + comment;
  }
  return '';
}

module.exports = { pack, unpack };
