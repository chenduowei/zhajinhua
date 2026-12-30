// v7.0.0 · 恶意客人场景：房主当裁判，客人消息是攻击面。
// 真跑房主入站入口 hostOnData（协议守卫 + 座位认领 + 限流）与引擎 applyAction，
// 断言伪造/越权/畸形消息一律被拒且牌局状态不变，合法消息照常生效。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
function declaration(source, marker) {
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `源码缺少声明：${marker}`);
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  assert.fail(`声明未闭合：${marker}`);
}
// v7.6.0 注释剥离：原 @engine-core 标记块改以 evalHand…sha256Hex 为界
// （evalHand/compareHands/pickWinnersAmong/resolveShowdownWinner；
//  sha256Hex/cardCommit/verifyCommit 经 FNS 声明抽取补齐）
function engineBlock() {
  const b = html.indexOf('function evalHand(cards)');
  const e = html.indexOf('function sha256Hex(str)', b);
  assert.notEqual(b, -1); assert.notEqual(e, -1);
  return html.slice(b, e);
}
const EMOJIS_SRC = html.match(/const EMOJIS = \[[^\]]+\];/)[0];

// 协议层（MSG + Protocol + PROTO_VERSION）原样抽取
const protoStart = html.indexOf("const APP_VERSION");
const protoEnd = html.indexOf('</script>', protoStart); // 协议脚本块尾（原注释锚点已剥离）
assert.notEqual(protoStart, -1); assert.notEqual(protoEnd, -1);

const FNS = [
  'function normSettings(s)', 'function engLog(E, msg)', 'function createEngine(defs, settings)',
  'function alivePlayers(E)', 'function costOf(E, p)', 'function compareCostOf(E, p, t)',
  'function stakeLevels(ante)', 'function raiseTargets(stake, ante, seen, pot)',
  'function raiseTargetOk(stake, target, ante, seen, chips)', 'function payInto(E, p, amt)',
  'function rebuyGuard(E, p, kind)', 'function rebuyChips(E, idx, units)', 'function settleShowdown(E, prefix)',
  'function startHand(E)', 'function endHand(E, winnerIdx, label)',
  'function canShowHand(E, seat)', 'function nextTurn(E)', 'function applyAction(E, actorIdx, act)',
  'function resolveShowdownWinner(players)', 'function pickWinnersAmong(players, idxs)',
  'function compareHands(a, b)', 'function evalHand(cards)',
  'function shuffleDeck(deck)', 'function randBelow(n)',
  'function sha256Hex(str)', 'function cardCommit(salt, cards)', 'function verifyCommit(commit, salt, cards)',
  // 房主入站校验层
  'function hostSeatOf(peerId)', 'function inboundRateOk(conn, type)',
  'function roomList()', 'function hostSeatAny(peerId)',
  'function rosterSeatOf(r, i)', 'function ensureRosterSeats()', 'function freeLobbySeat()',
  'function hostOnData(conn, msg)', 'function hostOnDataInner(conn, msg)',
  'function hostOnTransferReply(conn, msg)', 'function hostSeatGuest(conn, name, avatar)',
  'function queueJoinApproval(conn, name, avatar)', 'function showNextJoinApproval()',
  'function decideJoinApproval(req, accept, reason)',
];

