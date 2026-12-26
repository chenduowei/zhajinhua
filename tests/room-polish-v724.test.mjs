// v7.2.4 房间打磨：7-8 人空间重分配 / 人数不足出路 / 换座逆时针依次轮转 /
// 删暂离托管 / 右上角菜单合理排序。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('7-8 人空间重分配：名牌回 max-content 贴合收内空，舱高/间隙加大', () => {
  assert.match(html, /v7\.2\.4 7-8 人空间重分配/);
  assert.match(html, /\.table\[data-seats="8"\] \.seat\{[^}]*height:138px;[^}]*--bet-bottom:48px;/);
  assert.match(html, /\.table\[data-seats="8"\] \.seat\.me\{[^}]*height:156px;[^}]*--bet-bottom:50px;/);
  assert.match(html, /\.table\[data-seats="8"\] \.seat \.plate,[^}]*width:max-content; height:40px;/);
  assert.match(html, /@media \(max-width:640px\) and \(orientation:portrait\)\{[\s\S]*?\.table\[data-seats="8"\] \.seat\{[^}]*height:104px;[^}]*--bet-bottom:40px;/);
  assert.match(html, /\.table\[data-seats="8"\] \.seat \.pcard\{ --w:42px; \}/);
  assert.match(html, /\.table\[data-seats="8"\] \.seat\.me \.pcard\{ --w:32px; \}/);
});

test('人数不足不卡死：先判人数再关弹窗，出路弹窗补 AI/座位调整/结束本场', () => {
  assert.match(html, /function eligibleCount\(E\)\{/);
  assert.match(html, /if\(eligibleCount\(E\) < 2\)\{[\s\S]*?transferModal\('人数不足，无法开局'/);
  assert.match(html, /'补 AI 并开局'[\s\S]*?hostAdjustAI\(-1, true\); startNextHand\(\);/);
  assert.match(html, /'回座位调整'/);
  assert.match(html, /label:'结束本场'[\s\S]*?settleRoom\(\);/);
  // 预判在 hideModal 之前（根因：先关弹窗失败只剩 toast）
  const fn = html.slice(html.indexOf('function startNextHand(){'));
  assert.ok(fn.indexOf('eligibleCount(E) < 2') < fn.indexOf('hideModal()'));
});

test('换座动画重设计：全员依次轮转（v7.3.1 最短弧），换空位中间玩家顺移同播', () => {
  assert.match(html, /v7\.2\.9 换座两步逻辑/); // 两步：互换+全员轮转
  assert.match(html, /while\(a2-a1 > Math\.PI\) a2 -= Math\.PI\*2;/); // 最短弧（v7.3.1）
  assert.match(html, /delay2: disp1Of\(it\)\*stagger/); // 第二步依次错峰
  assert.match(html, /重叠窗：两步位置正弦混合/); // v7.2.9 两步 + v7.3.1 最短弧
  assert.match(html, /const center = hr && hr\.width/); // 绕桌心轮转
  // capture 不再跳过未换座者（全员入镜）
  assert.ok(!/from===to\) return/.test(html.slice(html.indexOf('function captureSwapAnim'), html.indexOf('function playSwapAnim'))));
});

test('暂离托管删除：入口/徽章/代打全删，旧端 away/back 忽略兼容', () => {
  assert.ok(!html.includes('id="btn-away"'));
  assert.ok(!html.includes('state-dot away'));
  assert.ok(!/function toggleAway|function hostSetAway|awayCap/.test(html));
  assert.match(html, /kind==='away' \|\| kind==='back'\)\{ \/\* v7\.2\.4 托管已删/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});

test('右上角菜单合理排序：房间动作→偏好→房主管理→危险区隔离', () => {
  const menu = html.slice(html.indexOf('id="game-menu"'), html.indexOf('id="game-menu"') + 6000);
  const order = ['btn-swap','btn-spec-join','btn-to-spec','btn-summary-peek',
    'btn-theme-menu','btn-sound-menu','btn-haptics-menu','btn-voice',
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
