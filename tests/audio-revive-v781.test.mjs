// v7.8.1 移动端来电 / 切后台后音频复活：
//   1) AudioFX._resumePending 挂起超时（1500ms）后解锁，不再永久卡死恢复
//   2) 卡在 interrupted / suspended 的僵尸 AudioContext：手势 800ms 后重建新 ctx，保留 enabled / vol / ambienceOn
//   3) 假 running 但 currentTime 冻结：看门狗 500ms 采样，冻结则重建一次；冷却期内不连环重建
//   4) 旧 ctx 的 statechange 被忽略，新 ctx 的事件仍生效
//   5) Voice.revive() 仅在 Voice.on 时恢复 actx 并重播暂停的远端 <audio>，失败静默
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

/* ---------- AudioFX 沙盒（可控时钟 + 假计时器 + 假 Web Audio） ---------- */

function makeAudioFX(opt = {}) {
  const clock = { now: opt.now || 10_000_000 };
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
  const node = (owner, extra = {}) => ({
    owner, connect() { return this; }, disconnect() { this.disconnected = true; },
    start() { this.started = true; }, stop() { this.stopped = true; },
    gain: { value: 0 }, frequency: { value: 0 }, delayTime: { value: 0 }, pan: { value: 0 }, Q: { value: 0 },
    type: '', buffer: null, ...extra
  });
  class FakeAudioContext {
    constructor() {
      this._idx = contexts.length;
      contexts.push(this);
      const cfg = opt.makeCtx ? opt.makeCtx(this._idx) : {};
      this.state = cfg.state || opt.initialState || 'suspended';
      this.currentTime = cfg.currentTime != null ? cfg.currentTime : 0;
      this.sampleRate = 8000;
      this.destination = { name: 'destination' };
      this._listeners = {};
      this.resumeCalls = 0;
      this.closeCalls = 0;
      this._resumeImpl = cfg.resumeImpl || opt.resumeImpl;
    }
    addEventListener(ev, fn) { (this._listeners[ev] = this._listeners[ev] || []).push(fn); }
    emit(ev) { (this._listeners[ev] || []).slice().forEach((fn) => fn()); }
    createGain() { return node(this); }
    createDynamicsCompressor() { return node(this, { threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 0 }, attack: { value: 0 }, release: { value: 0 } }); }
    createDelay() { return node(this); }
    createBiquadFilter() { return node(this); }
    createBuffer(ch, len) { return { length: len, getChannelData: () => new Float32Array(len) }; }
    createBufferSource() { return node(this); }
    createOscillator() { return node(this); }
    createStereoPanner() { return node(this); }
    resume() {
      this.resumeCalls++;
      if (this._resumeImpl) return this._resumeImpl(this);
      if (this.state !== 'running') this.state = 'running';
      return Promise.resolve();
    }
    close() {
      this.closeCalls++;
      this.state = 'closed';
      return Promise.resolve();
    }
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

/* ---------- 1) _resumePending 挂起超时 ---------- */

test('AudioFX _resumePending 挂起超时：1500ms 内挡住重复 resume，超时后自动解锁可再次恢复', () => {
  const env = makeAudioFX({ initialState: 'suspended', resumeImpl: () => new Promise(() => {}) });
  const { FX, contexts, advance } = env;
  FX.ensure();
  assert.equal(contexts.length, 1);
  const ctx = contexts[0];
  assert.equal(ctx.resumeCalls, 1, '首次 ensure 会 resume 一次');
  assert.equal(FX._resumePending, true, '挂起的 resume 被记为 pending');

  FX._tryResume(false);
  assert.equal(ctx.resumeCalls, 1, '挂起期间非手势重试被挡住');
  advance(1000);
  FX._tryResume(false);
  assert.equal(ctx.resumeCalls, 1, '未到 1500ms 仍受保护');

  advance(600); // 挂起已满 1600ms，1500ms 超时计时器已触发
  assert.equal(FX._resumePending, false, '超时计时器清掉挂起标记，不再永久卡死');
  FX._tryResume(false);
  assert.equal(ctx.resumeCalls, 2, '超时后允许再次 resume');
  assert.equal(FX._resumePending, true, '新的 resume 重新进入 pending');
});

test('AudioFX _resumePending 跨新 ctx 的旧 promise 回调不会清掉新 ctx 的 pending 状态', async () => {
  const resolvers = [];
  const env = makeAudioFX({
    makeCtx: () => ({ state: 'suspended', resumeImpl: () => new Promise((resolve) => { resolvers.push(resolve); }) }),
  });
  const { FX, contexts, advance } = env;
  FX.ensure();
  assert.equal(contexts.length, 1);
  const ctx1 = contexts[0];
  FX._rebuild(false, true);
  assert.equal(contexts.length, 2);
  const ctx2 = contexts[1];
  await Promise.resolve();
  // 新 ctx 的 resume 也挂起，此时把旧 ctx 的 promise 兑现：必须被忽略
  resolvers[0]();
  await Promise.resolve(); await Promise.resolve();
  assert.equal(FX.ctx, ctx2);
  FX._tryResume(false);
  assert.equal(ctx1.resumeCalls, 1);
  assert.equal(ctx2.resumeCalls, 1, '旧 ctx 的回调没有错误地写新 ctx 的状态');
});

/* ---------- 2) 僵尸 interrupted / suspended 重建 ---------- */

test('AudioFX 卡在 interrupted：手势 800ms 后重建新 ctx，保留 enabled / vol / ambienceOn 且音景不重复启动', () => {
  const env = makeAudioFX({
    makeCtx: (i) => i === 0
      ? { state: 'interrupted', resumeImpl: (c) => { c.state = 'interrupted'; return Promise.resolve(); } }
      : { state: 'suspended', resumeImpl: (c) => { c.state = 'running'; return Promise.resolve(); } },
  });
  const { FX, contexts, advance } = env;
  FX.setVolume(0.55);
  FX.ensure();
  const ctx1 = contexts[0];
  assert.equal(ctx1.state, 'interrupted');

  FX.ambienceOn = true;
  FX.setAmbience(true);
  const amb1 = FX._ambNodes;
  assert.ok(amb1 && amb1.g.owner === ctx1, '音景先建在旧 ctx 上');

  FX.revive(true);
  advance(799);
  assert.equal(contexts.length, 1, '800ms 内不急着重建');
  advance(1);
  assert.equal(contexts.length, 2, '手势后状态仍未恢复 → 重建一次');
  const ctx2 = contexts[1];
  assert.equal(FX.ctx, ctx2, 'AudioFX 已切到新 ctx');
  assert.equal(ctx1.closeCalls, 1, '旧 ctx 被 close');
  assert.equal(ctx1.state, 'closed');
  assert.equal(FX.enabled, true, 'enabled 保留');
  assert.equal(FX.vol, 0.55, 'vol 保留');
  assert.equal(FX.master.gain.value, 0.55, '新 master 使用保留的音量');
  assert.equal(FX.ambienceOn, true, 'ambienceOn 保留');
  assert.ok(FX._ambNodes && FX._ambNodes !== amb1, '音景在新 ctx 上重建（不沿用旧节点）');
  assert.equal(FX._ambNodes.g.owner, ctx2, '新音景节点属于新 ctx');
  assert.equal(amb1.src.stopped, true, '旧音景已停止，不泄漏');
  assert.equal(ctx2.state, 'running', '手势重建后 resume 成功');
  assert.deepEqual(Object.keys(FX.buses).sort(), ['alert', 'card', 'ceremony', 'chip', 'result', 'ui']);
});

test('AudioFX 重建冷却：连续卡住时 2.5s 内最多重建一次，不会连环重建', () => {
  const env = makeAudioFX({
    makeCtx: (i) => i === 0
      ? { state: 'suspended', resumeImpl: (c) => { c.state = 'suspended'; return Promise.resolve(); } }
      : { state: 'suspended', resumeImpl: (c) => { c.state = 'suspended'; return Promise.resolve(); } },
  });
  const { FX, contexts, advance } = env;
  FX.ensure();
  FX.revive(true);
  advance(800);
  assert.equal(contexts.length, 2, '第一次卡住 → 重建一次');
  FX.revive(true);
  advance(800);
  assert.equal(contexts.length, 2, '冷却期内不再次重建');
  advance(2000);
  FX.revive(true);
  advance(800);
  assert.equal(contexts.length, 3, '冷却期过后才允许再重建');
});

/* ---------- 3) 假 running 但时钟冻结 ---------- */

test('AudioFX 假 running 冻结时钟：看门狗 500ms 采样重建一次；冷却期内不连环重建；时钟正常不动手', () => {
  const env = makeAudioFX({ makeCtx: () => ({ state: 'running', currentTime: 0 }) });
  const { FX, contexts, advance } = env;
  FX.ensure();
  const ctx1 = contexts[0];
  assert.equal(FX.ctx, ctx1);

  FX.revive(true);
  advance(499);
  assert.equal(contexts.length, 1, '500ms 采样窗口内不动作');
  advance(1);
  assert.equal(contexts.length, 2, 'currentTime 一点没前进 → 重建一次');
  const ctx2 = contexts[1];
  assert.equal(FX.ctx, ctx2);
  assert.equal(ctx1.closeCalls, 1, '僵尸 ctx 已关闭');

  FX.revive(true);
  advance(500);
  assert.equal(contexts.length, 2, '冷却期内不连环重建');
  assert.equal(ctx2.closeCalls, 0, '新 ctx 仍保留');

  advance(3000);
  FX.revive(true);
  advance(500);
  assert.equal(contexts.length, 3, '冷却结束后才允许再次重建');

  const healthy = makeAudioFX({ initialState: 'running' });
  healthy.FX.ensure();
  const hc = healthy.contexts[0];
  healthy.FX.revive(true);
  hc.currentTime += 0.25;
  healthy.advance(500);
  assert.equal(healthy.contexts.length, 1, '时钟正常前进不重建');
  assert.equal(hc.closeCalls, 0);
});

/* ---------- 4) 旧 ctx 的 statechange 失效 ---------- */

test('AudioFX 旧 ctx 的 statechange 被忽略，新 ctx 的 statechange 仍能触发恢复', async () => {
  const env = makeAudioFX({
    makeCtx: (i) => i === 0
      ? { state: 'running' }
      : { state: 'interrupted', resumeImpl: (c) => { c.state = 'interrupted'; return Promise.resolve(); } },
  });
  const { FX, contexts } = env;
  FX.ensure();
  const ctx1 = contexts[0];
  assert.ok(FX._rebuild(false, true));
  const ctx2 = contexts[1];
  assert.equal(FX.ctx, ctx2);
  await Promise.resolve(); await Promise.resolve();
  ctx2.resumeCalls = 0;
  FX._resumePending = false;

  ctx1.state = 'closed';
  ctx1.emit('statechange');
  assert.equal(ctx2.resumeCalls, 0, '已替换旧 ctx 的事件不影响新 ctx');

  ctx2.emit('statechange');
  assert.equal(ctx2.resumeCalls, 1, '新 ctx 的事件正常触发恢复');
});

/* ---------- 5) Voice.revive ---------- */

function loadVoice(opt = {}) {
  const start = html.indexOf('const Voice = {');
  assert.notEqual(start, -1, '源码缺少 const Voice = {');
  const end = html.indexOf('\n    };', start);
  assert.ok(end > start, 'Voice 声明未闭合');
  const ctx = vm.createContext({
    window: opt.window || {},
    document: {},
    navigator: {},
    console,
  });
  vm.runInContext(html.slice(start, end + '\n    };'.length) + '\nglobalThis.Voice = Voice;', ctx);
  return ctx.Voice;
}

test('Voice.revive：只在 Voice.on 时恢复 Voice.actx 并重播暂停的远端音频，未暂停的不碰、失败静默', async () => {
  const resumed = [];
  const plays = [];
  const actx = { state: 'suspended', resume() { resumed.push(1); return Promise.resolve(); } };
  const V = loadVoice();
  V.actx = actx;
  V.on = false; V.muted = false;
  V.audios = {
    a: { paused: true, muted: false, play() { plays.push('a'); return Promise.reject(new Error('ios blocked')); } },
    b: { paused: false, muted: false, play() { plays.push('b'); return Promise.resolve(); } },
  };

  V.revive();
  assert.equal(resumed.length, 0, '语音关闭时不碰 actx');
  assert.deepEqual(plays, [], '语音关闭时不重播');

  V.on = true; V.muted = true;
  V.revive();
  assert.equal(resumed.length, 1, '语音开启时恢复 actx');
  assert.deepEqual(plays, ['a'], '只重播被系统暂停的远端音频');
  assert.equal(V.audios.a.muted, true, '重播时同步静音状态');
  await Promise.resolve(); await Promise.resolve();
});

test('Voice.revive：actx 尚未创建时安全跳过，不无端新建 AudioContext', () => {
  let created = 0;
  class FakeCtx {
    constructor() { created++; this.state = 'suspended'; }
    resume() { return Promise.resolve(); }
  }
  const V = loadVoice({ window: { AudioContext: FakeCtx } });
  V.on = true; V.audios = {}; V.actx = null;
  V.revive();
  assert.equal(created, 0, '没有远端流（actx 未创建）时不新建 AudioContext');
  assert.equal(V.actx, null);
});

test('v7.8.1 接线：手势 / pageshow / focus / visibilitychange 恢复 AudioFX，且只在 Voice.on 时调用 Voice.revive', () => {
  assert.match(html, /document\.addEventListener\('pointerdown', \(\)=>\{ AudioFX\.revive\(true\); if\(Voice\.on\) Voice\.revive\(\); \}\);/);
  assert.match(html, /document\.addEventListener\('touchend', \(\)=>\{ AudioFX\.revive\(true\); if\(Voice\.on\) Voice\.revive\(\); \}, \{passive:true\}\);/);
  assert.match(html, /document\.addEventListener\('keydown', \(\)=>\{ AudioFX\.revive\(true\); if\(Voice\.on\) Voice\.revive\(\); \}\);/);
  assert.match(html, /window\.addEventListener\('pageshow', \(\)=>\{ if\(!document\.hidden\)\{ AudioFX\.revive\(false\); if\(Voice\.on\) Voice\.revive\(\); \} \}\);/);
  assert.match(html, /window\.addEventListener\('focus', \(\)=>\{ if\(!document\.hidden\)\{ AudioFX\.revive\(false\); if\(Voice\.on\) Voice\.revive\(\); \} \}\);/);
  const vis = html.slice(html.indexOf("document.addEventListener('visibilitychange'"), html.indexOf("document.addEventListener('visibilitychange'") + 500);
  assert.match(vis, /if\(document\.hidden\) return;\s*AudioFX\.revive\(false\);\s*if\(Voice\.on\) Voice\.revive\(\);/);
  assert.equal((html.match(/if\(Voice\.on\) Voice\.revive\(\);/g) || []).length, 6, '6 个入口都只在 Voice.on 时调用');
  assert.match(html, /_rebuild\(fromGesture, force\)\{/);
  assert.match(html, /_watchClock\(\)\{/);
  assert.match(html, /RESUME_TIMEOUT:1500, REBUILD_COOLDOWN:2500, STUCK_MS:800, WATCH_MS:500/);
});
