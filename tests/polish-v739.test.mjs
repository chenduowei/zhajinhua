// v7.3.9 两条打磨（2026-12-26 用户实测）：打字互动限 15 字、气泡固定手牌上方不翻下方，
// 发送钮删小飞机图标纯文字（大道至简）。跳过提示已于 v7.4.9 删除，轻点桌面跳过功能保留。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
function bubblePlaceFn() {
  const b = html.indexOf('function bubblePlace(anchor, size, viewport, obstacles, opts)');
  const e = html.indexOf('function nameFontScale(len)', b);
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(html.slice(b, e), ctx);
  return vm.runInContext('bubblePlace', ctx);
}

test('跳过提示已删（v7.4.9）：无提示元素/样式，轻点桌面跳过功能保留', () => {
  assert.doesNotMatch(html, /duel-hint|duelHint|轻点桌面跳过<\/div>/);
  assert.match(html, /\$\('#table'\)\.addEventListener\('pointerdown', e=>\{[\s\S]{0,220}?if\(!duelActive\(\)\) return;[\s\S]{0,220}?settleDuel\(\);/);
});

test('打字互动限 15 字：输入框/发送截断/房主校验/客人接收四层同口径', () => {
  assert.match(html, /id="chat-input" type="text" maxlength="15" placeholder="说点什么…（最多 15 字）"[^>]*aria-label="聊天输入，最多 15 字"/);
  assert.match(html, /const CHAT_MAX = 15, CHAT_MIN_INTERVAL = 2000;/);
  assert.match(html, /isChatText\(s\)\{ return typeof s === 'string' && s\.trim\(\)\.length > 0 && Array\.from\(s\.trim\(\)\)\.length <= 15; \}/);
  assert.match(html, /const text = Array\.from\(msg\.text\.trim\(\)\)\.slice\(0, CHAT_MAX\)\.join\(''\);/); // 客人接收截 15（原注释已剥离）
  assert.doesNotMatch(html, /maxlength="30"|CHAT_MAX = 30|最多 30 字/);
});

test('打字气泡固定手牌上方：topOnly 永不翻下方/侧面（障碍再重也只在上方找位）', () => {
  const bubblePlace = bubblePlaceFn();
  const anchor = { left: 180, right: 220, top: 300, bottom: 340, width: 40, height: 40 };
  // 上方整片障碍 + 下方空旷：旧口径会翻 bottom，topOnly 必须留在 top
  const obs = [{ left: 0, right: 390, top: 180, bottom: 296 }];
  const pos = bubblePlace(anchor, { width: 150, height: 44 }, { width: 390, height: 844 }, obs, { topOnly: true });
  assert.equal(pos.side, 'top');
  assert.ok(pos.y + 44 <= anchor.top, '气泡底边恒不越手牌上沿');
  assert.match(html, /\{ topOnly: bub\.classList\.contains\('chat'\) \}\)/);
});

test('发送钮删小飞机：纯文字「发送」，无 svg 图标', () => {
  assert.match(html, /<button class="btn small" id="chat-send" type="button">发送<\/button>/);
  assert.doesNotMatch(html, /send-ic|M22 2L11 13/);
});

test('快捷短语在 15 字内（限字不误伤内置短语）', () => {
  const m = html.match(/const QUICK_PHRASES = \[([^\]]+)\]/);
  assert.ok(m);
  const phrases = [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
  assert.ok(phrases.length >= 3);
  phrases.forEach(p => assert.ok(Array.from(p).length <= 15, p));
});
