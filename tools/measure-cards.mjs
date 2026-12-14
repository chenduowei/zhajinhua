// 牌面几何量尺（本地开发工具，不进 CI）：把 index.html 样式表抽出来，
// 按各档 --w 渲染真实牌面，量「角标小花色」与「中心大花色」的矩形间距。
// 用法：node tools/measure-cards.mjs [--css over.css] [--shot dir] [--markup two|one]
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
// 本机开发工具（不进 CI）：需要一个可用的 playwright 安装。
// 用法：PLAYWRIGHT_BROWSERS_PATH=… node tools/measure-cards.mjs [--css over.css] [--markup two|one] [--shot dir]
let chromium;
try { ({ chromium } = require('playwright')); }
catch {
  const hint = process.env.PLAYWRIGHT_MODULE;
  if (!hint) {
    console.error('找不到 playwright：先 npm i -D playwright && npx playwright install chromium，\n或用 PLAYWRIGHT_MODULE=<playwright 包路径> 指向已有安装。');
    process.exit(2);
  }
  ({ chromium } = require(hint));
}

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i === -1 ? dflt : process.argv[i + 1]; };
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const baseCss = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n');
const override = arg('--css', null);
const css = override ? baseCss + '\n' + readFileSync(override, 'utf8') : baseCss;
const oneCorner = arg('--markup', 'two') === 'one';

const SUITS = ['♠', '♥', '♣', '♦'];
const RANKS = ['10', 'K', 'A', '2', 'J', 'Q', '9'];
const WIDTHS = [24, 25, 27, 30, 34, 36, 37, 39, 40, 41, 46, 52, 64];

const card = (w, rank, suit, red) => `<div class="pcard ${red ? 'red' : 'blk'}" style="--w:${w}px"><div class="face">
  <span class="corner tl"><span class="rk">${rank}</span><span class="st">${suit}</span></span>
  <span class="pip">${suit}</span>${oneCorner ? '' : `
  <span class="corner br"><span class="rk">${rank}</span><span class="st">${suit}</span></span>`}
</div></div>`;

const shotDir = arg('--shot', null);
if (shotDir) mkdirSync(shotDir, { recursive: true });

const body = WIDTHS.map(w => `<div class="row" data-w="${w}">
  <div class="lbl">${w}px</div>
  <div class="cards">${RANKS.map((r, i) => card(w, r, SUITS[i % 4], i % 4 === 1 || i % 4 === 3)).join('')}</div>
</div>`).join('');

