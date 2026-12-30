// v7.3.7 四条+互动面板恢复：更新条重设计/设置直线分隔/删新手三步海报放大/
// 创建删密码与常用房号/互动面板恢复原悬浮托盘优化。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// v7.6.0 注释剥离：锚点改现 CSS 规则（更新条层）
const block = html.slice(html.indexOf('.sw-update{\n        top:auto; bottom:calc(env(safe-area-inset-bottom,0px) + 16px);'));
const body = html.slice(html.indexOf('</style>'));

test('更新条重设计：底部悬浮胶囊可关闭，牌局落顶栏下 toast 让位', () => {
  assert.match(block, /\.sw-update\{\s*top:auto; bottom:calc\(env\(safe-area-inset-bottom,0px\) \+ 16px\);/);
  assert.match(block, /body:has\(#screen-game\.active\) \.sw-update\{\s*bottom:auto; top:calc\(env\(safe-area-inset-top,0px\) \+ 54px\); \}/);
  assert.match(block, /body:has\(#sw-update:not\(\[hidden\]\)\) \.toast-stack\{\s*top:calc\(env\(safe-area-inset-top,0px\) \+ 112px\); \}/);
  assert.match(html, /id="sw-update-x" aria-label="暂不更新，关闭提示"/);
  assert.match(html, /dismissed = true; if\(bar\) bar\.hidden = true;/);
  assert.match(html, /if\(!dismissed\) bar\.hidden = false;/);
  assert.match(block, /\.sw-update \.sw-update-x::after\{ content:''; position:absolute; inset:-6px; \}/);
});

test('更多设置分隔线只留直线：圆角内缩与自身底线全撤', () => {
  assert.match(block, /#more-mask \.fold-head\{\s*border-radius:0; margin:0; width:100%; border-bottom:0; \}/);
});

test('首页删新手三步，三牌+标题再放大一档', () => {
  assert.ok(!body.includes('guide-mini'), '新手三步 HTML 已删');
  assert.ok(!body.includes('新手三步'));
  assert.match(block, /#screen-home \.logo-cards \.pcard\{ --w:88px; \}/);
  assert.match(block, /#screen-home h1\.title\{ font-size:6rem;/);
  assert.match(block, /@media \(max-width:640px\) and \(orientation:portrait\)\{[\s\S]*?--w:78px;[\s\S]*?font-size:4\.9rem;/);
});

test('创建删密码与常用房号，密码逻辑全删（现形态守缺席）', () => {
  assert.ok(!body.includes('id="inp-room-pwd"'));
  assert.ok(!body.includes('id="inp-fixed-code"'));
  assert.ok(!body.includes('常用房号</span>'));
  assert.match(html, /Game\.code = genCode\(\);/);
  assert.ok(!html.includes("$('#inp-room-pwd')"));
  assert.ok(!html.includes("$('#inp-fixed-code')"));
  // 现形态：roomPassword/房主密码校验已全删，不再有旧房密码兼容
  assert.doesNotMatch(html, /roomPassword|msg\.pwd/);
  assert.doesNotMatch(body, /id="inp-join-pwd"/); // v7.3.8 加入页密码 UI 已删
  assert.ok(!body.includes('，无密码</span>'));
});

test('互动面板恢复原悬浮托盘：无严丝合缝对齐逻辑', () => {
  assert.ok(!body.includes('syncInteractTray'));
  assert.match(block, /\.interact-tray\{\s*left:50%; right:auto; top:auto; transform:translateX\(-50%\);/);
  assert.match(block, /width:min\(620px, calc\(100% - 20px\)\); height:auto;/);
  assert.match(block, /\.interact-tray \.emoji-bar\{\s*flex-wrap:wrap; overflow:visible; justify-content:center;/);
  assert.match(html, /#screen-game:has\(#interact-tray:not\(\[hidden\]\)\) \.table-wrap\{ transform:none; \}/);
});

test('结算页重设计：头部并行/明细收高（v7.4.17 座位调整已去掉）', () => {
  assert.match(block, /#modal-mask h2\{ display:inline-block;/);
  assert.match(block, /#modal-mask \.result-hand\{ display:inline-flex;/);
  assert.match(block, /\.sd-row\{ grid-template-columns:26px minmax\(76px,1fr\) 103px 46px/);
  assert.doesNotMatch(html, /modal-seats|renderModalSeats/);
  assert.ok(!html.includes('AI 补位</span><button type="button" class="seat-mini" data-rm-ai'));
});

test('自己倒计时环与其他玩家同等明显', () => {
  assert.match(block, /\.seat\.me \.plate\.turn-ring\{ border-color:rgba\(255,217,122,\.16\);/);
  assert.match(block, /\.seat\.me \.plate\.turn-ring\{[^}]*box-shadow:0 0 18px rgba\(232,193,90,\.34\)/);
});

test('底池下方无方形底框：单注行无底无边，圈改轮', () => {
  assert.match(block, /\.stake-line\{ background:none !important; border:0 !important;/);
  assert.match(html, /\$\{Math\.min\(view\.round, view\.maxRounds\)\}\/\$\{view\.maxRounds\} 轮`/);
  assert.ok(!html.includes('${view.maxRounds} 圈`'));
});
