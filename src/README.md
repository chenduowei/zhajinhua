# src/ —— index.html 源分片

根目录的 `index.html` 仍是唯一交付物（GitHub Pages 直接托管、双击可离线玩，部署零构建）。
本目录只是按功能域把这份单文件切成 10 个**连续字节分片**，便于按模块阅读与修改；
分片不是独立文件，单独打开不保证是合法 HTML/JS——必须拼回去才是完整页面。

| 顺序 | 分片 | 对应 `index.html` 内容 |
| --- | --- | --- |
| 1 | `00-head.html` | doctype、head 元信息、PWA meta、标题 |
| 2 | `02-styles.html` | 全量内联 `<style>`（CSS） |
| 3 | `03-body.html` | `</head>`、body 标记（首页/大厅/牌桌/弹窗/更新细条） |
| 4 | `01-vendor-peerjs.html` | 内联 PeerJS v1.5.4（第三方原样，v7.5.28 起移出 head、body 后加载） |
| 5 | `04-arch-diag.html` | 架构层：类型契约、store、协议常量、`reportErr` 诊断 |
| 6 | `05-utils-audio.html` | 工具与常量、TURN/信令配置、`Prefs`、`AudioFX`、`Haptics` |
| 7 | `06-engine-ai.html` | 游戏引擎（牌型判定沙盒、下注结算、发牌承诺）+ AI 决策 |
| 8 | `07-render-duel-ui.html` | 渲染层、手牌直比、比牌选人、生涯/战绩、聊天/道具/操作栏 |
| 9 | `08-network-voice.html` | 联机 P2P、语音、房主转让、全场总结算、设置、事件绑定、初始化 |
| 10 | `09-components-pwa.html` | PWA/Service Worker 注册更新 + 首页版本号点击检查更新 |

## 改版流程

1. 改 `src/` 里对应分片（不要直接改根目录 `index.html`，否则下次合成会被覆盖）。
2. 运行 `node scripts/build.mjs` 重新合成 `index.html`。
3. 运行 `node scripts/build.mjs --check` 校验逐字节一致（`scripts/check.mjs` 也会校验；单测默认读根 `index.html`）。
4. 质量门照旧：`node scripts/check.mjs` + `node --test tests/*.test.mjs`。
5. 升版号用 `node scripts/bump-version.mjs vX.Y.Z`：会同步 `index.html` 以及 `src/03-body.html`
   与 `src/04-arch-diag.html` 里的版本位置，升完 `--check` 仍应一致。

分片与 `index.html` 的边界由 `scripts/build.mjs` 的 `PARTS` 清单决定；调整分片时请同步该清单，
并保证 `node scripts/build.mjs` 拼出的内容与改动前逐字节一致（纯拆分不夹带内容改动）。
