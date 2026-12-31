// v7.4.22：单机/联机菜单相同选项图标统一
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

const MAP = {
  'btn-swap':'swap','btn-spec-join':'cards','btn-to-spec':'eye',
  'btn-summary-peek':'ledger','btn-theme-menu':'palette','btn-sound-menu':'sound',
  'btn-haptics-menu':'vibrate','btn-voice':'mic','btn-transfer':'crown',
  'btn-kick':'user-x','btn-settle':'flag','btn-exit':'door',
};

test('菜单只有一份 DOM，相同选项恒同图标（data-icon 锁定映射）', () => {
  assert.equal((html.match(/id="game-menu"/g) || []).length, 1);
  for (const [id, icon] of Object.entries(MAP)) {
    assert.match(html, new RegExp(`id="${id}" data-icon="${icon}"`), `${id} -> ${icon}`);
    if (icon !== 'sound') assert.match(html, new RegExp(`id="${id}" data-icon="${icon}"[^>]*><svg class="ic"[^>]*><use href="#i-${icon}"/>`));
  }
  // 旧版不一致图标不得回潮：主题不用眼睛、震动不用火焰、离开不用叉
  assert.doesNotMatch(html, /id="btn-theme-menu"[^>]*><svg[^>]*><use href="#i-eye"\/>/);
  assert.doesNotMatch(html, /id="btn-haptics-menu"[^>]*><svg[^>]*><use href="#i-flame"\/>/);
  assert.doesNotMatch(html, /id="btn-exit"[^>]*><svg[^>]*><use href="#i-x"\/>/);
});

test('模式切换只切行显隐，不换图标', () => {
  const fn = html.slice(html.indexOf('function refreshGameMenuRows()'), html.indexOf('const menuBtn'));
  assert.match(fn, /hidden = /);
  assert.doesNotMatch(fn, /data-icon|innerHTML|use href|setAttribute\('href'/);
});

test('图标槽恒 20px 且光学尺寸统一', () => {
  assert.match(html, /\.game-menu \.gm-row > \.ic\{ width:20px; height:20px; flex:0 0 20px;/);
  for (const icon of ['cards','eye','ledger','sound','vibrate','mic','crown','flag','door'])
    assert.match(html, new RegExp(`\\.gm-row\\[data-icon="${icon}"\\] > \\.ic\\{ transform:scale\\(`));
});

test('版本与协议：APP v7.6.11，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.6\.11'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});

test('下注气泡常驻最近一次动作含自己，牌型与动作合并，互动消失后回来', () => {
  assert.doesNotMatch(html, /actBubState\.show && !\(isMeSeat && labelHtml\)/);
  assert.match(html, /const actBubShow = !!\(actBubState && actBubState\.show/);
  assert.match(html, /const mergedLabel = handLabelShow && actBubShow;/);
  assert.match(html, /hand-action[^\n]*esc\(p\.lastAction\)/);
  assert.match(html, /until:Infinity, fresh:false, show:true/); // 常驻不过期
  assert.doesNotMatch(html, /\.seat\.folded \.bubble:not\(\.emoji\):not\(\.chat\)\{ display:none; \}/); // 弃牌气泡也常驻
  assert.match(html, /Game\.bubbles && Game\.bubbles\[seatIdx\]\) \|\| \(isMeSeat && Game\.shownSlotUntil > Date\.now\(\)\)\) \? ' swapped-out'/);
  assert.match(html, /seat-hand-label\.swapped-out/);
});
