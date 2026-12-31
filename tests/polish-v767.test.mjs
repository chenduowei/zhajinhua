// v7.6.8：全场景「手牌 ↔ 已下注药丸 ↔ 名牌胶囊」两段间距统一（本文件随 v7.6.7 统一块被公式化的 v7.6.8 块取代而重写）
//   用户「所有玩家、所有情况、所有屏幕下的手牌、已下注药丸、名牌胶囊间距应当适中并统一才对」：
//   Gap A（手牌 ↔ 已下注药丸）= --seat-gap = 6.2px（v7.6.7 的 9.2–9.4px 收紧 3px）；
//   Gap B（已下注药丸 ↔ 名牌胶囊）= --seat-gap-pill = 4.4px（原先 −1…20px 乱飘，桌面 7-8 人甚至 17–20px）。
//   所有档位只给 --card-w / --pill-h / --plate-h / --seat-anchor 四个尺寸，
//   --seat-h 与 --bet-bottom 由同一条公式推出，底边锚点不变。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

const start = html.indexOf('/* v7.6.8 全场景');
const end = html.indexOf('</style>', start);
const block = start >= 0 && end > start ? html.slice(start, end) : '';

test('v7.6.8 单一公式块：两段间距只由 --seat-gap / --seat-gap-pill 两个变量决定', () => {
  assert.ok(start >= 0, '找不到 v7.6.8 块');
  assert.ok(block.trimEnd().endsWith('--seat-anchor:70px; }}'), 'v7.6.8 块须位于样式表最末（压过旧档位）');
  // 旧的 v7.6.7 统一块已被本块取代
  assert.doesNotMatch(html, /\/\* v7\.6\.7 全场景手牌—已下注药丸间距统一/);
  // 两个间距变量
  assert.match(block, /\.seat\{ --seat-gap:6\.2px; --seat-gap-pill:4\.4px; \}/);
  // 公式：座位高 = 牌宽×1.4 + 药丸高 + 名牌高 + 两段间距；药丸底 = 名牌高 + Gap B；底边锚点不变
  assert.match(block, /--seat-h:calc\(var\(--card-w\) \* 1\.4 \+ var\(--pill-h\) \+ var\(--plate-h\) \+ var\(--seat-gap\) \+ var\(--seat-gap-pill\)\)/);
  assert.match(block, /--bet-bottom:calc\(var\(--plate-h\) \+ var\(--seat-gap-pill\)\)/);
  assert.match(block, /height:var\(--seat-h\); margin-top:calc\(var\(--seat-anchor\) - var\(--seat-h\)\)/);
  // 药丸高 / 名牌高也由同一组变量驱动（5-6 人与 7-8 人的选择器都覆盖到）
  assert.match(block, /\.seat \.bet-pill, \.table\[data-seats="7"\] \.seat \.bet-pill, \.table\[data-seats="8"\] \.seat \.bet-pill\{\n\s+height:var\(--pill-h\); \}/);
  assert.match(block, /\.table\[data-seats="7"\] \.seat\.me \.plate, \.table\[data-seats="8"\] \.seat\.me \.plate\{\n\s+height:var\(--plate-h\); \}/);
});

