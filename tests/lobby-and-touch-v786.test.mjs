// v7.8.12 开房页三修与全局防误触（用户手机实测 5 条）：
//   1) 开房页座位 × 移除按钮垂直居中（旧 top:5px + 全局 button min-height:2.25rem 撑成 26×36 椭圆，
//      42px 胶囊里中心偏下 ~3px 且底部被裁；改 top:50% + translateY(-50%) + min-height:0）
//   2) 复制邀请链接 / 选文案补一声点击音：手势内先 AudioFX.revive(true) 再 AudioFX.click()，不重复响
//   3) 解散房间二次确认：复用 transferModal（标题+正文+取消/解散危险键），点解散才 dissolveRoom；
//      点 × 移除单个玩家仍免确认免 toast（v7.5.38 红线）
//   4) 全局防选中 / 长按菜单：html,body 禁用 user-select / touch-callout，输入区/.allow-select 恢复可选
//   5) 全局防双击缩放：html,body touch-action:manipulation + installTouchGuards（dblclick 非输入区拦截、
//      gesturestart/gesturechange 拦截），不拦 click，连点照常触发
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

/* ---------- 1) 座位 × 垂直居中 ---------- */

test('v7.8.12 座位 × 按钮 CSS：top:50% + translateY(-50%) + min-height:0，任意胶囊高度中心偏移恒为 0', () => {
  const m = html.match(/\.seat-remove\{[^}]*\}/);
  assert.ok(m, '缺少 .seat-remove 基础规则');
  const rule = m[0];
  assert.match(rule, /position:\s*absolute;/);
  assert.match(rule, /top:\s*50%;/);
  assert.match(rule, /transform:\s*translateY\(-50%\);/);
  assert.match(rule, /height:\s*26px;/);
  assert.match(rule, /min-height:\s*0;/);
  assert.doesNotMatch(rule, /top:\s*5px/, '旧 top:5px 靠上定位已移除');

  // 几何复算：top 50% 后再上移自身一半 → 按钮中心 = 胶囊中线（42/44/46/54/56px 全档）
  const topPct = 50, btnH = 26, shift = 13;
  for (const pillH of [42, 44, 46, 54, 56]) {
    const btnCenter = (topPct / 100) * pillH + btnH / 2 - shift;
    assert.ok(Math.abs(btnCenter - pillH / 2) < 1e-9, `胶囊高 ${pillH} 时中心应严格对齐`);
  }
  // 旧规则：top 5px + 被 min-height 撑到 36px → 中心 23px；42px 胶囊中线 21px（偏下 2px，实测 ~3px）
  assert.ok(Math.abs((5 + 36 / 2) - 42 / 2) > 1, '旧规则确实偏心');

  // 结构照旧：seatChipEl 建 button.seat-remove，点击走 chip._onRemove()
  assert.match(html, /rm\.type = 'button'; rm\.className = 'seat-remove';/);
  assert.match(html, /rm\.setAttribute\('aria-label', '移除 ' \+ entry\.name\);/);
  assert.match(html, /rm\.addEventListener\('click', \(\)=>\{ if\(chip\._onRemove\) chip\._onRemove\(\); \}\);/);
});

