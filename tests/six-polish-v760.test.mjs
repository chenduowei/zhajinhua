// v7.6.1 六项打磨单测：看牌补时间 / 记录抽屉底边 / 单机 AI 接话 / 单机偷池亮牌 /
// 连胜与偷池小标签 / 庄家徽章放大。行为类断言从 index.html 抽真实源码进 vm 跑，样式类做静态断言。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

function declaration(marker) {
  const start = html.indexOf(marker);
  assert.notEqual(start, -1, `源码缺少声明：${marker}`);
  const open = html.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < html.length; i++) {
    if (html[i] === '{') depth++;
    else if (html[i] === '}' && --depth === 0) return html.slice(start, i + 1);
  }
  assert.fail(`声明未闭合：${marker}`);
}

// ---------- 1. 看牌补时间 ----------
function engineHarness() {
  const b = html.indexOf('function evalHand(cards){');
  const e = html.indexOf('function sha256Hex(str){', b);
  const core = html.slice(b, e);
  const FNS = [
    'function normSettings(s)', 'function engLog(E, msg)', 'function createEngine(defs, settings)',
    'function alivePlayers(E)', 'function costOf(E, p)', 'function compareCostOf(E, p, t)', 'function stakeLevels(ante)',
    'function raiseTargets(stake, ante, seen, pot)', 'function raiseTargetOk(stake, target, ante, seen, chips)',
    'function payInto(E, p, amt)', 'function rebuyChips(E, idx, units)',
    'function settleShowdown(E, prefix)', 'function startHand(E)',
    'function endHand(E, winnerIdx, label)', 'function nextTurn(E)',
    'function applyAction(E, actorIdx, act)', 'function evalHand(cards)',
    'function compareHands(a, b)', 'function pickRaiseTarget(E, p, per, diff)', 'function mcEquity(E, p, trials)',
    'function aiDecideCore(E, idx, p, per, diff)', 'function shuffleDeck(deck)', 'function randBelow(n)',
    'function sha256Hex(str)', 'function cardCommit(salt, cards)', 'function handNetOf(p)',
    'function rebuyGuard(E, p, kind)', 'function canShowHand(E, seat)',
  ];
  const personasSrc = declaration('const PERSONAS = {');
  const ctx = vm.createContext({});
  vm.runInContext(
    core + '\n' +
    `const ENGINE_PHASE = { IDLE:'idle', PLAYING:'playing', ENDED:'ended' };\n` +
    `let handSeq = 0;\n` +
    `const TURN_SECONDS = 30; const PEEK_BUMP_SECS = 12;\n` +
    `function turnSecondsFor(E){ const alive=E.players?E.players.filter(q=>q.inHand&&!q.folded).length:0; return (alive===2 || E.stake >= E.settings.ante*8) ? 30 : 20; }\n` +
    `const AVATAR_COLORS = ['#a','#b','#c','#d','#e','#f'];\n` +
    `const ANTE_MIN = 1, ANTE_MAX = 100, BUYIN_MIN = 100, BUYIN_MAX = 10000;\n` +
    `const DEFAULT_SETTINGS = { ante:10, maxRounds:10, buyIn:2000, joyMoney:true, duelDouble:false };\n` +
    personasSrc + ';\n' + FNS.map(declaration).join('\n') + '\n' +
    `globalThis.api = { createEngine, startHand, applyAction, canShowHand, PEEK_BUMP_SECS };`,
    ctx
  );
  return ctx.api;
}
const eng = engineHarness();

function humanTable() {
  const E = eng.createEngine([
    { id: 'me', name: '我', isAI: false },
    { id: 'a1', name: '阿稳', isAI: true, persona: 'steady' },
    { id: 'a2', name: '大炮', isAI: true, persona: 'cannon' },
    { id: 'a3', name: '小狐', isAI: true, persona: 'fox' },
  ], { ante: 10, maxRounds: 10, buyIn: 1000 });
  assert.equal(eng.startHand(E), true);
  return E;
}

test('看牌补时间：剩余不足 12 秒补到 12 秒，补后不超过回合上限', () => {
  assert.equal(eng.PEEK_BUMP_SECS, 12);
  const E = humanTable();
  E.turn = 0; E.turnSecs = 20;
  E.turnDeadline = Date.now() + 4000; // 剩 4 秒
  const t0 = Date.now();
  assert.equal(eng.applyAction(E, 0, { type: 'look' }), null);
  assert.equal(E.players[0].seen, true);
  const left = (E.turnDeadline - t0) / 1000;
  assert.ok(left >= 11.5 && left <= 12.5, `补到 12 秒附近，实际 ${left.toFixed(2)}s`);
  // 看过牌后不能再看牌拖延
  const deadlineAfter = E.turnDeadline;
  assert.equal(eng.applyAction(E, 0, { type: 'look' }), '已经看过牌了');
  assert.equal(E.turnDeadline, deadlineAfter, '重复看牌不改倒计时');
});

