// v7.8.11 四项打磨（用户「全做」）：
//   ① 打字气泡换行改 word-break:normal + overflow-wrap:anywhere；.spec-bubble 窄屏居中换行不截断
//   ② 散落的 .seat .bubble 覆盖合并去重（唯一基础规则承载结构/主题/内边距/基宽，级联零漂移）
//   ③ Voice.attachStream 复用 AudioFX.ensure() 的 AudioContext，清理不 close 共享 ctx
//   ④ 宽短横屏 fine-pointer（844×390）首页与结算条不裁底，不碰 coarse .rotate-lock 与竖屏
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const styles = readFileSync(new URL('../src/02-styles.html', import.meta.url), 'utf8');
const css = styles.slice(styles.indexOf('>', styles.indexOf('<style')) + 1, styles.lastIndexOf('</style>'));

/* ---------------- 最小级联求值器（只用于断言 .seat .bubble 变体） ---------------- */
const findClose = (s, open) => { let d = 0; for (let i = open; i < s.length; i++) { if (s[i] === '{') d++; else if (s[i] === '}' && --d === 0) return i; } return -1; };
function parseRules() {
  const rules = [];
  (function walk(a, b, cond) {
    let k = a;
    while (k < b) {
      while (k < b && /\s/.test(css[k])) k++;
      if (k >= b) break;
      if (css.startsWith('/*', k)) { k = css.indexOf('*/', k + 2) + 2; continue; }
      let p = k;
      while (p < b && css[p] !== '{') p++;
      if (p >= b) break;
      const pre = css.slice(k, p).trim();
      const c = findClose(css, p);
      if (pre.startsWith('@')) {
        if (/^@(media|supports)\b/.test(pre)) walk(p + 1, c, cond ? cond + ' && ' + pre : pre);
      } else if (!pre.includes('::') && !pre.includes(':') && /\.bubble\b/.test(pre)) {
        rules.push({ cond, sel: pre.replace(/\s+/g, ' ').trim(), body: css.slice(p + 1, c), order: rules.length });
      }
      k = c + 1;
    }
  })(0, css.length, '');
  return rules;
}
function mediaMatch(cond, vp) {
  if (!cond) return true;
  if (cond.includes('prefers-reduced-motion')) return !!vp.reduced;
  const parts = cond.split('&&').map(s => s.trim());
  for (const p of parts) {
    if (!p.startsWith('@media')) return false;
    const q = p.slice(6);
    const re = /\((min|max)-(width|height):\s*([\d.]+)px\)|\(orientation:\s*(landscape|portrait)\)|\(pointer:\s*(fine|coarse)\)/g;
    let m, seen = 0;
    while ((m = re.exec(q))) {
      seen++;
      if (m[1]) {
        const v = vp[m[2]];
        if (m[1] === 'min' && !(v >= +m[3])) return false;
        if (m[1] === 'max' && !(v <= +m[3])) return false;
      } else if (m[4]) {
        const want = vp.height >= vp.width ? 'portrait' : 'landscape';
        if (m[4] !== want) return false;
      } else if (m[5]) {
        if (m[5] !== (vp.pointer || 'fine')) return false;
      }
    }
    if (!seen) return false;
  }
  return true;
}
const compoundMatch = (token, classes) => {
  const cls = [...token.matchAll(/\.([\w-]+)/g)].map(m => m[1]);
  return cls.length > 0 && cls.every(c => classes.includes(c));
};
function selectorMatch(sel, elClasses) {
  return sel.split(',').some(one => {
    const parts = one.trim().split(/\s+/);
    if (parts.length === 1) return compoundMatch(parts[0], elClasses);
    if (parts.length === 2) return compoundMatch(parts[0], ['seat']) && compoundMatch(parts[1], elClasses);
    return false;
  });
}
function specificity(sel) {
  // 取命中的单条复合选择器：id*100 + class*10 + element
  return Math.max(...sel.split(',').map(one => {
    let s = 0;
    for (const part of one.trim().split(/\s+/)) {
      s += [...part.matchAll(/\.([\w-]+)/g)].length * 10;
      if (/^[a-z]/i.test(part)) s += 1;
    }
    return s;
  }));
}
function computed(elClasses, vp) {
  const rules = parseRules().filter(r => mediaMatch(r.cond, vp) && selectorMatch(r.sel, elClasses));
  rules.sort((a, b) => specificity(a.sel) - specificity(b.sel) || a.order - b.order);
  const out = {};
  for (const r of rules) {
    for (const decl of r.body.split(';')) {
      const i = decl.indexOf(':');
      if (i < 0) continue;
      const prop = decl.slice(0, i).trim().toLowerCase();
      let val = decl.slice(i + 1).trim();
      if (!prop || !val) continue;
      if (val.endsWith('!important')) val = val.replace(/\s*!important$/, '');
      out[prop] = val;
    }
  }
  return out;
}

