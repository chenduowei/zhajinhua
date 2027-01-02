// v7.8.12 亮牌整手可点（Chen）：「收尾结束要亮牌，但是因为点手牌没反应，以为没法亮牌」：
//   亮牌资格在位（viewCanShowHand）时，点本人手牌任意位置 = 亮牌，与看牌同一 hit-area；
//   .reveal-tag 胶囊点击仍由自身监听触发 doShowHand（DOM 兄弟节点，不冒泡进 .cards，不双触发），
//   键盘 Enter/Space 在 .cards 或胶囊上都能亮牌；资格口径仍只走 viewCanShowHand（已亮/下局自动消失）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function declaration(text, marker) {
  const start = text.indexOf(marker);
  assert.notEqual(start, -1, `源码缺少声明：${marker}`);
  const open = text.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) return text.slice(start, i + 1);
  }
  assert.fail(`声明未闭合：${marker}`);
}

function harness() {
  let calls = 0;
  const src = declaration(html, 'function bindRevealCards(el){');
  const ctx = vm.createContext({ doShowHand: () => calls++, Date });
  vm.runInContext(src, ctx);
  const handlers = {};
  const el = {
    addEventListener: (type, fn) => { handlers[type] = fn; },
    fire: (type, ev) => handlers[type] && handlers[type](ev),
  };
  return { ctx, el, handlers, calls: () => calls, fire: el.fire };
}

test('v7.8.12 点本人手牌任意处触发亮牌；点到 .reveal-tag 胶囊不重复触发；Enter/Space 也可亮牌', () => {
  const h = harness();
  h.ctx.bindRevealCards(h.el);
  assert.ok(h.handlers.click, '绑定 click');
  assert.ok(h.handlers.keydown, '绑定 keydown');
  // 点手牌：target 不是胶囊 → doShowHand 一次
  h.fire('click', { target: { closest: () => null } });
  assert.equal(h.calls(), 1);
  // 点到胶囊（兜底守卫）：不触发，胶囊自己监听负责
  h.fire('click', { target: { closest: (sel) => sel === '.reveal-tag' ? {} : null } });
  assert.equal(h.calls(), 1, '胶囊目标不双触发');
  // 无 closest 的怪异 target 不崩、仍算点手牌
  h.fire('click', { target: {} });
  assert.equal(h.calls(), 2);
  // 键盘 Enter / Space → 亮牌并 preventDefault；其他键不动
  let prevented = 0;
  h.fire('keydown', { key: 'Enter', preventDefault: () => prevented++ });
  h.fire('keydown', { key: ' ', preventDefault: () => prevented++ });
  h.fire('keydown', { key: 'Escape', preventDefault: () => prevented++ });
  assert.equal(h.calls(), 4);
  assert.equal(prevented, 2, '只拦 Enter/Space 默认滚动');
  // 空守卫
  h.ctx.bindRevealCards(null);
});

test('v7.8.12 接线：亮牌资格在位时 .cards 加 tappable reveal-ready + role=button + aria-label，并调 bindRevealCards', () => {
  const block = html.slice(html.indexOf('/* v7.8.11 亮牌同看牌整手可点（Chen）'), html.indexOf('table.appendChild(seat);', html.indexOf('/* v7.8.11 亮牌同看牌整手可点（Chen）')));
  assert.match(block, /if\(myCardsEl && isMeSeat && viewCanShowHand\(view\)\)\{/);
  assert.match(block, /myCardsEl\.classList\.add\('tappable','reveal-ready'\);/);
  assert.match(block, /myCardsEl\.removeAttribute\('aria-hidden'\);/);
  assert.match(block, /myCardsEl\.setAttribute\('role','button'\); myCardsEl\.tabIndex = 0;/);
  assert.match(block, /myCardsEl\.setAttribute\('aria-label','你的手牌，点击亮牌，把牌亮给全桌看'\);/);
  assert.match(block, /bindRevealCards\(myCardsEl\);/);
  // 资格口径不变：仍只看 viewCanShowHand，不新增其它条件
  assert.equal((block.match(/viewCanShowHand\(view\)/g) || []).length, 1);
  // 看牌块保持独立：未看牌且轮到自己才 bindLookPress，两态互斥（playing vs ended）
  assert.match(html, /if\(myCardsEl && view\.phase==='playing' && p\.inHand && !p\.folded && p\.cardCount>0 && !p\.seen\)\{\s*\n\s*\n?\s*[\s\S]{0,80}myCardsEl\.classList\.add\('tappable'\);/);
  assert.match(html, /if\(view\.turn===seatIdx\)\{\s*\n\s*bindLookPress\(myCardsEl\);/);
  assert.match(html, /function viewCanShowHand\(view\)\{[\s\S]*?view\.phase!=='ended'[\s\S]*?view\.wonByFolds;/);
});

test('v7.8.12 不双触发：.reveal-tag 是 .cards 的 DOM 兄弟（在 cards div 之前生成），自身 click→stopPropagation→doShowHand 保留', () => {
  assert.match(html, /\$\{revealHtml\}<div class="cards" aria-hidden="true">\$\{cards\}<\/div>/);
  assert.match(html, /myRevealEl\.addEventListener\('click', e=>\{ e\.stopPropagation\(\); doShowHand\(\); \}\);/);
  // 胶囊与 .cards 监听是两套独立路径：点胶囊只走 myRevealEl；点 padding/牌面只走 cards
  const cardsIdx = html.indexOf('<div class="cards" aria-hidden="true">${cards}</div>');
  const revealIdx = html.indexOf('${revealHtml}<div class="cards"');
  assert.ok(revealIdx > 0 && revealIdx < cardsIdx, 'revealHtml 与 .cards 是兄弟层级');
  // 桌面/手机热区不变：胶囊外扩 ::after 仍保留，整手可点后更大更好按
  assert.match(html, /\.reveal-tag::after\{ content:''; position:absolute; inset:-14px -12px; \}/);
});

test('v7.8.12 样式：亮牌态手牌 cursor:pointer + 按压缩放/提亮（同看牌手感），减弱动效无额外动画', () => {
  assert.match(html, /\.seat\.me \.cards\.reveal-ready\{ cursor:pointer; \}/);
  assert.match(html, /\.seat\.me \.cards\.reveal-ready:active \.pcard\{ filter:brightness\(1\.09\); \}/);
  assert.match(html, /\.seat\.me \.cards\.tappable\{ cursor:pointer; -webkit-tap-highlight-color:transparent; \}/);
  // 焦点可见环沿用 .cards[role=button] 现规则（键盘可达）
  assert.match(html, /\.seat\.me \.cards\[role="button"\]:focus-visible/);
  // 不引入新的 animation/transition 声明
  const revealRules = html.slice(html.indexOf('/* v7.8.12 亮牌态整手可点'), html.indexOf('/* v7.8.12 亮牌态整手可点') + 300);
  assert.doesNotMatch(revealRules, /animation:|transition:/);
});
