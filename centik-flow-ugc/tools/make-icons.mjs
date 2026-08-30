/* Çentik UGC Studio — ikon üretici (bağımlılıksız PNG yazıcı).
 * Koyu zemin (#14121C) üzerinde lime (#CEFB74) "çentik" işareti.
 * Kullanım: node tools/make-icons.mjs
 */
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, '..', 'icons');

const DARK = [0x14, 0x12, 0x1c];
const LIME = [0xce, 0xfb, 0x74];

function crc32(buf) {
  let c;
  const table = crc32.table || (crc32.table = (() => {
    const t = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c;
    }
    return t;
  })());
  let crc = -1;
  for (let i = 0; i < buf.length; i++) crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xff];
  return (crc ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;    // bit depth
  ihdr[9] = 6;    // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/* Yuvarlatılmış kare içi mi? */
function inRoundedRect(x, y, x0, y0, x1, y1, r) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r);
  const cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

/* Üstten aşağı inen V "çentik" içinde mi? */
function inNotch(x, y, size) {
  const top = size * 0.17;
  const depth = size * 0.42;
  const halfWidth = size * 0.125;
  if (y < top || y > top + depth) return false;
  const t = (y - top) / depth;             // 0 üstte, 1 uçta
  const half = halfWidth * (1 - t);
  return Math.abs(x - size / 2) <= half;
}

function render(size) {
  const ss = 4; // supersampling
  const rgba = Buffer.alloc(size * size * 4);
  const badgeR = size * 0.24;
  const inset = size * 0.08;
  const limeInset = size * 0.2;

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let acc = [0, 0, 0, 0];
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const x = px + (sx + 0.5) / ss;
          const y = py + (sy + 0.5) / ss;
          let color = null;
          if (inRoundedRect(x, y, inset, inset, size - inset, size - inset, badgeR)) {
            const isLime = inRoundedRect(x, y, limeInset, limeInset, size - limeInset, size - limeInset, badgeR * 0.62);
            color = isLime && !inNotch(x, y, size) ? LIME : DARK;
          }
          if (color) {
            acc[0] += color[0];
            acc[1] += color[1];
            acc[2] += color[2];
            acc[3] += 255;
          }
        }
      }
      const n = ss * ss;
      const a = acc[3] / n;
      const i = (py * size + px) * 4;
      if (a > 0) {
        rgba[i] = Math.round(acc[0] / (acc[3] / 255));
        rgba[i + 1] = Math.round(acc[1] / (acc[3] / 255));
        rgba[i + 2] = Math.round(acc[2] / (acc[3] / 255));
        rgba[i + 3] = Math.round(a);
      }
    }
  }
  return encodePng(size, size, rgba);
}

fs.mkdirSync(OUT, { recursive: true });
for (const size of [16, 32, 48, 128]) {
  const buf = render(size);
  fs.writeFileSync(path.join(OUT, `icon${size}.png`), buf);
  console.log(`icons/icon${size}.png yazıldı (${buf.length} bayt)`);
}
