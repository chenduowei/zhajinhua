# tests/ —— 测试索引（按功能域）

本目录是 `node --test tests/*.test.mjs` 跑的全部单测（当前 **114 个文件 / 683 条用例**）。
文件名按历史补丁版本命名（`polish-v732` 等），为保留历史与行号引用**不重命名**；
新测试可直接追加到对应功能域的新文件，并在本索引登记。

运行方式：

```bash
node scripts/build.mjs --check   # 先确认 src/ 与 index.html 逐字节一致
node scripts/check.mjs           # 421 项静态检查
node --test tests/*.test.mjs     # 683 条单测
node --test tests/game-protocol.test.mjs   # 单跑某个文件
```

> 另有 421 项静态/沙盒检查在 `scripts/check.mjs`（含内联脚本语法、引擎核心沙盒、SW 缓存断言、各版本落地断言），
> 不在本目录计数内。

## 一、协议与联机（含引擎规则、结算、邀请与换座约束）

| 文件 | 用例 | 覆盖内容 |
| --- | ---: | --- |
| [`game-protocol.test.mjs`](game-protocol.test.mjs) | 11 | 牌型规则、235 吃豹子、平分底池；下注/比牌/封顶摊牌；联机消息协议与视角裁剪 |
| [`rebuy-summary.test.mjs`](rebuy-summary.test.mjs) | 20 | 补码记账（chips/totalBuyIn/rebuyCount）、局中与局间补码、全场总结算、筹码守恒、AI 缺钱只补码或弃牌、胜因文案（弃牌/比牌出局） |
| [`raise-transfer.test.mjs`](raise-transfer.test.mjs) | 9 | 注额阶梯五档加注、跳档与封顶拒绝、闷/看双价、房主转让状态校验 |
| [`room-features-v720.test.mjs`](room-features-v720.test.mjs) | 6 | v7.2.0 联机功能包：换座合法性、观战入座/转观战、踢人、回房卡有效期、协议升版握手 |
| [`online-v7415.test.mjs`](online-v7415.test.mjs) | 5 | v7.4.17 联机提示条生命周期、同类合并键（换座/观战/踢人/转让）、结算页去座位调整 |
| [`host-transfer-v717.test.mjs`](host-transfer-v717.test.mjs) | 3 | 房主转让后原房主变客人：同屏 showScreen 不误收互动盘/菜单/记录 |
| [`invite-copy-v703.test.mjs`](invite-copy-v703.test.mjs) | 4 | 邀请文案轮换、密码不进文案、file:// 降级房号文案、复制路径 |
| [`invite-picker-v761.test.mjs`](invite-picker-v761.test.mjs) | 5 | v7.6.1 邀请文案升级 + 弹层预览去链接、随机/选中解析、选文案 sheet 结构与接线（v7.8.2 收敛为 10 条精选文字并逐条断言） |
| [`invite-desktop-v6100.test.mjs`](invite-desktop-v6100.test.mjs) | 8 | 邀请链接解析/清理、双渠道域名适配、桌面宽屏两档；bump-version 脚本临时副本真跑 |
| [`seat-swap-v721.test.mjs`](seat-swap-v721.test.mjs) | 5 | 换座三修：发牌承诺随座位迁移、回房卡可关闭、选座点空白取消 |
| [`reliability-v696.test.mjs`](reliability-v696.test.mjs) | 6 | 稳健性：reportErr 诊断环、客人稳定身份三级降级、copyText 兜底、TURN 注入、SW 更新确认（另见 PWA 与更新） |

## 二、安全与防作弊

| 文件 | 用例 | 覆盖内容 |
| --- | ---: | --- |
| [`malicious-guest.test.mjs`](malicious-guest.test.mjs) | 15 | 恶意客人真跑房主入站校验：冒充座位、伪造金额/比牌目标、越权行动、重放、超大载荷全部被拒 |
| [`blind-privacy.test.mjs`](blind-privacy.test.mjs) | 7 | 闷牌决胜/封顶摊牌/自愿亮牌的视角裁剪：第三方、观战与本人各能看到什么 |
| [`commit-reveal.test.mjs`](commit-reveal.test.mjs) | 3 | v5.5.0 发牌承诺-揭示：SHA-256 向量、承诺验算、弃牌座位永不揭示 salt |
| [`review-fixes-v698.test.mjs`](review-fixes-v698.test.mjs) | 6 | 评审修复回归：check 汇总顺序、未看牌不入 DOM、结算亮牌标注、单机跳结算守卫 |

## 三、AI

