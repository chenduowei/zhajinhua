# 🃏 炸金花 · Zha Jinhua

> 三张牌，一桌江湖。打开链接就能开局——不注册、不下载、无广告、无充值。
> 整个游戏装进一个 HTML 文件，界面按顶级牌室打磨：呼吸感、零遮挡、零挤压。

![版本](https://img.shields.io/badge/%E7%82%B8%E9%87%91%E8%8A%B1-v7.4.25-brightgreen)
[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-%E5%9C%A8%E7%BA%BF%E6%B8%B8%E7%8E%A9-blue)](https://chenduowei.github.io/zhajinhua/)
![License](https://img.shields.io/badge/License-MIT-yellow)

## 开玩

| 入口 | 说明 |
| --- | --- |
| [GitHub Pages](https://chenduowei.github.io/zhajinhua/) | 最新版 v7.4.25，推荐 |
| [腾讯云 CloudBase](https://zhajinhua-d9g06qyzda75a60a4-1551875811.tcloudbaseapp.com/) | 国内入口 |

和朋友开局三步：写个昵称 → 房主创建房间、复制邀请文案发给大家 → 朋友点开链接自动填房号，加入入座。手机可「添加到主屏幕」装成全屏 App，打开过一次后断网也能秒开。

## 这桌有什么

- **联机**：P2P 最多 8 人同桌、观战 10 人，房主浏览器当裁判，空位 AI 补位；局间换座（真人需对方同意）、观战与入座互转、转让房主、踢人；掉线重连回座，离开后首页有回房入口
- **单机**：5 个性格 AI（阿稳、大炮、闷神、小狐、豪哥），简单 / 正常 / 困难三档，按胜率与底池赔率决策
- **牌桌**：比牌手牌原地逐张翻开、全桌压暗聚光、结果判定拍才公布；谁胜常驻牌桌顶部至下一局，底部结算条只报第几局与你的净额；名牌胶囊（头像 / 昵称+筹码 / 状态徽章）、倒计时环绕胶囊全桌统一；三款主题整页跟随、四款牌背
- **适配**：手机竖屏定版（横屏提示竖屏游玩）、平板、电脑宽屏两档放大；主屏幕模式安全区避让刘海与 Home 指示条，上下边缘颜色连续；透明底居中图标
- **互动与生涯**：聊天（限 15 字）、快捷短语、表情、投掷道具、可选语音，弃牌与观战也能发言；战绩单机联机全记账，净胜筹码为头条，称号按生涯胜场（0/2/6/15/35/80），最近 50 场可回看；更多设置四行：单机对局 / 我的战绩 / 偏好设置 / 玩法速览
- **无障碍**：四色牌面、读屏播报不泄底牌、键盘可操作、按钮热区 ≥44px；音效全由 Web Audio 合成，零音频文件

## 规则要点

- 牌型：豹子 ＞ 顺金 ＞ 金花 ＞ 顺子 ＞ 对子 ＞ 散牌；A23 最小顺子；不同花的 235 专吃豹子
- 单注即闷牌价、看牌双倍，五档 10→20→40→80→160；首圈不能比牌；比牌费 = 跟注价（可开决胜双倍）；闷牌不限圈数；豹子/顺金收喜钱（可关）
- 没有全下：付不起就补码（每场最多 3 次，达上限可借一次记负账）或弃牌，收场按「剩余 − 总买入」算净盈亏，账恒对平
- 打满封顶圈数自动摊牌，同牌力平分底池；普通回合 20 秒、单挑或高注额 30 秒，超时自动弃牌
- 房主三档设置：底注（1 / 5 / 10）、封顶圈数（10 / 20 / 30）、筹码带入（500 / 1000 / 2000）

## 公平与防作弊

- 发牌承诺-揭示：开局公布每家牌面 SHA-256 哈希，局末亮牌自动验算，结算页显示「发牌承诺已验证 ✓」；弃牌永不揭示
- 加密随机洗牌；未公开底牌不下发客人/观战端；AI 只读自己的牌与公开状态；金额只认房主引擎，筹码守恒
- 恶意客人场景（冒充座位、伪造金额、冒充房主、重放、超大载荷等）由单测真跑房主校验层守住
- 诚实说明：P2P 房主制下房主篡改本地程序无法根除，联机依赖 PeerJS 公共信令。朋友局，够用且透明。

## 技术与本地运行

- **单文件交付**：一个 `index.html`（约 1.1MB，含内联 PeerJS），部署零构建、零外部依赖；manifest / sw / 图标仅供装主屏幕
- **源分片与合成**：源码按功能域拆在 `src/`（10 个连续字节分片，说明见 [src/README.md](src/README.md)）；改 `src/` 后运行 `node scripts/build.mjs` 重新合成 `index.html`，`node scripts/build.mjs --check`（CI 已接入）校验逐字节一致
- **本地运行**：克隆后双击 `index.html` 即可单机；联机部署到任意静态托管即可
- **跨网兜底**：国内可达 STUN 优先、PeerJS 公共 TURN 最后兜底，不内置私有凭证；部署方可运行时注入 `window.ZJH_TURN` 自带中继
- **质量门**：`node scripts/check.mjs` + `node --test tests/*.test.mjs`（422 项检查 + 441 条单测），CI 同步把关
- **CSS 审计**：重复规则与 `!important` 的审计记录见 [docs/css-audit.md](docs/css-audit.md)
- **开源**：[MIT License](LICENSE)

### 腾讯云 CloudBase 自动同步（可选）

工作流模板见 [`docs/deploy-cloudbase.workflow.yml`](docs/deploy-cloudbase.workflow.yml)：复制为 `.github/workflows/deploy-cloudbase.yml` 提交后，会在 push 到 `main` 或手动 `workflow_dispatch` 时把静态站点（`index.html`、`sw.js`、`manifest.webmanifest` 与 4 个图标）同步到 CloudBase 静态托管。再在 GitHub 仓库 `Settings → Secrets and variables → Actions → New repository secret` 配好 3 个 Secrets：

| Secret | 说明 |
| --- | --- |
| `TCB_ENV_ID` | CloudBase 环境 ID（控制台环境概览里查看；对应上方国内入口的环境） |
| `TCB_SECRET_ID` | 腾讯云访问管理 CAM 的 SecretId |
| `TCB_SECRET_KEY` | 对应 SecretKey |

未配置这 3 个 Secrets 时工作流会输出一条 notice 并**安全跳过**部署步骤，不报错、不影响 CI 与 GitHub Pages。启用前请确认 CloudBase 控制台已开启「静态网站托管」；部署前工作流会先跑 `node scripts/build.mjs --check`，`src/` 与 `index.html` 不一致时不会上线。

## 文档

- [CHANGELOG.md](CHANGELOG.md) —— 版本改动（v7 逐版、此前里程碑摘要）
- [ROADMAP.md](ROADMAP.md) —— 版本口径与后续候选

当前版本 **v7.4.25**（2026-12-27；线协议 `PROTO_VERSION` 为 v7.2.0，旧版客人握手提示刷新、不混桌）。闷牌的胆量，看牌的底气，235 的奇迹。🃏
