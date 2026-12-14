// Desktop font files. Many of the .ttf files in the export font folders are WOFF 1.0 files with a .ttf name, which no desktop app
// installs. sfntOf() hands back a file a desktop app can install: a real TTF or OTF is returned as it is, and a WOFF 1.0 is unwrapped
// into the sfnt it holds (the tables are the same bytes, uncompressed). Anything else, including WOFF2, returns null.
import { inflateSync } from 'node:zlib';

export const SFNT_TRUETYPE = 0x00010000;
export const SFNT_TRUE = 0x74727565; // 'true'
export const SFNT_OTTO = 0x4f54544f; // 'OTTO'
const WOFF = 0x774f4646; // 'wOFF'

export const isSfnt = (b) => b.length > 12 && [SFNT_TRUETYPE, SFNT_TRUE, SFNT_OTTO].includes(b.readUInt32BE(0));

export function sfntOf(buf) {
  try {
    if (isSfnt(buf)) return buf;
    if (buf.length < 44 || buf.readUInt32BE(0) !== WOFF) return null;
    const flavor = buf.readUInt32BE(4), n = buf.readUInt16BE(12);
    if (![SFNT_TRUETYPE, SFNT_TRUE, SFNT_OTTO].includes(flavor) || n < 1) return null;
    const tables = [];
    for (let i = 0; i < n; i++) {
      const p = 44 + i * 20, off = buf.readUInt32BE(p + 4), comp = buf.readUInt32BE(p + 8), orig = buf.readUInt32BE(p + 12);
      const raw = buf.subarray(off, off + comp);
      const data = comp < orig ? inflateSync(raw) : raw;
      if (data.length !== orig) return null;
      tables.push({ tag: buf.subarray(p, p + 4), sum: buf.readUInt32BE(p + 16), data });
    }
    // the directory wants the tables sorted by tag
    const sorted = [...tables].sort((a, b) => Buffer.compare(a.tag, b.tag));
    const head = Buffer.alloc(12 + n * 16);
    let es = 0; while (2 ** (es + 1) <= n) es += 1;
    const sr = 16 * 2 ** es;
    head.writeUInt32BE(flavor, 0); head.writeUInt16BE(n, 4); head.writeUInt16BE(sr, 6); head.writeUInt16BE(es, 8); head.writeUInt16BE(n * 16 - sr, 10);
    let off = head.length;
    const bodies = [];
    sorted.forEach((t, i) => {
      const p = 12 + i * 16, pad = (4 - (t.data.length % 4)) % 4;
      t.tag.copy(head, p); head.writeUInt32BE(t.sum, p + 4); head.writeUInt32BE(off, p + 8); head.writeUInt32BE(t.data.length, p + 12);
      bodies.push(t.data, Buffer.alloc(pad)); off += t.data.length + pad;
    });
    return Buffer.concat([head, ...bodies]);
  } catch { return null; }
}