| 文件 | 用例 | 覆盖内容 |
| --- | ---: | --- |
| [`ai-structural.test.mjs`](ai-structural.test.mjs) | 7 | v5.6.4 结构性决策：底池赔率、范围胜率、防守频率、对手建模、三档难度动作恒合法 |
| [`ai-sim-v780.test.mjs`](ai-sim-v780.test.mjs) | 6 | v7.8.0 AI 人设模拟校准：PERSONAS 校准值（小狐 raiseP 0.12 / 豪哥 raiseJumps [2,2,3,3]）与不变的人设看家参数、`scripts/sim-ai.mjs` 零依赖与确定性（同种子逐手复现）、600 手零异常零缺赛零和 EV、2500 手行为指纹快照（加注/比牌/闷牌/看牌/弃牌/均加注排序）、CLI `--json` / `--help` |

## 四、布局与响应式（含牌桌/名牌/胶囊几何与换座动画）

| 文件 | 用例 | 覆盖内容 |
| --- | ---: | --- |
| [`responsive-v735.test.mjs`](responsive-v735.test.mjs) | 7 | v7.3.5 全面响应式：--sp-* 间距体系、iPad 横竖屏、901–1279/≥1600 档、首页列宽 |
| [`mobile-v714.test.mjs`](mobile-v714.test.mjs) | 7 | v7.1.4 手机端：气泡与牌型胶囊同槽、顶部表情定尺寸、发送钮、名牌静态数字 |
| [`portrait-poster-v731.test.mjs`](portrait-poster-v731.test.mjs) | 6 | v7.3.1 手机竖屏定版 + 首页海报感、竖屏 7-8 人间距、320 档收档、换座最短弧 |
| [`standalone-v744.test.mjs`](standalone-v744.test.mjs) | 5 | v7.4.4 主屏幕 standalone：安全区四变量、首页/牌桌顶底收束、上下边缘颜色连续 |
| [`align-v713.test.mjs`](align-v713.test.mjs) | 4 | v7.1.3 四条对齐：托盘/结算条等宽、复制战绩等高、名牌筹码同高、数字不截断 |
| [`audit-v730.test.mjs`](audit-v730.test.mjs) | 9 | v7.3.0 审计 9 条：横屏首页压缩、7-8 人单注移顶栏、热区透明外扩 44px、320 档内收、托盘上移 |
| [`home-buttons-v722.test.mjs`](home-buttons-v722.test.mjs) | 5 | v7.2.2 首页大按钮统一：列宽 380、主/次档高度、内胶囊同高、行距与回房卡收起 |
| [`nickname5-v709.test.mjs`](nickname5-v709.test.mjs) | 4 | v7.0.9 昵称上限 5 字、旧 6 字兼容、胶囊宽度预算真算、AI/随机昵称池 |
| [`room-ui-v702.test.mjs`](room-ui-v702.test.mjs) | 7 | v7.0.2 创建/加入房间页：四格房号输入、粘贴/退格、空座位收起、复制成功态、错误就近呈现 |
| [`room-pages-v701.test.mjs`](room-pages-v701.test.mjs) | 4 | v7.0.1 创建/加入房间页精简、可关闭 sheet、同风格卡片页 |
| [`room-polish-v724.test.mjs`](room-polish-v724.test.mjs) | 6 | v7.2.4 房间打磨：7-8 人空间重分配、人数不足出路、换座轮转、菜单排序、暂离托管删除 |
| [`room-polish-v725.test.mjs`](room-polish-v725.test.mjs) | 6 | v7.2.5 房间打磨二：移除 AI 下标重映射、赢家缺席兜底、换座整座轮转、菜单去分组线 |
| [`ui-polish-v710.test.mjs`](ui-polish-v710.test.mjs) | 5 | v7.1.0 气泡锚手牌上方、昵称字号阶梯、胶囊再收一档、面板互斥与行动收浮层 |
| [`ui-refine-v711.test.mjs`](ui-refine-v711.test.mjs) | 5 | v7.1.1 胶囊同字号/贴合宽度、判定药丸精简、已下药丸居中、自己牌亮开不翻回 |
| [`plate-bet-v704.test.mjs`](plate-bet-v704.test.mjs) | 5 | v7.0.4 已下注文案与位置、状态徽章尺寸、手机创建页补位行 |
| [`plate-design-v707.test.mjs`](plate-design-v707.test.mjs) | 5 | v7.0.7 名牌胶囊定版：三区布局、全桌等宽预算、横屏矮屏手牌、牌型胶囊放大 |
| [`plate-toast-v6102.test.mjs`](plate-toast-v6102.test.mjs) | 6 | v6.10.2 昵称永不截断、昵称字号收放、名牌宽度预算、已亮牌提示贴手牌上方 |
| [`plate-toast-v706.test.mjs`](plate-toast-v706.test.mjs) | 4 | v7.0.6 toast 全场景顶部居中、等候网格禁横滚、名牌胶囊等宽预算 |
| [`table-design-v6101.test.mjs`](table-design-v6101.test.mjs) | 4 | v6.10.1 牌型标签三档配色、筹码万缩写、行动气泡约 3 秒、托盘定位 |
| [`compare-strip-v708.test.mjs`](compare-strip-v708.test.mjs) | 3 | v7.0.8 比牌/观战/手机结算条悬浮占位零位移、手机单行横滚 |
| [`raise-capsule-v728.test.mjs`](raise-capsule-v728.test.mjs) | 5 | v7.2.8 加注胶囊刚好覆盖四按钮、内钮自适应铺满、无横跳入场、点空白/Esc 关闭 |
| [`bubble-swap-v715.test.mjs`](bubble-swap-v715.test.mjs) | 9 | v7.1.5 牌型胶囊与文字气泡同槽轮换、首页两行、等宽纠正、结算条全文 |
| [`revert-polish-v716.test.mjs`](revert-polish-v716.test.mjs) | 6 | v7.1.6 首页改回两行、底池常显与金光收束、已下药丸图标 |
| [`sheet-exit.test.mjs`](sheet-exit.test.mjs) | 5 | v5.0.0 抽屉退场：先挂 .closing 等 180ms、重复关闭不叠定时器、减弱动效立即关 |
| [`seat-swap-anim-v723.test.mjs`](seat-swap-anim-v723.test.mjs) | 7 | v7.2.3 换座动画：广播座位映射、FLIP 弧线飞行、目标整座隐藏、减弱动效直接落位 |
| [`swap-rotate-v726.test.mjs`](swap-rotate-v726.test.mjs) | 5 | v7.2.6 换座平滑依次旋转零闪烁（克隆冻结、统一时钟、落位摘座）与图标居中 |
| [`swap-rotate-all-v727.test.mjs`](swap-rotate-all-v727.test.mjs) | 4 | v7.2.7 全员依次逆时针旋转、锚点轮转、首页胶囊实际放大 |
| [`swap-simple-v729.test.mjs`](swap-simple-v729.test.mjs) | 5 | v7.2.9 换座两步逻辑（先互换再轮转落底）、时长克制、零闪烁口径 |

