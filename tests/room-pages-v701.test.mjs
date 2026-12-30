import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('创建房间页精简：无入口提示条、无复制房号，只留复制邀请文案', () => {
  assert.doesNotMatch(html, /toast\('房间已创建，把房号发给朋友吧'\)/);
  assert.doesNotMatch(html, /id="btn-copy-code"/);
  assert.doesNotMatch(html, /\$\('#btn-copy-code'\)\.addEventListener/);
  assert.match(html, /id="btn-copy-invite"[^>]*><svg class="ic sm copy-ic"[^>]*>[\s\S]*?cp-check[\s\S]*?<\/svg><span id="copy-invite-label">复制邀请文案<\/span>/);
  // 房号本身仍大字可读，复制成功等必要反馈保留
  assert.match(html, /id="lobby-code"/);
  assert.match(html, /已复制 ✓/);
});

test('加入房间页是可关闭 sheet：无关闭钮（下拉/点遮罩/Esc 关），关闭不丢已填内容', () => {
  assert.match(html, /id="join-mask" role="dialog" aria-modal="true" aria-label="加入房间"/);
  assert.match(html, /<h2>加入房间<\/h2>/);
  // 现形态：抽屉无关闭 ×，下拉/点遮罩/Esc 关闭（已删守现形态）
  assert.doesNotMatch(html, /id="join-close"/);
  assert.match(html, /joinMaskEl\.addEventListener\('click', e=>\{ if\(e\.target === joinMaskEl\) closeJoinSheet\(\); \}\)/);
  assert.match(html, /jm\.classList\.contains\('open'\)\)\{ closeJoinSheet\(\); return; \}/);
  assert.match(html, /initSheetDrag\('#join-mask', \(\)=>closeJoinSheet\(\)\);/);
  assert.match(html, /function openJoinSheet\(\)/);
  assert.match(html, /function closeJoinSheet\(instant\)/);
  // 关闭只收起 sheet，不清输入框（房号/密码保留）
  assert.doesNotMatch(html, /closeJoinSheet[\s\S]{0,400}inp-code'\)\.value = ''/);
  // 邀请链接自动填入走打开 sheet；入座成功立即收起
  assert.match(html, /openJoinSheet\(\);\s*\n\s*toast\('已填入房号 '/);
  assert.match(html, /closeJoinSheet\(true\);/);
  // 加入表单功能齐全：房号/密码/观战/加入按钮
  for (const id of ['inp-code', 'btn-join', 'btn-spectate'])
    assert.match(html, new RegExp(`id="${id}"`));
});

test('创建房间页同风格卡片页：标题栏+关闭钮，关闭回首页且房间保留', () => {
  assert.match(html, /id="lobby-title">创建房间</);
  assert.match(html, /id="lobby-close"[^>]*aria-label="关闭开房页，房间保留"/);
  assert.match(html, /lobbyCloseBtn\.addEventListener\('click', \(\)=>\{ AudioFX\.click\(\); closeLobbyToHome\(\); \}\)/);
  // 关闭只回首页保留房间（lobbyParked+回房入口），不走离房 leaveToHome
  assert.match(html, /function closeLobbyToHome\(\)\{[\s\S]*?Game\.lobbyParked = true;[\s\S]*?showScreen\('screen-home'\);/);
  assert.doesNotMatch(html, /function closeLobbyToHome\(\)\{[^}]*leaveToHome/);
  // 客人/观战标题动态切换，同一页同结构
  assert.match(html, /lt2\.textContent = Game\.spectating \? '观战本桌' : '加入房间'/);
  assert.match(html, /setLobbyText\(\$\('#lobby-title'\), '创建房间'\);/);
  // 等候功能不丢：座位列表/开始/解散/转让/加 AI 渲染口径不变
  assert.match(html, /id="lobby-seats"/);
  assert.match(html, /startBtn\.textContent='开始对局'/);
  assert.match(html, /disBtn\.textContent='解散房间'/);
});

test('比牌弹出费用条已删（v7.4.6），只留操作区中央提示', () => {
  assert.doesNotMatch(html, /cmp-cost/);
  assert.match(html, /点对手头像<\/b>比牌/);
});