function harness() {
  const calls = { toast: [], relay: [], chat: [], prop: [], after: 0, errors: [] };
  const context = vm.createContext({
    console,
    setTimeout: () => 0, clearTimeout: () => {},
    reportErr: (tag, err) => calls.errors.push([tag, String(err && err.message || err)]),
    toast: (m) => calls.toast.push(m),
    afterChange: () => { calls.after++; },
    broadcastState: () => {}, broadcastLobby: () => {}, broadcastVoiceList: () => {},
    renderHostLobby: () => {}, closeTransferModal: () => {}, transferModal: (t,x,l,a)=>{calls.modal={t,x,a};}, roomToastAll:()=>{}, showSpecBubble:()=>{},
    guestAutoMove: () => {},
    $: () => null, sendStateTo: () => {}, aiSocialReply: () => {},
    trackHumanAction: () => {}, hostOnRoomReq: () => {},
    pushChat: (e) => calls.chat.push(e),
    showChatBubble: () => {}, showEmojiBubble: () => {},
    relayToAll: (payload, except) => calls.relay.push({ payload, exceptPeer: except && except.peer }),
    flyProp: (from, target, prop) => calls.prop.push({ from, target, prop }),
    buildView: (E, seat) => ({ you: seat }),
    lobbyPayload: () => ({ t: 'lobby' }),
    hostSendWelcome: (conn, seat) => conn.sent.push({ t: 'welcome', seat }),
    hostSendSpectWelcome: (conn) => conn.sent.push({ t: 'welcome', seat: -1, spectate: true }),
    AudioFX: { turn: () => {} },
  });
  vm.runInContext(
    engineBlock() + '\n' + EMOJIS_SRC + '\n' +
    html.slice(protoStart, protoEnd) + '\n' +
    `const ENGINE_PHASE = { IDLE:'idle', PLAYING:'playing', ENDED:'ended' };
     const turnSecondsFor = E => 20; let handSeq = 0;
     const MAX_SEATS = 8, SPECTATOR_MAX = 10;
     const CHAT_MIN_INTERVAL = 2000, PROP_MIN_INTERVAL = 800;
     const AVATAR_COLORS = ['#b3372f','#2471a3','#1e8449','#7d3c98','#ca6f1e','#117a65','#884ea0','#2e4053'];
     const ANTE_MIN = 1, ANTE_MAX = 100, BUYIN_MIN = 100, BUYIN_MAX = 10000;
     const DEFAULT_SETTINGS = { ante:10, maxRounds:10, buyIn:2000, joyMoney:true, duelDouble:false };
     let Game = null;
     function setGame(g){ Game = g; }\n` +
    FNS.map((m) => declaration(html, m)).join('\n') + '\n' +
    `globalThis.api = { MSG, Protocol, PROTO_VERSION, createEngine, startHand, applyAction,
       hostOnData, decideJoinApproval, setGame, getGame: () => Game };`,
    context
  );
  return { api: context.api, calls };
}

const conn = (peer) => ({
  peer, open: true, sent: [], closed: false,
  send(m) { this.sent.push(m); },
  close() { this.closed = true; },
});

// 三人桌：座位0 房主、1 客人A(peer-a)、2 客人B(peer-b)，开局后轮到 A
function freshTable() {
  const { api, calls } = harness();
  const E = api.createEngine(
    [{ id: 'host', name: '房主' }, { id: 'peer-a', name: '客人甲' }, { id: 'peer-b', name: '客人乙' }],
    { ante: 10, maxRounds: 10, buyIn: 2000 });
  assert.equal(api.startHand(E), true);
  E.turn = 1; E.round = 2;
  const Game = {
    mode: 'host', E, myIdx: 0, code: '1234', settings: E.settings,
    conns: {}, spectators: {}, roster: null, actAt: {}, chatAt: {}, propAt: {}, emojiAt: {},
    voicePeers: {}, transferPending: null,
  };
  api.setGame(Game);
  const a = conn('peer-a'), b = conn('peer-b');
  Game.conns = { 'peer-a': a, 'peer-b': b };
  return { api, calls, E, Game, a, b, MSG: api.MSG };
}
const snap = (E) => JSON.stringify({
  pot: E.pot, stake: E.stake, turn: E.turn, phase: E.phase, round: E.round,
  players: E.players.map(p => [p.chips, p.totalBet, p.folded, p.seen, p.inHand, p.rebuyCount, p.borrowed]),
});
const act = (t, c, action, extra) => {
  t.Game.actAt = {}; // 绕过 150ms 限流，专测引擎/校验层本身
  t.api.hostOnData(c, Object.assign({ t: t.MSG.ACTION, act: action }, extra || {}));
};

test('对照组：合法客人行动照常生效，金额以引擎为准', () => {
  const t = freshTable();
  const before = t.E.players[1].chips, pot = t.E.pot;
  act(t, t.a, { type: 'call' }, { chips: 999999, pot: 0, seat: 0 });
  assert.equal(t.E.players[1].chips, before - 10, '闷跟扣单注 10，伪造 chips 字段不生效');
  assert.equal(t.E.pot, pot + 10);
  assert.equal(t.E.turn, 2, '回合推进到下一家');
});