| [`css-slim-v780.test.mjs`](css-slim-v780.test.mjs) | 6 | v7.8.0 CSS 安全瘦身（`src/02-styles.html`）：0 空规则 / 0 空 @media、字节/行/规则/@media/`!important`/keyframes 计数与 `docs/css-audit.md` 记录一致、vh→dvh 等旧浏览器兜底对保留、关键设计 token 未动、被删死规则不回潮、`index.html` 体积一致 |

## 五、PWA 与更新

| 文件 | 用例 | 覆盖内容 |
| --- | ---: | --- |
| [`icon-v743.test.mjs`](icon-v743.test.mjs) | 4 | v7.4.3 主屏幕透明底图标 -v3、manifest 与 sw 缓存清单同步、图形包围盒居中量测 |
| [`version-check-v762.test.mjs`](version-check-v762.test.mjs) | 17 | v7.6.2/7.6.4 首页版本号检查更新并与刷新更新合一：版本解析/比较/新文案、按钮可访问性/状态点微环/≥44px 热区、vm 沙盒真跑同版/新版/waiting/后台 update-ready/关闭提示/断网/连点锁/file:///清缓存兜底、首页浮动条隐藏、三处同版 |

## 六、互动与战绩（含比牌呈现、动效、结算条）

| 文件 | 用例 | 覆盖内容 |
| --- | ---: | --- |
| [`details-v712.test.mjs`](details-v712.test.mjs) | 8 | v7.1.2 战绩文案、逐级返回、补码精简、主题整页、拖拽统一、防抖 |
| [`component-polish-v705.test.mjs`](component-polish-v705.test.mjs) | 13 | v7.0.5 组件手法：数字滚动、toast 堆叠、气泡避让、四格状态 |
| [`swap-stats-v738.test.mjs`](swap-stats-v738.test.mjs) | 8 | v7.3.8 换座椭圆弧 WAAPI + 交叉淡化、战绩简化、创建抽屉/加入删密码/设置呼吸感 |
| [`polish-v7420.test.mjs`](polish-v7420.test.mjs) | 5 | v7.4.20 生涯全模式记账、首页战绩恒读生涯、称号阶梯 0/2/6/15/35/80、换座克隆冻结手牌 |
| [`polish-v7419.test.mjs`](polish-v7419.test.mjs) | 2 | v7.4.19 首页称号统一读生涯胜场，不读本场 |
| [`polish-v7412.test.mjs`](polish-v7412.test.mjs) | 4 | v7.4.17 右上记录/聊天面板收窄、结算条撤余筹只报局数与净额、结算页底部只留发牌承诺 |
| [`polish-v7413.test.mjs`](polish-v7413.test.mjs) | 4 | v7.4.17 结算条只报第 N 局与我的净额、谁胜统一顶部常驻（含决胜比牌） |
| [`polish-v748.test.mjs`](polish-v748.test.mjs) | 4 | v7.4.8→v7.4.17 谁胜顶部常驻、结算条只报局数与净额 |
| [`polish-v747.test.mjs`](polish-v747.test.mjs) | 5 | v7.4.7 已亮牌三字与牌型胶囊同槽轮换、居中占槽、全桌倒计时环统一 |
| [`polish-v746.test.mjs`](polish-v746.test.mjs) | 3 | v7.4.6 决胜判定药丸常驻至下一局、全弹窗顶部避刘海 |
| [`polish-v745.test.mjs`](polish-v745.test.mjs) | 3 | v7.4.6 闷牌倒计时环 3px 深轨道、比牌弹出条删除只留中央 |
| [`polish-v749.test.mjs`](polish-v749.test.mjs) | 3 | v7.4.9 删「轻点桌面跳过」提示文案，保留轻点跳过功能 |
| [`polish-v739.test.mjs`](polish-v739.test.mjs) | 5 | v7.3.9 打字互动限 15 字、气泡固定手牌上方、发送钮纯文字、快捷短语限字 |
| [`flip-sync-v697.test.mjs`](flip-sync-v697.test.mjs) | 7 | v6.9.7 比牌翻牌音画同步（90° 落点 108ms）、各时序档不撞判定拍、逐张翻状态 |
| [`motion-trio-v723.test.mjs`](motion-trio-v723.test.mjs) | 5 | v7.2.3 赢局撒花、流光边框、果冻按压三动效（减弱动效不播/不遮操作） |
| [`outcome-hold.test.mjs`](outcome-hold.test.mjs) | 1 | v5.9.2 outcomeHold 门控决定性结果呈现 |

