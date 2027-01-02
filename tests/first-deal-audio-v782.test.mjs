// v7.8.10 第一局发牌没声音（iOS Safari 首次 AudioContext.resume() 异步）：
//   1) 挂起期间 tone()/noise() 不再直接丢弃：进入有界待播队列 _pending（满 48 丢最旧）
//   2) ctx 变 running（statechange / resume().then / 安全 180ms 检查）后按剩余延迟补播：
//      6 次洗牌 + 18 次发牌 + click 在 ~40ms 异步 resume 后全部补播，错峰 t0 保留、不堆在 0
//   3) 超过 1.5s TTL 的旧音效丢弃；t0 已过去超过 0.25s 的旧排程也丢弃（只补还来得及的）
//   4) setEnabled(false)（静音）清空待播队列；document.hidden 时不入队
//   5) #btn-start 点击先 AudioFX.revive(true) 再 AudioFX.click(); startSingle()；
//      旧单槽 350ms 重试（_toneRetryAt / _noiseRetryAt）已移除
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

/* ---------- AudioFX 沙盒（假时钟 + 假计时器 + 异步 resume 的假 Web Audio） ---------- */

function makeAudioFX(opt = {}) {
  const clock = { now: opt.now || 20_000_000 };
  const timers = new Map();
  let seq = 0;
  const setTimeoutFake = (fn, ms) => { const id = ++seq; timers.set(id, { fn, at: clock.now + (ms || 0) }); return id; };
  const clearTimeoutFake = (id) => { timers.delete(id); };
  const runDue = () => {
    for (;;) {
      const due = [...timers.entries()].filter(([, t]) => t.at <= clock.now).sort((a, b) => a[1].at - b[1].at);
      if (!due.length) break;
      const [id, t] = due[0];
      timers.delete(id);
      t.fn();
    }
  };
  const advance = (ms) => { clock.now += ms; runDue(); };

  const contexts = [];
  const audioParam = (init = 0) => ({ value: init, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const baseNode = (owner) => ({
    owner, connect() { return this; }, disconnect() { this.disconnected = true; },
    gain: audioParam(0), frequency: audioParam(0), delayTime: audioParam(0), pan: audioParam(0), Q: audioParam(0),
    type: '', buffer: null,
    start() {}, stop() {},
  });

  class FakeAudioContext {
    constructor() {
      this._idx = contexts.length;
      contexts.push(this);
      this.state = opt.initialState || 'suspended';
      this.currentTime = 0;
      this.sampleRate = 8000;
      this.destination = { name: 'destination' };
      this._listeners = {};
      this.resumeCalls = 0;
      this.closeCalls = 0;
      this.bufferStarts = [];
      this.oscStarts = [];
      this._resolveResume = null;
    }
    addEventListener(ev, fn) { (this._listeners[ev] = this._listeners[ev] || []).push(fn); }
    emit(ev) { (this._listeners[ev] || []).slice().forEach((fn) => fn()); }
    createGain() { return baseNode(this); }
    createDynamicsCompressor() {
      return Object.assign(baseNode(this), { threshold: audioParam(0), knee: audioParam(0), ratio: audioParam(0), attack: audioParam(0), release: audioParam(0) });
    }
    createDelay() { return baseNode(this); }
    createBiquadFilter() { return baseNode(this); }
    createBuffer(ch, len) { return { length: len, getChannelData: () => new Float32Array(len) }; }
    createBufferSource() {
      const n = baseNode(this);
      n.start = (t) => { n.startedAt = t; this.bufferStarts.push({ t, buffer: n.buffer }); };
      n.stop = () => { n.stopped = true; };
      return n;
    }
    createOscillator() {
      const n = baseNode(this);
      n.start = (t) => { n.startedAt = t; this.oscStarts.push({ t, freq: n.frequency.value }); };
      n.stop = () => { n.stopped = true; };
      return n;
    }
    createStereoPanner() { return baseNode(this); }
    /* 模拟 iOS Safari：resume() 返回的 promise 异步兑现（由测试调用 finishResume()） */
    resume() {
      this.resumeCalls++;
      return new Promise((resolve) => {
        this._resolveResume = () => {
          this.state = 'running';
          this.emit('statechange');
          resolve();
        };
      });
    }
    finishResume() {
      if (this._resolveResume) { const r = this._resolveResume; this._resolveResume = null; r(); }
    }
    close() { this.closeCalls++; this.state = 'closed'; return Promise.resolve(); }
  }

  const documentStub = { hidden: !!opt.hidden };
  const sandbox = {
    window: { AudioContext: FakeAudioContext },
    document: documentStub,
    Date: { now: () => clock.now },
    setTimeout: setTimeoutFake,
    clearTimeout: clearTimeoutFake,
    console,
  };
  const ctx = vm.createContext(sandbox);
  vm.runInContext(declaration(html, 'const AudioFX = {') + '\nglobalThis.AudioFX = AudioFX;', ctx);
  return { FX: ctx.AudioFX, contexts, clock, timers, advance, documentStub };
}

const tick = async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); };
const noisesOf = (ctx) => ctx.bufferStarts.filter((b) => b.buffer && b.buffer.length > 1);

