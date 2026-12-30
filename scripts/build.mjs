// 炸金花 · 单文件合成脚本（零依赖，只用 Node 内置模块）
// 用法：node scripts/build.mjs          按顺序把 src/ 源分片原样拼回根目录 index.html
//       node scripts/build.mjs --check  只校验 index.html 与 src/ 拼出的结果逐字节一致（不写盘）
//
// 源分片是 index.html 的连续字节切片（含首尾换行），按 PARTS 顺序 Buffer 原样拼接，
// 不做任何格式化/转义/压缩——合成结果必须与源分片逐字节一致（SHA-256 可比对）。
// 改版流程：改 src/ 对应分片 → node scripts/build.mjs → 跑 check.mjs 与测试；
// 版本号仍用 node scripts/bump-version.mjs（会同时同步 index.html 与 src/ 里的版本位置）。
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PARTS = [
  'src/00-head.html',          // doctype / head 元信息 / 标题
  'src/02-styles.html',        // 全量内联 <style>
  'src/03-body.html',          // </head> + body 标记 + 更新细条
  'src/01-vendor-peerjs.html', // 内联 PeerJS v1.5.4（原样第三方库，v7.5.28 起移出 head、body 后加载）
  'src/04-arch-diag.html',     // 架构层（类型契约 / store / 协议 / reportErr）
  'src/05-utils-audio.html',   // 工具常量 / TURN 与信令配置 / Prefs / AudioFX / Haptics
  'src/06-engine-ai.html',     // 游戏引擎（牌型沙盒 / 下注结算 / 发牌承诺）+ AI 决策
  'src/07-render-duel-ui.html',// 渲染层 / 手牌直比 / 生涯战绩 / 聊天道具 / 操作栏
  'src/08-network-voice.html', // 联机 P2P / 语音 / 房主转让 / 总结算 / 设置 / 事件绑定 / 初始化
  'src/09-components-pwa.html',// PWA Service Worker 注册与更新提示
];

const out = join(root, 'index.html');
const buf = Buffer.concat(PARTS.map((p) => readFileSync(join(root, p))));
const sha = createHash('sha256').update(buf).digest('hex');

if (process.argv.includes('--check')) {
  const cur = readFileSync(out);
  if (!cur.equals(buf)) {
    const curSha = createHash('sha256').update(cur).digest('hex');
    console.error(`✗ index.html 与 src/ 源分片不一致：index.html ${cur.length} 字节 sha256 ${curSha}，拼出 ${buf.length} 字节 sha256 ${sha}`);
    console.error('  请运行 node scripts/build.mjs 重新合成后再提交。');
    process.exit(1);
  }
  console.log(`✓ index.html 与 src/ 逐字节一致（${buf.length} 字节，sha256 ${sha}）`);
} else {
  writeFileSync(out, buf);
  console.log(`✓ 已从 ${PARTS.length} 个源分片拼出 index.html（${buf.length} 字节，sha256 ${sha}）`);
}