## 七、版本专项回归（按补丁版本归档的跨域专项）

| 文件 | 用例 | 覆盖内容 |
| --- | ---: | --- |
| [`polish-v7424.test.mjs`](polish-v7424.test.mjs) | 4 | v7.4.24 牌型与最近动作合并胶囊同时显示、零新增高度，320 八人不压底池 |
| [`polish-v7425.test.mjs`](polish-v7425.test.mjs) | 6 | v7.4.25 桌面六条：结算手牌对齐居中、结算条补余筹、打字气泡一行、短语钮居中、顶部药丸自适应宽、7-8 人三件套收紧 |
| [`polish-v7421.test.mjs`](polish-v7421.test.mjs) | 3 | v7.4.21 牌桌菜单分隔线改挂后续可见行顶部，可见末行下方不再与面板底边成双线 |
| [`polish-v732.test.mjs`](polish-v732.test.mjs) | 5 | v7.3.2 竖屏 7-8 人呼吸再分配、换座克制零闪烁、互动面板悬浮不挤桌、320 桌心收窄 |
| [`polish-v733.test.mjs`](polish-v733.test.mjs) | 6 | v7.3.3 换座完成交叉淡化、加注零缝平铺、八人气泡零遮挡、首页上下边缘连续 |
| [`polish-v734.test.mjs`](polish-v734.test.mjs) | 7 | v7.3.4 图层秩序、换座真交叉、2-8 人整体单元坐标镜像对称 |
| [`polish-v736.test.mjs`](polish-v736.test.mjs) | 13 | v7.3.6 九条打磨：气泡贴手牌/加注圆角/换座零缩放/互动零闪烁/比牌零位移/toast 降噪/菜单图标查重 |
| [`polish-v737.test.mjs`](polish-v737.test.mjs) | 8 | v7.3.7 更新条重设计（底部胶囊可关闭、牌局让位）、设置直线分隔、删新手三步、创建删密码、互动面板恢复原托盘 |
| [`polish-v740.test.mjs`](polish-v740.test.mjs) | 9 | v7.4.0 互动盘恢复原样、记录面板实高、结算抽屉与顶部文案、换座两步清晰、加入页去红框去重复提示 |
| [`polish-v7410.test.mjs`](polish-v7410.test.mjs) | 3 | v7.4.11 结算弹窗限高扣底部预留、右上角两面板顶部间隙统一 |
| [`polish-v7411.test.mjs`](polish-v7411.test.mjs) | 5 | v7.4.11 创建页下滑关闭、打开编辑头像/加入页不自动弹输入法、已下药丸图标、更多设置四行 |
| [`polish-v7414.test.mjs`](polish-v7414.test.mjs) | 3 | v7.4.17 更多设置四行对齐（单机对局内边距统一） |
| [`polish-v7416.test.mjs`](polish-v7416.test.mjs) | 3 | v7.4.17 首页头像去光圈、编辑胶囊收窄、编辑页不动 |
| [`polish-v7417.test.mjs`](polish-v7417.test.mjs) | 5 | v7.4.17 更多设置去黑底框、联机面板与单机同大小、手机手牌比例 |
| [`polish-v7418.test.mjs`](polish-v7418.test.mjs) | 4 | v7.4.18 创建页不加分隔线、手机座位舱加高、矮屏药丸上移 |

