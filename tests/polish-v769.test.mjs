// v7.7.0：手牌亮牌钮文案「亮牌」→「点击亮牌」
//   用户「手牌上的亮牌按钮应该是点击亮牌呗」——与手牌上的「点击看牌」(.look-tag) 对仗；
//   只改手牌上方 .reveal-tag 胶囊的文案与 aria-label，类名 / 样式 / 点击处理 / 热区一律不动，
//   结算弹窗 #modal-show 的「亮牌」钮保持原样。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('手牌 .reveal-tag 按钮文案为「点击亮牌」，aria-label 同步，点击仍走 doShowHand', () => {
  assert.match(html, /const revealHtml = \(isMeSeat && viewCanShowHand\(view\)\)\s*\n\s*\? '<button class="reveal-tag" type="button" aria-label="点击亮牌，把你的牌亮给全桌看">点击亮牌<\/button>' : '';/);
  assert.match(html, /myRevealEl\.addEventListener\('click', e=>\{ e\.stopPropagation\(\); doShowHand\(\); \}\);/);
  // 只此一处手牌亮牌胶囊；旧两字文案的按钮不再存在
  assert.doesNotMatch(html, /aria-label="亮牌，把你的牌亮给全桌看">亮牌<\/button>/);
  assert.equal((html.match(/class="reveal-tag"/g) || []).length, 1);
});

test('看牌/亮牌都是四字胶囊同位置同样式（v7.8.13 看牌改为「长按看牌」）；结算弹窗 #modal-show 仍是「亮牌」', () => {
  assert.match(html, /<span class="look-tag" aria-hidden="true">长按看牌<\/span>/);
  const look = '长按看牌', reveal = '点击亮牌';
  assert.equal(look.length, 4);
  assert.equal(reveal.length, 4);
  assert.ok(html.includes(`>${reveal}</button>`));
  const lookCss = html.match(/\n      \.look-tag\{([^}]*)\}/)[1];
  const revealCss = html.match(/\n      \.reveal-tag\{([^}]*)\}/)[1];
  ['font-size:11px', 'font-weight:900', 'letter-spacing:.1em', 'padding:1px 6px 1px 7px', 'border-radius:var(--r-pill)'].forEach(p => {
    assert.ok(lookCss.includes(p) && revealCss.includes(p), `看牌 / 亮牌同形：缺 ${p}`);
  });
  // 结算弹窗里的亮牌钮不动
  assert.match(html, /<button class="btn" id="modal-show" type="button" hidden>亮牌<\/button>/);
});

test('v7.8.13 版本与 sw 缓存同步', () => {
  assert.match(html, /const APP_VERSION = 'v7\.8\.13';/);
  assert.match(html, /class="app-version">v7\.8\.13<\/button>/);
  assert.match(sw, /const VERSION = 'v7\.8\.13';/);
  assert.match(sw, /const CACHE = 'zjh-' \+ VERSION;/);
  assert.match(sw, /v7\.8\.13：8 人桌气泡跑偏与拥挤/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0';/);
});
