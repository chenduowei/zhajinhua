// v7.1.4 手机端气泡槽位 / 数字口径（用户真机反馈）
// 气泡与牌型胶囊同槽不遮底池、打字气泡同槽、顶部表情定尺寸、
// 删发送小飞机、名牌/已下静态数字、底池滚动保留但去过冲去截断。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const blockStart = html.indexOf('.seat .bubble.emoji{\n        display:grid; place-items:center;'); // v7.6.0 注释剥离：以定尺寸表情气泡规则为锚
assert.ok(blockStart > 0, '缺手机端气泡槽位 CSS 块');
const block = html.slice(blockStart);

test('气泡与牌型胶囊同槽：锚点只认手牌上沿，不再叠胶囊上方遮底池', () => {
  // placeBubble 不再以牌型标签顶为锚（旧 lr/Math.min 叠高路径已删）
  assert.doesNotMatch(html, /Math\.min\(cr\.top, lr\.top\)/);
  assert.match(html, /function placeBubble\(bub, seatEl\)\{[\s\S]{0,400}?const anchorCx = cr\.left \+ cr\.width \/ 2, anchorTop = cr\.top;/); // 锚点只认手牌上沿
  assert.match(html, /top:cr\.top, bottom:cr\.bottom, height:cr\.height/);
  // 气泡 z 序高于牌型标签：同槽时盖住胶囊，过期胶囊自现
  assert.match(html, /\.seat \.bubble\{[^}]*z-index:9;/);
  assert.match(html, /\.seat-hand-label\{[^}]*z-index:7;/);
});

test('打字气泡与内置短语同槽：先收盘失焦再落气泡，视口变化重落位', () => {
  const send = html.slice(html.indexOf('function sendChat(){'), html.indexOf('function sendQuickPhrase'));
  assert.ok(send.indexOf('closeEmojiPanel();') < send.indexOf('showChatBubble(Game.myIdx, t)'),
    '收盘在落气泡之前（键盘压缩几何不锁定）');
  assert.match(send, /if\(document\.activeElement === inp\) inp\.blur\(\);/);
  assert.doesNotMatch(html, /sendChat\(\); const inp = \$\('#chat-input'\); if\(inp\) inp\.focus\(\)/);
  // 键盘弹起/收起、旋转：解除锁定按新几何重落位；锁定键含视口高
  assert.match(html, /function onBubbleViewportResize\(\)/);
  assert.match(html, /visualViewport\.addEventListener\('resize', onBubbleViewportResize\)/);
  assert.match(html, /entry\.lockedPos\.vh === window\.innerHeight/);
  // 手机打字气泡放宽最多两行，不再折成高塔离开槽位
  assert.match(block, /\.seat \.bubble\.chat\{\s*max-width:min\(68vw,264px\);\s*max-height:calc\(2 \* 1\.35em \+ \.6rem\);/);
});

test('顶部表情不挤压错位：表情气泡定尺寸居中、永不收缩', () => {
  assert.match(block, /\.seat \.bubble\.emoji\{\s*display:grid; place-items:center; flex:none;\s*min-width:38px; height:28px; padding:0 8px;\s*line-height:1; max-width:none; white-space:nowrap;\s*\}/);
});

test('发送小飞机已删，发送钮纯文字（v7.3.9 连静态图标一并删）；其余动态图标保留', () => {
  assert.doesNotMatch(html, /function flySendPlane/);
  assert.doesNotMatch(html, /@keyframes plane-fly/);
  assert.match(html, /id="chat-send" type="button">发送<\/button>/);
  assert.doesNotMatch(html, /send-ic/);
  assert.match(html, /\.invite-copy\.copied \.copy-ic \.cp-check\{ stroke-dashoffset:0; \}/);
  assert.match(html, /\[aria-pressed="false"\] \.snd-ic \.snd-slash\{ stroke-dashoffset:0; \}/);
});

test('名牌/已下静态数字、底池保留滚动：口径分流', () => {
  assert.doesNotMatch(html, /rollNumHTML\('chips'/);
  assert.doesNotMatch(html, /rollNumHTML\('bet'/);
  assert.match(html, /rollNumHTML\('pot', String\(to\)\)/);
  assert.equal((html.match(/class="static-num"/g) || []).length >= 2, true);
  assert.match(block, /\.static-num\{ font-variant-numeric:tabular-nums; line-height:1\.18; white-space:nowrap; \}/);
});

test('底池滚动去抖去截断：去弹簧过冲、行盒 1.24em、居中生长', () => {
  assert.match(block, /\.roll-strip\{ transition:transform \.5s cubic-bezier\(\.22,\.61,\.36,1\); \}/);
  assert.doesNotMatch(block, /1\.18,\.36,1/); // 无过冲贝塞尔
  assert.match(block, /\.roll-col\{ height:1\.24em; margin:-\.12em 0; \}/);
  assert.match(block, /\.roll-strip > span\{ height:1\.24em; line-height:1\.24; \}/);
  assert.match(block, /\.pot-amount \.roll-num\{ justify-content:center; clip-path:inset\(-\.2em -\.06em\); \}/);
  assert.equal((html.match(/\* 1\.24\)\.toFixed\(2\)/g) || []).length, 4, 'JS 位移四处同乘 1.24');
  assert.doesNotMatch(html, /potEl\.classList\.add\('pulse'\)/); // 整块缩放脉冲已去
});

test('手机三者间距收紧：座位舱收高、药丸居中、间距为正零重叠（几何真算）', () => {
  assert.match(block, /\.seat\{ height:110px; margin-top:-55px; --bet-bottom:38px; \}/);
  assert.match(block, /\.seat\.me\{ height:114px; margin-top:-57px; --bet-bottom:37px; \}/);
  assert.match(block, /\.seat \.bet-pill\{ height:19px; \}/);
  // [座位舱高, 手牌高, 药丸高, 胶囊高, bet-bottom]：间距上下真算
  for (const [seatH, cardsH, pillH, plateH, betBottom] of [
    [110, 50.4, 19, 35, 38],   // 他人 6 人
    [114, 56, 19, 35, 37],     // 自己 6 人
    [100, 42, 19, 35, 37],     // 他人 7/8 人
    [108, 47.6, 19, 35, 38],   // 自己 7/8 人
  ]) {
    const gapBelow = betBottom - plateH;                    // 药丸底—胶囊顶
    const gapAbove = seatH - cardsH - (betBottom + pillH);  // 手牌底—药丸顶
    assert.ok(gapBelow >= 2 && gapAbove >= 2, `间距为正零重叠 ${gapAbove}/${gapBelow}`);
    assert.ok(Math.abs(gapAbove - gapBelow) <= 1.2, `药丸居间距正中 ${gapAbove}/${gapBelow}`);
  }
});
