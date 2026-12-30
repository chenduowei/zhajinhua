// v7.0.5 组件手法融入：数字滚动 / toast 堆叠 / 气泡避让 / 四格打磨
// 纯函数从 index.html 按现标识符逐个抽取真跑（v7.6.0 注释剥离后无标记块，
// rollPlan 的依赖 rollNumValue 一并补抽）；结构断言守住
// 接线（底池/名牌滚动、堆叠容器、气泡落位、四格状态）不回退。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function declaration(source, marker) {
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `源码缺少声明：${marker}`);
  const open = source.indexOf('{', start);
  assert.notEqual(open, -1, `声明缺少函数体：${marker}`);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  assert.fail(`声明未闭合：${marker}`);
}

function polishFns() {
  const src = [
    'function rollNumValue(text)',
    'function rollPlan(fromText, toText)',
    'function digitRollPos(fromD, toD, dir)',
    'function toastStackLayout(count, expanded)',
    'function bubblePlace(anchor, size, viewport, obstacles, opts)',
    'function otpVisualState(cells, focusIdx, error)',
  ].map(m => declaration(html, m)).join('\n');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return vm.runInContext('({ rollPlan, digitRollPos, toastStackLayout, bubblePlace, otpVisualState })', ctx);
}

test('数字位拆分：右对齐、增减方向、位数增减', () => {
  const { rollPlan } = polishFns();
  const up = rollPlan('90', '110');
  assert.equal(up.dir, 1);
  assert.equal(JSON.stringify(up.cols.map(c => [c.from, c.to])),
    JSON.stringify([['', '1'], ['9', '1'], ['0', '0']]));
  const down = rollPlan('110', '90');
  assert.equal(down.dir, -1);
  assert.equal(JSON.stringify(down.cols.map(c => [c.from, c.to])),
    JSON.stringify([['1', ''], ['1', '9'], ['0', '0']]));
  assert.equal(rollPlan('60', '60').changed, false);
});

test('万缩写：数字列滚动、静态字淡入，方向按真实数值', () => {
  const { rollPlan } = polishFns();
  const p = rollPlan('99999', '12.3万');
  assert.equal(p.dir, 1); // 123000 > 99999
  assert.ok(p.cols.some(c => c.kind === 'static' && c.to === '万'));
  assert.ok(p.cols.some(c => c.kind === 'static' && c.to === '.'));
  assert.equal(rollPlan('12.3万', '99999').dir, -1);
});

test('条带位置：增向续滚进位、减向续滚借位，不走回头路', () => {
  const { digitRollPos } = polishFns();
  assert.deepEqual({ ...digitRollPos('9', '0', 1) }, { fromPos: 19, toPos: 20 });
  assert.deepEqual({ ...digitRollPos('0', '9', -1) }, { fromPos: 10, toPos: 9 });
  assert.deepEqual({ ...digitRollPos('3', '7', 1) }, { fromPos: 13, toPos: 17 });
  assert.deepEqual({ ...digitRollPos('7', '3', -1) }, { fromPos: 17, toPos: 13 });
  // 新位（from 为空）从目标数字原地长出，不翻滚
  assert.deepEqual({ ...digitRollPos('', '5', 1) }, { fromPos: 15, toPos: 15 });
});

test('toast 堆叠布局：折叠露 2 条压缩分层，展开全部等大（v7.3.6 降噪）', () => {
  const { toastStackLayout } = polishFns();
  const folded = toastStackLayout(5, false);
  assert.equal(folded.filter(l => l.visible).length, 2);
  assert.equal(folded[0].scale, 1);
  assert.ok(folded[1].scale < 1 && folded[2].scale < folded[1].scale);
  assert.ok(folded[1].opacity > folded[2].opacity);
  const open = toastStackLayout(5, true);
  assert.ok(open.every(l => l.visible && l.scale === 1 && l.opacity === 1));
});

test('气泡避让：常规在锚点上方居中，箭头回指锚点中心', () => {
  const { bubblePlace } = polishFns();
  const pos = bubblePlace(
    { left: 180, right: 220, top: 300, bottom: 340, width: 40, height: 40 },
    { width: 100, height: 30 }, { width: 390, height: 844 }, []);
  assert.equal(pos.side, 'top');
  assert.equal(pos.x, 150);
  assert.equal(pos.y, 266); // v7.3.6 gap 4 贴手牌
  assert.equal(pos.arrowX, 50);
});

test('气泡避让：贴顶翻转、贴边 shift 钳进视口', () => {
  const { bubblePlace } = polishFns();
  // 顶部座位：上方放不下 -> 翻到下方或侧面，整体在视口内
  const top = bubblePlace(
    { left: 175, right: 215, top: 30, bottom: 70, width: 40, height: 40 },
    { width: 120, height: 30 }, { width: 390, height: 844 }, []);
  assert.ok(top.y + 30 <= 30 || top.x + 120 <= 175 || top.x >= 215, '不压顶部手牌（v7.3.3 同侧横移避让）');
  assert.ok(top.y >= 8 && top.y + 30 <= 844 - 8);
  // 左贴边：x 钳到 pad，箭头仍指向锚点中心附近
  const left = bubblePlace(
    { left: 4, right: 44, top: 300, bottom: 340, width: 40, height: 40 },
    { width: 160, height: 30 }, { width: 390, height: 844 }, []);
  assert.ok(left.x >= 8);
  assert.ok(left.arrowX >= 14 && left.arrowX <= 160 - 14);
  // 右贴边
  const right = bubblePlace(
    { left: 346, right: 386, top: 300, bottom: 340, width: 40, height: 40 },
    { width: 160, height: 30 }, { width: 390, height: 844 }, []);
  assert.ok(right.x + 160 <= 390 - 8);
});