test('看牌补时间：剩余充足不动；回合上限 <12 秒时补到上限；AI 看牌不补', () => {
  // 剩余 18 秒：不补
  let E = humanTable();
  E.turn = 0; E.turnSecs = 20; E.turnDeadline = Date.now() + 18000;
  const before = E.turnDeadline;
  assert.equal(eng.applyAction(E, 0, { type: 'look' }), null);
  assert.equal(E.turnDeadline, before, '剩余 18 秒不补');

  // 回合上限只有 8 秒：补到 8 秒，超过 12 秒的补时会突破回合上限
  E = humanTable();
  E.turn = 0; E.turnSecs = 8; E.turnDeadline = Date.now() + 2000;
  const t1 = Date.now();
  assert.equal(eng.applyAction(E, 0, { type: 'look' }), null);
  const leftCap = (E.turnDeadline - t1) / 1000;
  assert.ok(leftCap <= 8.3 && leftCap >= 7.5, `不超过回合上限 8 秒，实际 ${leftCap.toFixed(2)}s`);

  // AI 看牌不补时间
  E = humanTable();
  E.turn = 1; E.turnSecs = 20; E.turnDeadline = Date.now() + 3000;
  const beforeAi = E.turnDeadline;
  assert.equal(eng.applyAction(E, 1, { type: 'look' }), null);
  assert.equal(E.turnDeadline, beforeAi, 'AI 看牌不补时间');
});

// ---------- 3. 单机 AI 接话 ----------
function chatHarness() {
  const s = html.indexOf('const AI_CHAT_LINES = {');
  assert.notEqual(s, -1, '缺少 AI_CHAT_LINES');
  const e = html.indexOf('function aiChatReplyPlan(opt){', s);
  assert.ok(e > s, '缺少 aiChatReplyPlan');
  const ctx = vm.createContext({});
  vm.runInContext(
    html.slice(s, e) + '\n' + declaration('function aiChatReplyPlan(opt)') + '\n' +
    `globalThis.api = { aiChatReplyPlan, AI_CHAT_LINES, AI_CHAT_REPLY_COOLDOWN, AI_CHAT_REPLY_MIN, AI_CHAT_REPLY_MAX, AI_CHAT_REPLY_HAND_CAP, AI_CHAT_REPLY_P };`,
    ctx
  );
  return ctx.api;
}
const chat = chatHarness();
const chatView = {
  phase: 'playing', you: 0, handId: 3,
  players: [
    { name: '我', isAI: false, inHand: true, folded: false },
    { name: '阿稳', isAI: true, inHand: true, folded: false },
    { name: '大炮', isAI: true, inHand: true, folded: true },
    { name: '小狐', isAI: true, inHand: true, folded: false },
  ],
};
const personaOf = (seat) => ['steady', 'cannon', 'fox'][seat - 1] || null;

test('单机 AI 接话：只对单机生效，点名 AI 或随机在线 AI，延迟 0.8–1.8 秒', () => {
  assert.ok(chat.AI_CHAT_REPLY_MIN === 800 && chat.AI_CHAT_REPLY_MAX === 1800);
  // 联机模式不接话（online 行为不受影响）
  assert.equal(chat.aiChatReplyPlan({ mode: 'host', view: chatView, rnd: () => 0.1, now: 100000, lastAt: 0, personaOf }), null);
  assert.equal(chat.aiChatReplyPlan({ mode: 'guest', view: chatView, rnd: () => 0.1, now: 100000, lastAt: 0, personaOf }), null);
  // 扔道具点名目标 AI：由目标本人接话
  const p = chat.aiChatReplyPlan({ mode: 'single', view: chatView, kind: 'egg', target: 1, rnd: () => 0.1, now: 100000, lastAt: 0, count: 0, personaOf });
  assert.ok(p, '应生成接话计划');
  assert.equal(p.seat, 1, '点名 AI 本人接话');
  assert.equal(p.persona, 'steady');
  assert.equal(p.text, chat.AI_CHAT_LINES.steady.egg[0]);
  assert.ok(p.delay >= 800 && p.delay <= 1800, `延迟在 0.8–1.8s 内，实际 ${p.delay}`);
  // 普通聊天：只从「还在局里没弃牌」的 AI 里随机（大炮已弃牌，不会接）
  const picked = new Set();
  for (let i = 0; i < 30; i++) {
    const q = chat.aiChatReplyPlan({ mode: 'single', view: chatView, kind: 'chat', target: null, rnd: () => 0.1 + i * 0.001, now: 100000, lastAt: 0, count: 0, personaOf });
    if (q) picked.add(q.seat);
  }
  assert.equal(picked.has(2), false, '已弃牌的 AI 不接话');
  assert.ok(picked.size >= 1, '至少随机到一位在线 AI');
});

