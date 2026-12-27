// 炸金花 · 版本号一键同步
// 用法：node scripts/bump-version.mjs vX.Y.Z
// 同步所有「当前版本」位置（见 TARGETS 清单）；CHANGELOG 历史条目、
// 代码注释里的历史版本、PROTO_VERSION 一律不动。
// src/ 存在时同步把 src/ 源分片里的同名位置一起改掉（保证 build.mjs --check 仍一致；
// 单测临时副本只拷根文件时自动跳过 src 部分）。
// 任一处没匹配上（或匹配数不符）立即报错退出、一个文件都不写，杜绝静默漏改。
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const next = process.argv[2];

function fail(msg){ console.error('✗ ' + msg); process.exit(1); }

if(!next || !/^v\d+\.\d+\.\d+$/.test(next))
  fail('用法：node scripts/bump-version.mjs vX.Y.Z（版本号须形如 v6.10.0）');

// 每处：文件 + 一组 [正则（须含一个捕获组圈住旧版本号）, 期望匹配数, 说明]
const TARGETS = [
  ['index.html', [
    [/class="app-version">(v\d+\.\d+\.\d+)</g, 1, '首页版本标签'],
    [/const APP_VERSION = '(v\d+\.\d+\.\d+)'/g, 1, 'APP_VERSION'],
  ]],
  ['README.md', [
    [/badge\/%E7%82%B8%E9%87%91%E8%8A%B1-(v\d+\.\d+\.\d+)-brightgreen/g, 1, 'README 版本徽章'],
    [/最新版 (v\d+\.\d+\.\d+)，推荐/g, 1, 'README 入口表最新版'],
    [/当前版本 \*\*(v\d+\.\d+\.\d+)\*\*/g, 1, 'README 当前版本'],
  ]],
  ['ROADMAP.md', [
    [/当前版本为 (v\d+\.\d+\.\d+)。/g, 1, 'ROADMAP 当前版本'],
  ]],
  ['sw.js', [
    [/轻量 Service Worker（(v\d+\.\d+\.\d+)）/g, 1, 'sw.js 头注释版本'],
    [/^ \* (v\d+\.\d+\.\d+)：/gm, 1, 'sw.js 本轮说明版本'],
    [/const VERSION = '(v\d+\.\d+\.\d+)'/g, 1, 'sw.js VERSION（缓存名）'],
  ]],
  ['scripts/check.mjs', [
    [/^const VERSION = '(v\d+\.\d+\.\d+)';/gm, 1, 'check.mjs VERSION'],
  ]],
  ['tests/flip-sync-v697.test.mjs', [
    [/APP_VERSION (v\d+\.\d+\.\d+)，PROTO_VERSION/g, 1, 'flip-sync 测试标题版本'],
    [/const APP_VERSION = '(v\d+\.\d+\.\d+)';/g, 1, 'flip-sync APP_VERSION 断言'],
    [/class="app-version">(v\d+\.\d+\.\d+)</g, 1, 'flip-sync 首页标签断言'],
    [/const VERSION = '(v\d+\.\d+\.\d+)'/g, 1, 'flip-sync sw VERSION 断言'],
  ]],
];

// src/ 源分片（index.html 由 scripts/build.mjs 从这些分片逐字节拼出，版本位置须两份同改）
const SRC_TARGETS = [
  ['src/03-body.html', [
    [/class="app-version">(v\d+\.\d+\.\d+)</g, 1, '首页版本标签（src 分片）'],
  ]],
  ['src/04-arch-diag.html', [
    [/const APP_VERSION = '(v\d+\.\d+\.\d+)'/g, 1, 'APP_VERSION（src 分片）'],
  ]],
];

function semver(v){ return v.slice(1).split('.').map(Number); }
function cmp(a, b){
  const x = semver(a), y = semver(b);
  for(let i = 0; i < 3; i++) if(x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

// 第一遍：全部读入并校验——每处匹配数正确、且旧版本号全仓一致
const plans = [];
let current = null;
for(const [file, rules] of TARGETS){
  let text;
  try{ text = readFileSync(join(root, file), 'utf8'); }
  catch(e){ fail(`读不到 ${file}：${e.message}`); }
  for(const [re, expect, label] of rules){
    const hits = [...text.matchAll(re)];
    if(hits.length !== expect)
      fail(`${file}「${label}」匹配到 ${hits.length} 处，期望 ${expect} 处——文件结构变了，先修脚本清单再 bump`);
    for(const h of hits){
      if(current === null) current = h[1];
      else if(h[1] !== current)
        fail(`当前版本号不一致：${file}「${label}」是 ${h[1]}，此前各处是 ${current}——先手动对齐再 bump`);
    }
  }
  plans.push({ file, text, rules });
}

// src/ 存在才处理（CI 单测的临时副本只拷根文件，不拷 src/）
const srcPlans = [];
if(existsSync(join(root, 'src'))){
  for(const [file, rules] of SRC_TARGETS){
    let text;
    try{ text = readFileSync(join(root, file), 'utf8'); }
    catch(e){ fail(`读不到 ${file}：${e.message}（src/ 存在时版本位置须齐全）`); }
    for(const [re, expect, label] of rules){
      const hits = [...text.matchAll(re)];
      if(hits.length !== expect)
        fail(`${file}「${label}」匹配到 ${hits.length} 处，期望 ${expect} 处——分片结构变了，先修脚本清单再 bump`);
      for(const h of hits){
        if(h[1] !== current)
          fail(`当前版本号不一致：${file}「${label}」是 ${h[1]}，根文件各处是 ${current}——先运行 node scripts/build.mjs 对齐再 bump`);
      }
    }
    srcPlans.push({ file, text, rules });
  }
}

if(cmp(next, current) <= 0)
  fail(`拒绝降级/同版：当前 ${current}，目标 ${next} 必须更大`);

// 第二遍：全部校验通过才写盘
const changed = [];
for(const { file, text, rules } of plans){
  let out = text;
  for(const [re, , label] of rules){
    out = out.replace(re, (m, old) => m.replace(old, next));
    changed.push(`${file} · ${label}`);
  }
  writeFileSync(join(root, file), out);
}

const srcChanged = [];
for(const { file, text, rules } of srcPlans){
  let out = text;
  for(const [re, , label] of rules){
    out = out.replace(re, (m, old) => m.replace(old, next));
    srcChanged.push(`${file} · ${label}`);
  }
  writeFileSync(join(root, file), out);
}

console.log(`✓ 版本 ${current} → ${next}，共同步 ${changed.length} 处：`);
for(const c of changed) console.log('  - ' + c);
if(srcChanged.length){
  console.log(`  并同步 src/ 源分片 ${srcChanged.length} 处：`);
  for(const c of srcChanged) console.log('  - ' + c);
  console.log('提醒：index.html 由 src/ 合成，升完可跑 node scripts/build.mjs --check 复核逐字节一致。');
}
console.log('提醒：CHANGELOG 新条目、README 单测条数仍需手动更新；PROTO_VERSION 未动。');
