// v7.0.3 复制邀请文案直达剪贴板，去系统分享页
// inviteCopyText + 依赖 INVITE_LINES 从 index.html 按现标识符抽取在 vm 沙盒真跑
//（v7.6.0 注释剥离后无 @room-ui 标记块）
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

function inviteCopyTextFn() {
  const b = html.indexOf('const INVITE_LINES = [');
  const e = html.indexOf('function inviteCopyText(room, url, pick)', b);
  assert.ok(b >= 0 && e > b, 'index.html 缺 INVITE_LINES / inviteCopyText');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(html.slice(b, e) + '\n' + declaration(html, 'function inviteCopyText(room, url, pick)'), ctx);
  return vm.runInContext('inviteCopyText', ctx);
}

const URL1 = 'https://chenduowei.github.io/zhajinhua/?room=8888';

test('邀请文案含房号、底注与链接，10 句轮换不重样', () => {
  const f = inviteCopyTextFn();
  const seen = new Set();
  for (let i = 0; i < 10; i++) {
    const t = f({ code: '8888', ante: 10, hasPwd: false }, URL1, i);
    assert.ok(t.includes('8888'), '文案缺房号: ' + t);
    assert.ok(t.includes(URL1), '文案缺链接: ' + t);
    assert.ok(!t.includes('{'), '文案有未替换占位符: ' + t);
    seen.add(t);
  }
  assert.equal(seen.size, 10);
  // 0~1 随机数口径同样可用
  assert.ok(f({ code: '1234', ante: 20 }, URL1, 0.99).includes('1234'));
});

test('房间密码已删：hasPwd 不再改变文案，密码本身永不进文案', () => {
  const f = inviteCopyTextFn();
  const t = f({ code: '8888', ante: 10, hasPwd: true, pwd: 'secret123' }, URL1, 0);
  const t2 = f({ code: '8888', ante: 10, hasPwd: false }, URL1, 0);
  assert.equal(t, t2, '已删的密码房口径不得复活：有无 hasPwd 文案一致');
  assert.ok(!t.includes('密码'), '文案不得再提示密码');
  assert.ok(!t.includes('secret123'), '密码本身永不进文案');
  assert.ok(t.includes(URL1));
});

test('file:// 无链接降级房号文案，同风格无占位符', () => {
  const f = inviteCopyTextFn();
  for (let i = 0; i < 10; i++) {
    const t = f({ code: '6666', ante: 10, hasPwd: false }, null, i);
    assert.ok(t.includes('6666'));
    assert.ok(!t.includes('{') && !t.includes('http'), t);
  }
});

test('邀请复制路径无系统分享页，按钮文案与图标已换', () => {
  assert.doesNotMatch(html, /navigator\.share/);
  assert.match(html, /class="ic sm copy-ic"[^>]*>[\s\S]*?cp-check[\s\S]*?<span id="copy-invite-label">复制邀请链接<\/span>/);
  assert.match(html, /copyText\(inviteCopyText\(room, link, Math\.random\(\)\)\)/);
  assert.match(html, /复制失败，请手动告诉朋友房号/);
});