test('冒充座位：消息里伪造 seat/playerId 不能替别人行动', () => {
  const t = freshTable();
  const s0 = snap(t.E);
  // B 冒充 A（轮到 A）发跟注/弃牌/比牌
  act(t, t.b, { type: 'call' }, { seat: 1, playerId: 'peer-a', id: 'peer-a' });
  act(t, t.b, { type: 'fold' }, { seat: 1 });
  act(t, t.b, { type: 'compare', target: 0 }, { seat: 1 });
  assert.equal(snap(t.E), s0, '冒充行动全部被拒，状态不变');
  // A 自己行动但伪造 seat 指向 B：只作用于 A 本人
  act(t, t.a, { type: 'fold' }, { seat: 2, playerId: 'peer-b' });
  assert.equal(t.E.players[1].folded, true, 'A 本人弃牌');
  assert.equal(t.E.players[2].folded, false, 'B 不受影响');
});

test('非回合 / 已弃牌 / 观战者 / 未入座连接的行动一律拒绝', () => {
  const t = freshTable();
  const s0 = snap(t.E);
  act(t, t.b, { type: 'call' });                       // 非回合
  act(t, conn('peer-x'), { type: 'call' });            // 未入座
  t.Game.spectators['peer-spec'] = { conn: conn('peer-spec'), name: '观战', color: null };
  act(t, t.Game.spectators['peer-spec'].conn, { type: 'call' }); // 观战者
  assert.equal(snap(t.E), s0);
  // A 弃牌后轮到 B，A 再发行动（重放弃牌/跟注）仍拒绝
  act(t, t.a, { type: 'fold' });
  const s1 = snap(t.E);
  act(t, t.a, { type: 'call' });
  act(t, t.a, { type: 'fold' });
  assert.equal(snap(t.E), s1, '已弃牌再行动被拒');
});

test('伪造加注金额：负/零/非阶梯/非整数/NaN/字符串/超上限全部拒绝', () => {
  for (const amount of [-20, 0, 15, 20.5, NaN, Infinity, '20', null, undefined, 999999, {}, [20], 160]) {
    const t = freshTable();
    const s0 = snap(t.E);
    act(t, t.a, { type: 'raise', amount });
    assert.equal(snap(t.E), s0, `amount=${String(amount)} 应拒绝且状态不变`);
  }
});

test('伪造比牌目标：自己/负数/越界/非整数/字符串/已弃牌目标全部拒绝', () => {
  for (const target of [1, -1, 99, 2.5, '2', null, NaN, {}]) {
    const t = freshTable();
    const s0 = snap(t.E);
    act(t, t.a, { type: 'compare', target });
    assert.equal(snap(t.E), s0, `target=${String(target)} 应拒绝`);
  }
  const t = freshTable();
  t.E.players[2].folded = true;
  const s0 = snap(t.E);
  act(t, t.a, { type: 'compare', target: 2 });
  assert.equal(snap(t.E), s0, '比已弃牌者被拒');
});

test('冒充房主消息与未知类型：客人发 host 专属消息一律忽略', () => {
  const t = freshTable();
  const s0 = snap(t.E);
  const hostOnly = [t.MSG.STATE, t.MSG.WELCOME, t.MSG.LOBBY, t.MSG.GAMESTART, t.MSG.SUMMARY,
    t.MSG.TRANSFER_OFFER, t.MSG.TRANSFER_MOVE, t.MSG.TRANSFER_CANCEL,
    t.MSG.JOIN_DENIED, t.MSG.ROOMFULL, t.MSG.TOAST];
  for (const type of hostOnly) {
    t.api.hostOnData(t.a, { t: type, view: { pot: 0 }, seat: 0, code: '9999', offerId: 'x' });
  }
  for (const junk of [{ t: 'cheat' }, { t: 42 }, {}, { act: { type: 'call' } },
                      null, undefined, 'call', 42, true, [], [{ t: 'action' }]]) {
    t.api.hostOnData(t.a, junk);
  }
  assert.equal(snap(t.E), s0, '房主专属/未知/畸形消息不改变牌局');
  assert.equal(t.calls.after, 0, '不触发状态广播');
});

test('重放与迟到：同一行动发两次只生效一次，结算后迟到行动被拒', () => {
  const t = freshTable();
  const before = t.E.players[1].chips;
  act(t, t.a, { type: 'call' });
  act(t, t.a, { type: 'call' }); // 重放：回合已推进
  act(t, t.a, { type: 'call' });
  assert.equal(t.E.players[1].chips, before - 10, '只扣一次');
  // 结算后迟到行动
  t.E.phase = 'ended'; t.E.turn = -1;
  const s0 = snap(t.E);
  act(t, t.b, { type: 'call' });
  act(t, t.b, { type: 'fold' });
  act(t, t.b, { type: 'raise', amount: 20 });
  assert.equal(snap(t.E), s0, '结算期行动被拒');
});

