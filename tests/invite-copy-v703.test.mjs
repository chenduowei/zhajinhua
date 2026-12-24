// v7.0.3 复制邀请文案直达剪贴板，去系统分享页
// inviteCopyText 从 index.html @room-ui 标记块抽取在 vm 沙盒真跑
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function inviteCopyTextFn() {
  const b = html.indexOf('/* @room-ui-begin */');
  const e = html.indexOf('/* @room-ui-end */', b);
  assert.ok(b >= 0 && e > b, 'index.html 缺 @room-ui 标记块');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(html.slice(b, e), ctx);
  return vm.runInContext('inviteCopyText', ctx);
}

const URL1 = 'https://chenduowei.github.io/zhajinhua/?room=8888';

test('邀请文案含房号、底注与链接，6 句轮换不重样', () => {
  const f = inviteCopyTextFn();
  const seen = new Set();
  for (let i = 0; i < 6; i++) {
    const t = f({ code: '8888', ante: 10, hasPwd: false }, URL1, i);
    assert.ok(t.includes('8888'), '文案缺房号: ' + t);
    assert.ok(t.includes(URL1), '文案缺链接: ' + t);
    assert.ok(!t.includes('{'), '文案有未替换占位符: ' + t);
    seen.add(t);
  }
  assert.equal(seen.size, 6);
  // 0~1 随机数口径同样可用
  assert.ok(f({ code: '1234', ante: 20 }, URL1, 0.99).includes('1234'));
});

test('有密码房只提示密码问我，密码本身不进文案', () => {
  const f = inviteCopyTextFn();
  const t = f({ code: '8888', ante: 10, hasPwd: true }, URL1, 0);
  assert.ok(t.includes('密码问我'));
  assert.ok(t.includes(URL1));
  const t2 = f({ code: '8888', ante: 10, hasPwd: false }, URL1, 0);
  assert.ok(!t2.includes('密码'));
});

test('file:// 无链接降级房号文案，同风格无占位符', () => {
  const f = inviteCopyTextFn();
  for (let i = 0; i < 6; i++) {
    const t = f({ code: '6666', ante: 10, hasPwd: false }, null, i);
    assert.ok(t.includes('6666'));
    assert.ok(!t.includes('{') && !t.includes('http'), t);
  }
});

test('邀请复制路径无系统分享页，按钮文案与图标已换', () => {
  assert.doesNotMatch(html, /navigator\.share/);
  assert.match(html, /class="ic sm copy-ic"[^>]*>[\s\S]*?cp-check[\s\S]*?<span id="copy-invite-label">复制邀请文案<\/span>/);
  assert.match(html, /copyText\(inviteCopyText\(room, link, Math\.random\(\)\)\)/);
  assert.match(html, /复制失败，请手动告诉朋友房号/);
});
