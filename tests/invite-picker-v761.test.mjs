// v7.6.1 邀请文案升级 + 开房页「选文案」轻量弹层（v7.8.13 收敛为 10 条精选文案）
// 纯函数（inviteCopyText / invitePreviewText / inviteRandomIndex / invitePickArg）
// 从 index.html 现标识符边界抽取在 vm 沙盒真跑；结构断言守住一键复制主路径与弹层接线。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function inviteFns() {
  const b = html.indexOf('const INVITE_LINES = [');
  const e = html.indexOf('function clearInviteParam(){', b);
  assert.ok(b >= 0 && e > b, 'index.html 缺 INVITE_LINES / 邀请文案纯函数块');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(html.slice(b, e), ctx);
  return vm.runInContext(
    '({ INVITE_LINES, inviteCopyText, invitePreviewText, inviteRandomIndex, invitePickArg })', ctx);
}

const URL1 = 'https://chenduowei.github.io/zhajinhua/?room=8888';

test('INVITE_LINES 收敛为 10 条精选：与定稿逐条一致，每条统一房号/底注/链接占位符', () => {
  const { INVITE_LINES } = inviteFns();
  const lines = Array.from(INVITE_LINES);
  assert.equal(lines.length, 10);
  assert.equal(new Set(lines).size, 10, '文案不得重复');
  assert.deepEqual(lines, [
    '🃏 炸金花开桌了！房号 {code}，底注 {ante}，点链接直接入座 👉 {url}',
    '三张牌，一桌江湖。房号 {code}，底注 {ante} 👉 {url}',
    '今晚不聊工作，只聊牌面。房号 {code}，底注 {ante} 👉 {url}',
    '别潜水了，上桌摸三张。房号 {code}，底注 {ante} 👉 {url}',
    '朋友局不拼钱，拼演技。房号 {code}，底注 {ante} 👉 {url}',
    '刚才有人说自己从来不诈唬，你来鉴定一下？房号 {code}，底注 {ante} 👉 {url}',
    '别怕，2-3-5 也能砍豹子。房号 {code}，底注 {ante} 👉 {url}',
    '闷到底还是见好就收。房号 {code}，底注 {ante} 👉 {url}',
    '不注册不下载，点开就是影帝片场。房号 {code}，底注 {ante} 👉 {url}',
    '想玩就入座，想吃瓜也能观战。房号 {code}，底注 {ante} 👉 {url}'
  ]);
  for (const t of lines) {
    assert.ok(t.includes('房号 {code}'), '缺房号占位符: ' + t);
    assert.ok(t.includes('底注 {ante}'), '缺底注占位符: ' + t);
    assert.ok(t.endsWith(' 👉 {url}'), '缺链接尾部: ' + t);
  }
  // 被删掉的旧文案不再回潮
  for (const gone of ['三张牌定乾坤', '座位给你留着', '今晚的牌桌缺个主角', '闷牌还是看牌',
    '缺一位江湖故人', '运气这事，得上桌才知道', '豹子在向你招手', '牌已切好',
    '点开链接，今晚的快乐有着落了', '茶已备好', '座位给你擦亮了', '差你一个，热闹就齐了'])
    assert.ok(!lines.some(t => t.includes(gone)), '旧文案未清: ' + gone);
});

test('弹层预览：渲染房号/底注、去掉链接尾，复制仍用含链接全文', () => {
  const { INVITE_LINES, inviteCopyText, invitePreviewText, invitePickArg } = inviteFns();
  const room = { code: '8888', ante: 20 };
  const lines = Array.from(INVITE_LINES);
  lines.forEach((raw, i) => {
    const pv = invitePreviewText(raw, room);
    assert.ok(pv.includes('8888'), '预览缺房号: ' + pv);
    assert.ok(pv.includes('20'), '预览缺底注: ' + pv);
    assert.ok(!pv.includes('{') && !pv.includes('http') && !pv.includes('👉'), '预览不得含占位符/链接: ' + pv);
    const full = inviteCopyText(room, URL1, invitePickArg(i, 0));
    assert.ok(full.includes('8888') && full.includes('20') && full.includes(URL1) && !full.includes('{'), '复制全文不完整: ' + full);
  });
  // 底注缺省回落 10；无链接时预览同样干净
  assert.ok(invitePreviewText('房号 {code}，底注 {ante} 👉 {url}', { code: '1234' }).includes('10'));
});