test('v7.8.11 ① 打字气泡换行：word-break:normal + overflow-wrap:anywhere，数字/英文不再被拆断', () => {
  const confer = computed(['bubble', 'chat'], { width: 375, height: 667 });
  assert.equal(confer['word-break'], 'normal');
  assert.equal(confer['overflow-wrap'], 'anywhere');
  assert.equal(confer['text-align'], 'center');
  assert.equal(confer['white-space'], 'normal');
  assert.doesNotMatch(html, /\.seat \.bubble\.chat\{[\s\S]*?word-break:break-all/);
});

test('v7.8.11 ① .spec-bubble 窄屏居中换行：width:max-content + max-width + 居中文本，不再 nowrap 省略截断', () => {
  const m = html.match(/\.spec-bubble\{[\s\S]*?\}/);
  assert.ok(m, '缺 .spec-bubble 规则');
  assert.match(m[0], /position:fixed; left:50%;/);
  assert.match(m[0], /transform:translateX\(-50%\);/);
  assert.match(m[0], /width:max-content; max-width:min\(86vw,420px\);/);
  assert.match(m[0], /text-align:center;/);
  assert.match(m[0], /white-space:normal; overflow-wrap:anywhere;/);
  assert.match(m[0], /border-radius:18px;/);
  assert.doesNotMatch(m[0], /white-space:nowrap|text-overflow:ellipsis/);
});

test('v7.8.11 ② 气泡 CSS 合并去重：基础规则单点承载主题/内边距/基宽，级联结果零漂移', () => {
  // 去重证据：被遮蔽的散落声明已删，基础 padding/max-width/主题只在基础规则里出现一次
  const baseRules = parseRules().filter(r => !r.cond && r.sel === '.seat .bubble');
  assert.equal(baseRules.filter(r => /(^|;)\s*padding:/.test(r.body)).length, 1, '基础 padding 仅在唯一 .seat .bubble 规则声明');
  assert.equal(baseRules.filter(r => /(^|;)\s*max-width:/.test(r.body)).length, 1, '基础 max-width 仅在唯一 .seat .bubble 规则声明');
  assert.doesNotMatch(html, /\.seat \.bubble\{ max-width:42vw; \}/);
  assert.doesNotMatch(html, /\.seat \.bubble\{max-width:min\(46vw,220px\)/);
  assert.doesNotMatch(html, /\.seat \.bubble\{ padding:\.1rem \.55rem; \}/);
  assert.doesNotMatch(html, /\.seat \.bubble\{\s*background:linear-gradient\(180deg, rgba\(9,26,17,\.90\), rgba\(5,17,11,\.92\)\);\s*color:rgba\(245,239,224,\.90\); border:1px solid rgba\(255,255,255,\.13\);\s*font-size:11px; font-weight:600; letter-spacing:\.02em;\s*padding:2px 9px;/);
  assert.doesNotMatch(html, /\.seat \.bubble\.swap-in\{ animation-delay:\.14s; \}/);
  assert.doesNotMatch(html, /\.seat \.bubble::after\{ border-top-color:rgba\(6,20,13,\.92\); \}/);
  assert.doesNotMatch(html, /\.seat \.bubble\.placed\{ transform:none; animation:bubble-pop \.22s/);

  // 375×667 竖屏手机
  const vp375 = { width: 375, height: 667 };
  const base375 = computed(['bubble'], vp375);
  assert.equal(base375['padding'], '.1rem .55rem');
  assert.equal(base375['max-width'], 'min(52vw,200px)');
  assert.equal(base375['font-size'], '11px');
  assert.match(base375['background'], /^linear-gradient\(180deg, rgba\(9,26,17,\.90\)/);
  assert.equal(base375['overflow-wrap'], 'anywhere');
  assert.equal(base375['z-index'], '9');
  const chat375 = computed(['bubble', 'chat'], vp375);
  assert.equal(chat375['padding'], '.3rem .6rem');
  assert.equal(chat375['max-width'], 'min(68vw,264px)');
  assert.equal(chat375['max-height'], 'calc(2 * 1.35em + .6rem)');
  assert.equal(chat375['border-radius'], '12px');
  assert.match(chat375['background'], /^linear-gradient\(180deg, rgba\(9,26,17,\.90\)/);
  const emoji375 = computed(['bubble', 'emoji'], vp375);
  assert.equal(emoji375['padding'], '0 8px');
  assert.equal(emoji375['font-size'], '16px');
  assert.equal(emoji375['max-width'], 'none');
  assert.equal(emoji375['min-width'], '38px');
  assert.equal(emoji375['height'], '28px');

  // 1280×800 桌面
  const vp1280 = { width: 1280, height: 800 };
  const base1280 = computed(['bubble'], vp1280);
  assert.equal(base1280['padding'], '.1rem .55rem');
  assert.equal(base1280['max-width'], 'min(46vw,220px)');
  assert.equal(base1280['font-size'], '12px');
  assert.equal(base1280['font-weight'], '700');
  const chat1280 = computed(['bubble', 'chat'], vp1280);
  assert.equal(chat1280['padding'], '.3rem .6rem');
  assert.equal(chat1280['max-width'], 'calc(15.5em + 1.2rem)');
  assert.equal(chat1280['text-align'], 'center');

  // 844×390 横屏 fine-pointer
  const vp844 = { width: 844, height: 390, pointer: 'fine' };
  const base844 = computed(['bubble'], vp844);
  assert.equal(base844['padding'], '.1rem .55rem');
  assert.equal(base844['max-width'], 'min(34vw,220px)');
  const emoji844 = computed(['bubble', 'emoji'], vp844);
  assert.equal(emoji844['padding'], '0 8px');
  assert.equal(emoji844['font-size'], '16px');
});

test('v7.8.11 ③ Voice.attachStream 复用 AudioFX.ensure() 的 ctx，不新开第二只 AudioContext', () => {
  const start = html.indexOf('const Voice = {');
  const end = html.indexOf('\n    };', start);
  assert.ok(start > 0 && end > start);
  const created = [];
  const resumes = [];
  class FakeCtx {
    constructor() { created.push(this); this.state = 'suspended'; }
    resume() { resumes.push(this); this.state = 'running'; return Promise.resolve(); }
    createMediaStreamSource(stream) { return { stream, connected: [], connect(n) { this.connected.push(n); } }; }
    createAnalyser() { return { fftSize: 0, connect() {} }; }
    close() { this.closed = true; return Promise.resolve(); }
  }
  const shared = new FakeCtx();
  created.length = 0;
  shared.state = 'running';
  let ensureCalls = 0;
  const AudioFX = { ctx: shared, ensure() { ensureCalls++; return shared; } };
  const box = { children: [], appendChild(el) { this.children.push(el); } };
  const document = {
    createElement() { return { autoplay: false, muted: false, play() { return Promise.resolve(); }, pause() {}, remove() {} }; },
    querySelectorAll() { return []; },
  };
  const sandbox = {
    window: { AudioContext: FakeCtx }, document, navigator: {}, console, AudioFX,
    $: () => box, Game: { speakingSeats: new Set() },
  };
  const ctx = vm.createContext(sandbox);
  vm.runInContext(html.slice(start, end + '\n    };'.length) + '\nglobalThis.Voice = Voice;', ctx);
  const V = ctx.Voice;
  V.on = true;
  const stream = { id: 'remote-1' };
  V.attachStream('peerA', stream);
  assert.equal(ensureCalls, 1, '优先向 AudioFX.ensure() 取共享 ctx');
  assert.equal(created.length, 0, '不得 new AudioContext()');
  assert.equal(V.actx, shared, 'actx 指向共享上下文');
  assert.equal(V.actxShared, true);
  assert.equal(V.analysers.peerA.fftSize, 256, 'AnalyserNode fftSize=256');
});

test('v7.8.11 ③ Voice 降级与清理：AudioFX 不可用才自建 ctx；off() 绝不 close 共享 AudioFX.ctx', () => {
  const start = html.indexOf('const Voice = {');
  const end = html.indexOf('\n    };', start);
  const created = [];
  class FakeCtx {
    constructor() { created.push(this); this.state = 'running'; this.closed = false; }
    resume() { return Promise.resolve(); }
    createMediaStreamSource() { return { connect() {} }; }
    createAnalyser() { return { fftSize: 0, connect() {} }; }
    close() { this.closed = true; return Promise.resolve(); }
  }
  const box = { appendChild() {} };
  const document = {
    createElement() { return { play() { return Promise.resolve(); }, pause() {}, remove() {} }; },
    querySelectorAll() { return []; },
  };
  const sandbox = {
    window: { AudioContext: FakeCtx }, document, navigator: {}, console,
    $: () => box, Game: { speakingSeats: new Set() },
  };
  const ctx = vm.createContext(sandbox);
  vm.runInContext(html.slice(start, end + '\n    };'.length) + '\nglobalThis.Voice = Voice;', ctx);
  const V = ctx.Voice;
  V.attachStream('peerB', { id: 's2' });
  assert.equal(created.length, 1, 'AudioFX 不可用时自建一只 AudioContext 兜底');
  assert.equal(V.actxShared, false);
  assert.equal(V.actx, created[0]);

  // 共享 ctx 场景：off() 清理后共享上下文必须原封不动
  const shared = new FakeCtx();
  const AudioFX = { ctx: shared, ensure() { return shared; } };
  const ctx2 = vm.createContext({
    window: { AudioContext: FakeCtx }, document, navigator: {}, console, AudioFX,
    $: () => box, Game: { speakingSeats: new Set(), mode: 'single', myIdx: 0 },
  });
  vm.runInContext(html.slice(start, end + '\n    };'.length) + '\nglobalThis.Voice = Voice;', ctx2);
  const V2 = ctx2.Voice;
  V2.on = true; V2.audios = {}; V2.calls = {}; V2.pendingCalls = {}; V2.peerSeat = {}; V2.stream = null;
  V2.refreshUI = () => {}; V2.pttSet = () => {}; V2.announce = () => {};
  V2.attachStream('peerC', { id: 's3' });
  assert.equal(V2.actx, shared);
  V2.off();
  assert.equal(shared.closed, false, 'off() 不得 close() 共享 AudioFX.ctx');
  assert.equal(AudioFX.ctx, shared, 'AudioFX.ctx 仍可用');
  assert.equal(V2.actx, shared);
  assert.doesNotMatch(html.slice(start, end), /actx\.close\(/);
});

test('v7.8.11 ③ Voice.revive 跟随 AudioFX 重建后的共享 ctx，且非共享 actx 行为不变', () => {
  const start = html.indexOf('const Voice = {');
  const end = html.indexOf('\n    };', start);
  const resumed = [];
  const mkCtx = (state) => ({ state, resume() { resumed.push(state); this.state = 'running'; return Promise.resolve(); } });
  const oldCtx = mkCtx('closed');
  const newCtx = mkCtx('suspended');
  const AudioFX = { ctx: oldCtx, ensure() { return newCtx; } };
  const ctx = vm.createContext({ window: {}, document: {}, navigator: {}, console, AudioFX });
  vm.runInContext(html.slice(start, end + '\n    };'.length) + '\nglobalThis.Voice = Voice;', ctx);
  const V = ctx.Voice;
  V.on = true; V.actx = oldCtx; V.actxShared = true; V.audios = {};
  V.revive();
  assert.equal(V.actx, newCtx, 'revive 跟到 AudioFX.ensure() 的新 ctx');
  assert.equal(resumed.length, 1, '恢复新的共享 ctx');

  // 非共享（旧行为）：仍恢复自己的 actx
  const own = mkCtx('suspended');
  const ctx2 = vm.createContext({ window: {}, document: {}, navigator: {}, console });
  vm.runInContext(html.slice(start, end + '\n    };'.length) + '\nglobalThis.Voice = Voice;', ctx2);
  const V2 = ctx2.Voice;
  V2.on = true; V2.actx = own; V2.actxShared = false; V2.audios = {};
  V2.revive();
  assert.equal(resumed.length, 2);
  assert.equal(own.state, 'running');
});

test('v7.8.11 ④ 宽短横屏 fine-pointer 844×390：首页与牌桌/结算条收进视口，不碰 coarse .rotate-lock', () => {
  const i = html.indexOf('/* v7.8.4 宽短横屏');
  assert.ok(i > 0, '缺 v7.8.4 宽短横屏样式块');
  const j = html.indexOf('/* v7.6.8 全场景', i);
  const block = html.slice(i, j);
  assert.match(block, /@media \(orientation:landscape\) and \(max-height:520px\) and \(pointer:fine\)\{/);
  assert.match(block, /#screen-home \.home-card\{ padding:10px 32px; \}/);
  assert.match(block, /#screen-home \.logo-cards\{ height:46px; margin:0 0 4px; \}/);
  assert.match(block, /--home-main-h:44px; --home-alt-h:36px; --home-gap:6px; --home-inner-h:34px;/);
  assert.match(block, /#screen-home \.home-group\{ display:none; \}/);
  assert.match(block, /#screen-game\{ overflow:hidden; \}/);
  assert.match(block, /\.table-wrap\{ flex:1; min-height:0; padding:4px 12px; \}/);
  assert.match(block, /\.table\{ width:min\(94vw, calc\(\(100dvh - 146px\) \* 1\.9\)\); min-height:0; \}/);
  assert.match(block, /\.actionbar\{ padding:3px 10px calc\(5px \+ env\(safe-area-inset-bottom, 0px\)\); gap:2px; \}/);
  assert.match(block, /\.result-strip\{ padding:4px 10px; \}/);
  assert.match(block, /\.result-strip \.btn\{ min-height:38px; \}/);
  assert.doesNotMatch(block.replace(/\/\*[\s\S]*?\*\//g, ''), /rotate-lock/, 'fine-pointer 块不得碰 rotate-lock');

  // 真机 coarse 横屏遮罩与竖屏布局原样保留
  assert.match(html, /@media \(orientation:landscape\) and \(max-height:520px\) and \(max-width:1024px\) and \(pointer:coarse\)\{\s*\.rotate-lock\{ display:grid !important; \}\}/);
  assert.match(html, /\.rotate-lock\{display:none !important\}/);
  assert.match(html, /@media \(max-width:640px\) and \(orientation:portrait\)\{\s*\.table\{ width:min\(94vw, calc\(\(100dvh - var\(--sat\) - var\(--dock-safe\) - 196px\) \* \.7576\)\); \}\}/);
});