/* ---------- 1) 第一局发牌：异步 resume 后整串补播，错峰延迟保留 ---------- */

test('v7.8.10 第一局发牌：异步 resume ~40ms 期间 0 个噪声源启动，恢复后 shuffle + 18 次 deal 全部补播且错峰延迟保留', async () => {
  const env = makeAudioFX();
  const { FX, contexts, advance } = env;
  FX.revive(true); // #btn-start 手势：确保/恢复 ctx（resume 异步）
  const ctx = contexts[0];
  assert.equal(ctx.state, 'suspended');
  assert.ok(ctx.resumeCalls >= 1, '手势内已请求 resume（异步兑现）');

  // 点击瞬间（仍在 suspended）：click → shuffle → 6 家 × 3 张 deal
  FX.click();
  FX.shuffle();
  for (let s = 0; s < 6; s++) for (let k = 0; k < 3; k++) FX.deal((k * 6 + s) * 0.08, 0);
  assert.equal(noisesOf(ctx).length, 0, '挂起期间不启动任何噪声源（旧版全部丢弃）');
  assert.equal(ctx.oscStarts.length, 0, '挂起期间不启动任何振荡器');
  assert.equal(FX._pending.length, 1 + 6 + 18, '1 个 click + 6 次洗牌 + 18 次发牌都在待播队列里');

  advance(40);
  ctx.finishResume();
  await tick();

  assert.equal(ctx.state, 'running');
  assert.equal(FX._pending.length, 0, '恢复后待播队列已清空');
  const noises = noisesOf(ctx);
  assert.equal(noises.length, 24, '6 次洗牌 + 18 次发牌全部补播');
  assert.equal(ctx.oscStarts.length, 1, 'click 音也补播');
  assert.ok(noises.every((b) => b.t >= 0), '补播时间全部 >= 0');
  // 原定 t0 最大 17*0.08=1.36s，已过 0.04s → 1.32s（错峰不堆在 0）
  const maxT = Math.max(...noises.map((b) => b.t));
  assert.ok(Math.abs(maxT - 1.32) < 1e-9, `发牌最后一次应补在 1.32s（实际 ${maxT}）`);
  assert.ok(noises.filter((b) => b.t > 0.05).length >= 20, '非零错峰延迟被保留，不是全部挤到 t0=0');
  // 第一次完整起手实际有两次 shuffle（startSingle + 首局渲染），共 31 声，仍在 48 上限内
  assert.ok(1 + 12 + 18 <= FX.PENDING_MAX, '完整第一局起手（click + 2×shuffle + 18 deal = 31）不超过队列上限 48');
});

/* ---------- 2) 有界队列 ---------- */

test('v7.8.10 悬挂待播队列有界：最多 48 条，超出丢最旧', async () => {
  const env = makeAudioFX();
  const { FX, contexts, advance } = env;
  FX.ensure();
  const ctx = contexts[0];
  for (let i = 0; i < 60; i++) FX.tone(440, i * 0.01, 0.05, 'sine', 0.1, null, 'ui');
  assert.equal(FX._pending.length, 48, '队列上限 48');
  assert.ok(Math.abs(FX._pending[0].t0 - 12 * 0.01) < 1e-9, '丢的是最旧的 12 条');
  advance(10);
  ctx.finishResume();
  await tick();
  assert.equal(FX._pending.length, 0);
  assert.equal(ctx.oscStarts.length, 48, '只补播保留的 48 条');
});

/* ---------- 3) TTL 与过期排程 ---------- */

test('v7.8.10 超过 1.5s TTL 的待播音效全部丢弃，恢复后不补播', async () => {
  const env = makeAudioFX();
  const { FX, contexts, advance } = env;
  FX.ensure();
  const ctx = contexts[0];
  FX.shuffle();
  FX.click();
  assert.equal(FX._pending.length, 7);
  advance(1600);
  ctx.finishResume();
  await tick();
  assert.equal(ctx.state, 'running');
  assert.equal(noisesOf(ctx).length, 0, '过期噪声不补播');
  assert.equal(ctx.oscStarts.length, 0, '过期音调不补播');
  assert.equal(FX._pending.length, 0, '过期队列已清空');
});

test('v7.8.10 过期阈值：elapsed 0.4s 时 t0=0 的旧排程丢弃，t0=1.0 的仍在 0.6s 补播', async () => {
  const env = makeAudioFX();
  const { FX, contexts, advance } = env;
  FX.ensure();
  const ctx = contexts[0];
  FX.deal(0, 0);
  FX.deal(1.0, 0);
  assert.equal(FX._pending.length, 2);
  advance(400);
  ctx.finishResume();
  await tick();
  const noises = noisesOf(ctx);
  assert.equal(noises.length, 1, '只补还来得及的那一声');
  assert.ok(Math.abs(noises[0].t - 0.6) < 1e-9, `1.0 - 0.4 = 0.6（实际 ${noises[0].t}）`);
});

