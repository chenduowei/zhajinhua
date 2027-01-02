// v7.2.3 精选动效三件：赢局撒花 / 流光边框 / 果冻按压（零依赖手写）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('赢局撒花：只自己赢播、约1.2s、大牌更盛、去重、减弱动效不播', () => {
  assert.match(html, /function winConfetti\(view, grand\)\{[\s\S]*?if\(!view \|\| reducedMotion\(\)\) return 0;/);
  assert.match(html, /if\(Game\.confettiHand === view\.handId\) return 0;/);
  assert.match(html, /const isGrand = !!grand \|\| isRareLabel\(me && me\.handLabel\)/);
  assert.match(html, /const n = isGrand \? 56 : 28;/);
  assert.match(html, /duration:\(isGrand \? 1450 : 1200\)/);
  // 三路接线：决胜派彩拍 + 决胜迟到 + 普通结算，自己赢才撒花
  assert.match(html, /if\(duel\.winner===v\.you\) winConfetti\(v, rareD\);/);
  assert.equal((html.match(/if\(iWin\) winConfetti\(view, rare[BC]\);/g) || []).length, 2);
});

test('撒花不遮结算条：粒子层在操作坞之下、落点钳在坞顶之上、不挡操作', () => {
  assert.match(html, /\.win-confetti\{ position:fixed; z-index:25; pointer-events:none;/);
  assert.match(html, /const maxFall = Math\.max\(24, dockTop - cy - 14\);/);
  assert.match(html, /querySelectorAll\('\.fly-chip, \.particle, \.win-confetti'\)/);
});

test('流光边框：只轮到自己时挂 .my-turn，跟注主按钮流光，别人回合静止', () => {
  assert.match(html, /dockEl\.classList\.toggle\('my-turn', !!myTurn\);/);
  assert.match(html, /\.actionbar\.my-turn #action-btns \.act-btn\.primary::before\{[\s\S]*?animation:stream-border 1\.7s linear infinite;/);
  assert.match(html, /@keyframes stream-border\{ from\{ background-position:120% 0; \} to\{ background-position:-120% 0; \} \}/);
  // 减弱动效：流光停、撒花藏、果冻关
  assert.match(html, /\.actionbar\.my-turn #action-btns \.act-btn\.primary::before\{ animation:none !important;/);
});

test('果冻按压：主要按钮微压 squash + 弹簧过冲回弹，只动 transform', () => {
  assert.match(html, /\.btn, \.act-btn, \.raise-chip, \.id-edit, \.emoji-toggle, \.icon-btn \{\s*transition:transform \.46s cubic-bezier\(\.34,1\.75,\.4,1\)/);
  assert.doesNotMatch(html, /raise-cancel/); // 已删的取消加注钮不得复活进果冻名单
  assert.match(html, /\.act-btn:active\{ transform:scale\(\.955,\.92\) translateY\(1px\);/);
  assert.match(html, /\.btn:active, \.id-edit:active, \.emoji-toggle:active, \.icon-btn:active \{\s*transform:scale\(\.97,\.94\);/);
  assert.match(html, /\.btn:disabled:active,\.act-btn:disabled:active\{ transform:none; \}/);
});

test('协议保持 v7.2.0、版本 v7.8.13', () => {
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
  assert.match(html, /const APP_VERSION = 'v7\.8\.13'/);
});