## 跨域文件速查

- **PWA 与更新**：`reliability-v696.test.mjs`（SW 安装不自动 skipWaiting、只认 SKIP_WAITING）、`standalone-v744.test.mjs`（主屏幕安全区）、`polish-v737.test.mjs`（更新条重设计）、`version-check-v762.test.mjs`（首页版本号与刷新更新合一、状态文案与 vm 真跑）。SW 本体的缓存清单与断言同时在 `scripts/check.mjs` 里守。
- **AI**：`ai-structural.test.mjs` 专测决策结构；`rebuy-summary.test.mjs` 里有 AI 缺钱只回补码/弃牌与不空转，`game-protocol.test.mjs` 覆盖 AI 回合推进与合法性。
- **安全与防作弊**：`malicious-guest.test.mjs`、`blind-privacy.test.mjs`、`commit-reveal.test.mjs`；`reliability-v696.test.mjs` 覆盖客人身份 token 与 TURN 凭证最小化。
- **协议与联机**：`game-protocol.test.mjs`、`room-features-v720.test.mjs` 之外，换座动画几何在 `seat-swap-anim-v723` / `swap-rotate-v726` / `swap-rotate-all-v727` / `swap-simple-v729`，换座战绩在 `swap-stats-v738`。
- **部署与双入口**：`mirrors-v780.test.mjs` 守 `scripts/check-mirrors.mjs` 与 `docs/deploy-cloudbase.workflow.yml`（双入口逐字节一致核验、CloudBase 同步模板）。
- **音频复活**：`audio-revive-v781.test.mjs` 守 `AudioFX` 的 resume 挂起超时、僵尸 AudioContext 重建（保留 vol / enabled / ambienceOn）、冻结时钟看门狗与冷却、旧 ctx statechange 隔离，以及 `Voice.revive()` 仅语音开启时重播远端音频。
- **共享测试工具**：多数文件直接从 `index.html`（或 `src/` 合成产物）抽取函数/标记块到 `node:vm` 沙盒真跑；`scripts/check.mjs` 的标记段（`@engine-core-begin/end`、`@diag-begin/end` 等）为抽取锚点，改版勿删。