test('单机 AI 接话：概率与冷却双闸控，防刷屏', () => {
  const now = 100000;
  // 冷却内不接
  assert.equal(chat.aiChatReplyPlan({ mode: 'single', view: chatView, kind: 'chat', rnd: () => 0.1, now, lastAt: now - 1000, count: 0, personaOf }), null);
  // 概率闸：rnd 大于概率不接
  assert.equal(chat.aiChatReplyPlan({ mode: 'single', view: chatView, kind: 'chat', rnd: () => 0.99, now, lastAt: 0, count: 0, personaOf }), null);
  // 冷却已过、概率命中才接
  assert.ok(chat.aiChatReplyPlan({ mode: 'single', view: chatView, kind: 'chat', rnd: () => 0.1, now, lastAt: now - chat.AI_CHAT_REPLY_COOLDOWN, count: 0, personaOf }));
  // 每手次数上限
  assert.equal(chat.aiChatReplyPlan({ mode: 'single', view: chatView, kind: 'chat', rnd: () => 0.1, now, lastAt: 0, count: chat.AI_CHAT_REPLY_HAND_CAP, personaOf }), null);
  // 单机发送入口走 aiChatReply；联机 host 仍走原 aiSocialReply
  assert.match(html, /if\(Game\.mode === 'host'\)\{ relayToAll\(\{ t:MSG\.CHAT, seat:Game\.myIdx, name:myName\(\), text:t, spec:false \}, null\); aiSocialReply\(Game\.myIdx, null\); \}\s+else if\(Game\.mode === 'single'\)\{ aiChatReply\('chat', null\); \}/);
  assert.match(html, /else if\(Game\.mode === 'host'\)\{\s+relayToAll\(\{ t:MSG\.PROP, seat:Game\.myIdx, target, prop:kind \}, null\);\s+aiSocialReply\(Game\.myIdx, target\);\s+\} else if\(Game\.mode === 'single'\)\{\s+aiChatReply\(kind, target\);/);
});

// ---------- 4. 单机偷池亮牌 ----------
function revealHarness() {
  const ctx = vm.createContext({});
  vm.runInContext(
    `const ENGINE_PHASE = { IDLE:'idle', PLAYING:'playing', ENDED:'ended' };\n` +
    declaration('function canShowHand(E, seat)') + '\n' +
    declaration('function viewCanShowHand(view)') + '\n' +
    `const AI_REVEAL_BIG_P = 0.8, AI_REVEAL_OTHER_P = 0.38;\n` +
    declaration('function aiRevealChoice(view, handCat, rnd)') + '\n' +
    `globalThis.api = { canShowHand, viewCanShowHand, aiRevealChoice };`,
    ctx
  );
  return ctx.api;
}
const rev = revealHarness();
const endedView = (patch) => Object.assign({
  phase: 'ended', you: 0, winner: 0, wonByFolds: true, winnerShown: false,
  players: [
    { name: '我', isAI: false, inHand: true, folded: false },
    { name: '阿稳', isAI: true, inHand: true, folded: false },
  ],
}, patch || {});

test('单机人类赢家全弃后可由亮牌钮亮牌（viewCanShowHand / canShowHand 同一口径）', () => {
  assert.equal(rev.viewCanShowHand(endedView()), true, '我全弃赢且未亮 → 可亮牌');
  assert.equal(rev.viewCanShowHand(endedView({ winnerShown: true })), false, '已亮过不可重复');
  assert.equal(rev.viewCanShowHand(endedView({ wonByFolds: false })), false, '摊牌局无需亮牌');
  assert.equal(rev.viewCanShowHand(endedView({ winner: 1 })), false, '不是我赢不可亮');
  const E = { phase: 'ended', winner: 0, wonByFolds: true, winnerShown: false, players: [{ name: '我' }, { name: 'AI' }] };
  assert.equal(rev.canShowHand(E, 0), true, '单机引擎侧同一口径允许亮牌');
  assert.equal(rev.canShowHand({ ...E, winnerShown: true }, 0), false);
  // 不是只给联机开：三处入口继续统一走 viewCanShowHand / canShowHand，无 mode 判断
  assert.doesNotMatch(declaration('function viewCanShowHand(view)'), /mode/);
  assert.doesNotMatch(declaration('function canShowHand(E, seat)'), /mode/);
});

test('单机 AI 全弃偷池后偶尔亮牌：大牌更爱亮，其余保持未亮牌；联机不触发', () => {
  const aiWin = endedView({ winner: 1 });
  assert.equal(rev.aiRevealChoice(aiWin, 1, () => 0.2), true, '普通牌 rnd 0.2 < 0.38 亮牌');
  assert.equal(rev.aiRevealChoice(aiWin, 1, () => 0.5), false, '普通牌 rnd 0.5 不亮（保持未亮牌）');
  assert.equal(rev.aiRevealChoice(aiWin, 6, () => 0.7), true, '豹子/顺金大牌 0.7 < 0.8 亮牌');
  assert.equal(rev.aiRevealChoice(aiWin, 6, () => 0.95), false, '大牌也可能不亮');
  assert.equal(rev.aiRevealChoice(endedView(), 6, () => 0.1), false, '人类赢家不由 AI 亮牌逻辑接管');
  assert.equal(rev.aiRevealChoice(endedView({ winner: 1, winnerShown: true }), 6, () => 0.1), false, '已亮牌不重复');
  assert.equal(rev.aiRevealChoice(endedView({ winner: 1, wonByFolds: false }), 6, () => 0.1), false, '非全弃局不触发');
  // 只在单机调度；亮牌后写日志并重绘
  const sched = declaration('function scheduleAiReveal(view)');
  assert.match(sched, /Game\.mode !== 'single'/);
  assert.match(sched, /E\.winnerShown = true/);
  assert.match(sched, /亮出了自己的牌/);
  assert.match(html, /if\(Game\.mode==='single'\) scheduleAiReveal\(endView\);/);
  // 未亮牌时仍按原口径标注「未亮牌」
  assert.match(html, /class="sd-label sd-muck">未亮牌</);
});

// ---------- 5. 连胜 / 偷池小标签 ----------
test('连胜与偷池：本地会话累计战绩，只在 ≥2 连胜时出小标签', () => {
  assert.match(html, /stats:\{streak:0, steals:0, blindSteals:0\}/);
  assert.match(html, /if\(iWin\)\{\s+Game\.stats\.streak\+\+;/);
  assert.match(html, /if\(view\.wonByFolds\)\{\s+Game\.stats\.steals = \(Game\.stats\.steals \|\| 0\) \+ 1;\s+if\(!me\.seen\) Game\.stats\.blindSteals = \(Game\.stats\.blindSteals \|\| 0\) \+ 1;/);
  // 结算条与结算页标签
  assert.match(html, /const streakRs = \(who >= 0 && view\.phase === 'ended' && stkRaw >= 2\)/);
  assert.match(html, /rs-streak\.\*|rs-streak/);
  assert.match(html, /class="rs-streak"/);
  assert.match(html, /class="result-streak result-steal">偷池 ×\$\{s0\.steals\}/);
  // 赢家头像角上的微型标签只在 ≥2 连胜且结算阶段显示
  assert.match(html, /sbShow = sn >= 2 && view\.phase === 'ended'/);
  assert.match(html, /class="streak-badge" aria-hidden="true">连胜×\$\{sn\}/);
  // 样式存在且是绝对定位小胶囊（不占布局）
  assert.match(html, /\.seat \.plate \.avatar-wrap \.streak-badge\{[\s\S]{0,500}position:absolute;[\s\S]{0,500}pointer-events:none;/);
  assert.match(html, /\.result-strip \.rs-streak\{ color:#ffb35c;/);
});

// ---------- 2 & 6. 记录抽屉底边 / 庄家徽章 CSS ----------
test('对局记录抽屉：底部留白 18px + 14px 渐隐遮罩，不再拦腰裁字', () => {
  const logRule = html.slice(html.indexOf('.log-panel{\n        position:fixed;'), html.indexOf('.log-panel.open{ display:block; }'));
  assert.match(logRule, /overflow:auto; padding:10px 12px 18px;/);
  assert.match(logRule, /-webkit-mask-image:linear-gradient\(to bottom, #000 0, #000 calc\(100% - 14px\), transparent 100%\);/);
  assert.match(logRule, /mask-image:linear-gradient\(to bottom, #000 0, #000 calc\(100% - 14px\), transparent 100%\);/);
});

test('庄家「庄」徽章略放大到 17–18px / 10.5–11px，桌面与手机档一致', () => {
  assert.match(html, /\.dealer-badge\{\n        top:-4px; right:-4px; width:17px; height:17px; font-size:10\.5px;/);
  assert.match(html, /\.dealer-badge\{width:18px;height:18px;font-size:11px;top:-7px;left:-7px;right:auto;border-width:1\.5px\}/);
  assert.match(html, /\.seat \.plate \.dealer-badge\{ top:-6px; left:-6px; width:18px; height:18px; font-size:11px; \}/);
  assert.match(html, /\.seat \.plate \.dealer-badge\{ width:17px; height:17px; font-size:10\.5px; top:-6px; left:-6px; \}/);
  assert.doesNotMatch(html, /\.seat \.plate \.dealer-badge\{ width:14px; height:14px; font-size:9px;/);
});

test('版本保持 v7.6.1 / 协议 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.6\.1'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
  assert.match(sw, /const VERSION = 'v7\.6\.1'/);
});
