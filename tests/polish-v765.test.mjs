// v7.7.0：
//   1) 结算条里的「亮牌」钮移除，原槽位留给连胜/偷池；亮牌钮移到本人手牌「看牌」同位置同形状
//   2) 撤销 v7.6.4 的 .seat.me 加高（本人手牌—药丸回原间距），只把他家座位向上长高 6px
//   3) 结算条重设计：左「第 N 局 + 净额」、中发丝徽章、右主操作的三区单行，毛玻璃墨绿底 + 香槟金细线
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

test('亮牌钮已从结算条移除：.result-strip 只剩补码/查看结算/下一局，旧 #rs-show 监听清干净', () => {
  assert.doesNotMatch(html, /id="rs-show"/);
  assert.doesNotMatch(html, /rs-show/);
  assert.doesNotMatch(html, /rsShowBtn/);
  const strip = html.slice(html.indexOf('<div class="result-strip" id="result-strip" hidden>'), html.indexOf('<div class="btn-row" id="action-btns"></div>'));
  assert.ok(strip.length > 100 && strip.includes('id="rs-rebuy"') && strip.includes('id="rs-view"') && strip.includes('id="rs-next"'), '结算条三枚按钮仍在');
  assert.ok(!strip.includes('亮牌'), '结算条里不再有亮牌文字按钮');
});

test('亮牌钮移到本人手牌「看牌」原位：座位渲染生成 .reveal-tag，点击走 doShowHand，资格仍走 viewCanShowHand', () => {
  assert.match(html, /const revealHtml = \(isMeSeat && viewCanShowHand\(view\)\)\s*\n\s*\? '<button class="reveal-tag" type="button" aria-label="点击亮牌，把你的牌亮给全桌看">点击亮牌<\/button>' : '';/);
  assert.match(html, /\$\{revealHtml\}<div class="cards" aria-hidden="true">\$\{cards\}<\/div>/);
  assert.match(html, /const myRevealEl = isMeSeat \? seat\.querySelector\('\.reveal-tag'\) : null;/);
  assert.match(html, /myRevealEl\.addEventListener\('pointerdown', e=>\{ e\.stopPropagation\(\); AudioFX\.pop\(\); \}\);/);
  assert.match(html, /myRevealEl\.addEventListener\('click', e=>\{ e\.stopPropagation\(\); doShowHand\(\); \}\);/);
  // 资格口径不变：结算弹窗的亮牌钮也仍走同一 viewCanShowHand；已亮牌 / 下一局后 viewCanShowHand 为 false，钮自动不再生成
  assert.match(html, /const showBtn = \$\('#modal-show'\);\s*\n\s*if\(showBtn\) showBtn\.hidden = !viewCanShowHand\(view\);/);
  const can = declaration('function viewCanShowHand(view)');
  assert.match(can, /view\.winner!==view\.you/);
  assert.match(can, /view\.winnerShown/);
  assert.match(can, /return !!view\.wonByFolds;/);
});

test('.reveal-tag 与 .look-tag 同位置同形状同质感：手牌上方居中胶囊，可按且热区外扩，减弱动效静止', () => {
  const look = html.match(/\n      \.look-tag\{([^}]*)\}/)[1];
  const reveal = html.match(/\n      \.reveal-tag\{([^}]*)\}/)[1];
  const shared = [
    'position:absolute', 'left:50%', 'top:3px', 'transform:translateX(-50%)',
    'white-space:nowrap', 'line-height:1.15', 'font-size:11px', 'font-weight:900',
    'letter-spacing:.1em', 'text-indent:.1em', 'color:var(--gold-bright)',
    'background:rgba(2,10,6,.78)', 'border:1px solid var(--gold-border-hi)',
    'border-radius:var(--r-pill)', 'padding:1px 6px 1px 7px', 'box-shadow:0 3px 8px rgba(0,0,0,.4)'
  ];
  shared.forEach(p => {
    assert.ok(look.includes(p), `.look-tag 含 ${p}`);
    assert.ok(reveal.includes(p), `.reveal-tag 与看牌同形：缺 ${p}`);
  });
  assert.ok(html.includes('.reveal-tag{\n        position:absolute; left:50%; top:3px; transform:translateX(-50%); z-index:8;\n        pointer-events:auto; cursor:pointer;'));
  assert.match(html, /\.reveal-tag::after\{ content:''; position:absolute; inset:-14px -12px; \}/);
  assert.match(html, /\.reveal-tag:active\{ transform:translateX\(-50%\) scale\(\.95\); background:rgba\(232,193,90,\.24\); \}/);
  assert.match(html, /@media \(prefers-reduced-motion: reduce\)\{\s*\n\s*\.reveal-tag\{ transition:none; \}\s*\n\s*\.reveal-tag:active\{ transform:translateX\(-50%\); \}/);
});