| [`polish-v7426.test.mjs`](polish-v7426.test.mjs) | 8 | v7.4.26 手机三项/退出自动移出/观战全桌可见/局间踢人/回房卡房号保存 |
| [`polish-v7427.test.mjs`](polish-v7427.test.mjs) | 7 | v7.4.27 客人换座/局中申请入座排队/入座提示/更新条局中暂缓/手机结算行高收回 |
| [`polish-v7428.test.mjs`](polish-v7428.test.mjs) | 3 | v7.4.28 房主站起转观战只提示一条/按钮文案 |
| [`polish-v7429.test.mjs`](polish-v7429.test.mjs) | 5 | v7.4.29 观战禁用投掷防署名误认房主/已弃牌玩家可被投掷 |
| [`polish-v7430.test.mjs`](polish-v7430.test.mjs) | 6 | v7.4.30 局中站起排队不弃牌/房主局末转让后转观战/换到空位保留末座拦截 |
| [`polish-v7431.test.mjs`](polish-v7431.test.mjs) | 3 | v7.4.31 申请入座成功提示精简 |
| [`polish-v7432.test.mjs`](polish-v7432.test.mjs) | 3 | v7.4.32 站起后再入座本人视角提示精简 |
| [`polish-v7433.test.mjs`](polish-v7433.test.mjs) | 4 | v7.4.33 实物感克制版：牌面纸纹落影/飞筹重量阴影/底池光晕 |
| [`polish-v7434.test.mjs`](polish-v7434.test.mjs) | 8 | v7.4.34 UI 锦上添花十条：错峰/聚光/倾斜/呼吸/回弹/缓翻/落下/轻震/微光 |
| [`polish-v7435.test.mjs`](polish-v7435.test.mjs) | 8 | v7.4.35 质感十条：吊灯感/玻璃高光/沉1px/金圈/压暗/齿纹/暗纹/金属金/毛玻璃/弹性 |
| [`polish-v7436.test.mjs`](polish-v7436.test.mjs) | 5 | v7.4.36 毛玻璃流畅修复：遮罩撤模糊/blur8/滑动归零落定才上；聊天/记录抽屉毛玻璃通透度微调 |
| [`six-polish-v760.test.mjs`](six-polish-v760.test.mjs) | 10 | v7.6.1 六项打磨：看牌补时间/记录抽屉底边留白渐隐/单机 AI 接话/单机偷池亮牌/连胜与偷池小标签/庄家徽章放大 |
| [`minimal-v763.test.mjs`](minimal-v763.test.mjs) | 4 | v7.6.3 大道至简（v7.6.4 精修后）：头像角连胜胶囊仍移除、恢复结算条/结算页连胜偷池标签、手机端结算条隐藏余筹、庄家徽章原尺寸、版本 v7.6.4 同步 |
| [`craft-v764.test.mjs`](craft-v764.test.mjs) | 5 | v7.6.4 精修：`resultStripBadges` vm 真跑、结算页偷池徽章与分隔线、手机结算条小标签收紧、手机手牌与已下注药丸呼吸间距、版本与 sw 说明 |
| [`polish-v765.test.mjs`](polish-v765.test.mjs) | 7 | v7.6.5 亮牌钮移至看牌原位（同位置同形状，结算条去 #rs-show）、本人 .seat.me 竖屏间距（v7.6.6 起同样 +6px）、结算条三区单行专业重设计（毛玻璃 / 净额色阶 / 发丝徽章 / 主次按钮 / 320-390 收紧） |
| [`polish-v766.test.mjs`](polish-v766.test.mjs) | 3 | v7.6.6 竖屏本人手牌与「已下注」药丸间距与全桌同节奏：`.seat.me` 向上长高 6px（126/-66、120/-63，7-8 人同口径）、底边锚点不动、375×667 与 390×844 全桌间距同为 9.4 / 9.2px、版本与 sw 同步 |
| [`polish-v767.test.mjs`](polish-v767.test.mjs) | 5 | v7.6.8（随块重写）：全场景座位两段间距公式化统一——手牌 ↔ 已下注药丸 6.2px、已下注药丸 ↔ 名牌胶囊 4.4px；15 个媒体块 44 组变量逐档验算、底边锚点（--seat-anchor）不变、关键视口实算、版本与 sw 同步 |
| [`polish-v769.test.mjs`](polish-v769.test.mjs) | 3 | v7.6.9 手牌亮牌钮文案「亮牌」→「点击亮牌」：与「点击看牌」同为四字胶囊、aria-label 同步、点击仍走 doShowHand；结算弹窗 #modal-show 仍是「亮牌」；版本与 sw 同步 |
| [`craft-v770.test.mjs`](craft-v770.test.mjs) | 15 | v7.7.0 跨年四项锦上添花：分级微震（五档图案 / 静音不震 / 无 API 静默跳过 / forAction / 看牌去重）vm 真跑；底池蓄势呼吸（`isBigRaise` / `potAnticipateDelay` / `potAnticipate`、大额加注与比牌前 1 秒两处触发、判定即收、减弱动效）；单机 AI 人设短表情（五人设 `AI_REACT_EMOJI`、`aiReactPlan` 冷却与文字让位、`aiReactEmoji` 真跑、比牌赢 / 道具命中接线）；本地高光战绩（`Career` 单局最高 / 豹子 / 最长连胜记账与 `zjh-career` 持久化、旧存档兼容、脏数据钳位、`isLeopardHand`、高光行只嵌首页）；版本与 sw 同步 |
| [`prop-arc-v7610.test.mjs`](prop-arc-v7610.test.mjs) | 8 | v7.6.11 扔道具抛物线回精「大道至简」（文件名保留 v7.6.10）：头像中心锚点回退、二次贝塞尔拱顶与 cy 钳位、取点不变；vm 真跑 flyProp 只建 1 个道具节点、15 帧 / 920ms / 缓动 cubic-bezier(.22,.65,.28,1) / 缩放 0.95→1.15→0.94 / 顺方向旋转 / 全程无透明淡出；0 虚线弧·拖尾·细环·微粒节点且节点/样式/色表集中归零；减弱动效直达落点；毛玻璃规则不回退；版本与 sw 同步 |

## 八、部署与双入口核验

| 文件 | 用例 | 覆盖内容 |
| --- | ---: | --- |
| [`mirrors-v780.test.mjs`](mirrors-v780.test.mjs) | 9 | v7.8.0 双入口一致性核验脚本 `scripts/check-mirrors.mjs`：默认入口与 README 一致、零第三方依赖、版本提取、`compareMirrors`（一致 / 仅 Last-Modified 不同不算漂移 / 内容漂移 / 某侧取不到）、本机双 HTTP 服务真跑 CLI（一致退出 0、漂移退出 1、缺文件退出 2、`--json`、请求带 `Cache-Control: no-cache`）、`docs/deploy-cloudbase.workflow.yml` 模板含三个 Secret 与静态文件清单 |

