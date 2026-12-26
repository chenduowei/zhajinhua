// v7.4.1 Safari 主屏幕图标仍偏左（2026-12-26 用户实测：删掉重加仍偏左）。
// 根因：v7.2.6 已把图形居中，但文件名/URL 没变，iOS 按 URL 缓存主屏幕
// 图标，同名换内容删掉重加仍取旧左偏图。修法：全图标改 -v2 新文件名，
// apple-touch 专用 icon-180-v2.png（180 不透明深绿底），manifest/sw 同步。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const manifest = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

// 极简 PNG 解码（8bit RGB/RGBA），只为量图形包围盒中心
function decodePng(buf) {
  assert.equal(buf.toString('ascii', 1, 4), 'PNG');
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  const bitDepth = buf[24], colorType = buf[25];
  assert.equal(bitDepth, 8);
  const ch = colorType === 6 ? 4 : colorType === 2 ? 3 : 0;
  assert.ok(ch, '只支持 RGB/RGBA，实际 colorType=' + colorType);
  const idat = [];
  for (let off = 8; off < buf.length;) {
    const len = buf.readUInt32BE(off), type = buf.toString('ascii', off + 4, off + 8);
    if (type === 'IDAT') idat.push(buf.subarray(off + 8, off + 8 + len));
    off += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * ch, px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const out = px.subarray(y * stride, (y + 1) * stride);
    const up = y ? px.subarray((y - 1) * stride, y * stride) : null;
    for (let i = 0; i < stride; i++) {
      const a = i >= ch ? out[i - ch] : 0, b = up ? up[i] : 0, c = up && i >= ch ? up[i - ch] : 0;
      let v = row[i];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      out[i] = v & 255;
    }
  }
  return { w, h, ch, px };
}

function graphicBBox(file) {
  const { w, h, ch, px } = decodePng(readFileSync(new URL('../' + file, import.meta.url)));
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * ch;
    // 透明图按 alpha；180 不透明底按与底色 #051a0f 的色差
    const on = ch === 4 ? px[i + 3] > 10
      : Math.abs(px[i] - 5) + Math.abs(px[i + 1] - 26) + Math.abs(px[i + 2] - 15) > 30;
    if (on) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  }
  return { w, h, bbox: [x0, y0, x1 + 1, y1 + 1] };
}

test('apple-touch-icon 指向 icon-180-v2.png 新文件名（破 iOS 图标缓存）', () => {
  assert.match(html, /<link rel="apple-touch-icon" sizes="180x180" href="\.\/icon-180-v2\.png" \/>/);
  assert.doesNotMatch(html, /icon-(180|192|512|maskable-512)\.png/);
});

test('manifest 与 sw 缓存清单同步 v2 图标，旧文件名全仓引用清零', () => {
  assert.deepEqual(manifest.icons.map(i => i.src),
    ['./icon-192-v2.png', './icon-512-v2.png', './icon-maskable-512-v2.png']);
  for (const f of ['icon-180-v2.png', 'icon-192-v2.png', 'icon-512-v2.png', 'icon-maskable-512-v2.png'])
    assert.ok(sw.includes(`'./${f}'`), 'sw SHELL 含 ' + f);
  assert.doesNotMatch(sw, /icon-(180|192|512|maskable-512)\.png/);
  for (const f of ['icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'])
    assert.equal(existsSync(new URL('../' + f, import.meta.url)), false, '旧图标已删：' + f);
});

test('各尺寸图形包围盒中心与画布中心偏差 ≤0.5px（真解码量测）', () => {
  for (const [file, size] of [['icon-180-v2.png', 180], ['icon-192-v2.png', 192],
                              ['icon-512-v2.png', 512], ['icon-maskable-512-v2.png', 512]]) {
    const { w, h, bbox } = graphicBBox(file);
    assert.equal(w, size, file + ' 宽'); assert.equal(h, size, file + ' 高');
    const ox = (bbox[0] + bbox[2]) / 2 - w / 2, oy = (bbox[1] + bbox[3]) / 2 - h / 2;
    assert.ok(Math.abs(ox) <= 0.5 && Math.abs(oy) <= 0.5,
      `${file} bbox=${bbox} 偏移=(${ox},${oy}) 超 0.5px`);
  }
});

test('版本与协议：APP v7.4.1，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.4\.1'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