test('v7.8.12 点 × 移除单个玩家仍即时免确认免 toast（v7.5.38 红线不动）', () => {
  const aiRemove = html.slice(html.indexOf('const onRemove = r.isAI ? ()=>{'), html.indexOf('} : (r.id!==\'host\'', html.indexOf('const onRemove = r.isAI ? ()=>{')));
  assert.match(aiRemove, /Game\.roster\.splice\(i,1\);\s*AudioFX\.click\(\); renderHostLobby\(\); broadcastLobby\(\);/);
  assert.doesNotMatch(aiRemove, /transferModal|confirm|toast|openDissolveConfirm/, '移除单个 AI 不应弹确认/提示');

  const kick = declaration(html, 'function kickSeat(seat){');
  assert.match(kick, /closeTransferModal\(\);\s*hostKickSeat\(seat, p\.id\);/);
  assert.doesNotMatch(kick, /openDissolveConfirm|dissolveRoom|toast\('已移除/);
  assert.ok(!html.includes("toast('已移除"), '旧「已移除…」toast 不再出现');
});

/* ---------- 2) 复制邀请链接 / 选文案点击音 ---------- */

test('v7.8.12 复制邀请链接 / 选文案：手势内先 revive(true) 再 click()，随后才 copyText；haptic/toast 保留', async () => {
  const calls = [];
  const ctx = vm.createContext({
    AudioFX: { revive: (g) => calls.push(['revive', g]), click: () => calls.push(['click']) },
    inviteRoomNow: () => ({ code: '4821', ante: 10 }),
    inviteLinkFor: (code) => 'https://example.test/' + code,
    inviteCopyText: (room, link, pick) => 'TEXT:' + pick,
    copyText: async (txt) => { calls.push(['copyText', txt]); return true; },
    Haptics: { play: (k) => calls.push(['haptic', k]) },
    setCopyDone: () => calls.push(['setCopyDone']),
    toast: (m) => calls.push(['toast', m]),
    location: { href: 'https://example.test/' },
    Game: { code: '4821' },
  });
  vm.runInContext(declaration(html, 'async function copyInviteWords(pick){'), ctx);
  const ok = await vm.runInContext('copyInviteWords(2)', ctx);
  assert.equal(ok, true);
  assert.deepEqual(calls[0], ['revive', true], '手势里先 AudioFX.revive(true)');
  assert.deepEqual(calls[1], ['click'], '紧接着 AudioFX.click()');
  assert.deepEqual(calls[2], ['copyText', 'TEXT:2'], 'click 须在 await copyText 之前同步发出');
  assert.deepEqual(calls[3], ['haptic', 'copy']);
  assert.deepEqual(calls[4], ['setCopyDone']);
  assert.deepEqual(calls[5], ['toast', '邀请链接已复制']);
});

test('v7.8.12 邀请文案接线：主按钮直拷分支也补 click 且不重复；选文案/随机都经 copyInviteWords 只响一声', () => {
  const i = html.indexOf("if(copyInviteBtn) copyInviteBtn.addEventListener('click'");
  assert.notEqual(i, -1, '缺少 #btn-copy-invite 监听');
  const seg = html.slice(i, html.indexOf('const inviteLinesBtn', i));
  assert.match(seg, /if\(chosen >= 0\)\{ await copyInviteWords\(chosen\); return; \}/);
  const direct = seg.slice(seg.indexOf('if(chosen >= 0)'));
  const iRev = direct.indexOf('AudioFX.revive(true); AudioFX.click();');
  const iCopy = direct.indexOf('const ok = await copyText(inviteCopyText(room, link, Math.random()));');
  assert.ok(iRev > 0, '主按钮直拷分支须先 revive(true) + click()');
  assert.ok(iCopy > iRev, 'click 必须在 copyText 之前');
  assert.equal((seg.match(/AudioFX\.click\(\)/g) || []).length, 1, '已选文案分支直接 return，不重复响');
  assert.ok((seg.match(/AudioFX\.revive\(true\)/g) || []).length === 1);

  const openSheet = declaration(html, 'function openInviteLinesSheet(){');
  assert.equal((openSheet.match(/AudioFX\.click\(\)/g) || []).length, 1, '打开选文案弹层只响开弹层那一声');
  assert.doesNotMatch(openSheet, /copyInviteWords/);

  for (const marker of ['async function pickInviteLine(i){', 'async function pickRandomInviteLine(){']) {
    const fn = declaration(html, marker);
    assert.match(fn, /await copyInviteWords\(i\)/, marker + ' 经 copyInviteWords 发声');
    assert.doesNotMatch(fn, /AudioFX/, marker + ' 自身不再额外 click，避免双响');
  }
  assert.equal((html.match(/toast\('邀请链接已复制'\)/g) || []).length, 2, '两条复制路径 toast 文案不变');
  assert.match(html, /if\(ok\)\{ Haptics\.play\('copy'\); setCopyDone\(\); toast\('邀请链接已复制'\); \}/);
});

/* ---------- 3) 解散房间二次确认 ---------- */

test('v7.8.12 解散房间确认弹层：复用 transferModal，取消/解散（危险色），只有点解散才 dissolveRoom', () => {
  const calls = [];
  const Game = { mode: 'host' };
  const ctx = vm.createContext({
    Game,
    AudioFX: { click: () => calls.push('click') },
    dissolveRoom: () => calls.push('dissolve'),
    closeTransferModal: () => calls.push('close'),
    transferModal: (...args) => calls.push(['modal', ...args]),
  });
  vm.runInContext(declaration(html, 'function openDissolveConfirm(){'), ctx);
  vm.runInContext('openDissolveConfirm()', ctx);

  const modal = calls.find((c) => Array.isArray(c) && c[0] === 'modal');
  assert.ok(modal, '应调用 transferModal');
  const [, title, text, listHtml, actions, dismissFn] = modal;
  assert.equal(title, '解散房间？');
  assert.equal(text, '确定后，桌上的朋友会被移出，当前房间进度也将清空。');
  assert.equal(listHtml, '');
  assert.deepEqual(Array.from(actions, (a) => a.label), ['取消', '解散']);
  assert.equal(actions[0].ghost, true);
  assert.ok(!actions[0].danger);
  assert.equal(actions[1].danger, true, '解散按钮用危险色 .btn.danger');
  assert.equal(typeof dismissFn, 'function');
  assert.ok(calls.indexOf(modal) < calls.indexOf(calls.find((c) => c === 'dissolve')) || !calls.includes('dissolve'), '弹层出现时不得已解散');

  calls.length = 0;
  actions[0].fn();
  assert.deepEqual(calls, ['click', 'close'], '点取消：只关弹层，不解散');

  calls.length = 0;
  dismissFn();
  assert.deepEqual(calls, ['click', 'close'], '点遮罩 / Esc：等同取消，不解散');

  calls.length = 0;
  actions[1].fn();
  assert.deepEqual(calls, ['click', 'close', 'dissolve'], '点解散：先关弹层再 dissolveRoom');

  // 非房主调用不弹确认，直接走 dissolveRoom 的 leaveToHome 分支
  calls.length = 0; Game.mode = 'guest';
  vm.runInContext('openDissolveConfirm()', ctx);
  assert.deepEqual(calls, ['dissolve'], '非房主不弹确认');
  assert.equal(calls.some((c) => Array.isArray(c)), false);
});

test('v7.8.12 解链接线：disBtn 先 click 再 openDissolveConfirm（不再直连 dissolveRoom）；transferModal 支持 danger/_dismiss', () => {
  assert.match(html, /disBtn\.textContent='解散房间';/);
  assert.match(html, /disBtn\.addEventListener\('click', \(\)=>\{ AudioFX\.click\(\); openDissolveConfirm\(\); \}\);/);
  assert.ok(!html.includes("disBtn.addEventListener('click', dissolveRoom)"), '旧一键解散直连已移除');
  assert.match(html, /function openDissolveConfirm\(\)\{/);
  assert.match(html, /function dissolveRoom\(\)\{\s*if\(Game\.mode!=='host'\)\{ leaveToHome\(\); return; \}/);
  // transferModal：danger 危险色 + 可选 dismissFn；closeTransferModal 清 _dismiss
  assert.match(html, /b\.className = 'btn' \+ \(a\.ghost \? ' ghost' : ''\) \+ \(a\.danger \? ' danger' : ''\);/);
  assert.match(html, /mask\._dismiss = typeof dismissFn === 'function' \? dismissFn : null;/);
  assert.match(html, /function closeTransferModal\(\)\{ const m = \$\('#transfer-mask'\); if\(m\)\{ m\.classList\.remove\('open'\); m\._dismiss = null; \} \}/);
  assert.match(html, /mask\.setAttribute\('aria-label', title \|\| '转让房主'\);/);
  assert.match(html, /if\(e\.target !== transferMaskEl \|\| !transferMaskEl\._dismiss\) return;/);
  assert.match(html, /if\(tm && tm\.classList\.contains\('open'\) && tm\._dismiss\)\{ const fn = tm\._dismiss; tm\._dismiss = null; fn\(\); return; \}/);
  assert.match(html, /\.btn\.danger\{ background:linear-gradient\(180deg,var\(--danger\),var\(--danger-deep\)\); color:#fff;/);
});

/* ---------- 4) 全局防选中 / 长按菜单 ---------- */

test('v7.8.12 全局防选中：html,body 禁 user-select/touch-callout，输入区/.allow-select 恢复可选可复制', () => {
  const global = html.match(/html, body\{\s*-webkit-user-select:none; user-select:none; -webkit-touch-callout:none;\s*touch-action:manipulation;\s*\}/);
  assert.ok(global, 'html, body 须全局 user-select:none + touch-callout:none + touch-action:manipulation');
  const restore = html.match(/input, textarea, select, \[contenteditable="true"\], \.allow-select\{\s*-webkit-user-select:text; user-select:text; -webkit-touch-callout:default;\s*\}/);
  assert.ok(restore, '输入框 / select / contenteditable / .allow-select 须恢复可选字');
  // 旧白名单已移除（否则 button 等以外的标题/副标题/背景仍可被选中）
  assert.ok(!html.includes('button, [role="button"], .pcard, .pcard .face'), '旧部分白名单已简化掉');
  // 真输入控件仍在页面上（昵称、房号、聊天输入）
  for (const id of ['inp-wname', 'chat-input']) assert.ok(html.includes(`id="${id}"`), `输入框 #${id} 仍在`);
  assert.ok(html.includes('class="otp-cell"'), '房号 OTP 输入仍在');
});

/* ---------- 5) 全局防双击缩放 ---------- */

test('v7.8.12 防双击缩放：viewport 干净不加 user-scalable=no；抽屉 pan-y / 手牌与 PTT none 仍保留', () => {
  const vp = html.match(/<meta name="viewport" content="([^"]+)"/);
  assert.ok(vp, '缺 viewport meta');
  assert.equal(vp[1].trim(), 'width=device-width, initial-scale=1, viewport-fit=cover');
  assert.ok(!/user-scalable|maximum-scale/.test(html.match(/<meta name="viewport"[^>]*>/)[0]), '不靠 user-scalable=no 破坏无障碍');
  assert.match(html, /\.modal\.sheet\{[^}]*touch-action:pan-y;/);
  assert.match(html, /\.toast-item\{[^}]*touch-action:pan-y;/);
  assert.match(html, /\.seat\.me \.cards\{[^}]*touch-action:none;/);
  assert.match(html, /\.ptt-btn\{[\s\S]*?touch-action:none;/);
  assert.match(html, /html, body\{[\s\S]*?touch-action:manipulation;/);
});

test('v7.8.12 installTouchGuards：非输入区 dblclick 拦截、输入区放行、双指捏合拦截；不拦 click/touch，连点照常触发', () => {
  const listeners = {};
  const ctx = vm.createContext({
    document: { addEventListener: (type, fn, opts) => { (listeners[type] = listeners[type] || []).push({ fn, opts }); } },
  });
  vm.runInContext(declaration(html, 'function installTouchGuards(){'), ctx);
  vm.runInContext('installTouchGuards()', ctx);

  assert.deepEqual(Object.keys(listeners).sort(), ['dblclick', 'gesturechange', 'gesturestart']);
  for (const t of ['click', 'touchstart', 'touchend', 'pointerdown', 'pointerup']) {
    assert.equal(listeners[t], undefined, `守卫不得注册 ${t}（避免影响连点按钮）`);
  }
  for (const t of Object.keys(listeners)) {
    assert.equal(listeners[t][0].opts.passive, false, t + ' 须 non-passive 才能 preventDefault');
  }
  const fire = (type, target) => {
    const e = { target, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    for (const l of listeners[type]) l.fn(e);
    return e;
  };

  const bg = { closest: () => null };
  assert.equal(fire('dblclick', bg).defaultPrevented, true, '背景/标题/胶囊双击一律拦截');
  assert.equal(fire('dblclick', null).defaultPrevented, true, 'target 为空也安全拦截不抛错');

  let matchedSel = '';
  const inputLike = { closest: (sel) => { matchedSel = sel; return {}; } };
  assert.equal(fire('dblclick', inputLike).defaultPrevented, false, '输入框双击选词照常');
  assert.equal(matchedSel, 'input, textarea, select, [contenteditable="true"], .allow-select');

  assert.equal(fire('gesturestart', bg).defaultPrevented, true, '双指捏合开始被拦截');
  assert.equal(fire('gesturechange', bg).defaultPrevented, true, '双指捏合过程被拦截');

  // 连点 10 次按钮：守卫没有任何 click/touchend 监听来吞事件 → 10 次 click 全部到达
  let clicks = 0;
  for (let i = 0; i < 10; i++) {
    for (const l of listeners.click || []) l.fn({ target: bg });
    clicks++;
  }
  assert.equal(clicks, 10);
  assert.ok(html.includes('installTouchGuards();'), '守卫须在页面脚本里实际安装');
});