## 九、音频复活（v7.8.1）

| 文件 | 用例 | 覆盖内容 |
| --- | ---: | --- |
| [`audio-revive-v781.test.mjs`](audio-revive-v781.test.mjs) | 9 | v7.8.1 移动端来电 / 切后台后音频复活：`AudioFX` resume 挂起 1500ms 超时解锁与跨 ctx 旧回调隔离、卡在 interrupted 手势 800ms 后重建新 ctx（保留 enabled / vol / ambienceOn、旧音景停止、新音景属于新 ctx）、2.5s 重建冷却不连环重建、假 running 冻结时钟 500ms 看门狗重建一次且健康时钟不动手、旧 ctx statechange 被忽略、`Voice.revive()` 仅在 Voice.on 时恢复 actx / 重播暂停音频 / 失败静默，以及六个入口接线 |

## 十、第一局发牌音频（v7.8.2）

| 文件 | 用例 | 覆盖内容 |
| --- | ---: | --- |
| [`first-deal-audio-v782.test.mjs`](first-deal-audio-v782.test.mjs) | 9 | v7.8.2 第一局发牌没声音：异步 resume ~40ms 期间 0 个噪声源启动，恢复后 6 次洗牌 + 18 次发牌 + click 全部补播且错峰延迟保留（最大 t0 1.36→1.32s）、有界队列上限 48 丢最旧、超过 1.5s TTL 丢弃、0.4s 后 t0=0 旧排程丢弃而 t0=1.0 仍在 0.6s 补播、180ms 安全检查补播、静音 `setEnabled(false)` 清空队列、`document.hidden` 不入队、`#btn-start` 先 `AudioFX.revive(true)` 再 `click()`、旧单槽重试已移除；另守邀请主按钮「复制邀请链接」与 toast「邀请链接已复制」（`▾` 选文案弹层文案不动） |

## 十一、互动文字气泡（v7.8.3）

| 文件 | 用例 | 覆盖内容 |
| --- | ---: | --- |
| [`chat-bubble-center-v783.test.mjs`](chat-bubble-center-v783.test.mjs) | 6 | v7.8.3 打字互动文字气泡不居中：375×667 实测障碍回归（15 字气泡与箭头严格正对手牌中心、不再被两侧邻座名牌挤偏 27px）、短气泡居中、零重叠候选仍完全避让、全被挡 topOnly 不翻面仍居中、贴边钳位、`.seat .bubble.chat` 文字居中与 `bestClear \|\| bestBase` 接线 |

## 十二、v7.8.4 四项打磨

| 文件 | 用例 | 覆盖内容 |
| --- | ---: | --- |
| [`polish-v784.test.mjs`](polish-v784.test.mjs) | 7 | v7.8.4 四项：① 打字气泡 `word-break:normal + overflow-wrap:anywhere`、`.spec-bubble` 居中换行不截断；② `.seat .bubble` 合并去重 + 最小级联求值器三档（375×667 / 1280×800 / 844×390 fine）验证 padding / max-width / 主题 / 字号零漂移；③ `Voice.attachStream` 复用 `AudioFX.ensure()` ctx / AudioFX 不可用才自建 / `off()` 不 close 共享 ctx / `revive()` 跟随重建；④ 宽短横屏 fine-pointer 媒体块、首页与牌桌/结算条紧凑值、coarse `.rotate-lock` 与竖屏红线不动 |

## 十三、v7.8.6 开房页三修与全局防误触

| 文件 | 用例 | 覆盖内容 |
| --- | ---: | --- |
| [`lobby-and-touch-v786.test.mjs`](lobby-and-touch-v786.test.mjs) | 9 | v7.8.6 五项手机实测：① 座位 × 按钮 `top:50% + translateY(-50%) + min-height:0` 使 42/44/46/54/56px 胶囊中心偏移恒为 0（旧规则偏心）；② 点 × 移除单人仍免确认免 toast（v7.5.38 红线）；③ 复制邀请链接 / 选文案手势内先 `AudioFX.revive(true)` 再 `click()` 后 `copyText`，不重复响、haptic/toast 保留；④ 解散房间确认弹层 vm 真跑（文案 / 取消 ghost / 解散 danger / 取消与遮罩 Esc 不解散 / 解散才 `dissolveRoom` / 非房主不弹确认）与接线；⑤ `html,body` 全局禁选中+输入区恢复、`touch-action:manipulation` 与抽屉 pan-y / 手牌 PTT none、viewport 不加 `user-scalable=no`、`installTouchGuards` 行为与连点 10 次照常触发 |

## 十四、v7.8.7 换座动画统一旋转 + 克隆体不裁名牌胶囊