test('聊天/道具/表情/语音：未入座丢弃，伪造 seat/name 被房主按连接重写', () => {
  const t = freshTable();
  const stranger = conn('peer-x');
  t.api.hostOnData(stranger, { t: t.MSG.CHAT, text: '你好' });
  t.api.hostOnData(stranger, { t: t.MSG.PROP, prop: 'egg', target: 0 });
  t.api.hostOnData(stranger, { t: t.MSG.EMOJI, emoji: '😀' });
  t.api.hostOnData(stranger, { t: t.MSG.VOICE, on: true });
  assert.equal(t.calls.chat.length + t.calls.prop.length + t.calls.relay.length, 0, '未入座连接全部丢弃');
  assert.deepEqual(t.Game.voicePeers, {});
  // 超长聊天 / 非法道具丢弃
  t.api.hostOnData(t.a, { t: t.MSG.CHAT, text: '字'.repeat(16) }); // v7.3.9 上限 15 字，16 字即丢弃
  t.api.hostOnData(t.a, { t: t.MSG.CHAT, text: 12345 });
  t.api.hostOnData(t.a, { t: t.MSG.PROP, prop: 'bomb', target: 0 });
  t.api.hostOnData(t.a, { t: t.MSG.PROP, prop: 'egg', target: 99 });
  t.api.hostOnData(t.a, { t: t.MSG.PROP, prop: 'egg', target: '0' });
  assert.equal(t.calls.chat.length + t.calls.prop.length, 0);
  // 合法聊天但伪造 seat/name：中转载荷用房主认定的座位与昵称
  t.api.hostOnData(t.a, { t: t.MSG.CHAT, text: '打得不错', seat: 0, name: '房主' });
  assert.equal(t.calls.chat.length, 1);
  assert.equal(t.calls.chat[0].seat, 1);
  assert.equal(t.calls.chat[0].name, '客人甲');
  const relayed = t.calls.relay.at(-1).payload;
  assert.equal(relayed.seat, 1); assert.equal(relayed.name, '客人甲');
  // 语音登记伪造 seat 同理；现形态须带合法 vid（缺失/与 peer 相同一律不登记）
  t.api.hostOnData(t.a, { t: t.MSG.VOICE, on: true, seat: 0 });
  t.api.hostOnData(t.a, { t: t.MSG.VOICE, on: true, seat: 0, vid: 'peer-a' });
  assert.equal(t.Game.voicePeers['peer-a'], undefined, '无合法 vid 不登记语音');
  t.api.hostOnData(t.a, { t: t.MSG.VOICE, on: true, seat: 0, vid: 'voice-a-123' });
  const vp = t.Game.voicePeers['peer-a'];
  assert.equal(vp.seat, 1, '语音座位以房主认定为准，伪造 seat 不生效');
  assert.equal(vp.vid, 'voice-a-123'); assert.equal(vp.spec, false);
  // v7.4.29 观战投掷房主权威丢弃：不本地飞、不中转（防底部起点署名误认房主）
  const spec = conn('peer-spec');
  t.Game.spectators['peer-spec'] = { conn: spec, name: '看客', color: null };
  const propBefore = t.calls.prop.length, relayBefore = t.calls.relay.length;
  t.api.hostOnData(spec, { t: t.MSG.PROP, prop: 'kiss', target: 0 });
  assert.equal(t.calls.prop.length, propBefore);
  assert.equal(t.calls.relay.length, relayBefore);
  // 已弃牌玩家仍可被投掷：在座发送者照常飞向弃牌座位并中转
  t.E.players[2].folded = true;
  t.api.hostOnData(t.a, { t: t.MSG.PROP, prop: 'kiss', target: 2 });
  assert.deepEqual(t.calls.prop.at(-1), { from: 1, target: 2, prop: 'kiss' });
  assert.equal(t.calls.relay.at(-1).payload.seat, 1);
  assert.equal(t.calls.relay.at(-1).payload.target, 2);
});