/* ---------- 4) 安全 180ms 检查与静音/隐藏 ---------- */

test('v7.8.10 安全补播检查：ctx 已 running 但没触发 statechange 时 180ms 后仍会补播', async () => {
  const env = makeAudioFX();
  const { FX, contexts, advance } = env;
  FX.ensure();
  const ctx = contexts[0];
  FX.shuffle();
  assert.equal(FX._pending.length, 6);
  ctx.state = 'running'; // 只变状态，不发事件、不兑现 promise
  advance(179);
  assert.equal(noisesOf(ctx).length, 0, '180ms 检查前不抢跑');
  advance(1);
  await tick();
  assert.equal(noisesOf(ctx).length, 6, '180ms 安全检查补播 6 次洗牌');
  assert.equal(FX._pending.length, 0);
});

test('v7.8.10 静音清空待播队列：setEnabled(false) 立即清空并阻止入队，恢复后不爆音', async () => {
  const env = makeAudioFX();
  const { FX, contexts, advance } = env;
  FX.ensure();
  const ctx = contexts[0];
  FX.shuffle();
  assert.equal(FX._pending.length, 6);
  FX.setEnabled(false);
  assert.equal(FX.enabled, false);
  assert.equal(FX._pending.length, 0, '静音立即清空待播队列');
  FX.shuffle();
  assert.equal(FX._pending.length, 0, '静音期间不再入队');
  advance(40);
  ctx.finishResume();
  await tick();
  assert.equal(noisesOf(ctx).length, 0, '静音期间恢复不会补播旧音效');
  FX.setEnabled(true);
  assert.equal(FX.enabled, true);
});

test('v7.8.10 document.hidden 时不入队', async () => {
  const env = makeAudioFX();
  const { FX, contexts, documentStub } = env;
  FX.ensure();
  documentStub.hidden = true;
  FX.shuffle();
  assert.equal(FX._pending.length, 0);
});

/* ---------- 5) 接线与旧重试移除 ---------- */

test('v7.8.10 接线：#btn-start 先 AudioFX.revive(true) 再 AudioFX.click(); startSingle()；旧单槽重试已移除', () => {
  const start = html.indexOf("$('#btn-start').addEventListener('click'");
  assert.notEqual(start, -1, '缺少 #btn-start 监听');
  const handler = html.slice(start, start + 260);
  const iRevive = handler.indexOf('AudioFX.revive(true)');
  const iClick = handler.indexOf('AudioFX.click(); startSingle();');
  assert.ok(iRevive !== -1, '#btn-start 点击须先 AudioFX.revive(true)');
  assert.ok(iClick !== -1, '#btn-start 仍保留 AudioFX.click(); startSingle();');
  assert.ok(iRevive < iClick, 'revive(true) 必须在 click 之前');

  assert.match(html, /_pending:\[\], _flushTimer:0, _flushing:false/);
  assert.match(html, /PENDING_MAX:48, PENDING_TTL:1500, PENDING_STALE:0\.25, FLUSH_CHECK_MS:180/);
  assert.match(html, /_queueSound\(kind, args, t0\)\{/);
  assert.match(html, /_flushPending\(\)\{/);
  assert.match(html, /setEnabled\(on\)\{/);
  assert.match(html, /if\(AudioFX\.setEnabled\) AudioFX\.setEnabled\(on\); else AudioFX\.enabled = on;/);
  assert.doesNotMatch(html, /_toneRetryAt/, '旧单槽 tone 重试已移除');
  assert.doesNotMatch(html, /_noiseRetryAt/, '旧单槽 noise 重试已移除');

  // 首局渲染确实会排发牌声，seatPan 无 Game 时安全返回 0 不抛错
  assert.match(html, /AudioFX\.shuffle\(\);\s*\n\s*for\(let s=0;s<seatCount;s\+\+\)\{ const pan=AudioFX\.seatPan\(parseInt\(dealSeats\[s\]\.dataset\.seat,10\)\);/);
  const env = makeAudioFX();
  assert.equal(env.FX.seatPan(0), 0, '无 Game 视图时 seatPan 安全返回 0');
  assert.equal(env.FX.seatPan(null), 0);
});

test('v7.8.10 邀请按钮改名：主按钮「复制邀请链接」、toast「邀请链接已复制」，▾ 选文案弹层文案保持不动', () => {
  assert.match(html, /<span id="copy-invite-label">复制邀请链接<\/span>/);
  assert.match(html, /lab\.textContent = restore \|\| '复制邀请链接';/);
  assert.equal((html.match(/toast\('邀请链接已复制'\)/g) || []).length, 2, '主按钮与选文案弹层两条复制路径都改 toast');
  assert.ok(!html.includes('复制邀请文案'), '旧主按钮文案不再出现');
  assert.ok(!html.includes('邀请文案已复制'), '旧 toast 文案不再出现');
  assert.match(html, /id="btn-invite-lines" type="button" aria-label="选择邀请文案" aria-haspopup="dialog" aria-expanded="false" title="选择邀请文案"/);
  assert.match(html, /<h2>选择邀请文案<\/h2>/);
});