| 文件 | 用例 | 覆盖内容 |
| --- | ---: | --- |
| [`seat-swap-v787.test.mjs`](seat-swap-v787.test.mjs) | 7 | v7.8.7 换座两修：① `.swap-ghost` 去 `contain:layout paint`（118px 座位盒不裁 168px 名牌胶囊左右 25px 溢出）；② `wrapDelta` 最短弧 (-π,π] 且 ±180°（含浮点误差）统一顺时针；③ 真跑 `playSwapAnim`：最上↔最下我与对家原地不插克隆、其余 4 人同向顺时针半圈（终帧精确落位、950ms、零来回）、旁人互换最短弧、我↔邻座 5 人同向逆时针、减弱动效直达；④ 零缩放 / 140ms 交叉淡化 / WAAPI / 兜底清理 / 两路接客保留 |

## 十五、v7.8.8 同槽位轮换统一「平滑收起 → 弹出」

| 文件 | 用例 | 覆盖内容 |
| --- | ---: | --- |
| [`slot-pop-v788.test.mjs`](slot-pop-v788.test.mjs) | 8 | v7.8.8 同槽动效：共享 `slot-tuck-out`（160ms）/`slot-pop-in`（240ms 弹簧）关键帧与渐近线；气泡/牌型胶囊/已亮牌胶囊三处接线；减少动效即时切换；`slotTuck/slotPop/tuckSlotLabel` 真跑；`attachBubble` 旧气泡先收 150ms 再弹与接管；到期 `_slotPopBack` 回场 |

## 十六、v7.8.9 左右边座对齐 + 气泡黑色小箭头修复

| 文件 | 用例 | 覆盖内容 |
| --- | ---: | --- |
| [`side-align-arrow-v789.test.mjs`](side-align-arrow-v789.test.mjs) | 2 | v7.8.9 两修：① 边座整组 `--edge-dx`（cards/plate/牌型胶囊/药丸同轴、10/6/8px 三档、375 视口不裁、旧 plate-only 偏心复算）；② 落位气泡箭头只认 `--arrow-x`，旧 `pos-tl/tr/tc.has-hlabel` 箭头偏移全部 `:not(.placed)`，根因数值复算（-46px / 82px 游离黑三角） |

## 十七、v7.8.10 结算条元素尺寸统一

| 文件 | 用例 | 覆盖内容 |
| --- | ---: | --- |
| [`result-strip-uniform-v7810.test.mjs`](result-strip-uniform-v7810.test.mjs) | 4 | v7.8.10 结算条：第几局胶囊 / 净胜筹码 / 连胜胶囊 / 偷池胶囊共用同一高度/字号/行高/内距/圆角/垂直居中；净额极性色 + 900 字重保留；≤640/≤380/≤340 三档统一变量与旧覆盖清理；375/320 单行预算复核 |

## 十八、v7.8.11 亮牌整手可点

| 文件 | 用例 | 覆盖内容 |
| --- | ---: | --- |
| [`tap-cards-reveal-v7811.test.mjs`](tap-cards-reveal-v7811.test.mjs) | 4 | v7.8.11 亮牌整手可点：`bindRevealCards` 真跑（手牌点击/胶囊守卫/Enter-Space/空守卫）；亮牌资格在位 `.cards.tappable.reveal-ready` + role/aria 接线与资格口径；`.reveal-tag` 兄弟结构与不双触发；指针/按压样式无新增动画 |

## 十九、v7.8.12 长按看牌（280ms）

| 文件 | 用例 | 覆盖内容 |
| --- | ---: | --- |
| [`hold-to-peek-v7812.test.mjs`](hold-to-peek-v7812.test.mjs) | 5 | v7.8.12 长按看牌：vm 真跑 280ms 到点翻牌一次/松手不重复/补发 click 被吞；轻点不翻牌且限频 2.2s 轻提示「长按看牌」；pointerleave/cancel/移动>10px 取消、≤10px 抖动仍有效、右键忽略、contextmenu 阻止；文案/aria/微震只走 doAction peek/键盘与亮牌保留；压牌与金线进度样式、减弱动效关压牌与动画 |

## 二十、v7.8.13 8 人桌气泡跑偏与拥挤

| 文件 | 用例 | 覆盖内容 |
| --- | ---: | --- |
| [`bubble-8p-v7813.test.mjs`](bubble-8p-v7813.test.mjs) | 5 | v7.8.13 8 人桌气泡：375×667 真实几何复现中线位表情气泡侧翻压底池（旧 38×28）；`pot:true` 底池硬禁区零重叠不存在时也只在不压池候选里选位（两侧对称）；收紧后表情 32×20 可零重叠站在手牌上方 + 2 行聊天 30vw 不压池；`placeBubble` 整块底池障碍接线与 `--arrow-x` / `slot-pop-in` / `topOnly` 保留；7-8 人桌窄屏专属样式（5-6 人与桌面不动） |