test('HELLO 滥用：超长昵称截到协议上限、非法头像回落、版本不对拒绝入座', () => {
  const t = freshTable();
  t.Game.E = null; t.Game.roster = [{ id: 'host', name: '房主' }];
  const c1 = conn('peer-new');
  t.api.hostOnData(c1, { t: t.MSG.HELLO, ver: t.api.PROTO_VERSION, name: '长'.repeat(100), avatar: 'red;evil' });
  assert.equal(t.Game.roster.length, 1, '入座需房主同意，未批准不入座');
  assert.ok(c1.sent.some(m => m.kind === 'join-pending'));
  t.api.decideJoinApproval(t.Game.joinQueue[0], true);
  assert.equal(t.Game.roster.length, 2);
  assert.equal(Array.from(t.Game.roster[1].name).length, 16, '昵称只留 16 字协议上限');
  assert.equal(t.Game.roster[1].color, '#b3372f', '非法头像色回落默认');
  const c2 = conn('peer-old');
  t.api.hostOnData(c2, { t: t.MSG.HELLO, ver: 'v0.0.1', name: '老版本' });
  assert.equal(t.Game.roster.length, 2, '版本不一致不入座');
  assert.ok(c2.sent.some(m => m.t === t.MSG.JOIN_DENIED));
});

test('观战注册后发游戏动作被拒，亮牌只有赢家本人可为', () => {
  const t = freshTable();
  const spec = conn('peer-spec');
  t.api.hostOnData(spec, { t: t.MSG.HELLO, ver: t.api.PROTO_VERSION, name: '看客', spectate: true });
  assert.ok(t.Game.spectators['peer-spec'], '观战登记成功');
  const s0 = snap(t.E);
  act(t, spec, { type: 'call' });
  t.api.hostOnData(spec, { t: t.MSG.SHOWHAND });
  assert.equal(snap(t.E), s0);
  assert.equal(t.E.winnerShown, false);
  // 非赢家亮牌被拒
  t.E.phase = 'ended'; t.E.winner = 2; t.E.wonByFolds = true;
  t.api.hostOnData(t.a, { t: t.MSG.SHOWHAND });
  assert.equal(t.E.winnerShown, false, '非赢家不能亮牌');
  t.api.hostOnData(t.b, { t: t.MSG.SHOWHAND });
  assert.equal(t.E.winnerShown, true, '赢家本人可亮');
});

test('补码/借筹码滥用：非回合、观战、超次数一律拒绝，记账以引擎为准', () => {
  const t = freshTable();
  const s0 = snap(t.E);
  act(t, t.b, { type: 'rebuy' });   // 非回合在局补码
  act(t, t.b, { type: 'borrow' });  // 补码未达上限就借
  t.Game.spectators['peer-spec'] = { conn: conn('peer-spec'), name: '观战', color: null };
  act(t, t.Game.spectators['peer-spec'].conn, { type: 'rebuy' });
  assert.equal(snap(t.E), s0);
  // 结算期反复补码：第 4 次被拒（上限 3 次），每次金额固定一份带入
  t.E.phase = 'ended'; t.E.turn = -1;
  const chips0 = t.E.players[1].chips;
  for (let i = 0; i < 3; i++) act(t, t.a, { type: 'rebuy', amount: 999999, units: 10 });
  assert.equal(t.E.players[1].chips, chips0 + 2000 * 3, '伪造 amount/units 不生效，每次一份带入');
  act(t, t.a, { type: 'rebuy' });
  assert.equal(t.E.players[1].chips, chips0 + 2000 * 3, '第 4 次补码被拒');
});

test('房主转让回复伪造：非目标连接/错 offerId/坏房号一律丢弃', () => {
  const t = freshTable();
  t.Game.transferPending = { offerId: 'offer-1', targetId: 'peer-a', targetName: '客人甲', timer: null, claim: 'x'.repeat(32) };
  t.api.hostOnData(t.b, { t: t.MSG.TRANSFER_REPLY, offerId: 'offer-1', accept: true, code: '9999' });
  assert.ok(t.Game.transferPending, '非目标客人不能替人接受转让');
  t.api.hostOnData(t.a, { t: t.MSG.TRANSFER_REPLY, offerId: 'wrong', accept: true, code: '9999' });
  assert.ok(t.Game.transferPending, 'offerId 不对齐丢弃');
  t.api.hostOnData(t.a, { t: t.MSG.TRANSFER_REPLY, offerId: 'offer-1', accept: true, code: 'abcd' });
  assert.ok(t.Game.transferPending, '房号格式非法不完成转让');
  t.api.hostOnData(t.a, { t: t.MSG.TRANSFER_REPLY, offerId: 'offer-1', accept: true, code: 9999 });
  assert.ok(t.Game.transferPending, '房号非字符串丢弃');
});

