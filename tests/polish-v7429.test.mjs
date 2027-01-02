// v7.4.29：观战禁用投掷（防署名误认房主），已弃牌玩家可被投掷
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('观战互动盘隐藏并禁用投掷入口，表情与短语保留', () => {
  assert.match(html, /function syncPropAvailability\(\)/);
  assert.match(html, /bar\.querySelectorAll\('\.emoji-sep,\.prop-btn'\)/);
  assert.match(html, /el\.hidden = off;/);
  assert.match(html, /if\('disabled' in el\) el\.disabled = off;/);
  assert.match(html, /if\(bar\.dataset\.done\)\{ syncPropAvailability\(\); return; \}/);
  assert.match(html, /\? '取消转观战' : '站起转观战'; \s+syncPropAvailability\(\);/);
  assert.match(html, /if\(Game\.spectating\)\{ pushChat\(\{ seat:-1, name:myName\(\), text:e, spec:true, self:true \}\); showSpecBubble\(myName\(\), e\); \}/);
  assert.match(html, /QUICK_PHRASES\.forEach/);
});

test('观战本端不能武装或扔出道具', () => {
  assert.equal((html.match(/观战不能扔道具，可以发表情和短语/g) || []).length, 2);
  assert.match(html, /function armProp\(kind\)\{\s+if\(Game\.spectating\)/);
  assert.match(html, /function doThrowProp\(target\)\{[\s\S]*?if\(Game\.spectating\)\{ Game\.propArm = null;/);
  assert.doesNotMatch(html, /const fromSeat = Game\.spectating \? -1 : Game\.myIdx;/);
});

test('房主权威丢弃观战投掷，客人忽略旧版 seat=-1 中转', () => {
  assert.match(html, /if\(msg\.t===MSG\.PROP\)\{[\s\S]*?const seat = hostSeatOf\(conn\.peer\);/);
  assert.match(html, /const seat = hostSeatOf\(conn\.peer\);\s+if\(seat<0\) return;\s+const seatCount/);
  assert.match(html, /Number\.isInteger\(msg\.seat\) && msg\.seat >= 0/);
  assert.doesNotMatch(html, /flyProp\(Number\.isInteger\(msg\.seat\) \? msg\.seat : -1, msg\.target, msg\.prop\);/);
});

test('已弃牌玩家仍是投掷可选目标', () => {
  assert.match(html, /Game\.propArm \? \(' prop-pick ' \+ \(p\.inHand \? 'prop-eligible' : 'prop-ineligible'\)\)/);
  assert.match(html, /if\(Game\.propArm && !Game\.cmpArm && p\.inHand\)\{/);
  assert.doesNotMatch(html, /prop-pick ' \+ \(\(p\.inHand && !p\.folded\)/);
  assert.match(html, /Game\.propArm = kind;/); // 现形态选人反馈只靠名牌金圈，不再弹提示
  assert.doesNotMatch(html, /点一位玩家的座位，把/);
});

test('版本同步，协议不变', () => {
  assert.match(html, /const APP_VERSION = 'v7\.8\.11'/);
  assert.match(sw, /const VERSION = 'v7\.8\.11'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
