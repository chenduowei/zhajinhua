#!/usr/bin/env node
// 炸金花 · 双入口一致性核验（零依赖，只用 Node 内置 fetch / crypto）
// 用法：node scripts/check-mirrors.mjs [--pages <url>] [--cloudbase <url>] [--json] [--timeout <ms>]
//
// 对比 GitHub Pages（海外/默认入口）与腾讯云 CloudBase（国内入口）两侧同一份文件：
//   · index.html 与 sw.js 的字节数、SHA-256、Last-Modified、版本号（index 的 APP_VERSION / sw 的 VERSION）
//   · 请求一律带 Cache-Control: no-cache + Pragma: no-cache，绕过两边 CDN 的短缓存
// 判定：SHA-256 任一文件不同（或某侧拿不到文件）即视为漂移 → 退出码 1；网络/HTTP 失败 → 退出码 2；
// 只有 Last-Modified 不同（两次上传时间天然不同）不算漂移，仍会在表里如实列出。
// 只读核验：不上传、不改 CloudBase 任何东西——国内入口的同步仍由部署方完成（见 docs/deploy-cloudbase.workflow.yml 与 README）。
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

export const DEFAULT_ORIGINS = {
  pages: 'https://chenduowei.github.io/zhajinhua/',
  cloudbase: 'https://zhajinhua-d9g06qyzda75a60a4-1551875811.tcloudbaseapp.com/',
};

export const MIRRORS = [
  { key: 'pages', label: 'GitHub Pages' },
  { key: 'cloudbase', label: '腾讯云 CloudBase' },
];

// 每个要核验的文件怎么读版本号（读不到就留空，不算漂移依据）
export const TARGETS = [
  {
    file: 'index.html',
    version(text) {
      let m = text.match(/class="app-version">\s*(v\d+\.\d+\.\d+)/);
      if (m) return m[1];
      m = text.match(/const APP_VERSION\s*=\s*'(v\d+\.\d+\.\d+)'/);
      return m ? m[1] : '';
    },
  },
  {
    file: 'sw.js',
    version(text) {
      const m = text.match(/const VERSION\s*=\s*'(v\d+\.\d+\.\d+)'/);
      return m ? m[1] : '';
    },
  },
];

export function joinUrl(origin, file) {
  const base = origin.endsWith('/') ? origin : origin + '/';
  return new URL(file, base).href;
}

