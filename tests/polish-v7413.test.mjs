// v7.4.17：结算条只报第几局与我净胜/净额，谁胜/比牌谁胜统一顶部常驻
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('结算条只显示第N局与我的净额（v7.4.26 桌面另补余筹），本人赢家也报', () => {
  const block = html.slice(html.indexOf('function showResultStrip(view)'), html.indexOf("const rebuyBtn = $('#rs-rebuy');"));
  assert.match(block, /const myNetRs = meRs && meRs\.inHand \? handNetOf\(meRs\) : null;/);
  assert.match(block, /const leadRs = `<span class="rs-extra"><span class="rs-round">第 \$\{view\.handId\} 局<\/span>\$\{resultNetHTML\(myNetRs\)\}\$\{remainRs\}<\/span>`;/);
  assert.match(html, /function resultNetHTML\(n\)\{\s*\n\s*if\(n == null\) return '';\s*\n\s*const tone = n > 0 \? 'win' : \(n < 0 \? 'loss' : 'even'\);\s*\n\s*const txt = n > 0 \? '\+' \+ fmtChips\(n\) : \(n < 0 \? '−' \+ fmtChips\(Math\.abs\(n\)\) : '±0'\);/);
  assert.doesNotMatch(block, /view\.winner !== view\.you|家平分|handLabel/); // v7.4.26 桌面补余筹，赢家/牌型仍不复制
});
test('非决胜结束谁胜上顶部常驻药丸（平分/牌型可见口径）', () => {
  const fn = html.slice(html.indexOf('function endPillHTML'), html.indexOf('function showDuelArrow(a,b)'));
  assert.match(fn, /家平分 · 净/);
  assert.match(fn, /w\.handLabel \? ' ' \+ esc\(w\.handLabel\) : ''\} 胜 · 净/);
  assert.match(html, /showVerdictPill\(endPillHTML\(view\), true, 'end:' \+ view\.handId\)/);
});
test('决胜比牌谁胜顶部判定常驻，迟到也补', () => {
  assert.match(html, /function verdictPillHTML\(data\)/);
  assert.match(html, /if\(ci\.at && Date\.now\(\) - ci\.at > 8000\)\{ showVerdictPill\(verdictPillHTML\(data\), data\.final, key\); return; \}/);
  assert.match(html, /hideCompareBannerForNewHand\(\)\{\s*\n\s*hideDuelVisuals\(true\); hideDuelStrip\(\);\s*\n\s*clearVerdictPill\(\);/);
});
test('版本与协议：APP v7.8.13，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.8\.13'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