test('随机/选中解析：随机码避开当前一条，选中序号原样传给 inviteCopyText', () => {
  const { inviteRandomIndex, invitePickArg, inviteCopyText, INVITE_LINES } = inviteFns();
  const n = INVITE_LINES.length;
  assert.equal(inviteRandomIndex(n, -1, 0), 0);
  assert.equal(inviteRandomIndex(n, -1, 0.9999), n - 1);
  // 随机到当前条时顺延下一条（含末条回绕到 0）
  assert.equal(inviteRandomIndex(n, 0, 0), 1);
  assert.equal(inviteRandomIndex(n, n - 1, 0.9999), 0);
  assert.equal(inviteRandomIndex(1, 0, 0), 0, '仅一条时不越界');
  assert.equal(inviteRandomIndex(0, -1, 0.5), 0);
  // 负数/越界随机数归一化
  assert.equal(inviteRandomIndex(n, -1, -2.25), 7);
  // 选中序号合法则原样返回；-1/越界/非整数回落到 [0,1) 随机码
  assert.equal(invitePickArg(5, 0.1), 5);
  assert.equal(invitePickArg(0, 0.1), 0);
  for (const bad of [-1, n, 1.5, NaN, null, undefined, '3']) {
    const r = invitePickArg(bad, 0.42);
    assert.ok(typeof r === 'number' && r >= 0 && r < 1, '应按随机码回落: ' + bad);
  }
  // 选中的第 3 条（索引 2）复制全文即该条
  const room = { code: '4321', ante: 50 };
  const t = inviteCopyText(room, URL1, invitePickArg(2, 0));
  assert.ok(t.startsWith(String(INVITE_LINES[2]).split('房号')[0].trimEnd()), '选中序号未命中对应文案');
  assert.ok(t.includes('4321') && t.includes('50') && t.includes(URL1));
});

test('选文案弹层结构：复制主按钮保持一键直拷，旁边 48px ▾ 按钮与 sheet 弹层就位', () => {
  assert.match(html, /<div class="invite-copy-row">\s*<button class="btn room-main-btn invite-copy" id="btn-copy-invite"/);
  assert.match(html, /<button class="invite-more-btn" id="btn-invite-lines" type="button" aria-label="选择邀请文案" aria-haspopup="dialog" aria-expanded="false"/);
  assert.match(html, /\.invite-copy-row\{ display:flex; align-items:stretch; gap:8px; margin-top:14px; \}/);
  assert.match(html, /\.invite-more-btn\{\s*flex:none; width:48px; min-width:48px;/);
  assert.match(html, /id="invite-lines-mask" role="dialog" aria-modal="true" aria-label="选择邀请文案" aria-keyshortcuts="Escape"/);
  assert.match(html, /class="modal sheet invite-lines-sheet"/);
  assert.match(html, /id="btn-invite-random" type="button">🎲 随机来一条<\/button>/);
  assert.match(html, /id="invite-lines-list"/);
  // 一键复制主路径仍是现有 copyText(inviteCopyText(room, link, ...))，无系统分享
  assert.match(html, /const ok = await copyText\(inviteCopyText\(room, link, Math\.random\(\)\)\)/);
  assert.match(html, /await copyInviteWords\(chosen\)/);
  assert.doesNotMatch(html, /navigator\.share/);
});

test('弹层换行与对称：文案项不被 flex 压缩、可正常换行，随机胶囊占满一行居中', () => {
  // 根因回归：.invite-lines-list 是限高的 column flex，子项默认 flex-shrink:1 会被压回 min-height 46px，
  // 窄屏换行后的第二行文字溢出圆角卡片；必须 flex:none + white-space:normal，文本列 min-width:0 可断行
  assert.match(html, /\.invite-line\{\s*flex:none;[^}]*white-space:normal;/);
  assert.match(html, /\.invite-line-text\{[^}]*min-width:0;[^}]*overflow-wrap:anywhere;/);
  // 随机胶囊拉满一行并与下方文案卡片同宽居中
  assert.match(html, /\.invite-random-chip\{\s*display:flex; align-items:center; justify-content:center; gap:6px; width:100%;/);
});

test('弹层接线：预览/点选/随机/Esc/拖拽关闭与记住选中', () => {
  assert.match(html, /function renderInviteLines\(\)/);
  assert.match(html, /tx\.textContent = invitePreviewText\(raw, room\)/);
  assert.match(html, /if\(await copyInviteWords\(i\)\)\{ invitePickedIdx = i; closeInviteLinesSheet\(\); \}/);
  assert.match(html, /if\(await copyInviteWords\(i\)\)\{ invitePickedIdx = -1; closeInviteLinesSheet\(\); \}/);
  assert.match(html, /function openInviteLinesSheet\(\)/);
  assert.match(html, /function closeInviteLinesSheet\(instant\)/);
  assert.match(html, /openSheetMask\(mm\)/);
  assert.match(html, /closeSheetMask\(mm, instant\)/);
  assert.match(html, /const ilm = \$\('#invite-lines-mask'\);\s*if\(ilm && ilm\.classList\.contains\('open'\)\)\{ closeInviteLinesSheet\(\); return; \}/);
  assert.match(html, /initSheetDrag\('#invite-lines-mask', \(\)=>closeInviteLinesSheet\(\)\)/);
  assert.match(html, /if\(e\.target === inviteLinesMask\) closeInviteLinesSheet\(\)/);
  // 点选/随机都经 copyInviteWords 走 copyText(inviteCopyText(...))，并保留 toast + 主按钮对勾
  assert.match(html, /if\(ok\)\{ Haptics\.play\('copy'\); setCopyDone\(\); toast\('邀请链接已复制'\); \}/);
});
