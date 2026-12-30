// v7.2.4 房间打磨：7-8 人空间重分配 / 人数不足出路 / 换座逆时针依次轮转 /
// 删暂离托管 / 右上角菜单合理排序。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('7-8 人空间重分配：名牌回 max-content 贴合收内空，舱高/间隙加大', () => {
  // v7.6.0 注释剥离：以 7/8 人合并选择器现块为锚
  assert.match(html, /@media \(min-width:1024px\)\{\s*\.table\[data-seats="7"\] \.seat,\.table\[data-seats="8"\] \.seat\{\s*height:132px; margin-top:-66px; --bet-bottom:46px; \}/);
  assert.match(html, /\.table\[data-seats="8"\] \.seat\{[^}]*height:132px;[^}]*--bet-bottom:46px;/);
  assert.match(html, /\.table\[data-seats="8"\] \.seat\.me\{[^}]*height:150px;[^}]*--bet-bottom:48px;/);
  assert.match(html, /\.table\[data-seats="8"\] \.seat \.plate,[^}]*width:max-content; height:40px;/);
  assert.match(html, /@media \(max-width:640px\) and \(orientation:portrait\)\{[\s\S]*?\.table\[data-seats="8"\] \.seat\{[^}]*height:104px;[^}]*--bet-bottom:40px;/);
  assert.match(html, /\.table\[data-seats="8"\] \.seat \.pcard\{ --w:42px; \}/);
  assert.match(html, /\.table\[data-seats="8"\] \.seat\.me \.pcard\{ --w:32px; \}/);
});

test('人数不足不卡死：先判人数再关弹窗，出路弹窗补 AI/回结算页/结束本场', () => {
  assert.match(html, /function eligibleCount\(E\)\{/);
  assert.match(html, /if\(eligibleCount\(E\) < 2\)\{[\s\S]*?transferModal\('人数不足，无法开局'/);
  assert.match(html, /'补 AI 并开局'[\s\S]*?hostAdjustAI\(-1, true\); startNextHand\(\);/);
  assert.match(html, /'回结算页'/);
  assert.match(html, /label:'结束本场'[\s\S]*?settleRoom\(\);/);
  // 预判在 hideModal 之前（根因：先关弹窗失败只剩 toast）
  const fn = html.slice(html.indexOf('function startNextHand(){'));
  assert.ok(fn.indexOf('eligibleCount(E) < 2') < fn.indexOf('hideModal()'));
});

test('换座动画重设计：全员依次轮转（v7.3.1 最短弧），换空位中间玩家顺移同播', () => {
  // 两步：互换+全员轮转（现标识符 disp1Of/step1Dur/step2Dur/holdMs）
  assert.match(html, /const disp1Of = it => \(\(it\.to - anchor\) % n \+ n\) % n;/);
  assert.match(html, /const step1Dur =[\s\S]*?const step2Dur =[\s\S]*?const holdMs = \(step1Dur && step2Dur\) \? 150 : 0;/);
  assert.match(html, /const unwrap = \(a, ref\)/); // 最短弧（v7.3.1）
  // 不错峰现形态：全员同一 moveDur、无 delay
  const swapFn = html.slice(html.indexOf('function playSwapAnim'), html.indexOf('function playPendingSwapAnim'));
  assert.ok(!/delay\s*:/.test(swapFn), '换座动画不应有错峰 delay');
  assert.match(swapFn, /\{ duration:moveDur, easing:'linear', fill:'forwards' \}/);
  assert.doesNotMatch(html, /两步位置正弦混合/); // v7.3.6 单轨迹替混合
  assert.match(html, /const center = hr && hr\.width/); // 绕桌心轮转
  // capture 不再跳过未换座者（全员入镜）
  assert.ok(!/from===to\) return/.test(html.slice(html.indexOf('function captureSwapAnim'), html.indexOf('function playSwapAnim'))));
});

test('暂离托管删除：入口/徽章/代打全删，旧端 away/back 忽略兼容', () => {
  assert.ok(!html.includes('id="btn-away"'));
  assert.ok(!html.includes('state-dot away'));
  assert.ok(!/function toggleAway|function hostSetAway|awayCap/.test(html));
  assert.match(html, /kind==='away' \|\| kind==='back'\)\{\s*\}\s*\n\s*else if\(kind==='to-spec'\)/); // 空分支忽略兼容
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});

test('右上角菜单合理排序：房间动作→偏好→房主管理→危险区隔离', () => {
  const menu = html.slice(html.indexOf('id="game-menu"'), html.indexOf('id="game-menu"') + 6000);
  // 现顺序：房间动作→总结算→音效/震动/主题/语音偏好→房主管理→危险区
  const order = ['btn-swap','btn-spec-join','btn-to-spec','btn-summary-peek',
    'btn-sound-menu','btn-haptics-menu','btn-theme-menu','btn-voice',
    'btn-transfer','btn-kick','btn-settle','btn-exit'];
  const pos = order.map(id => menu.indexOf(`id="${id}"`));
  assert.ok(pos.every(p => p >= 0), '菜单缺行');
  assert.deepEqual(pos, pos.slice().sort((a,b)=>a-b), '菜单顺序不对');
  assert.equal((menu.match(/gm-sep/g) || []).length, 0); // v7.2.5 去分组分割线
  assert.match(menu, /gm-row danger" id="btn-kick"/);
  assert.match(menu, /gm-row danger" id="btn-exit"/);
});

test('等候页换座已删：无入口无选座，牌局局间换座保留', () => {
  assert.ok(!html.includes('swap-toggle'));
  assert.ok(!html.includes('seat-chip.swap-pick'));
  assert.match(html, /等候区不能换座，开局后局间再换/);
  assert.ok(html.includes('id="btn-swap"')); // 牌局菜单换座保留
});