test('v7.7.0 竖屏呼吸间距：本人 .seat.me 与他家同为 +6px（底边不动），7-8 人同口径', () => {
  assert.doesNotMatch(html, /\.seat\.me\{ height:122px; margin-top:-65px; \}/);
  assert.match(html, /@media \(max-width:640px\) and \(orientation:portrait\)\{\n        \.seat\.me\{ height:126px; margin-top:-66px; \}/);
  assert.match(html, /@media \(max-width:640px\) and \(orientation:portrait\) and \(max-height:700px\)\{\n        \.seat\.me\{ height:120px; margin-top:-63px; \}/);
  assert.match(html, /\.table\[data-seats="7"\] \.seat\.me, \.table\[data-seats="8"\] \.seat\.me\{\n          height:110px; margin-top:-58px; \}\}/);
  assert.match(html, /@media \(max-width:640px\) and \(orientation:portrait\)\{\n        \.seat:not\(\.me\)\{ height:120px; margin-top:-63px; \}/);
  assert.match(html, /@media \(max-width:640px\) and \(orientation:portrait\) and \(max-height:700px\)\{\n        \.seat:not\(\.me\)\{ height:114px; margin-top:-60px; \}/);
  assert.match(html, /\.table\[data-seats="7"\] \.seat:not\(\.me\), \.table\[data-seats="8"\] \.seat:not\(\.me\)\{\n          height:104px; margin-top:-55px; \}\}/);
  // 底边不动：126-66=60 与 120-63=57，与原 .seat.me 底边同值
  assert.equal(126 - 66, 60);
  assert.equal(120 - 63, 57);
  // 间距算术：375×667 他人 114-38-19=57 药丸顶，牌高 34*1.4=47.6 → 9.4
  assert.ok(Math.abs((114 - 38 - 19) - 34 * 1.4 - 9.4) < 0.01);
  // 本人 375×667 高 120：药丸顶 120-37-19=64，牌高 39*1.4=54.6 → 9.4（与他家一致）
  assert.ok(Math.abs((120 - 37 - 19) - 39 * 1.4 - 9.4) < 0.01);
});

test('resultNetHTML 真跑：赢 + 金 / 输 − 珊瑚 / 平 ±0 奶白，null 不出', () => {
  const src = declaration('function resultNetHTML(n)');
  const ctx = vm.createContext({ fmtChips: (n) => String(Math.round(n)) });
  vm.runInContext(src + '\nglobalThis.f = resultNetHTML;', ctx);
  assert.equal(ctx.f(140), '<span class="rs-net rs-win">+140</span>');
  assert.equal(ctx.f(-50), '<span class="rs-net rs-loss">−50</span>');
  assert.equal(ctx.f(0), '<span class="rs-net rs-even">±0</span>');
  assert.equal(ctx.f(null), '');
});

test('结算条重设计：三区单行结构 + 毛玻璃墨绿底 / 香槟金细线 / 入场动效 / 主次按钮 / 320-390 收紧', () => {
  // JS 结构：左栏局数胶囊 + 净额 + 桌面余筹；徽章紧跟；客人态标记 is-guest
  assert.match(html, /const leadRs = `<span class="rs-extra"><span class="rs-round">第 \$\{view\.handId\} 局<\/span>\$\{resultNetHTML\(myNetRs\)\}\$\{remainRs\}<\/span>`;/);
  assert.match(html, /const badgesRs = resultStripBadges\(view\);\s*\n\s*\$\('#rs-text'\)\.innerHTML = `\$\{leadRs\}\$\{badgesRs\}`;/);
  assert.match(html, /strip\.classList\.toggle\('is-guest', Game\.mode==='guest'\);/);
  // 表面：毛玻璃 + 墨绿渐变 + 香槟金细线 + 顶部内高光 + 氛围阴影
  assert.match(html, /\.result-strip\{\n        position:relative; z-index:5;\n        display:flex; align-items:center; justify-content:space-between; gap:10px;\n        flex-wrap:nowrap; width:min\(620px,100%\); margin:0 auto;\n        height:auto; min-height:60px; max-height:none; padding:8px 10px 8px 12px;\n        border-radius:18px;/);
  assert.match(html, /-webkit-backdrop-filter:blur\(12px\) saturate\(1\.25\) !important;\n        backdrop-filter:blur\(12px\) saturate\(1\.25\) !important;/);
  // 块位于样式表最末：压在旧的 ≤380 两行规则和粗糙指针关毛玻璃规则之后
  assert.ok(html.lastIndexOf('.result-strip{') > html.lastIndexOf('.result-strip .btn{ min-height:44px; }'));
  assert.match(html, /border:1px solid rgba\(246,227,174,\.24\);\n        border-top-color:rgba\(246,227,174,\.44\);/);
  assert.match(html, /box-shadow:0 14px 34px rgba\(0,0,0,\.42\), inset 0 1px 0 rgba\(255,250,235,\.16\), inset 0 -1px 0 rgba\(0,0,0,\.34\);/);
  // 入场：淡入 + 轻微上移（translate 属性不碰 transform），减弱动效关闭
  assert.match(html, /animation:rs-in \.26s var\(--ease-out\) both;/);
  assert.match(html, /@keyframes rs-in\{ from\{ opacity:0; translate:0 6px; \} to\{ opacity:1; translate:0 0; \} \}/);
  assert.match(html, /@media \(prefers-reduced-motion: reduce\)\{\n        \.result-strip\{ animation:none !important; \}\n        \.result-strip \.btn\{ transition:none; \}\}/);
  // 左栏（v7.8.13 尺寸统一）：第几局胶囊 / 净额 / 连胜 / 偷池 四枚同高同字号同内距同圆角、垂直居中等宽数字
  assert.match(html, /\.result-strip\{ --rs-cap-h:24px; --rs-cap-fs:12px; --rs-cap-pad:8px; \}/);
  assert.match(html, /\.result-strip \.rs-round,\s*\n\s*\.result-strip \.rs-net,\s*\n\s*\.result-strip \.rs-streak,\s*\n\s*\.result-strip \.rs-steal\{[\s\S]*?align-items:center; justify-content:center; gap:3px;[\s\S]*?height:var\(--rs-cap-h\); min-height:var\(--rs-cap-h\);[\s\S]*?padding:0 var\(--rs-cap-pad\); border-radius:999px;\s*\n\s*font-size:var\(--rs-cap-fs\); font-weight:800; line-height:1;[\s\S]*?font-variant-numeric:tabular-nums; white-space:nowrap;/);
  assert.match(html, /\.result-strip \.rs-round\{\s*\n\s*color:rgba\(201,191,165,\.86\); background:rgba\(255,255,255,\.05\);[\s\S]*?word-spacing:-\.12em;/);
  assert.match(html, /\.result-strip \.rs-net\{ font-weight:900; letter-spacing:-\.01em; border:1px solid transparent; \}/);
  assert.match(html, /\.result-strip \.rs-net\.rs-win\{ color:var\(--gold-bright\); background:rgba\(255,217,122,\.10\);[\s\S]*?text-shadow:0 0 14px rgba\(255,217,122,\.24\); \}/);
  assert.match(html, /\.result-strip \.rs-net\.rs-loss\{ color:#e6a49d; background:rgba\(224,86,78,\.10\); border-color:rgba\(255,157,122,\.26\); \}/);
  assert.match(html, /\.result-strip \.rs-net\.rs-even\{ color:#e9e2cf; background:rgba\(255,255,255,\.05\); border-color:rgba\(246,227,174,\.18\); \}/);
  // 徽章：低噪发丝胶囊（颜色保留，几何由共用规则统一）
  assert.match(html, /\.result-strip \.rs-streak\{ color:#ffc27a; background:rgba\(255,160,70,\.09\); border:1px solid rgba\(255,179,92,\.28\); \}/);
  assert.match(html, /\.result-strip \.rs-steal\{ color:#9fe6bd; background:rgba\(80,210,140,\.08\); border:1px solid rgba\(120,220,160,\.24\); \}/);
  // 右栏：按钮区靠右；副按钮幽灵态、主按钮香槟金 + 按压缩放；客人独占时「查看结算」升为主按钮
  assert.match(html, /\.result-strip \.rs-btns\{\n        display:flex; align-items:center; gap:6px; flex:none; margin-left:auto;\n      \}/);
  assert.match(html, /\.result-strip \.btn\.ghost\{\n        color:rgba\(245,239,224,\.86\); font-weight:700;\n        background:rgba\(255,255,255,\.055\);\n        border:1px solid rgba\(246,227,174,\.20\);/);
  assert.match(html, /\.result-strip #rs-next, \.result-strip\.is-guest #rs-view\{/);
  assert.match(html, /\.result-strip #rs-next:active, \.result-strip\.is-guest #rs-view:active\{ transform:scale\(\.97\); filter:brightness\(\.96\); \}/);
  // 窄屏三档收紧（≤640 / ≤380 / ≤340），桌面余筹仍在手机隐藏
  assert.match(html, /\.result-strip \.rs-text\{\n        flex:1 1 auto; min-width:0; display:flex; align-items:center; justify-content:flex-start;\n        flex-wrap:nowrap; gap:5px; text-align:left; font-size:13px; line-height:1\.2;\n        white-space:nowrap; overflow:hidden; text-overflow:clip;/);
  assert.match(html, /@media \(max-width:640px\)\{\n        \.result-strip\{\n          min-height:56px; padding:5px 6px 5px 8px; gap:5px; border-radius:16px;\n        \}\n        \.result-strip \.rs-text\{ font-size:11px; gap:3px; \}/);
  assert.match(html, /\.result-strip \.btn\{ padding:0 8px; font-size:11\.5px; \}\n        \.result-strip \.rs-remain\{ display:none; \}/);
  assert.match(html, /@media \(max-width:380px\)\{\n        \.result-strip\{ padding:5px 5px 5px 7px; gap:3px; \}/);
  assert.match(html, /@media \(max-width:340px\)\{\n        \.result-strip\{ padding:4px 4px 4px 6px; gap:3px; \}/);
  assert.match(html, /\.result-strip \.rs-streak \.ic, \.result-strip \.rs-steal \.ic\{ display:none; \}/);
  // 补码窄屏特殊态仍是一张完整毛玻璃卡片（两行）
  assert.match(html, /\.result-strip\.has-rebuy\{[\s\S]{0,420}flex-wrap:wrap; row-gap:8px;/);
});

test('版本 v7.8.13 与 sw 缓存说明 / 亮牌条件检查已同步', () => {
  assert.match(html, /const APP_VERSION = 'v7\.8\.13';/);
  assert.match(html, /class="app-version">v7\.8\.13<\/button>/);
  assert.match(sw, /const VERSION = 'v7\.8\.13';/);
  assert.match(sw, /const CACHE = 'zjh-' \+ VERSION;/);
  assert.match(sw, /v7\.8\.13：8 人桌气泡跑偏与拥挤/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0';/);
});