const page_html = `<!doctype html><html><head><meta charset="utf-8"><style>
${css}
body{ margin:0; background:#0c2a1c; padding:14px; }
.row{ display:flex; align-items:center; gap:14px; margin-bottom:10px; }
.lbl{ width:52px; color:#cfe9d8; font:600 12px/1.2 system-ui; }
.cards{ display:flex; gap:8px; align-items:flex-start; }
</style></head><body>${body}</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 1100 }, deviceScaleFactor: 3 });
await page.setContent(page_html, { waitUntil: 'load' });

const report = await page.evaluate(() => {
  const out = [];
  const ctx = document.createElement('canvas').getContext('2d');
  document.querySelectorAll('.pcard').forEach(pc => {
    const w = parseFloat(getComputedStyle(pc).getPropertyValue('--w'));
    const face = pc.querySelector('.face');
    const fr = face.getBoundingClientRect();
    const box = el => { const r = el.getBoundingClientRect(); return { l: +(r.left - fr.left).toFixed(2), t: +(r.top - fr.top).toFixed(2), r: +(r.right - fr.left).toFixed(2), b: +(r.bottom - fr.top).toFixed(2), w: +r.width.toFixed(2), h: +r.height.toFixed(2) }; };
    const tl = box(pc.querySelector('.corner.tl'));
    const brEl = pc.querySelector('.corner.br');
    const br = brEl ? box(brEl) : null;
    const pip = box(pc.querySelector('.pip'));
    const rk = pc.querySelector('.corner.tl .rk'), st = pc.querySelector('.corner.tl .st');
    // 两个矩形之间的最小间距（正 = 分开，负 = 交叠）
    const gap = (a, b) => {
      const gx = Math.max(a.l - b.r, b.l - a.r);
      const gy = Math.max(a.t - b.b, b.t - a.b);
      return (gx > 0 || gy > 0) ? Math.max(gx, gy) : -Math.min(Math.min(a.r, b.r) - Math.max(a.l, b.l), Math.min(a.b, b.b) - Math.max(a.t, b.t));
    };
    // 同轴偏差：点数与小花色的「墨迹中心」是否落在同一条竖线上（v5.0.2 起）
    // 墨迹中心 = 排版盒中心 + canvas 量出的字边偏移；负字距只加在末字之后，会把
    // 整串点数相对盒子右推半格字距，所以这条差值必须接近 0。
    const stEl = pc.querySelector('.corner.tl .st');
    const inkOff = el => {
      const cs = getComputedStyle(el);
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const m = ctx.measureText(el.textContent);
      const ls = parseFloat(cs.letterSpacing) || 0;
      const box = m.width + ls * el.textContent.length;
      return (-m.actualBoundingBoxLeft + m.actualBoundingBoxRight) / 2 - box / 2;
    };
    const rB = rk.getBoundingClientRect(), sB = stEl.getBoundingClientRect();
    const axis = (rB.left + rB.width/2 + inkOff(rk)) - (sB.left + sB.width/2 + inkOff(stEl));
    out.push({ w, rank: rk.textContent, cardW: +fr.width.toFixed(2), cardH: +fr.height.toFixed(2),
      rankFs: getComputedStyle(rk).fontSize, pipFs: getComputedStyle(pc.querySelector('.pip')).fontSize,
      tl, br, pip, gapTl: +gap(tl, pip).toFixed(2), gapBr: br ? +gap(br, pip).toFixed(2) : null,
      axis: +axis.toFixed(3) });
  });
  return out;
});
const fmt = n => (n >= 0 ? '+' : '') + (Math.round(n * 100) / 100).toFixed(2);
const bad = report.filter(r15 => r15.gapTl < 0 || (r15.gapBr !== null && r15.gapBr < 0));
const tight = report.filter(r15 => (r15.gapTl >= 0 && r15.gapTl < 1) || (r15.gapBr !== null && r15.gapBr >= 0 && r15.gapBr < 1));
const worst = report.reduce((a, b) => Math.min(a, Math.min(b.gapTl, b.gapBr ?? 999)), 999);
console.log('w\t牌面\t点数Ø/大花色Ø\t角标↔大花色 间距(TL / BR)');
report.forEach(r15 => console.log(`${r15.w}\t${r15.cardW}×${r15.cardH}\t${r15.rank} ${r15.rankFs}/${r15.pipFs}\t${fmt(r15.gapTl)} / ${r15.gapBr === null ? '—' : fmt(r15.gapBr)}${r15.rank === '10' ? '  ← 最宽点数' : ''}`));
console.log(`\n交叠：${bad.length} / ${report.length}　最小间距：${fmt(worst)}px　<1px 擦边：${tight.length}`);
// 同轴：点数墨迹中心 − 小花色墨迹中心（v5.0.2 红线：全档位 |偏差| ≤ 1px；
// 这是 canvas 字边口径的粗量尺——像素实测（downloads 里的对比图）同口径 ≤0.4px）
const worstAxis = report.reduce((a, r15) => Math.max(a, Math.abs(r15.axis)), 0);
const axisBad = report.filter(r15 => Math.abs(r15.axis) > 1);
console.log('同轴偏差（点数墨迹中线 − 小花色墨迹中线）：' +
  ['24','27','41','52','64'].map(w => {
    const rs = report.filter(r15 => String(r15.w) === w && ['A','7','10','K'].includes(r15.rank));
    if (!rs.length) return null;
    return `${w}px 最大 ${fmt(Math.max(...rs.map(r15 => Math.abs(r15.axis)).concat([0])))}`;
  }).filter(Boolean).join('　'));
console.log(`最大 ${fmt(worstAxis)}px　超 1px 的：${axisBad.length} / ${report.length}（旧版负字距在 64px 上是 1.4px）`);
if (shotDir) { await page.screenshot({ path: `${shotDir}/cards.png`, fullPage: true }); console.log('截图：' + `${shotDir}/cards.png`); }
await browser.close();
process.exit(bad.length || axisBad.length ? 1 : 0);
