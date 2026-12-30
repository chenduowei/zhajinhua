// v6.9.8 评审修复回归：检查汇总顺序 / 未看牌不入 DOM / 结算口径 /
// 新手语义 / 结算亮牌标注 / 单机跳到结算守卫。行为断言优先，源码断言兜底。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const checkSrc = readFileSync(new URL('../scripts/check.mjs', import.meta.url), 'utf8');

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

test('check.mjs 汇总在全部检查之后（尾部检查失败也能让 CI 红）', () => {
  const summaryAt = checkSrc.indexOf("console.log('\\n全部检查通过')");
  const exitAt = checkSrc.indexOf('process.exit(1)');
  assert.ok(summaryAt > 0 && exitAt > 0);
  const lastOk = checkSrc.lastIndexOf("\n  ok('");
  const lastBad = checkSrc.lastIndexOf("\nelse bad('");
  assert.ok(summaryAt > lastOk, '全部检查通过必须在最后一项 ok 之后');
  assert.ok(summaryAt > lastBad, '全部检查通过必须在最后一项 bad 之后');
  assert.ok(exitAt > lastBad, 'failed 退出判断必须在最后一项检查之后');
});

function myFlipHarness() {
  const src = declaration(html, 'function myFlipHTML(cards, seen, keyRanks, duelFlipped)');
  const context = vm.createContext({});
  vm.runInContext(
    `const Game = { prevMySeen: false };\n` +
    `const RED_SUITS = new Set([1, 3]);\n` +
    `const SUITS = ['♠', '♥', '♣', '♦'];\n` +
    `const rankTxt = (r) => ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' })[r] || String(r);\n` +
    `${src}\nglobalThis.myFlipHTML = myFlipHTML;`,
    context
  );
  return context.myFlipHTML;
}

test('未看牌时自己手牌牌面不入 DOM（无点数/花色文本与花色 class）', () => {
  const myFlipHTML = myFlipHarness();
  const cards = [{ r: 5, s: 0 }, { r: 2, s: 3 }, { r: 6, s: 3 }]; // 5♠2♦6♦
  const hidden = myFlipHTML(cards, false, null, null);
  assert.ok(!/[♠♥♣♦]/.test(hidden), '未看牌 DOM 不得含花色符号');
  assert.ok(!/>[0-9JQKA]</.test(hidden), '未看牌 DOM 不得含点数文本');
  assert.ok(!/class="face (red|blk) s\d/.test(hidden), '未看牌不得带花色 class');
  const shown = myFlipHTML(cards, true, null, null);
  assert.ok(shown.includes('♠') && shown.includes('♦'), '看牌后牌面正常渲染');
  const partial = myFlipHTML(cards, false, null, new Set([0]));
  assert.equal((partial.match(/♠/g) || []).length, 3, '比牌已翻的那张带牌面');
  assert.ok(!partial.includes('♦'), '比牌未翻的牌仍不入 DOM');
});

test('结算判定只标净额不报底池（v7.1.1 精简，底池桌心已显示）', () => {
  const src = declaration(html, 'function verdictPillHTML(data)');
  const context = vm.createContext({});
  vm.runInContext(
    `const esc = (s) => String(s);\nconst duelDecide = () => ({ tie: false, factor: '', handTxt: '' });\n` +
    `${declaration(html, 'function fmtChips(n)')}\n` + // 现行 verdictPillHTML 净额走 fmtChips，补依赖
    `${src}\nglobalThis.verdictPillHTML = verdictPillHTML;`,
    context
  );
  const out = context.verdictPillHTML({
    a: 0, b: 1, loser: 1, final: true, winAmount: 3790, winNet: 1820,
    aName: '豪哥', bName: '阿稳', reveal: false,
  });
  assert.ok(out.includes('净 +1820') && !out.includes('底池'), `应只标净额，实际：${out}`);
  assert.ok(!out.includes('赢 3790'), '不得单报赢底池总额');
  const noNet = context.verdictPillHTML({
    a: 0, b: 1, loser: 1, final: true, winAmount: 3790, winNet: null,
    aName: '豪哥', bName: '阿稳', reveal: false,
  });
  assert.ok(!noNet.includes('底池') && !noNet.includes('净'), '净额缺失时不报金额');
});

test('新手语义：跟注只写实付金额/已封顶标注在位，比牌提示去金光', () => {
  assert.ok(!html.includes("'跟注×2'"), 'v7.0.4 跟注按钮去 ×2 后缀，只写实付金额');
  assert.ok(html.includes('看牌后跟注，金额翻倍，单注'), '读屏保留看牌跟注翻倍语义');
  assert.ok(html.includes("'已封顶'"), '加注封顶按钮写明已封顶');
  assert.ok(html.includes('筹码不够升到下一档'), '加注付不起给原因');
  const cue = html.slice(html.indexOf('@keyframes cmp-cue'), html.indexOf('@keyframes cmp-cue') + 700);
  assert.ok(!cue.includes('255,217,122'), '比牌首次提示不得金光抢主操作');
  assert.ok(html.includes("mkBtn('比牌','warn'"), '比牌纯文字保持次级 warn 样式');
  assert.ok(!html.includes('i-swords'), 'v7.0.4 比牌图标已删，操作区全纯文字');
});

test('结算明细区分比牌出局/已弃牌/未亮牌，引擎字段随 view 下发', () => {
  assert.ok(html.includes('loserP.outByCompare = true'), '比牌败方写入淘汰原因');
  assert.ok(html.includes('p.outByCompare=false'), '新局重置淘汰原因');
  assert.ok(html.includes('outByCompare:!!p.outByCompare'), 'buildView 下发淘汰原因（追加字段）');
  assert.ok(html.includes('>比牌出局</span>'), '结算明细标比牌出局');
  assert.ok(html.includes('已弃牌 · 曾亮牌'), '曾亮牌的弃牌者说明口径');
  assert.ok(html.includes('>未亮牌</span>'), '未公开牌面统一标未亮牌');
});

test('单机跳到结算：仅单机自己出局时出现，推进走引擎裁决', () => {
  assert.ok(html.includes("Game.mode==='single' && !Game.spectating && me && (!me.inHand || me.folded)"),
    '按钮守卫：单机 + 非观战 + 自己已出局');
  const fn = declaration(html, 'function fastForwardSingle()');
  assert.ok(fn.includes("Game.mode!=='single'"), '函数内再守卫单机');
  assert.ok(fn.includes('aiDecide(E, idx') && fn.includes('applyAction(E, idx, act)'),
    '快进走同一 AI 决策与引擎裁决');
  assert.ok(fn.includes('guard++ < 1000'), '迭代封顶防死循环');
  assert.equal((fn.match(/afterChange\(\)/g) || []).length, 1, '中间帧不渲染，终局只 afterChange 一次');
});