test('超大载荷与深层嵌套不崩溃、不改变状态', () => {
  const t = freshTable();
  const s0 = snap(t.E);
  t.api.hostOnData(t.a, { t: t.MSG.CHAT, text: 'x'.repeat(9000) });
  let deep = { t: t.MSG.ACTION, act: { type: 'call' } };
  let cur = deep;
  for (let i = 0; i < 500; i++) { cur.nest = {}; cur = cur.nest; }
  t.api.hostOnData(t.b, deep); // 非回合 + 深层嵌套：不得抛错、不得生效
  const circular = { t: t.MSG.ACTION, act: { type: 'call' } };
  circular.self = circular;
  t.api.hostOnData(t.b, circular);
  const proto = JSON.parse('{"t":"action","act":{"type":"call"},"__proto__":{"polluted":true}}');
  t.Game.actAt = {};
  t.api.hostOnData(t.b, proto); // B 非回合，顺带验原型污染
  assert.equal({}.polluted, undefined, '无原型污染');
  assert.equal(snap(t.E), s0, '畸形载荷不改变牌局');
});

test('入座审批与满员：房间密码已删，HELLO 刷屏不入座、审批队列有界、满员明确拒绝', () => {
  // 已删功能守现形态：无 roomPassword / pwdGuardFor，入座唯一通道是房主审批
  assert.doesNotMatch(html, /roomPassword|pwdGuardFor/);
  const t = freshTable();
  t.Game.E = null; t.Game.roster = [{ id: 'host', name: '房主' }];
  for (let i = 0; i < 8; i++) {
    const c = conn('peer-brute-' + i);
    t.api.hostOnData(c, { t: t.MSG.HELLO, ver: t.api.PROTO_VERSION, name: '刷屏', pwd: '0000' });
    assert.ok(c.sent.some(m => m.kind === 'join-pending'), '只进审批队列，不直接入座');
  }
  assert.equal(t.Game.roster.length, 1, 'HELLO 刷屏（含伪造 pwd 字段）不入座');
  assert.equal(t.Game.joinQueue.length, 8);
  const cOver = conn('peer-brute-8');
  t.api.hostOnData(cOver, { t: t.MSG.HELLO, ver: t.api.PROTO_VERSION, name: '第九个' });
  assert.ok(cOver.sent.some(m => m.t === t.MSG.JOIN_DENIED), '审批队列满 8 明确拒绝');
  assert.equal(t.Game.joinQueue.length, 8, '队列有界不无限堆积');
  // 只有房主批准的那一个入座
  t.api.decideJoinApproval(t.Game.joinQueue[0], true);
  assert.equal(t.Game.roster.length, 2, '批准后才入座');
  // 满员（8 人）新客人明确 ROOMFULL，不占座
  const t2 = freshTable();
  t2.Game.E = null;
  t2.Game.roster = Array.from({ length: 8 }, (_, i) => ({ id: 'p' + i, name: '玩家' + i }));
  const cFull = conn('peer-full');
  t2.api.hostOnData(cFull, { t: t2.MSG.HELLO, ver: t2.api.PROTO_VERSION, name: '第九人' });
  assert.equal(t2.Game.roster.length, 8);
  assert.ok(cFull.sent.some(m => m.t === t2.MSG.ROOMFULL));
});

test('转让拒绝伪造与聊天洪泛：非目标不能取消转让，聊天限流丢弃超限', () => {
  const t = freshTable();
  t.Game.transferPending = { offerId: 'offer-1', targetId: 'peer-a', targetName: '客人甲', timer: null, claim: 'x'.repeat(32) };
  t.api.hostOnData(t.b, { t: t.MSG.TRANSFER_REPLY, offerId: 'offer-1', accept: false });
  assert.ok(t.Game.transferPending, '非目标客人的拒绝不取消转让');
  for (let i = 0; i < 5; i++) t.api.hostOnData(t.a, { t: t.MSG.CHAT, text: '刷屏' + i });
  assert.equal(t.calls.chat.length, 1, '2 秒内只收一条聊天');
});
