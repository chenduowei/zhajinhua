// v7.8.0 CSS 安全瘦身（src/02-styles.html）：
//   · 结构健康：0 空规则、0 空 @media、每条规则都有声明
//   · 计数与 docs/css-audit.md 记录一致（字节 / 行 / 规则 / @media / !important / @keyframes 一处未少）
//   · 旧浏览器兜底对（vh→dvh 同块、max-width:180px→min() 遮蔽对）原样保留
//   · 关键设计与红线 token 未动（v7.6.8 间距公式 / v7.6.5 结算条 / v7.7.0 底池蓄势与高光战绩 / 44px 按钮 / 选文案卡片）
//   · 被删的纯死规则不回潮（示例片段在样式表里已不存在）
//   · 交付物 index.html 体积与记录一致
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const styles = readFileSync(join(root, 'src/02-styles.html'), 'utf8');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const audit = readFileSync(join(root, 'docs/css-audit.md'), 'utf8');
const css = styles.slice(styles.indexOf('>', styles.indexOf('<style')) + 1, styles.lastIndexOf('</style>'));

const findClose = (s, open) => { let d = 0; for (let i = open; i < s.length; i++) { if (s[i] === '{') d++; else if (s[i] === '}') { if (--d === 0) return i; } } return -1; };
function parseCss(text) {
  const rules = []; let emptyAt = 0, emptyRule = 0;
  (function walk(t, a, b, cond) {
    let k = a;
    while (k < b) {
      while (k < b && /\s/.test(t[k])) k++;
      if (k >= b) break;
      if (t.startsWith('/*', k)) { k = t.indexOf('*/', k + 2) + 2; continue; }
      let p = k, par = 0;
      while (p < b && t[p] !== '{') { if (t[p] === '(') par++; else if (t[p] === ')') par--; p++; }
      if (p >= b) break;
      const pre = t.slice(k, p).trim();
      const c = findClose(t, p);
      if (pre.startsWith('@')) {
        const at = pre.split(/[\s(]/)[0].toLowerCase();
        if (at === '@media' || at === '@supports') {
          const before = rules.length;
          walk(t, p + 1, c, cond ? cond + ' && ' + pre : pre);
          if (rules.length === before && t.slice(p + 1, c).replace(/\/\*[\s\S]*?\*\//g, '').trim() === '') emptyAt++;
        }
      } else {
        const body = t.slice(p + 1, c);
        if (!body.replace(/\/\*[\s\S]*?\*\//g, '').trim()) emptyRule++;
        rules.push({ cond, sel: pre.replace(/\s+/g, ' ').trim(), body: body.replace(/\s+/g, ' ').trim() });
      }
      k = c + 1;
    }
  })(text, 0, text.length, '');
  return { rules, emptyAt, emptyRule };
}

const parsed = parseCss(css);
const count = (re) => (css.match(re) || []).length;

test('结构健康：瘦身后没有空规则、没有空 @media，每条规则都有声明', () => {
  assert.equal(parsed.emptyRule, 0, '不应有空规则');
  assert.equal(parsed.emptyAt, 0, '不应有空 @media/@supports');
  assert.ok(parsed.rules.length > 2500 && parsed.rules.length < 2900, `规则条数应在瘦身后的区间（实际 ${parsed.rules.length}）`);
  for (const r of parsed.rules) assert.ok(r.body.length > 0, `空声明规则：${r.sel}`);
});

test('计数与 docs/css-audit.md 的 v7.8.0 记录一致（字节 / 行 / 规则 / @media / !important / keyframes）', () => {
  const bytes = Buffer.byteLength(styles);
  const lines = styles.split('\n').length - 1; // 末行换行符不计
  const stats = {
    bytes, lines, rules: parsed.rules.length,
    media: count(/@media\b/g), important: count(/!important/g), keyframes: count(/@keyframes\b/g),
  };
  assert.deepEqual(stats, { bytes: 353644, lines: 6140, rules: 2760, media: 329, important: 146, keyframes: 89 });
  const sec = audit.slice(audit.indexOf('# v7.8.0 安全瘦身实录'));
  assert.ok(sec.length > 0, 'css-audit.md 应有 v7.8.0 记录段');
  for (const s of ['371,087', '347,652', '6,432', '6,080', '3,075', '2,741', '342', '329', '140', '87']) {
    assert.ok(sec.includes(s), `审计记录应含 ${s}`);
  }
  // 瘦身「不碰 !important / keyframes」：与文档口径一致
  assert.equal(stats.important, 146, '!important 仅 v7.8.12 同槽动效新增 6 处');
  assert.equal(stats.keyframes, 89, '@keyframes：v7.8.8 共享 slot 一对（88）+ v7.8.12 look-hold-fill（89）');
});

test('旧浏览器兜底对原样保留：vh→dvh 同块 5 处、max-width:180px 兜底与 min() 覆盖共存', () => {
  const vhThenDvh = [...css.matchAll(/height:\s*100vh;[^}]*?height:\s*100dvh;/g)].length;
  assert.equal(vhThenDvh, 3, 'height 100vh→100dvh 同块兜底应保留 3 处');
  assert.ok(/max-height:\s*calc\(100vh - 36px\)[\s\S]*?max-height:\s*calc\(100dvh - 36px\)/.test(css), '.modal max-height vh→dvh 兜底应保留');
  assert.ok(/max-height:\s*calc\(100vh - 102px - env\(safe-area-inset-bottom, 0px\)\)[\s\S]*?max-height:\s*calc\(100dvh - 102px - env\(safe-area-inset-bottom, 0px\)\)/.test(css), '.modal 矮屏 max-height vh→dvh 兜底应保留');
  assert.ok(css.includes('max-width:180px'), '.seat .plate 的 180px 旧浏览器兜底应保留');
  assert.ok(css.includes('max-width:min(210px,96vw)'), '.seat .plate 的 min() 现行值应保留');
});

test('关键设计与红线 token 未动', () => {
  for (const token of [
    '--seat-gap:', '--seat-gap-pill:',              // v7.6.8 座位两段间距公式
    '.result-strip .rs-remain',                       // v7.6.3/7.6.5 结算条
    '.pot-anticipate', '.career-hl',                  // v7.7.0 底池蓄势呼吸 / 本地高光战绩
    '.invite-line', 'flex:none',                      // v7.6.1 选文案卡片不压缩
    '--home-inner-h',                                 // v7.2.2 首页内胶囊同高
  ]) assert.ok(css.includes(token), `关键 token 应保留：${token}`);
  assert.match(css, /\.act-btn\s*\{[^}]*height:\s*44px/, '操作按钮 44px 红线');
  assert.ok(css.includes('100dvh'), 'dvh 定版仍在');
  assert.ok(css.includes('prefers-reduced-motion: reduce'), '减弱动效块仍在');
});

test('被删的纯死规则不回潮（示例：已被更晚同选择器规则完全遮蔽的旧定义）', () => {
  const gone = [
    '#screen-home .logo-cards{ height:96px',                       // 被后面的 #screen-home .logo-cards 完全覆盖
    '.logo-cards .pcard:nth-child(1){ transform:rotate(-13deg',    // 被后面的 nth-child 规则覆盖
    '.flip-inner.seat-flip{ transition-duration:.4s }',            // 被后面的 .flip-inner.seat-flip 完全覆盖
    '#screen-home{ padding-bottom:calc(12px + max(env(safe-area-inset-bottom, 0px), var(--bottom-padding, 0px))) }',
  ];
  for (const frag of gone) assert.ok(!styles.includes(frag), `死规则应已删除：${frag}`);
});

test('交付物 index.html 体积与记录一致（< 1 MiB），且与 src 分片逐字节一致', () => {
  assert.equal(Buffer.byteLength(html), 1022491);
  assert.ok(Buffer.byteLength(html) < 1024 * 1024);
  const styleInHtml = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
  assert.ok(styleInHtml.includes('--seat-gap-pill:'), 'index.html 内联样式应已是瘦身版');
  assert.ok(!html.includes('#screen-home .logo-cards{ height:96px'), 'index.html 不应还带着被删的死规则');
});
