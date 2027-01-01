# 🃏 炸金花 · 三张牌，一桌江湖

> 三张牌，一桌江湖。不注册、不下载、不充值，也不看你通讯录。
> 把链接甩进群里，三十秒后你们已经开始互相怀疑对方在诈唬。

![版本](https://img.shields.io/badge/%E7%82%B8%E9%87%91%E8%8A%B1-v7.7.0-brightgreen)
[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-%E5%9C%A8%E7%BA%BF%E7%8E%A9-blue)](https://chenduowei.github.io/zhajinhua/)
![License](https://img.shields.io/badge/License-MIT-yellow)

## 直接开局

| 入口 | 说明 |
| --- | --- |
| 🌐 [GitHub Pages](https://chenduowei.github.io/zhajinhua/) | 最新版 v7.7.0，推荐 |
| ☁️ [腾讯云 CloudBase](https://zhajinhua-d9g06qyzda75a60a4-1551875811.tcloudbaseapp.com/) | 国内入口，打开更快 |

**怎么把人拉上桌：** 起个 5 字以内的昵称 → 房主点「创建房间」，把邀请文案复制到群里 → 朋友点开链接，房号已经自动填好，申请入座等房主点头。想先看看牌风？观战免批准，直接进。

手机浏览器「添加到主屏幕」就是全屏 App，打开过一次之后断网也能秒开。一局牌可能十几秒就结束，一晚上能打多少局就不好说了。

## 这桌有什么好玩

### 🎭 五位有脾气的 AI 牌友

单机可玩，联机空位也能拉来补位。三档难度（简单 / 正常 / 困难），AI 只读自己的牌和公开信息，靠底池赔率、范围胜率与对手建模做决定——不偷看，也不放水。

| 牌友 | 人设 | 你会注意到的小动作 |
| --- | --- | --- |
| **阿稳** | 稳字当头 | 抢着看牌（88%），几乎不诈唬（2%），牌不对劲先收手 |
| **大炮** | 火力全开 | 加注最勤，出手最快（半秒级思考），赢了输了都要来一句「就这？」 |
| **闷神** | 闷牌哲学家 | 十手有八九手不看牌，能闷到第五圈，偶尔闷着闷着就弃了 |
| **小狐** | 戏精本精 | 诈唬率全桌第一（13%），最爱主动比牌（50%），状态还有点飘 |
| **豪哥** | 不差钱 | 加注大方，补码率全桌最高（95%），主打一个「再来」 |

单机里你发聊天、快捷短语、扔鸡蛋、送花、飞吻，它们还会按各自性格接一句——不刷屏，不耽误出牌。

### 📡 零服务器联机

- 最多 **8 人同桌 + 10 人观战**：房主浏览器自己当裁判，不要服务器、不要账号、不要数据库。
- 入座需房主批准（观战免批准），局中申请下局自动入座；局间换座（真人互换需对方同意，换空位自由）、站起转观战、转让房主、局间踢人一条龙。
- 掉线保留座位、重连回座；主动离开下一局自动移出；离开后首页还留着「回房」，加入页自动填上次房号。
- 空位随时 AI 补位，人不够也能开一局。
- 诚实交代：联机走 PeerJS 公共信令，国内可达 STUN 优先、公共 TURN 兜底；部署方可以在运行时注入 `window.ZJH_TURN` 自备中继。

### 🛡️ 发牌承诺：连房主都没法偷偷换牌

- 开局先公布每家牌面的 SHA-256 哈希（承诺），局末亮牌自动验算（揭示），结算页会给你一行「**发牌承诺已验证 ✓**」。
- 弃牌的手牌永不揭示；闷牌和未公开底牌不会下发到客人端；喜钱未亮牌不收、不记牌型。
- 金额只认房主引擎，筹码守恒；冒充座位、伪造金额、假装房主、重放、超大载荷这些恶意客人招数，都有房主校验层的真跑单测守着。

### ✨ 真·牌桌手感

- 满屏墨绿毡面 + 木质围边 + 毛玻璃抽屉；**三款主题**（经典绿 / 午夜蓝 / 绛红）、**四款牌背**（经典红 / 深海蓝 / 翡翠绿 / 曜石黑）随便换。
- 发牌逐张错峰、看牌三张依次掀开、比牌原地翻牌配全桌压暗聚光、赢家只亮自己其余扣暗、弃牌整手轻斜推出去、底池里的实物筹码一枚一枚飞进来——而且加总恒等于底池，一枚不多一枚不少。
- 净胜 50 倍底注会戴一局皇冠，连胜有火焰，豹子有金光。赢家的名字常驻牌桌顶部，底部结算条只报第几局、你的净额（桌面另有余筹，手机端不占位）。
- 分级微震：看牌 / 跟注轻点、加注一记、比牌赢双脉冲、道具命中轻拍（静音即不震，不支持的设备安静跳过）；大额加注或比牌揭晓前 1 秒底池香槟金轻呼吸一次；单机里比牌赢 AI 或道具砸中，AI 按人设回一枚短表情；首页「我的战绩」多一行本地高光：单局最高 / 豹子 / 最长连胜。
- 手机竖屏定版（横屏会请你转回来），平板与桌面宽屏两档放大，主屏幕模式避让刘海和 Home 指示条。
- 无障碍：读屏播报不泄底牌、键盘能玩、按钮热区 ≥44px。音效全部由 Web Audio 现场合成，零音频文件。

### 📴 装进主屏幕，断网也能打

- PWA 壳只缓存 6 个文件，缓存优先；版本更新走 waiting，你点了「刷新更新」才切换，牌局中不打扰。首页底部的版本号点一下就能检查更新：有新版会自动更新，已是最新会提示你。
- 单机模式双击 `index.html` 就能跑——不联网、不部署，一样开局。

## 规则速览

| 项 | 口径 |
| --- | --- |
| 牌型 | 豹子 ＞ 顺金 ＞ 金花 ＞ 顺子 ＞ 对子 ＞ 散牌；A23 是最小顺子；不同花的 235 专吃豹子 |
| 下注 | 单注即闷牌价，看牌双倍，五档 10→20→40→80→160；首圈不能比牌；比牌费 = 跟注价（可开决胜双倍） |
| 喜钱 | 豹子 / 顺金收喜钱（房主可关） |
| 没钱了 | 没有「全下」：付不起就补码（每场最多 3 次，到顶可再借一次记负账）或弃牌；收场按「剩余 − 总买入」算净盈亏，账恒对平 |
| 封顶 | 打满封顶圈数自动摊牌，同牌力平分底池 |
| 计时 | 普通回合 20 秒，单挑或高注额 30 秒，超时自动弃牌；看牌时剩余不够 12 秒会补到 12 秒（每手一次） |
| 房主设置 | 底注 1 / 5 / 10，封顶圈数 10 / 20 / 30，带入 500 / 1000 / 2000 |

## 给开发者

### 一个文件，十块拼图

交付物只有一个 `index.html`（v7.7.0：1,021,820 字节，约 0.97 MB，内联 PeerJS 1.5.4）：零外部依赖、零 CDN、零构建步骤，丢到任意静态托管就能跑。

源码按功能域切成 10 个**连续字节分片**放在 `src/`，由零依赖的 `scripts/build.mjs` 逐字节拼回去。改代码请改 `src/` 对应分片，别直接改根目录的 `index.html`（下次合成会被覆盖）。

| 顺序 | 分片 | 管什么 |
| ---: | --- | --- |
| 1 | `00-head.html` | doctype、head、PWA meta、标题 |
| 2 | `02-styles.html` | 全部内联 CSS |
| 3 | `03-body.html` | body 骨架（首页 / 大厅 / 牌桌 / 弹窗） |
| 4 | `01-vendor-peerjs.html` | 内联 PeerJS 1.5.4（第三方原样） |
| 5 | `04-arch-diag.html` | 类型契约、store、协议常量、诊断 |
| 6 | `05-utils-audio.html` | 工具常量、TURN 配置、Prefs、AudioFX、Haptics |
| 7 | `06-engine-ai.html` | 游戏引擎（牌型、下注结算、发牌承诺）+ AI 决策 |
| 8 | `07-render-duel-ui.html` | 渲染层、比牌、生涯战绩、互动与操作栏 |
| 9 | `08-network-voice.html` | P2P 联机、语音、房主转让、总结算、设置 |
| 10 | `09-components-pwa.html` | Service Worker 注册与更新 + 首页版本号点击检查更新 |

### 常用命令

```bash
node scripts/build.mjs                 # src/ → index.html 重新合成
node scripts/build.mjs --check         # 逐字节校验一致（改了 src 忘合成会立刻报错）
node scripts/check.mjs                 # 421 项静态 + 沙盒检查
node --test tests/*.test.mjs           # 596 条单测（100 个文件）
node scripts/bump-version.mjs vX.Y.Z   # 一处升版，全仓同步
node scripts/check-mirrors.mjs         # 双入口一致性核验（Pages ↔ CloudBase）
```

### 质量门

- CI（`.github/workflows/check.yml`）在每次 push 到 `main` 和每个 PR 上跑 `check.mjs` + 全部单测。
- `check.mjs` 不只看语法：它把真实代码抽进 `node:vm` 沙盒，真跑牌型判定、235 吃豹子、平分底池、派彩和结算，还逐条守住「零外链」「按钮 44px」「比牌不剧透」「闷牌不泄牌」「SW 缓存清单」这些红线。
- 单测同样直接读 `index.html` 抽函数真跑：恶意客人的房主入站校验、闷牌视角裁剪、AI 三档动作合法性，以及各版本的回归用例都在里面。
- 测试索引见 [tests/README.md](tests/README.md)，CSS 重复规则与 `!important` 审计见 [docs/css-audit.md](docs/css-audit.md)。

### 双入口一致性与 CloudBase 自动同步

- 线上两个入口：GitHub Pages（默认）与腾讯云 CloudBase（国内）。发版后跑 `node scripts/check-mirrors.mjs` 核对两侧 `index.html` 与 `sw.js` 是否逐字节一致：带 `Cache-Control: no-cache` 抓取，列出字节数、SHA-256、Last-Modified 与版本号；内容不同或某侧缺文件退出码 1，网络/HTTP 失败 2，一致 0（`--json` 输出机器可读结果，`--pages` / `--cloudbase` 可改地址）。脚本只读核验，不上传也不碰任何凭证。
- CloudBase 自动同步模板在 [`docs/deploy-cloudbase.workflow.yml`](docs/deploy-cloudbase.workflow.yml)：仓库拥有者把它复制为 `.github/workflows/deploy-cloudbase.yml`，并在 Actions Secrets 里配好 `TCB_ENV_ID`（环境 ID）、`TCB_SECRET_ID`、`TCB_SECRET_KEY`（腾讯云 API 密钥），每次 `main` 更新线上文件就会自动同步；缺任一 Secret 时自动跳过，不影响 CI 与 Pages。不配也能手动覆盖上传：`index.html`、`sw.js`、`manifest.webmanifest` 与 4 个 `icon-*-v3.png` 到静态托管根目录。

### 目录速览

```text
index.html                    # 唯一交付物（生成物，勿手改）
src/                          # 10 个源分片 + 说明
scripts/                      # build / check / bump-version / check-mirrors，零依赖
tests/                        # 100 个测试文件 / 596 条用例 + 索引
sw.js  manifest.webmanifest  icon-*-v3.png   # PWA 壳
docs/                         # 设计稿、CSS 审计与 CloudBase 同步模板
CHANGELOG.md  ROADMAP.md  LICENSE
```

## 文档

- 📝 [CHANGELOG.md](CHANGELOG.md) —— 版本改动（v7 逐版、此前里程碑摘要）
- 🗺️ [ROADMAP.md](ROADMAP.md) —— 版本口径与后续候选
- 🧪 [tests/README.md](tests/README.md) —— 测试索引（按功能域）
- 📦 [src/README.md](src/README.md) —— 源分片说明与改版流程

## 声明

- **纯娱乐，不碰真钱**：筹码是数字，输赢是气氛。
- **诚实边界**：P2P 房主制下，房主若篡改自己的本地程序，技术上无法根除；发牌承诺保证的是「亮牌可验算」。朋友局，够用且透明。
- 联机信令依赖 PeerJS 公共服务（可用 `window.ZJH_TURN` 自备中继）。
- 以 [MIT License](LICENSE) 开源。

当前版本 **v7.7.0** 🃏