// 解析 v7.6.8 块里的每个 @media 媒体块 → 四种座位（本人 / 他家 × 5-6 人 / 7-8 人）的变量
function parseBlocks() {
  const out = [];
  const parts = block.split(/@media\s+/).slice(1);
  for (const part of parts) {
    const m = part.match(/^([^{]+)\{/);
    if (!m) continue;
    const media = m[1].trim();
    const body = part.slice(m[0].length);
    const lines = body.split('\n').map(s => s.trim()).filter(Boolean);
    const grab = (prefix) => {
      const line = lines.find(l => l.startsWith(prefix));
      if (!line) return null;
      const v = {};
      for (const k of ['card-w', 'pill-h', 'plate-h', 'seat-anchor']) {
        const mm = line.match(new RegExp(`--${k}:([\\d.]+)px`));
        v[k] = mm ? +mm[1] : NaN;
      }
      return v;
    };
    out.push({
      media,
      me: grab('.seat.me{'),
      oth: grab('.seat:not(.me){'),
      me8: grab('.table[data-seats="7"] .seat.me, .table[data-seats="8"] .seat.me{'),
      oth8: grab('.table[data-seats="7"] .seat:not(.me), .table[data-seats="8"] .seat:not(.me){'),
    });
  }
  return out;
}

test('v7.6.8 全场景逐档验算：每一档、本人/他家、5-6 人与 7-8 人 Gap A 全 6.2px、Gap B 全 4.4px', () => {
  const blocks = parseBlocks();
  assert.equal(blocks.length, 15, '15 个媒体块（竖屏 6 + 桌面 5 + 窄横屏 1 + 横屏 3）');
  let checked = 0;
  for (const b of blocks) {
    for (const [key, v] of Object.entries({ me: b.me, oth: b.oth, me8: b.me8, oth8: b.oth8 })) {
      if (!v) continue;
      for (const k of Object.keys(v)) assert.ok(Number.isFinite(v[k]), `${b.media} ${key} 缺 --${k}`);
      const seatH = v['card-w'] * 1.4 + v['pill-h'] + v['plate-h'] + 6.2 + 4.4;
      const betBottom = v['plate-h'] + 4.4;
      const gapA = seatH - betBottom - v['pill-h'] - v['card-w'] * 1.4;
      const gapB = betBottom - v['plate-h'];
      assert.ok(Math.abs(gapA - 6.2) < 1e-9, `${b.media} ${key} Gap A=${gapA}`);
      assert.ok(Math.abs(gapB - 4.4) < 1e-9, `${b.media} ${key} Gap B=${gapB}`);
      // 没有负重叠：手牌与药丸、药丸与名牌之间都留出正间距
      assert.ok(gapA > 0 && gapB > 0);
      checked++;
    }
  }
  assert.ok(checked >= 44, `至少 44 组变量（实际 ${checked}）`);
});

test('v7.6.8 底边锚点不变：--seat-anchor 逐档等于 v7.6.7 的 height + margin-top（名牌位置不动）', () => {
  const blocks = parseBlocks();
  const byMedia = Object.fromEntries(blocks.map(b => [b.media, b]));
  const anchors = (media) => {
    const b = byMedia[media];
    assert.ok(b, `缺媒体块 ${media}`);
    return [b.me?.['seat-anchor'], b.oth?.['seat-anchor'], b.me8?.['seat-anchor'], b.oth8?.['seat-anchor']];
  };
  // 竖屏三档宽 × 两档高：60/57、57/54；7-8 人 52/49（≤700 高本人 51.5）
  assert.deepEqual(anchors('(max-width:640px) and (orientation:portrait)'), [60, 57, 52, 49]);
  assert.deepEqual(anchors('(max-width:640px) and (orientation:portrait) and (max-height:700px)'), [57, 54, 51.5, 49]);
  assert.deepEqual(anchors('(max-width:380px) and (orientation:portrait)'), [60, 57, 52, 49]);
  assert.deepEqual(anchors('(max-width:380px) and (orientation:portrait) and (max-height:700px)'), [57, 54, 51.5, 49]);
  assert.deepEqual(anchors('(max-width:340px) and (orientation:portrait)'), [60, 57, 52, 49]);
  assert.deepEqual(anchors('(max-width:340px) and (orientation:portrait) and (max-height:700px)'), [57, 54, 51.5, 49]);
  // 桌面四档与平板竖屏（7-8 人沿用 5-6 人参数）
  assert.deepEqual(anchors('(min-width:641px) and (max-width:1023px)'), [73, 69, undefined, undefined]);
  assert.deepEqual(anchors('(min-width:641px) and (max-width:900px) and (orientation:portrait)'), [78, 66, undefined, undefined]);
  assert.deepEqual(anchors('(min-width:1024px) and (max-width:1279px)'), [73, 69, 75, 66]);
  assert.deepEqual(anchors('(min-width:1280px) and (max-width:1599px)'), [86, 79, 75, 66]);
  assert.deepEqual(anchors('(min-width:1600px)'), [91, 83, 79, 70]);
  // 窄横屏窗 73/69；横屏手机（≤520 高）5-6 人 52/44、7-8 人 46/36；≥1024 宽 7-8 人 75/66；≥1600 宽 79/70
  assert.deepEqual(anchors('(min-width:341px) and (max-width:640px) and (orientation:landscape) and (min-height:521px)'), [73, 69, undefined, undefined]);
  assert.deepEqual(anchors('(orientation:landscape) and (max-height:520px)'), [52, 44, 46, 36]);
  assert.deepEqual(anchors('(orientation:landscape) and (max-height:520px) and (min-width:1024px)'), [undefined, undefined, 75, 66]);
  assert.deepEqual(anchors('(orientation:landscape) and (max-height:520px) and (min-width:1600px)'), [undefined, undefined, 79, 70]);
});

test('v7.6.8 关键视口实算：390×844 / 375×667 / 320×568 / 横屏 / 平板 / 桌面两段间距一致', () => {
  const blocks = Object.fromEntries(parseBlocks().map(b => [b.media, b]));
  const P = blocks['(max-width:640px) and (orientation:portrait)'];
  const P3 = blocks['(max-width:380px) and (orientation:portrait)'];
  const P7 = blocks['(max-width:380px) and (orientation:portrait) and (max-height:700px)'];
  const P9 = blocks['(max-width:340px) and (orientation:portrait) and (max-height:700px)'];
  const LS = blocks['(orientation:landscape) and (max-height:520px)'];
  const T = blocks['(min-width:641px) and (max-width:900px) and (orientation:portrait)'];
  const D = blocks['(min-width:1600px)'];
  const h = (v) => v['card-w'] * 1.4 + v['pill-h'] + v['plate-h'] + 6.2 + 4.4;
  const mt = (v) => v['seat-anchor'] - h(v);
  const r = (x) => Math.round(x * 100) / 100;
  // 390×844 本人：42 牌 / 35 名牌 / 锚点 60 → H=123.4、margin-top=-63.4（v7.6.7 是 126/-66）
  assert.equal(r(h(P.me)), 123.4); assert.equal(r(mt(P.me)), -63.4);
  // 390×844 他家：H=116.4 / -59.4
  assert.equal(r(h(P.oth)), 116.4); assert.equal(r(mt(P.oth)), -59.4);
  // 375×667 本人（≤380 矮屏）：H=118.2 / -61.2；他家 111.2 / -57.2
  assert.equal(r(h(P7.me)), 118.2); assert.equal(r(mt(P7.me)), -61.2);
  assert.equal(r(h(P7.oth)), 111.2); assert.equal(r(mt(P7.oth)), -57.2);
  // 375×667 7-8 人：本人 106.4 / -54.9；他家 101.2 / -52.2
  assert.equal(r(h(P7.me8)), 106.4); assert.equal(r(mt(P7.me8)), -54.9);
  assert.equal(r(h(P7.oth8)), 101.2); assert.equal(r(mt(P7.oth8)), -52.2);
  // 320×568：本人 118.2 / -61.2，他家 111.2 / -57.2；7-8 人 103.4 / -51.9 与 98.2 / -49.2
  assert.equal(r(h(P9.me)), 118.2); assert.equal(r(mt(P9.me)), -61.2);
  assert.equal(r(h(P9.oth)), 111.2); assert.equal(r(mt(P9.oth)), -57.2);
  assert.equal(r(h(P9.me8)), 103.4); assert.equal(r(mt(P9.me8)), -51.9);
  assert.equal(r(h(P9.oth8)), 98.2); assert.equal(r(mt(P9.oth8)), -49.2);
  // 375×812（341–380 高屏）：119.2 / -59.2 与 112.2 / -55.2
  assert.equal(r(h(P3.me)), 119.2); assert.equal(r(mt(P3.me)), -59.2);
  assert.equal(r(h(P3.oth)), 112.2); assert.equal(r(mt(P3.oth)), -55.2);
  // 横屏 667×375：本人 108.4 / -56.4、他家 100 / -56；7-8 人 104.4 / -58.4、他家 90.4 / -54.4
  assert.equal(r(h(LS.me)), 108.4); assert.equal(r(mt(LS.me)), -56.4);
  assert.equal(r(h(LS.oth)), 100); assert.equal(r(mt(LS.oth)), -56);
  assert.equal(r(h(LS.me8)), 104.4); assert.equal(r(mt(LS.me8)), -58.4);
  assert.equal(r(h(LS.oth8)), 90.4); assert.equal(r(mt(LS.oth8)), -54.4);
  // 768×1024 平板竖屏：本人 157.6 / -79.6、他家 140.8 / -74.8
  assert.equal(r(h(T.me)), 157.6); assert.equal(r(mt(T.me)), -79.6);
  assert.equal(r(h(T.oth)), 140.8); assert.equal(r(mt(T.oth)), -74.8);
  // 1920×1080 桌面：本人 181.4 / -90.4、他家 167.4 / -84.4；7-8 人 153 / -74、137 / -67
  assert.equal(r(h(D.me)), 181.4); assert.equal(r(mt(D.me)), -90.4);
  assert.equal(r(h(D.oth)), 167.4); assert.equal(r(mt(D.oth)), -84.4);
  assert.equal(r(h(D.me8)), 153); assert.equal(r(mt(D.me8)), -74);
  assert.equal(r(h(D.oth8)), 137); assert.equal(r(mt(D.oth8)), -67);
});

test('v7.6.8 版本与 sw 缓存同步', () => {
  assert.match(html, /const APP_VERSION = 'v7\.6\.8';/);
  assert.match(html, /class="app-version">v7\.6\.8<\/button>/);
  assert.match(sw, /const VERSION = 'v7\.6\.8';/);
  assert.match(sw, /const CACHE = 'zjh-' \+ VERSION;/);
  assert.match(sw, /v7\.6\.8：全场景座位两段间距统一——手牌 ↔ 已下注药丸 6\.2px、已下注药丸 ↔ 名牌胶囊 4\.4px/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0';/);
});