test('气泡锚定（v7.3.3）：上方被名牌占满时避让零重叠，无障碍仍锚上方', () => {
  const { bubblePlace } = polishFns();
  const obs = [{ left: 120, right: 280, top: 250, bottom: 295 },
               { left: 150, right: 250, top: 352, bottom: 384 }];
  const pos = bubblePlace(
    { left: 180, right: 220, top: 300, bottom: 340, width: 40, height: 40 },
    { width: 100, height: 30 }, { width: 390, height: 844 }, obs);
  const ov = obs.reduce((sum, r) => sum + Math.max(0, Math.min(pos.x + 100, r.right) - Math.max(pos.x, r.left))
    * Math.max(0, Math.min(pos.y + 30, r.bottom) - Math.max(pos.y, r.top)), 0);
  assert.equal(ov, 0);
});

test('四格视觉状态：已填/焦点/填满/错误抖动', () => {
  const { otpVisualState } = polishFns();
  const mid = otpVisualState(['8', '8', '', ''], 2, false);
  assert.equal(JSON.stringify([...mid.cellCls]), JSON.stringify(['filled', 'filled', 'focus', '']));
  assert.equal(mid.ready, false);
  assert.equal(mid.shake, false);
  const full = otpVisualState(['8', '8', '8', '8'], 3, false);
  assert.equal(full.ready, true);
  assert.equal(otpVisualState(['1', '2', '3', '4'], -1, true).shake, true);
});

test('接线：底池逐位滚动、名牌/已下静态数字（v7.1.4），aria 报最终值', () => {
  assert.match(html, /el\.innerHTML = rollNumHTML\('pot', String\(to\)\)/);
  // v7.1.4 用户定：名牌/已下改静态数字，滚动只留底池
  assert.doesNotMatch(html, /rollNumHTML\('chips'/);
  assert.doesNotMatch(html, /rollNumHTML\('bet'/);
  assert.match(html, /<span class="static-num">\$\{esc\(fmtPlateChips\(dispChips\)\)\}<\/span>/);
  assert.match(html, /potEl\.setAttribute\('aria-label', '底池 ' \+ potDisplayVal\)/);
  assert.match(html, /class="roll-num" aria-hidden="true"/);
  // 滚动条带/位列内部 0–9 候选同样 aria-hidden，避免读屏逐字念出候选数字
  assert.match(html, /<span class="roll-col" aria-hidden="true"><span class="roll-strip" aria-hidden="true"/);
  assert.match(html, /<span class="roll-col gone" aria-hidden="true"><span class="roll-strip" aria-hidden="true"/);
  assert.match(html, /aria-hidden="true" data-roll-to=/);
  assert.match(html, /h \+= `<span aria-hidden="true">\$\{d\}<\/span>`;/);
  assert.doesNotMatch(html, /potAnimRaf/);
});

test('接线：普通 toast 进堆叠，特殊条保持原落点', () => {
  assert.match(html, /id="toast-stack"/);
  assert.match(html, /if\(nearHand !== true\)\{ pushToastStack\(msg, ms\); return; \}/);
  assert.doesNotMatch(html, /toast-dock/); // v7.1.5 投掷提示改顶部堆叠
  assert.match(html, /toast\('已亮牌', 2600, true\)/);
  assert.match(html, /function layoutToasts\(\)/);
  assert.match(html, /setToastsExpanded\(true\)/);
});

test('接线：气泡实测落位，四格错误抖动与填满呼吸', () => {
  assert.match(html, /function placeBubble\(bub, seatEl\)/);
  assert.match(html, /placeAllBubbles\(\);/);
  assert.match(html, /row\.classList\.add\('error'\)/);
  assert.match(html, /jb\.classList\.toggle\('ready'/);
  assert.match(html, /@keyframes otp-shake/);
  assert.match(html, /\.roll-strip\{ transition:none !important; \}/);
});

test('toast 落点：全场景统一顶部居中（v7.0.6 改，右下角退役）', () => {
  assert.match(html, /\.toast-stack\{ left:50%; right:auto; bottom:auto; transform:translateX\(-50%\);/);
  assert.match(html, /\.toast-stack\.expanded\{ flex-direction:row;/);
  assert.match(html, /box\.classList\.toggle\('expanded', on\)/);
});

test('动态图标：复制对勾/菜单×/音效声波状态驱动（纸飞机 v7.1.4 已删）', () => {
  assert.match(html, /class="ic sm copy-ic"/);
  assert.match(html, /\.invite-copy\.copied \.copy-ic \.cp-check\{ stroke-dashoffset:0; \}/);
  assert.match(html, /#btn-menu\[aria-expanded="true"\] \.menu-ic \.ml2\{ opacity:0;/);
  assert.match(html, /\[aria-pressed="false"\] \.snd-ic \.snd-arc\{ opacity:0;/);
  assert.doesNotMatch(html, /function flySendPlane/);
  assert.doesNotMatch(html, /@keyframes plane-fly/);
  assert.doesNotMatch(html, /id="i-(menu|copy|volume|volume-off)"/);
});