export async function fetchTarget(origin, target, { timeoutMs = 15000, fetchImpl = fetch } = {}) {
  const url = joinUrl(origin, target.file);
  const out = { url, ok: false, status: 0, bytes: 0, sha256: '', lastModified: '', version: '', error: '' };
  try {
    const res = await fetchImpl(url, {
      headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache', Accept: '*/*' },
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
    });
    out.status = res.status;
    const buf = Buffer.from(await res.arrayBuffer());
    out.bytes = buf.length;
    out.sha256 = createHash('sha256').update(buf).digest('hex');
    out.lastModified = res.headers.get('last-modified') || '';
    out.ok = res.ok;
    if (res.ok) out.version = target.version(buf.toString('utf8'));
    else out.error = `HTTP ${res.status}`;
  } catch (e) {
    out.error = (e && (e.cause?.message || e.message)) || String(e);
  }
  return out;
}

// 把「入口 × 文件」的抓取结果两两对比，返回结构化结论（纯函数，便于单测）
export function compareMirrors(origins, fetched) {
  const files = TARGETS.map((t) => {
    const [a, b] = [fetched.pages[t.file], fetched.cloudbase[t.file]];
    const reasons = [];
    if (!a || !a.ok) reasons.push(`GitHub Pages 取不到（${a ? a.error || 'HTTP ' + a.status : '无结果'}）`);
    if (!b || !b.ok) reasons.push(`CloudBase 取不到（${b ? b.error || 'HTTP ' + b.status : '无结果'}）`);
    if (a && b && a.ok && b.ok) {
      if (a.sha256 !== b.sha256) {
        const diff = b.bytes - a.bytes;
        const dir = diff === 0 ? '字节数相同但内容不同' : `CloudBase 比 Pages ${diff > 0 ? '多' : '少'} ${Math.abs(diff).toLocaleString('en-US')} 字节`;
        reasons.push(`SHA-256 不同（${a.sha256.slice(0, 12)} ≠ ${b.sha256.slice(0, 12)}）`);
        reasons.push(`字节 ${a.bytes.toLocaleString('en-US')} ≠ ${b.bytes.toLocaleString('en-US')}（${dir}）`);
        if (a.version !== b.version) reasons.push(`版本 ${a.version || '?'} ≠ ${b.version || '?'}`);
      }
    }
    const drift = reasons.length > 0;
    const stampOnly = !drift && a && b && a.lastModified !== b.lastModified;
    return {
      file: t.file,
      pages: a || null,
      cloudbase: b || null,
      drift,
      stampOnly,
      reasons,
    };
  });
  const errors = files.filter((f) => {
    const side = [f.pages, f.cloudbase].filter((x) => x && !x.ok);
    return side.length > 0;
  }).map((f) => f.file);
  return {
    origins,
    files,
    drifted: files.filter((f) => f.drift).map((f) => f.file),
    reachable: errors.length === 0,
  };
}

function dispWidth(s) {
  let w = 0;
  for (const ch of String(s)) w += ch.codePointAt(0) >= 0x2e80 ? 2 : 1;
  return w;
}
function padEndDisp(s, width) {
  s = String(s);
  return s + ' '.repeat(Math.max(0, width - dispWidth(s)));
}
function shortTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} UTC`;
}

export function formatReport(result) {
  const L = [];
  L.push('炸金花 · 双入口一致性核验（GitHub Pages ↔ 腾讯云 CloudBase）');
  L.push(`  Pages:    ${result.origins.pages}`);
  L.push(`  CloudBase: ${result.origins.cloudbase}`);
  L.push('');
  const header = ['文件', '入口', '字节', 'SHA-256', 'Last-Modified', '版本'];
  const rows = [];
  for (const f of result.files) {
    for (const m of MIRRORS) {
      const r = f[m.key];
      rows.push([
        f.file,
        m.label,
        r && r.ok ? r.bytes.toLocaleString('en-US') : '—',
        r && r.ok ? r.sha256.slice(0, 12) : '—',
        r && r.ok ? shortTime(r.lastModified) : (r && r.error ? r.error : '—'),
        r && r.ok ? (r.version || '—') : '—',
      ]);
    }
  }
  const widths = header.map((h, i) => Math.max(dispWidth(h), ...rows.map((r) => dispWidth(r[i]))));
  const line = (cells) => '  ' + cells.map((c, i) => i === cells.length - 1 ? c : padEndDisp(c, widths[i])).join('  ').trimEnd();
  L.push(line(header));
  L.push('  ' + widths.map((w) => '─'.repeat(w)).join('  '));
  rows.forEach((r) => L.push(line(r)));
  L.push('');
  if (result.drifted.length === 0) {
    L.push('✓ 双入口一致：' + result.files.map((f) => f.file).join('、') + ' 逐字节相同（SHA-256 一致）');
    if (result.files.some((f) => f.stampOnly)) L.push('  （Last-Modified 不同只是两次上传时间不同，不算漂移）');
  } else {
    for (const f of result.files) {
      if (!f.drift) continue;
      L.push(`✗ ${f.file} 漂移：` + f.reasons.join(' · '));
    }
    if (result.files.some((f) => !f.drift)) {
      L.push('  ' + result.files.filter((f) => !f.drift).map((f) => f.file).join('、') + ' 已一致');
    }
    if (result.reachable) L.push('  → 国内入口需同步：把仓库最新 index.html / sw.js（及 manifest、图标变更时）覆盖上传到 CloudBase 静态托管');
  }
  if (!result.reachable) L.push('  ⚠ 有入口本次没取到文件（网络或 HTTP 错误），请稍后重试');
  return L.join('\n');
}

export function parseArgs(argv) {
  const opts = { pages: DEFAULT_ORIGINS.pages, cloudbase: DEFAULT_ORIGINS.cloudbase, json: false, timeoutMs: 15000, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') opts.json = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--pages' || a === '--cloudbase' || a === '--timeout') {
      const v = argv[++i];
      if (v == null) throw new Error(`${a} 需要一个值`);
      if (a === '--timeout') opts.timeoutMs = Math.max(1000, parseInt(v, 10) || 15000);
      else opts[a.slice(2)] = v;
    } else throw new Error(`未知参数：${a}`);
  }
  for (const k of ['pages', 'cloudbase']) {
    if (!/^https?:\/\//.test(opts[k])) throw new Error(`--${k} 需要 http(s) 地址：${opts[k]}`);
  }
  return opts;
}

const HELP = `炸金花 · 双入口一致性核验（零依赖）

用法：node scripts/check-mirrors.mjs [选项]

选项：
  --pages <url>       GitHub Pages 入口，默认 ${DEFAULT_ORIGINS.pages}
  --cloudbase <url>   腾讯云 CloudBase 入口，默认 ${DEFAULT_ORIGINS.cloudbase}
  --timeout <ms>      单次请求超时毫秒，默认 15000
  --json              输出机器可读 JSON
  -h, --help          显示本帮助

核验 index.html / sw.js 的字节数、SHA-256、Last-Modified 与版本号，请求带 Cache-Control: no-cache。
退出码：0 一致；1 有漂移（内容不同或某侧缺文件）；2 网络/HTTP 失败未能比对。`;

export async function run(opts) {
  const origins = { pages: opts.pages, cloudbase: opts.cloudbase };
  const fopts = { timeoutMs: opts.timeoutMs };
  const fetched = { pages: {}, cloudbase: {} };
  for (const m of MIRRORS) {
    const all = await Promise.all(TARGETS.map((t) => fetchTarget(origins[m.key], t, fopts)));
    TARGETS.forEach((t, i) => { fetched[m.key][t.file] = all[i]; });
  }
  const result = compareMirrors(origins, fetched);
  let code = 0;
  if (!result.reachable) code = 2;
  else if (result.drifted.length) code = 1;
  return { result, code };
}

async function main() {
  let opts;
  try { opts = parseArgs(process.argv.slice(2)); }
  catch (e) { console.error('✗ ' + e.message); process.exit(2); }
  if (opts.help) { console.log(HELP); return; }
  const { result, code } = await run(opts);
  if (opts.json) console.log(JSON.stringify(result, null, 2));
  else console.log(formatReport(result));
  process.exit(code);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
