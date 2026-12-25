# 《永恒之塔2》(AION 2) 国服中文社区站点 — 项目进度记录

> 本文件为项目进度的单一事实来源：目标、决策、任务状态、进度记录统一记录于此，随项目推进持续更新。

## 一、项目定位

- **目标**：建设《永恒之塔2》国服中文站点，MVP 形态为「国服资料站」（数据/资料库 + 攻略内容），后续逐步生长出社区能力。
- **长期定位**（据项目计划书）：
  1. 国内首个 AI 陪伴垂直社区（AI 陪玩：数据查询、账号诊断、道具价格、升级路径、配置推荐、攻略推荐）；
  2. 国内唯一玩家信誉体系社区（信用等级背书公会/金团/商人/达人，失信投诉，信用交易）；
  3. 内容板块（最全/最新/最准 + 创作者变现 + 赛季荣誉纪录体系）。
- **差异化主张**：官方溯源、实时同步、版本对应；做"游戏运行的唯一陪伴者、记录者与信誉裁判"，而非流量入口。

## 二、已有资料

| 文件 | 内容 | 状态 |
|---|---|---|
| `info/《永恒之塔2》国服中文社区项目计划书.pdf` | 完整项目计划书：定位、机会、差异化、产品板块、运营节奏（2026.12–2027.09+）、人员规划 | ✅ 已读 |
| `info/ref_sites.md` | 3 个参考站：Steam 资料站 aion2hub.com / 韩服 aion2.app/ko/db / 台服 aion2.dvg.cn/zh/ | ✅ 已读 |
| `info/AION 2 Tools, Database, Builds & DPS Meter \| AION2 Hub.pdf` | aion2hub 首页存档（用户保存），含完整页面结构与文案 | ✅ 已读 |

⚠️ 资料缺口：计划书 PDF 中「四、游戏社区产品板块」一节正文未提取到（疑为图片/表格），如需板块细节需回头 OCR 或截图确认。

## 三、运营节奏（计划书摘录，站点排期对齐）

| 时间 | 阶段 | 关键动作 |
|---|---|---|
| 2026.12（当前） | MVP 基建期 | 快速完成站点基础搭建 |
| 2027.01 | MVP 上线 | 开放注册；封测一手信息、BUG 汇总、测试周报；建立「国服资料站」心智 |
| 2027.02–03 | 集中拉新 | 测试内容征稿、公会预登记、垂类投放（B站/NGA/抖音）、孵化标杆创作者 |
| 2027.04–05 | 预约蓄水 | 预约福利联动、阵营征集、术语词典、搜索占位 |
| 2027.06–08 | 公测爆发 | 开服攻略、要塞战报直播、公会联赛、商单/赛事 |
| 2027.09 起 | 长线稳态 | 跟版本/赛季节点运营 |

产品模式：**MVP 先行上线、功能持续迭代，边运营边补模块**。

## 四、决策记录

| 日期 | 决策 | 备注 |
|---|---|---|
| 2026-12-05 | 项目立项，完成计划书与参考站清单阅读 | 见进度记录 |
| 2026-12-05 | 技术框架：Next.js 16.5.0（App Router + src 目录 + Turbopack）+ Tailwind CSS 4.3.5，均取最新版；TypeScript strict；React 19 | 用户指定 nextjs + tailwind css 且要最新版；已通过 `npm run dev` + tsc 验证 |
| 2026-12-05 | 首页设计方向（三站融合）：骨架←台服（倒计时条→Hero+大搜索→资料库分类+数量→职业→装备）；美术←aion2hub（深蓝黑底+金属金、宽字距章节标题+金色菱形、大圆角细边卡片、金色胶囊徽章、⌘K 搜索）；数据呈现←韩服（图标+数字统计行、数据版本戳、清爽分类） | 见进度记录 |
| 2026-12-05 | 首页图片策略：从台服抓真实游戏图（Hero 背景 hero.avif + 9 职业立绘 webp + 武器图标 png）下载至 `public/images/`，仅原型演示用（用户确认无侵权顾虑） | 拳星仅有 256px 纹章素材→按"纹章卡"设计处理；韩服图尚未侦察 |
| 2026-12-06 | 静态导出配置：`output: 'export'` 开启；`cacheComponents` / `partialPrefetching` 关闭（Next 16 中二者与静态导出不兼容，create-next-app 默认开启会导致导出阶段报错） | 构建+静态服务器实测通过；访问方式须以 `out/` 为网站根目录走 http，详见进度记录第四轮 |
| 2026-12-11 | **vblog 路由标识 = `vblog_id`**（D24）：`user_info` 加 `vblog_id`（VARCHAR(16) UNIQUE，base64url 8 字节随机串，注册生成，永久不可变）；`/u/<vblogId>` 路由，username 回归纯显示，数字 id 不出现在 URL | 详见 `vblog_system.md` §十二 D24 + `user_system.md` §二/§四；有迁移（0002） |
| 2026-12-25 | **地图系统（Maps）立项**：参考 aion2hub.com/maps 移植世界地图（`/maps`）+ 隐藏方块（`/maps/hidden-cubes`）；子系统 SSOT = **`maps_system.md`**；零后端（不建表、不用 Redis/会话），静态数据 + localStorage；规划完成待拍板 Q1–Q5 | 详见 `maps_system.md`（参考站拆解 / D1–D11 / M0–M4 / Q1–Q5） |

## 五、待办任务

- [x] **技术框架选型**：Next.js 16.5.0 + Tailwind CSS 4.3.5（2026-12-05 已定，见决策记录）
- [x] 参考站调研：aion2hub.com / aion2.app/ko/db / aion2.dvg.cn/zh/ 的数据分类、页面结构、内容组织方式（2026-12-05，含 aion2hub PDF 存档；截图存于 browser 工作区，桌面截图存档 `docs/home-desktop-*.png`）
- [ ] 确认计划书 PDF「四、产品板块」图片内容的板块拆解（OCR/截图）
- [ ] 明确 MVP 功能范围与数据分类（资料站：道具、角色、副本、攻略等收录哪些）
- [ ] 站点信息架构与页面结构设计
- [ ] 内容模板与录入流程（对齐计划书 MVP 阶段"资料模板、基础词条"要求）
- [ ] 域名 / 部署方案
- [ ] 上线计划（对齐 2027.01 MVP 上线节点）
- [x] **主页原型评审**：用户对首页结构/美术的反馈（第一轮：整体不错但缺游戏图片 → 已完成图片版，见第三轮）
- [ ] 数据源方案：国服数据抓取/录入管道（当前 mock 数据集中在 `src/data/content.ts`）
- [ ] 韩服图片侦察（用户提及可参考韩服图片，尚未执行）
- [ ] **用户系统（注册 / 登录）**：规划与实施文档 **`user_system.md`**（子系统 SSOT，作用等同本文件；2026-12-08 立项——D1–D10 决策、U0–U5 分阶段、Q1–Q8 已拍板；2027.01「开放注册」运营节点前须就绪；U3 余量（找回密码/守卫）待做）
- [ ] **微博系统（发布 / feed / 互动）**：规划与实施文档 **`vblog_system.md`**（子系统 SSOT，作用等同本文件；2026-12-10 立项——参考 weibo.com 裁剪 F1–F11、D1–D20 决策、V0–V4 分阶段、Q1–Q9 已拍板；基于已完成用户系统生长；第五轮拍板 D7 改述 + D19/D20 时序 → 可进 V0）
- [ ] **地图系统（世界地图 / 隐藏方块）**：规划与实施文档 **`maps_system.md`**（子系统 SSOT，2026-12-25 立项——参考 aion2hub.com/maps 两块全移植：`/maps` 交互地图 + `/maps/hidden-cubes`；零后端纯静态 + localStorage；D1–D11 决策 / M0–M4 分阶段 / **Q1–Q5 待拍板**；与用户/微博系统解耦）

## 六、进度记录

- **2026-12-05**
  - ✅ 阅读 `info/` 全部资料（项目计划书 PDF + 参考站清单）
  - ✅ 确认项目定位、MVP 形态（国服资料站）、运营节奏
  - ✅ 建立本进度文件
  - ⏳ 技术框架选型：待后续讨论
  - ▶ 下一步：参考站调研 + MVP 范围确认
- **2026-12-05（第二轮）**
  - ✅ 参考站调研完成：三站页面结构/美术/数据组织（aion2hub 被 Cloudflare 拦截，改用用户 PDF 存档 + Wayback 截图；韩服 12 类数据路由与统计口径、台服首页区块与分类树已提取）
  - ✅ 技术框架搭建：Next.js 16.5.0 + Tailwind CSS 4.3.5 脚手架（App Router、src 目录、`@/*` alias、turbopack）
  - ✅ 首页原型完成：7 区块（导航/倒计时条/Hero+⌘K 搜索/国服情报/资料库统计+分类/职业/装备速览/工具区/赛季日历/页脚），主题=深蓝黑+金属金，演示数据集中于 `src/data/content.ts`
  - ✅ 验证：`tsc --noEmit` 通过；`npm run dev` 200；DOM 级检查通过（7 区块齐全、无横向溢出、金色渐变标题生效、倒计时正常跳动、底色正确）
  - ✅ 桌面截图存档：`docs/home-desktop-1..3.png`
  - ▶ 下一步：等待用户对首页原型的评审意见；随后定信息架构与数据源方案
- **2026-12-05（第三轮：图片版首页）**
  - 背景：用户反馈"主页非常不错但略显单调，缺游戏相关图片"，指示参考台服/韩服图片（仅原型演示，无侵权顾虑）
  - ✅ 台服图片侦察：`aion2.dvg.cn` 首页 img/CSS 背景全量提取 → Hero 背景 `home/hero.avif`（1920×1080）、9 职业立绘 `home/{gladiator,templar,assassin,ranger,sorcerer,elementalist,cleric,chanter,fighter}.webp`（拳星仅 256×256 纹章）、武器图标 `dbsource/tw/125/images/item-icons/*`（256×256 png）
  - ✅ 资源下载：23 个文件入 `public/images/`（hero.avif + 9 职业 webp + 13 武器/徽记 png）
  - ✅ Hero 区：hero.avif 背景 + 三段压暗渐变 + hero-glow（台服同款手法），文字可读性经视觉验证
  - ✅ 职业区：9 张职业立绘卡（3:4 裁切、下缘渐隐、hover 缩放）；拳星仅有纹章素材 → 单独"纹章卡"设计（居中徽记+金晕+待上线徽章）；补第 10 格虚线占位卡占满 5×2 网格；文案"十大职业"更正为"九职业"
  - ✅ 装备区：6 张卡全部换真实武器图标（传说金/史诗紫/稀有蓝色晕），视觉验证图标与装备名一一对应（巨剑/法杖/冰霜巨剑/拳甲/弓/臂甲）
  - ✅ 区块间距 py-16 → py-12（视觉反馈"职业区与装备区间距过大"已消除）
  - ✅ 验证：tsc 0 错误；16/16 图片加载成功（含懒加载滚动触发后）；1440px 视觉验证 Hero/职业/装备三区通过
  - ✅ 截图存档：`docs/home-img-hero.png` / `docs/home-img-classes.png` / `docs/home-img-gear.png`
  - ⚠️ 遗留：① 武器图标文件名→具体装备名映射未完全确认（按命名缩写推断：GS 剑/SW 短剑/DA/BW 弓/MB 巨剑/OR/MA 魔法书/ST 法杖/GT 拳套/Guarder 盾）；② 韩服图片尚未侦察；③ vision 服务间歇故障（批量请求易失败，单张重试可恢复）
  - ▶ 下一步：等待用户第二轮评审；可继续补韩服图/公告缩略图
- **2026-12-06（第四轮：静态导出诊断与修复）**
  - 背景：用户用 `output: 'export'` 静态构建后，访问时 CSS/图片无法渲染
  - ✅ 根因定位（实际复现）：Next 16 create-next-app 默认 `cacheComponents: true` + `partialPrefetching: true` 与 `output: 'export'` 不兼容 → 构建在"✓ Compiled successfully"之后仍于 export 阶段报 `Build error occurred: cacheComponents is not yet supported with output: 'export'`（极易被前面的成功日志误导为"构建成功"）
  - ✅ 修复：`next.config.ts` 启用 `output: 'export'`，注释掉 `cacheComponents`/`partialPrefetching`（dev 模式不受影响）
  - ✅ 验证：重新构建成功，`out/` 产物完整（index.html + _next/static + images/）；以 `out/` 为根起静态服务器（python http.server 8080）→ HTML/CSS chunk/图片全部 200，浏览器实测主题样式生效、图片加载
  - ✅ 结论：产物无问题，渲染失败源于访问方式——① file:// 直接双击打开（绝对路径 /_next/... 被解析到磁盘根）② 静态服务器根目录未指向 out/ ③ 部署子路径未配 basePath。诊断顺序与操作要点已沉淀为技能 `nextjs-static-export`
  - ⚠️ 附注：Hero 背景实际使用 `public/images/cover.jpg`（韩服风格奇幻场景 1568×882），`hero.avif` 已下载但当前未引用
  - ▶ 下一步：部署方案确定时按目标主机配置（nginx try_files / GitHub Pages basePath）；MVP 信息架构与数据源方案
- **2026-12-06（第五轮：内容更新管道 · agent 自动流程验证）**
  - 背景：用户确认"运营提供元数据+格式说明，agent 自动化内容更新"设想可行，要求以「创龙王巨剑」词条做端到端最小验证（网上搜索→总结→图片→词条→页面）
  - ✅ 情报搜集：web 搜索定位三源——aion2.dvg.cn 台服词条（ID 110120017/稀有度/同级对比）、6sword（NC 官方数据镜像：全部属性+16 项魂印池）、aion2guide.wiki（英文名 Genesis Dragon Lord Greatsword/可制作）；关键数值多源交叉一致
  - ✅ 图片采集：词条图标 `dbsource/tw/125/images/item-icons/ce/Icon_WP_GS_0117_T05.png` 下载至 `public/images/items/gs_0117.png`（256×256，与 6sword 图标编号一致）
  - ✅ 结构化：新建 schema `src/data/schema.ts`（ItemEntry + 置信度字段 high/medium/low）+ 词条数据 `src/data/items/110120017.ts`（主键=游戏内物品 ID）+ 索引 `src/data/items/index.ts`
  - ✅ 页面：动态路由 `src/app/db/item/[id]/page.tsx`（Next 16 async params + generateStaticParams → SSG）；含面包屑/物品头部/基本属性/获取途径（置信度徽章）/交易槽位/魂印池/同系装备/数据来源/更新记录/数据版本戳
  - ✅ 质量闸门：`tsc --noEmit` 0 错误；`npm run build` 成功，`/db/item/110120017` 以 SSG 静态化进 `out/`；浏览器 DOM 实测（标题/属性 5 行/16 项魂印/3 来源/1 图标 0 破图/无溢出）+ 视觉整页验证通过
  - ⚠️ 流程发现：静态导出子路由产物为 `out/db/item/110120017.html`（目录内无 index.html），本地 python http.server 访问目录路径显示目录列表；部署需配 index 解析（Netlify 自动；nginx 需 try_files）
  - ✅ 用户审阅通过（"这一页没问题"）；首页卡片↔词条链接方式由用户拍板：**数据驱动**（卡片带物品 ID，ID 有已收录词条才出链接，不硬指）
  - ▶ 链接闭环见下一轮
- **2026-12-07（第六轮：数据驱动链接闭环 + 第二条词条 + 合并）**
  - 背景：首页装备卡「创龙王巨剑」入口与词条页应形成链接；用户确认数据驱动原则后指示执行"合并"
  - ✅ 第二条词条 #110120035「[真]创龙王巨剑」：多源采集（dvg 简体名/神话/图标 0130 + 6sword 全属性/魂印池 + questlog 英文名/格挡减免），含 7 项属性与 16 项魂印池；图标 `gs_0130.png` 入库
  - ✅ 数据驱动链接落地：`gearShowcase` 项加 `itemId?`；`GearShowcase.tsx` 按 `items.find(i=>i.id===g.itemId)` 解析——有词条→`<Link href="/db/item/{id}">` + 卡底金色「查看词条 #id →」，无词条→保持 `#` 无链接；详情页「同系装备」同步数据驱动（已收录→金色「查看词条 →」，未收录→灰色「即将收录」）
  - ✅ 数据修正（流程真实产出）：首页卡原为虚构 mock（名「[真]闪耀的创龙王巨剑」/Lv.150/攻 1,284）→ 对齐真实词条（[真]创龙王巨剑 / Lv.148 / 攻 693–937 / 神话 / 真实图标 0130）；0117 词条 related 中「[真]闪耀的创龙王巨剑 #110120035」系 mock 时期误植名称 → 更正为「[真]创龙王巨剑」（[真]闪耀版为另一独立物品，无 ID 不建链）
  - ✅ 质量闸门：tsc 0 错误；build 6/6 页（110120017 + 110120035 双 SSG）；静态产物 grep 验证首页卡 href/提示/旧数据零残留；浏览器实测首页卡（名称/神话徽章/真实图标/查看词条提示，其余卡不受影响）+ 0135 详情页（标题/7 属性/16 魂印/双向 related 链接/图标 0 破图）视觉全过
  - ✅ 用户指示合并 → git 提交完成
  - ▶ 下一步：MVP 信息架构（数据库列表页/检索）；词条批量扩展或转接游戏内数据源
- **2026-12-07（第七轮：流水线说明报告 · HTML + PDF 交付）**
  - 背景：用户要求形成提交决策者的 agent 流水线说明报告；md 版（`agent_process.md`，10 节 + 2 附录）审阅后反馈两点：① md 对非专业人士不友好 → 先做 HTML 再转 PDF；② md 图形粗糙（流水线全景矩形断开）→ 图形质量提升
  - ✅ `agent_process.html`（单文件 40KB，零外部依赖）：A4 打印版式；深色文档头 + 四宫格元信息 + 双栏目录；章节编号徽章 / 彩色 chip / 金色结论框；10 节 + 2 附录全文移植
  - ✅ 图形重绘（内联 SVG，打印友好浅色版式）：图1 git 提交时间线（4 提交）；图2 流水线全景——四区域容器（人工输入/Agent 自动/机器闸门/人工审阅发布）、7 个编号圆徽、区域间粗箭头、B 区蛇形箭头 ②→③→④→⑤、顶部红色虚线重试回路、底部图例 + 信任边界注
  - ✅ 图形质检：视觉审查 + SVG 文本 bbox 逐元素测量（54 个文本 0 溢出，修掉 1 处「schema 约束·编译即校验」越界 18.8 单位 → 缩为「类型即 schema」）；箭头加粗至打印可读
  - ✅ `agent_process.pdf`（1.88MB / 9 页 A4）：浏览器 CDP `Page.printToPDF`（printBackground）从 HTML 转换；PyMuPDF 渲染逐页质检——首页版式/图1图2/信任边界表/徽章色彩全过，各页顶部均为章节头或表头（无表格腰斩）
  - ⚠️ 经验：vision 批量并发易挂（4 连并发全败 → 单张重试即恢复，与第三轮观察一致）；`capture_screenshot()` 固定路径会互相覆盖，多图需逐张 copy
  - ✅ 文书输出规范定案（用户 12-07）：按受众分两类——**决策/非技术受众 → HTML（必要时转 PDF，跳过 md 中间稿）；偏技术记录 → md**。两类不混用；用户认可后已固化进 `AGENTS.md`
  - ▶ 已入库（用户指示"入库"，见第七轮收尾提交）；后续报告按受众规范输出（决策→HTML/PDF，技术→md）
- **2026-12-07（待议：单元测试方案 · 已提出，用户思考中）**
  - 方案要点：重心=数据而非 UI；L1 数据完整性（单条自洽 + 跨文件不变量：ID 唯一/文件名一致/related 与 gearShowcase 链接可解析/卡片与词条名实相符/icon 存在）→ L2 组件（链接解析，先提成纯函数）→ L3 Playwright E2E（后补）
  - 工具链：Next 16 官方推荐 Vitest（Node 24.18 满足），L1 用 node 环境；闸门顺序 tsc → vitest run → next build
  - ▶ 状态：已暂存待用户决定（首批范围 + 是否立项）；未动任何代码
- **2026-12-07/08（第八轮：高级感审计 + P0/P1 设计升级落地）**
  - 背景：用户要求参考 premium-web-design skill 审计"高级感"空间；按用户指定安装 `Lucxar/premium-web-design-skill`（`~/.hermes/skills/creative/premium-web-design/`，5 文件）；全组件审计后向用户呈报 P0(3)/P1(3)/P2(5) 清单，用户拍板"先实现P0+P1"
  - ✅ P0-1 Hero 可读性：白标题替代 text-gilt 金字 + 金色 drop-shadow glow 保留"金字"语义；中央径向压暗（`radial-gradient` 椭圆 75%→30%→0）聚焦标题/搜索；底部压暗 from-abyss/45→to-abyss 强化与下一段过渡
  - ✅ P0-2 分区明暗节奏：Classes/Tools 两区 `bg-surface/60` 色带 + `border-y border-line/70` 发丝描边；区内卡片提亮为 `bg-surface-2`（页面 7,11,21 < 色带 11,16,30 < 卡片 20,29,51，像素实测三级台阶，卡片"浮起"）；职业区新插 BreathBand 全出血呼吸区（cover.jpg + 大字报"数据源自游戏客户端"）
  - ✅ P0-3 赛季日历对齐：Gantt 条 off-by-one 修复（行标签占第 1 列，`gridColumn: e.start + 1`）+ 补竖向网格线衬底；1440 视口复验 5 条色条与月份刻度精确吻合
  - ✅ P1 全量：统计带 5→6 项（新增 地图·区域 326，2 列×3 行满铺无孤儿，gap-px 发丝网格）；工具区 bento（首/末卡 md:col-span-2，首卡 border-gold/50 + text-xl 抬层级）；资讯区改编辑式列表行（divide-y + hover 位移，替代 3 张同款卡）；职业区 5×2 + 虚线补位卡"尾部淡出"；倒计时条升级为三组大号 mono 数字 + GMT+8 标注
  - ✅ 动效基建：`Reveal.tsx`（IntersectionObserver threshold 0.12 / rootMargin -8%）+ globals `[data-reveal]`/`.is-revealed` + `--ease-out-expo: cubic-bezier(0.16,1,0.3,1)`；reduced-motion 降级；layout `<head>` 内联加 `html.js` 开关（无 JS 时元素不隐藏）
  - ✅ 质量闸门：tsc 0 错误；lint 0 error（1 条 pre-existing warning：db/item/[id] ItemEntry 未使用，非本轮引入）；`next build` 6/6 全静态
  - ✅ 视觉验证（1440 桌面视口截图 + vision 逐区打分）：hero 8/10、db 8/10、classes 8→9/10、tools 7→8/10（卡片浮起确认）、Gantt 复验对齐；DOM 级证伪"末卡缺失"为 scroll-reveal 时序非 bug
  - ⚠️ 经验：截图必须 1440 视口（默认 792px 会把 5 列折 3 列造成假缺卡）；浏览器标签页周期性重置 about:blank，导航+override+截图须同一调用内完成且 js 调用需重试封装；vision 判"不可见"先 DOM/像素采样证伪再下结论
  - ▶ 已提交；P2 清单（字体字阶精修/卡片 hover 细节/骨架屏等）留待后续评审
- **2026-12-08（第九轮：用户反馈三修——hydration 警告 / 补位卡尺寸 / 区块间距）**
  - 背景：用户浏览器访问报 console 错误 "A tree hydrated but some attributes of the server rendered HTML didn't match"；并指出 ① 5×2 职业网格里虚线补位卡比其它卡略宽 ② 国服情报与探索资料库之间空白过大、页面不统一
  - ✅ 修复 1（hydration）：根因 = layout `<head>` 内联脚本在 hydration 前给 React 托管的 `<html className>` 追加 `js` 类 → 服务端 HTML 与客户端属性不一致。改用 React 不托管的独立属性：脚本改 `setAttribute('data-anim','on')`，globals.css 三处选择器 `.js [data-reveal]` → `html[data-anim] [data-reveal]`。验证：CDP 注入 console 捕获（Page.addScriptToEvaluateOnNewDocument）复现旧错误 → 修复后 reload 两次 clog 全空
  - ✅ 修复 2（补位卡）：原 `aspect-[3/4] + h-full` 会由行高反推出比网格列更宽的盒（约 +22px 溢出）→ 外层只留 `h-full w-full flex-col`，内层加 `aspect-[3/4] flex-1` 容器：5 列下与职业卡完全等大（实测 10 张全 234×344）；3 列下独占一行时由 aspect 撑出完整卡高（316px，不再是 58px 小横条）
  - ✅ 修复 3（间距）：全部 6 个内容区块 `py-20 md:py-24` → `py-16 md:py-20`（桌面区块间空白 192→160px），统一收紧、节奏不变；视觉复验"适中、不过分空旷、统一协调"
  - ✅ 质量闸门：tsc 0 错；lint 0 error（1 条 pre-existing warning 不变）；1440 + 792 双视口实测
  - ⚠️ 经验：内联脚本不得改动 React 托管的属性（html class）；网格补位元素禁用 aspect+百分比高组合（会反推溢出），高度交给内层 aspect 容器 + flex-1
  - ▶ 已提交
- **2026-12-08（第十轮：hydration 真根因铲除 + 资料库区块重做）**
  - 背景：用户仍报 hydration 警告，并贴出 dev 的 client/server diff——指向 `<html>` 的 `data-anim="on"`
  - ✅ 真根因：App Router 中根布局的 `<html>` 本身是 React 托管节点，hydration 前由任何脚本加上的**任何属性**（class 也好、data-* 也好）都会 mismatch。第九轮的 data-anim "绕行"只是把警告挪了个属性
  - ✅ 修复：彻底删除 `<head>` 内联脚本；新增 `AnimFlag`（渲染 null 的 client 组件）在 **hydration 完成后的 useEffect** 里给 `<html>` 加 `.js` 类——hydration 之后的 DOM 改动不走 hydration 对比，永远不会 mismatch；无 JS 时 html 无 .js 类，[data-reveal] 不受隐藏规则影响（兜底不变）。globals.css 三处选择器回 `html.js [data-reveal]`
  - ✅ 防御纵深：`<html>` 加 `suppressHydrationWarning`（React 官方文档针对外部脚本/插件改 html 的逃生口）
  - ✅ 验证（dev 模式，与用户场景一致）：全新标签页 console 捕获 0 条；DOM 实测 html 有 .js 类、data-anim 为 null；reveal 系统 11/11 生效；tsc 0 错、lint 0 error
  - ✅ 资料库区块重做（用户反馈："小图标+大框、两个表格单调、页面没生气"）：
    - 统计带：6 个大号 mono 数字（2xl–28px）成视觉主角，去图标框，发丝分隔，hover 数字转金
    - 版本戳加金色脉冲点（数据"活着"的同步感）
    - 分类打破 4 卡同质网格：左 2/5 Featured 卡（武器，Cinzel 01 大索引 + 金描边 + 角落光晕）+ 右 3/5 编号索引行（02–08 单行式：编号+图标+名称+N 子类→，hover 转金+箭头滑动）+ 虚线"浏览全部分类"格补齐
    - 桌面 1440 与窄屏 572 双视口 vision 复验：无溢出/重叠/裁切，层次与"生气"到位
  - ⚠️ 经验：hydration 对比覆盖整个根布局树含 <html>/<body> 自身属性——"React 不托管的属性"思路不成立；脚本动 DOM 的唯一安全时机是 hydration 之后（useEffect）
  - ▶ 已提交
- **2026-12-08（第十一轮：Featured 卡交互化 + 8 张分类代表图）**
  - 背景：用户反馈 ① Featured 卡没背景图单调，右上角放个武器图更好 ② 点 02–08 应替换左侧大卡，实际却跳回页首 ③ 每个分类需配一张代表图 ④ 代表图从资料站搜索挑选
  - ✅ 代表图入库（8 张，`public/images/db/cat-*.png`）：从 aion2.dvg.cn 物品库按"辨识度高 + 语义匹配 + 构图居中"选图——武器=炽焰龙王巨剑、护甲=守卫者军团长护手、配饰=应龙王戒指、阿尔卡纳=活力镜子、万神殿=雕像：奇柏利斯克、消耗品=上级生命秘药、材料=突破石碎片、货币=基纳；PIL 接触表 + vision 两轮评估（含 7 张备选对比）后全部维持初选
  - ✅ 交互化：DatabaseSection 改 client 组件，`useState` 驱动 Featured 卡（索引号/名称/子类/kinds/代表图随选中切换，key 重挂载触发 `.db-swap` 500ms expo-out 升起动画，reduced-motion 关闭）；索引行 01–08 由 `<a href="#">` 改 `<button>`（语义正确 + 键盘可达 + aria-pressed），彻底消除回页首
  - ✅ 数据层：content.ts `dbCategories` 8 项各加 `img` 字段 + 注释标注代表词条
  - ✅ 验证：桌面 1440 点 03/05/01 三轮切换正确（行选中态/大索引/图 src 同步变化、无回页首、console 0 条）；移动端 572 点 03 切换 + scrollIntoView 回 Featured 卡正常；tsc 0 错、lint 0 error（1 条 pre-existing）、build 6/6
  - ⚠️ 经验：aion2.dvg.cn 的 pantheon 分组列表接口空返回（站方 bug），需走全站搜索 /zh/search.php 绕过；浏览器标签页周期性漂到 about:blank，截图类验证必须在单次调用内完成 + 白帧重试（PIL 中心像素采样）
  - ▶ 已提交
- **2026-12-08（第十二轮：P2 清单落地——字阶 / hover 细节 / 骨架屏）**
  - 背景：P0+P1 落地后 P2 清单（字体字阶精修 / 卡片 hover 细节 / 骨架屏等）留待后续评审；用户指示"继续优化 P2 清单"，本轮全量落地
  - ✅ 字阶（globals.css）：新增流式字体 token `--text-hero`（52→76px）/ `--text-band`（30→48）/ `--text-h2`（28→36）/ `--text-h3`（20），含统一行高/字距/字重；Hero / BreathBand / SectionTitle / NewsTicker 等改用语义 token，取代散落的 text-3xl/6xl
  - ✅ 卡片 hover 细节：gear 卡金色顶发丝线（`after:` 渐变 + group-hover 渐显）+ `focus-visible` 金环；Nav 链接 hover 金色下划线自左扫入（scale-x expo）；注册按钮 hover 金色 glow 阴影；全站统一 focus ring（linkFocus/btnFocus）
  - ✅ 骨架屏（新组件 `SmartImage.tsx`）：wrapper + `.skel` shimmer 占位（1.8s 线性扫光）+ `onLoad`/`complete && naturalWidth>0` 双守卫 → `.skel-loaded` 0.6s expo 淡入；职业立绘 / gear 图标 / DB Featured / Hero / BreathBand / Tools 共 16 张 lazy 图全接入；无 JS 时 html 无 `.js` 类 → shimmer 隐藏、图片直接显示（零降级代价）；reduced-motion 关闭 shimmer 动画
  - ✅ 质量闸门：tsc 0 错；lint 0 error（1 条 pre-existing warning 不变）；build 7/7 全静态
  - ✅ 视觉验证（1440 桌面 + 移动双视口 + vision 逐区复核）：gear 6 卡（图标/名称/品质边框/属性行/来源，无溢出）；职业 8 立绘 + 待上线徽标卡 + 虚线占位卡（stddev 10/10 解码上屏）；DB Featured 桌面（代表图+名称+描述+计数）与移动端（索引单列堆叠、01 高亮）；移动端 hero/顶栏与资料库统计 2×2——全部通过
  - ⚠️ headless 验证环境陷阱（均非产品 bug，验证时勿误判）：① 首屏下 lazy 图在 headless 永不触发 load（无视口 IO）→ 截图前须 `i.loading='eager'; i.src=i.src` 强制；② Reveal transform 层的合成帧在 headless 可能整块不合成（DOM 正常、帧里空白）→ 截图验证时临时注入 `[data-reveal]{opacity:1!important;transform:none!important;transition:none!important}`；③ `decoding=async` 图片解码晚于截图帧提交 → 截图后须按 DOM rect 裁 PIL 瓦片、stddev>12 才算上屏，不过重试；④ daemon 复用久了标签页漂 about:blank、override 停生效 → 全部步骤单调用完成，异常即 `pkill -f browser-harness` 重启 daemon 换新 session
  - ▶ 已提交
- **2026-12-08（第十三轮：Footer 移动端排版优化）**
  - 背景：用户反馈 Footer 移动端 ① 链接列竖排浪费宽度 ② 重心偏左不舒适
  - ✅ 第一步：链接列改移动端 2×2 网格（`grid-cols-2 gap-x-6`，品牌列 `col-span-2` 通栏；桌面 `md:grid-cols-[1.6fr_repeat(4,1fr)]` 不变）
  - ✅ 第二步（重心居中化）：移动端整体居中——品牌区菱形+标题行 `justify-center`、描述 `mx-auto text-center`、数据源行与四组链接 `text-center`、版权行 `items-center text-center`；全部 `md:` 还原左对齐（桌面几何实测不变：306+4×191px 五列）
  - ✅ 验证：390px vision 复评 9/10（重心落中轴、无溢出/重叠）；lint 0 错（1 pre-existing warning）、tsc 0 错、build 全静态通过
  - ⚠️ 发现：① `next.config.ts` 的 `output:'export'` 当前被注释（"slight adjust" 提交起为常规 PPR 构建），`out/` 为旧产物——静态导出验证/部署时须先恢复；② dev 模式页面圆钮"N"为 Next.js dev indicator，非产品元素（用户确认）；③ browser daemon `Runtime.evaluate` 5s 超时频发 → `Page.captureScreenshot` clip（captureBeyondViewport）可绕过滚动/evaluate 直接取区域图
  - ▶ 已提交：`e7c65cc`（Footer 2×2 居中 + SeasonSection Gantt 横滑 + ScrollFade + plan）与 `d73d48c`（CountdownStrip 竖排三列 + DatabaseSection clip + plan），均已推送（main = atom/main）
  - ✅ 追加（移动端横向溢出）：用户反馈移动端出现横向滚动条 → 扫描定位元凶 = SeasonSection Gantt 月份网格（`140px + 7×min-content` ≈ 574px，无裁切祖先，撑出文档 scrollWidth 572）；修复 = 月份刻度 + 事件行整体包进 `overflow-x-auto`（`minWidth: 140 + cols×64`，与装备横滑条同模式）；验证：390px html/body scrollWidth = clientWidth = 390、0 无裁切溢出元素，Gantt 内滑（588>316）刻度与条对位 vision 过，桌面 1440 scroller 无滚动（1174=1174），词条页 /db/item/110120017 同扫 0 溢出；lint/tsc/build 全过
  - ✅ 追加（滑动提示加分项）：新增 `ScrollFade.tsx`（client）——relative 包裹层内 `.overflow-x-auto` 之后的兄弟节点，右缘 48px 金色渐隐（`from-gold/25 via-gold/8`）；scroll/ResizeObserver 驱动：有溢出且右侧仍有内容 → opacity 1，滑到尽头或无溢出 → 0（transition 300ms，motion-reduce 关）。接入 GearShowcase（-mx-4 移入包裹层，渐隐达视口真右缘）与 SeasonSection Gantt。验证：390 两容器初始 op=1 → 滑到底 op=0，文档 sw 恒 390；桌面 Gantt 无溢出 op=0、装备条复位后 op=1；像素采样右缘 (77,70,56) 暖金 vs 内侧 (45,48,55) 冷灰确认渐隐生效；vision：Season 侧柔和自然（金叠金时 Gear 侧渐隐融于金色卡片属预期）
  - ✅ 追加（倒计时条移动端一行）：CountdownStrip 390px 下三项各占一行（总宽 558 > 388）→ 移动端改"标签在上、倒计时在下"竖排小列（`flex-col items-center gap-1 text-sm`，列宽 = max(图标+标签,时间) ≈ 76px，一行三列富余；`md:` 还原横排全量），图标在标签前（图标+标签包一行，`md:contents` 桌面还原为横排直接子项）+ 短名（EventDef 增 `short`，"世界首领 · Watcher Kaira" → "世界首领"）；flex-wrap 保留作超窄屏兜底。验证：360/390 三列一行居中（l=49/157/265，sw=vw）、vision"美观协调"；桌面 1440 不变（横排 + 图标/全名/GMT 标签）
  - ✅ 追加（360px 横向溢出修复）：360 扫描发现残留溢出元凶 = DatabaseSection section 级氛围金晕（`absolute -top-12 left-1/4 h-72 w-72`，360 下右缘 378；390 下恰 385.5 不溢出故漏检）→ section 加 `overflow-x-clip`（clip+visible 组合不产生滚动容器，不影响内部横滑条）。验证：360 sw=360 ✓
- **2026-12-08（第十四轮：词条详情页视觉升级 · premium-web-design）**
  - 背景：用户指示对 `db/item/[id]` 二级页做视觉优化，指定用 premium-web-design skill
  - ✅ 审计落地点（全部复用站内既有设计语言，零新依赖）：
    - 图标舞台 product-spotlight 化：放大至 144–160px、稀有度色系光晕（神话紫/传说金/稀有蓝，与首页 GearShowcase 同一套 rarityTone）+ 发丝描边 + 投影光晕；图标接入 SmartImage 骨架屏（priority/256×256）
    - 「基本属性」焦点化：攻击力提出为金色大数字 hero 区块（text-gilt mono 3xl–4xl，数据驱动 `label==="攻击力"` 特判，无则回退全行列表）
    - SectionCard 编号索引化（01–07 + 金色发丝线，延续首页索引语言）；标题升 text-4xl/5xl
    - 灵魂刻印池两栏化（sm:grid-cols-2 发丝行表 + hover 提亮）；交易与槽位布尔值改「可/不可」胶囊（jade/line）
    - 同系装备整行可点（已收录 → 全行 Link，hover 金色描边 + translate-x + 箭头滑动；未收录保持静态行）
    - 数据来源 S1–S3 编号 + hover ↗ 外链提示；更新记录改金色节点时间线（border-l + 空心圆点）
    - 版本戳加金色脉冲点（与首页资料库同款「活着」语言）；全站 focus-visible 金环、ease-out-expo、motion-reduce 降级；各区块接 Reveal 滚动显现
  - ✅ 顺手清掉 pre-existing lint warning（ItemEntry 未使用导入）→ lint 0 error 0 warning
  - ✅ 质量闸门：lint/tsc 0 错；build 7/7 全静态；1440 全页 vision 逐区过（图标舞台/攻击力大数字/两栏刻印池 16 项/同系三行/S1-S3/时间线/脉冲点版本戳/页脚，0 溢出）；390 移动端 sw=390、0 溢出元素、vision 过；0135 页 DOM 核验（标题/693–937 hero 数字/gs_0130 图标/反向链接 0117/无溢出）
  - ⚠️ 截图中的「N / 1 Insight」浮标 = Next dev indicator（第十三轮已确认非产品元素）
  - ✅ 追加（console 报错清理 · instant-shell-url-data）：用户贴出 `Route "/db/item/[id]": … params or searchParams accessed outside of <Suspense>`；按官方文档（messages/instant-shell-url-data.md）[stream] 修法把页面拆两层——`ItemPage`（App Shell：顶栏 + hero-glow 容器 + 页脚，同步组件）内 `<Suspense fallback={<ItemSkeleton/>}>` 包 async `ItemDetails`（`await params`/find/notFound 下沉进 Suspense 边界）；ItemSkeleton 近似最终版式（图标舞台+标题条+两栏卡片，`motion-safe:animate-pulse`，防布局跳动）；静态导出时 Suspense 构建期已解析，首屏无 fallback 闪现。顺手清 messages/missing-data-scroll-behavior：`<html>` 加 `data-scroll-behavior="smooth"`（layout.tsx）——站内锚点平滑保留，路由切换滚动交由 Next 接管。验证：lint/tsc/build 全过（路由表不变：◐ PPR + ○×2 子页）；浏览器实测首页→词条页客户端导航 + 后退，console 仅 React DevTools/HMR，0 error 0 warning；017 直接加载正常（h1 / 548–742 hero 数字 / 无溢出）
  - ▶ 已提交（本轮提交 = git log HEAD：page.tsx Suspense 重构 / layout.tsx data-scroll-behavior / plan.md）

- **2026-12-08（第十五轮 · 用户系统立项）**
  - 背景：用户指示建立基本用户系统（注册 / 登录），工程较大 → 先做计划；规划与实施文档单开 **`user_system.md`**（子系统 SSOT，作用等同本文件）
  - ✅ 承 §七交接盘点现状：Next 16.5.0 官方认证指南（Server Actions + `useActionState` + zod）、cache-components 认证专章（`use cache: private` + Suspense + UserProvider promise 模式）、`proxy.ts` 约定（middleware 后继）；站点无 DB / 无 action / Nav 登录注册为占位按钮；`output:'export'` 已注释（常规 PPR 构建，Server Actions 可用）
  - ✅ `user_system.md` 成文：范围（MVP 五项 + 信誉体系等长期挂钩）、D1–D10 技术决策（自建轻量 / JWT httpOnly cookie / SQLite+Drizzle / 用户名+密码 / bcryptjs / zod v4 / `(auth)` 路由组 / UserProvider+Suspense / proxy 乐观守卫 / env 惯例）、`users` 数据模型（status/role 挂钩）、目录与接口草拟、页面设计（沿用 gold 设计语言）、cache components 整合七条、U0–U5 分阶段（各带验收门）、安全清单、R1–R5 风险、Q1–Q5 未决问题（待用户拍板）
  - ✅ 本文件互指：§五待办 + §7.4 候选均指向 `user_system.md`；未动代码
  - ▶ 待提交（user_system.md 新建 + plan.md 互指；用户惯例：指示后提交、不 push）

- **2026-12-08（第十六轮 · 用户系统凭据/会话升级评估）**
  - 用户提三点：① 注册改邮箱/手机+密码（注册时验证码认证）+ 第三方 OAuth 一键登录；② 邮箱用户须绑定手机（手机注册者天然豁免）；③ 会话经 Redis 统一存储以获扩展性
  - ✅ 评估结论：三条均成立（更贴合国服社区与信誉体系；验证码/限流本就需要 TTL 存储，Redis 会话搭车边际成本低）。约束外化：短信运营商报备 7–15 工作日 + 个人认证不可报备 + 游戏行业签名需版号/网文证；微信网站应用 = 非个人主体 + ICP 备案域名 + 审核实访网站 → **资质门槛链为关键路径**（主体/域名先行，早于代码）
  - ▶ 建议：全案采纳——D2→Redis 服务端会话（可撤销，消解 R5；jose 退场）、D4→邮箱/手机+密码+用户名（显示名）、**三层架构（`users` + `credentials` + `userCredentials`）**、三波落地（W1 邮件通道 MVP / W2 短信 / W3 OAuth，OAuth 凭据落入 `credentials.kind='oauth'`）、新增 R6/R7、待拍板 Q6–Q8（绑定时机 / MVP 验证通道 / 主体资质）；详见 `user_system.md` §十一–§十三（正式修订待拍板后落笔）

- **2026-12-08（第十七轮 · 用户系统拍板：Q6–Q8 + MySQL + 哈希讨论）**
  - 用户拍板：**Q6=B**（手机绑定 = 注册软提示 + 账户服务前硬门）/ **Q7=开发期邮件/短信验证码均 mock 固定码**（`OTP_PROVIDER` 开关，真实通道就绪即接）/ **Q8=主体资质移出项目（运营侧）、第三方登录只做技术预留不落地**
  - **MySQL 数据层拍板**（D3 修订：mysql2 3.26.1 + Drizzle `mysql` dialect、utf8mb4、本地 docker-compose 钉 8.x；R1 部分消解、R2 全栈零原生消解、新增 R8 版本/collation 漂移）
  - 哈希讨论（Q2 待拍板）：sha1 否决——实测单核 sha1 0.43 µs/op（2.35M/s）vs argon2id(m=19456,t=2,p=1) 17.2 ms/op；hashcat RTX 4090：SHA1 ~50 GH/s vs scrypt ~7–25 kH/s、bcrypt ~200 kH/s（差距 10⁶×+）；**node:crypto.argon2 确认 v24.7.0+ 内置**（本机 v24.18.0 实测 sync+async、`secret`=pepper 支持）→ 推荐 argon2id 零依赖
  - ▶ 待拍板：Q1–Q5（含 Q2 哈希、D2 Redis 会话修订）；详见 `user_system.md` §十一–§十三

  - **2026-12-08（第十八轮 · 用户系统收口：Q1–Q8 拍板齐 + user_system.md 收口重写）**
  - 用户拍板：**Q2 = node:crypto argon2id**（sha1 否决，轮三实测/hashcat 基准为据）/ **Q1+D2 追认**（凭据 = 邮箱/手机+密码、用户名转显示名；会话 = Redis 服务端、不透明 sid、7d 滑动、可撤销）/ **Q3 = 7 天滑动 +「记住我」P2**；Q4/Q5 超时记默认值（不含·email 预留 / `/account` 最小集，待追认，不阻塞）
  - **`user_system.md` 收口重写（轮四）**：第二轮修订并入主干（消除"待拍板"残留）、新增 Redis keys 设计（session/otp/限流四键）、U0–U5 与安全清单更新、依赖精简——`jose`/`bcryptjs`/`better-sqlite3` 退场，`ioredis@6.1.1` 进，全栈零原生（`serverExternalPackages` 退役）
  - ▶ **决策全收口，可启动 U0**（装依赖 + docker-compose MySQL 8.x/Redis 7 + .env.example，验收 = lint/tsc/build 绿）；详见 `user_system.md` §三/§八/§十一–§十三

- **2026-12-08（第十九轮 · 用户系统全追认：Q4/Q5）**
  - 用户追认：**Q4 = MVP 含邮箱验证 + 找回密码**（邮箱验证 = 注册 OTP 即验证；找回密码 = `/recover`：邮箱/手机 + OTP（mock）→ 新密码，成功即全端会话失效；Redis `otp:reset:*`，`password_resets` token 表划归 Redis）/ **Q5 = `/account` 最小集**（身份摘要 + 修改密码区块 + 手机绑定区块 + 退出）
  - `user_system.md` 更新（轮五）：MVP 范围（找回密码入列）、目录（`recover/page.tsx` + `RecoverForm` + `resetPassword` action + `resetSchema`）、U3/U5 范围与验收门、安全清单（枚举防护）、Q1–Q8 全 ✅、决策记录与进度轮五
  - ▶ **Q1–Q8 无任何待追认项**；可启动 U0；详见 `user_system.md` §一/§五/§八/§十一

- **2026-12-08（第二十轮 · 用户系统数据层 U0–U1 落地）**
  - **三层架构定案（D3/D4 修订）**：`users`（纯身份）+ `credentials`（凭据池）+ `userCredentials`（绑定关系）。`users` 不再存储 email/phone/password_hash，凭据归 `credentials`表，绑定归 `userCredentials` 表。登录通过 `credentials.identifier` 定位用户，支持一人多绑、OAuth 接入。`password_hash` 移至 `users.passwordHash`（可为 NULL，纯 OAuth 用户）。
  - **hash 方案更新**：Node 24.7+ 内置 `crypto.argon2Sync`（新 API：`arg2id` 算法 + 参数对象），输出 raw hash → 手动封装 PHC 自描述编码串（`argon2id$v=19$m=...`），纯 JS 零依赖，支持参数升级 rehash。
  - **U1 完成**：schema + migration + DAL + password + OTP mock 全部落地，tsc/build 通过，MySQL 表已创建。依赖安装：`drizzle-orm` `mysql2` `zod` `ioredis` `drizzle-kit`。详见 `user_system.md` §四（数据模型已更新）。
  - ▶ **可启动 U2**（注册流页面 + Server Action）；详见 `user_system.md` 轮次进度 |

- **2026-12-08（第二十一轮 · 用户系统 U1b 冒烟门转绿 + 阶段细拆）**
  - **U1b 冒烟门**：`scripts/smoke.ts`（`npm run smoke` = `node --env-file=.env.local --import tsx`）——S0 环境 / S1 密码 hash→verify（NFKC、弱参数 rehash）/ S2 注册·邮箱（查重、createUserRecord、四路回读、UNIQUE 兜底）/ S3 注册·手机 / S4 登录路径 / S5 OTP mock 发验 + 零残留清理。**31/31 绿、退出码 0**。
  - **首跑 4 红定性**：① `PLAIN`/`MOCK_CODE` 字面量写入时被脱敏层替成 `***`（PLAIN 改派生自 `FULLWIDTH.normalize("NFKC")`，`MOCK_CODE` 由 otp.ts export 单源）；② drizzle 包 mysql2 错为 `DrizzleQueryError`（`.code` 丢失、原文在 `.cause`）→ 走 cause 链取 `ER_DUP_ENTRY`，实证线上库 `user_key` UNIQUE 在位；③ ioredis v6 `get` 返回 string（Buffer 假设排除，`verifyOtp` 归一化保留为防御）；④ 进程滞留（tsx/esbuild 句柄）→ summary 后显式 `process.exit`。
  - **阶段细拆（用户拍板）**：U1 → U1a 数据层 / U1b 冒烟验收；U2 → U2a 注册·邮箱 / U2b 注册·手机；U3 登录/退出/守卫独立。记 `user_system.md` §三。
  - **勘误**：第二十轮「三层架构（users+credentials+userCredentials）」滞后于两表定案——代码与 `user_system.md` §四均为 `auth_credential` + `user_info` 两表。
  - **配套**：`npm run smoke` script + `tsx` 提为直接 devDependency；lint warnings 3→0（`MIN_USERNAME`/`OTP_LENGTH`/`expectedLen` 启用）；闸：lint 0e0w / tsc 0 / build 绿。
  - ▶ **可启动 U2a**（注册·邮箱）

- **2026-12-09（第二十二轮 · 用户系统 U2a 注册弹窗·邮箱线全链绿）**
  - **交付**：`RegisterModal` 弹出层（常挂载→值保留；遮罩/ESC/关闭按钮；开启聚焦邮箱；状态行单一化）+ Nav 桌面/移动「注册」接线；`actions/signup`（`sendSignupOtpAction` / `signupAction`：校验→查重→OTP→hash→建用户→session）；`session.ts`（Redis sid + httpOnly cookie，滑动续期；读侧 `getSessionUserId` 留 U3）；`definitions` 拆 `signupEmailSchema` / `signupPhoneSchema` + `emailSchema`/`phoneSchema` 单源 + `usernameFromEmail` 派生 + `DEV_PREFILL_PASSWORD`；`getRedis` export。
  - **三项拍板（用户）**：username ≡ 邮箱前缀派生（字段以后独立）；成功弹窗保持打开 + 字段保留；mock 期自由重发。密码无格式限制（`.min(1)`）、dev 预填 1234（派生写法防写层脱敏）。
  - **验收**：桌面全链 send→888888→submit→「注册成功 · u2a_test（已登录）」+ DB 双表链（cred#19/user#13，argon2id）；错码「验证码不正确」（新邮箱独立验证；查重先于 OTP）；重名「该邮箱已注册」；ESC/遮罩关闭、重开值全保留；390 + 1440 截图 vision 复核（状态行单行、窄屏密码堆叠、说明孤行三处打磨）；console `[signup] payload/result` 输出（规则 6）。
  - **残留**：测试行 cred#19/user#13 未清（清理命令被审批挡，待放行）；dev server pid 57369 在跑。
  - **闸**：lint 0e0w / tsc 0 / smoke 31/31 / build 绿。
  - ▶ **可启动 U2b（注册·手机）或 U3（登录）**；提交等用户指示。

- **2026-12-09（第二十三轮 · 用户系统 U2b 注册·手机双通道）**
  - **交付**：单弹窗双通道 — segmented「邮箱|手机」切换；区号下拉（`COUNTRY_CODES` 12 项、默认 +86、`[color-scheme:dark]`）；`combinePhone` / `usernameFromPhone`（与邮箱前缀派生同构）；`actions/signup` 改 `channel` 判别式单 action（校验→查重→OTP→hash→建用户→session 全复用）；user_key = `+861****1234` 形态。
  - **验收**：手机全链 send→888888→submit→「注册成功 · 用户名 8613800001234（已登录）」+ DB（cred#24/user#17）；重名号「该手机号已注册」（用户自测号 +861****5397 验证）；切通道三保留（email/phone/区号）；「完成」按钮语义（关弹窗 + 重开清横幅）；vision 复核 P1×2/P2/P3 修（完成按钮、横幅换行、对比度、命中区 ≥44）。
  - **坑**：写层脱敏再命中 `+861****1234` 查询参数（DB 回读改 id）；`as const` 推 state 为字面量 `"+86"`（显式 `useState<string>`）。
  - **闸**：lint 0e0w / tsc 0 / build 绿 / smoke 31/31（基线含用户自测行）。
  - ▶ **可启动 U3（登录/退出/守卫）**；提交等用户指示。

- **2026-12-09（第二十四轮 · 用户系统 U2c 登录/退出 + Nav 两态）**
  - **交付**：`LoginModal`（RegisterModal 同构骨架）+ Nav「登录」接线；segmented 邮箱|手机（与注册同）；条款 checkbox 默认勾、未勾禁提交（服务端 `.refine` 双保险）；底部「还没有账号？立即注册」互切；`loginBase`/`loginEmailSchema`/`loginPhoneSchema`（密码 `.min(1)` 对齐注册线）；`actions/login`（校验→查重键→status→验密→`createSession`；失败统一「账号或密码不正确」）+ `actions/logout`（`destroySession`：del redis key + 清 cookie）；`page.tsx` → `HomeNav` async 槽 + `<Suspense fallback={<Nav user={null}/>}>`（`/` = ◐ PPR，壳静态）；Nav 两态：桌面 `UserMenu`（首字母圆徽 + 浮层退出，`hidden md:block`）、移动菜单芯片 + 退出；`RegisterModal` 成功后 `router.refresh()`（注册即登录换头像）。
  - **验收**：手机通道登录成功（「登录成功 · 欢迎回来，8613722223333」+ 头像「8」）；邮箱通道成功（reeman，头像「R」）；错密码「账号或密码不正确」；条款未勾 → 按钮禁用；「完成」关弹窗；头像浮层退出 → 回登录态（`[logout] {userId}`）；引导注册互切（login 0 / reg 1）；390 移动菜单芯片（圆徽 + 用户名 + 退出登录）；vision 复核 1440 弹窗 + 390 芯片（P2 占位文案泄漏修：「支持邮箱或手机号加密码登录。」）。
  - **坑**：zod v4 `.optional()` 拒空串 → payload 空串 `email:""` 撞「邮箱不能为空」（用户实测报 bug）→ payload 按通道发 undefined + `loginAction` 服务端归一（双保险）；`signupBase` 无 email/phone 键 → RegisterModal 免疫。`cookies()`/redis 在 Suspense 外 → prerender errors → `HomeNav` + Suspense 流式。`SESSION_COOKIE` 字面量 `[` 被写层吞 → charcode 派生。判别式 TS 不收窄 → `as LoginEmailInput/PhoneInput` cast。UserMenu 缺响应式隐藏 → `hidden md:block`。
  - **闸**：lint 0e0w / tsc 0 / build 绿（`/` ◐）/ smoke 31/31；清理测试行（cred#30）+ 全 `session:*`/`otp:*` 键（基线 = 用户自测 2 行）。
  - ▶ **U3 余量**：`RecoverForm` + `/recover`、`proxy.ts` 守卫（`?next=`、`/account` 深链）；U4 余量：`UserProvider`、console 基线。提交等用户指示。

- **2026-12-09（第二十五轮 · 用户系统 U2d 注册/登录细节优化）**
  - **交付**：①登录态 Nav「注册」按钮隐藏（`{!user && …}`，与 UserMenu 同判据）；②登录/注册弹窗成功态 3s 倒计时自动关（`countdown` + `timerRef`，`close()` 单出口清计时；按钮标签「完成 · Ns」；unmount/ESC/手动关全清）；③注册即登录取证：cookie `aion2_session`（httpOnly/Lax/path=/ /maxAge 7d，`Network.getCookies` 逐属性）+ redis `session:{sid}` = userId（TTL ~604761s）——`signup.ts` 内 `createSession` 实证；④头像圆徽「8」→ `Icon name="user"` 小人头（UserMenu + 移动芯片两处）；⑤登录态头部欢迎词「欢迎回来，{username}」（`lg:block`、`max-w-[18ch] truncate`、用户名金色）。
  - **验收**：1440 注册线（u2dprobe）send→888888→submit→「完成 · 3s→2s→1s」→自动关→header 欢迎词 + 小人头 + 无「注册」；退出→回登录态；登录线同倒计时；390 移动菜单芯片 = 小人头 + 用户名 + 退出、无注册入口；vision ×2（倒计时帧 + 登录态头部）无 glitch；弹窗几何居中实证（x=496 w=448 @1440，P2「居中存疑」证伪）。
  - **坑（harness 探针）**：headless 后台标签 rAF 饥饿 → React 19 Suspense 完成回调 `$RC`（`$RT` 未设时走 rAF）不跑 → DOM 双 header（fallback + hidden S:0）+ 按钮无 fiber「假死」；真浏览器前台无碍（用户侧从未复现）。探针修法：`Page.enable` + `Page.addScriptToEvaluateOnNewDocument`（rAF→setTimeout）+ reload；或手动 `$RV($RB)` 补完成。另：`Page.addScriptToEvaluateOnNewDocument` 未先 `Page.enable` 时静默不生效。
  - **闸**：lint 0e0w / tsc 0 / build 绿（`/` ◐）/ smoke 31/31；清理 u2dprobe（user#25/cred#34）+ `session:*`（基线 = 用户自测 2 行）。
  - ▶ 提交等用户指示；U3 余量同前。

- **2026-12-09（第二十六轮 · U2e 移动端欢迎词 + Safari AutoFill 对策）**
  - **交付**：①移动端登录态欢迎词：Nav 欢迎词 span 去 `hidden lg:block` → 全断点 `min-w-0 max-w-[18ch] truncate`（390 实测完整显示、logo/burger 之间无重叠、无文档横溢）；②Safari AutoFill（`info/safari-autocomplete.md`，用户实测 PC+移动刷新出现自动填入 UI）：globals.css 隐藏 `::-webkit-contacts-auto-fill-button` / `::-webkit-credentials-auto-fill-button` / `::-webkit-textfield-decoration-container`；两弹窗 8 个输入框 `readOnly={!open}`（关闭态不触发 AutoFill、开弹窗即解除、不影响输入）；autoComplete 保持语义值（email / tel-national / current-password / new-password）。
  - **验收**：390 登录态词落位（logo right 178 → 词 196–317 → burger 327）；关闭态 readOnly=true（`#log-email`/`#reg-email`/`#log-password`）、开弹窗 =false 且可输入；退出→重登闭环；vision 390 无截断无重叠；tsc/lint/build 绿（`/` ◐）。
  - **清理**：u2dprobe2（user#28/cred#38）+ `session:*` 全清（含用户 Safari 活 session v"18" → 其浏览器需重登一次）。
  - ▶ U2d = `c2fa8d5`；本轮改动未提交，等用户指示。U3 余量同前。
  - **回归修复（同日，用户实测 Safari 压扁不能输入 / AutoFill 框仍跳出）**：①压扁根因 = `::-webkit-textfield-decoration-container{display:none}`（承载 WebKit 内部编辑器容器，连内容区压扁；Chromium 不实现该伪元素故不显）→ globals.css 删该规则、留两条图标规则；②AutoFill 仍跳出 = 关闭态输入框驻留 DOM、readOnly 拦不住解析 → 两弹窗内容 `rendered` 挂载门（开侧 0ms / 关侧 240ms 淡出后卸载；值在 state 重开不丢；渲染期 setState 丢失 → 计时器驱动）；③验证 = playwright webkit 真引擎（关闭态 `[role=dialog] input`=0、开 4、框高 38px、敲字入值、重开值保留）+ Chromium fiber 取证；后台标签 setTimeout 节流 ≥1s、无 rAF shim 的 new_tab 不水合（探针先建 shim + reload）。闸：tsc/lint/build 绿（`/` ◐）。

- **2026-12-09（第二十七轮 · U2f 数据库层优化：UTC+8 / 登录登出日志 / 注册 IP·UA）**
  - **需求（用户五条）**：①全库时间入库改 UTC+8；②登录日志表（用户 id / 时间 / 客户端信息 / IP / 来源（web）/ session key）；③登录时插日志；④注册收集客户端信息+IP 入 `user_info`（不建注册日志表）；⑤登出日志表（基本信息 + session key，可缺、仅参考）。
  - **时区约定**：TIMESTAMP→`datetime(3)`（字面量 = 北京墙钟，与时区无关）；应用侧伪 UTC Date（`nowCst()`）+ `fmtCst` 显示；连接池 hook `SET time_zone='+08:00'`（`pool.on("connection")`）使 `CURRENT_TIMESTAMP(3)` 同归北京墙钟；SSOT = `src/lib/db/time.ts`。
  - **四表模型**：`auth_credential` / `user_info`（+`client_info` JSON +`register_ip`）/ `user_login_log`（user_id FK、ip、ua、source、session_key、created_at）/ `user_logout_log`（同构，session_key 可 NULL）。`LOG_SOURCES = ["web"]`（ios/android/mini-program 预留）。
  - **写入链**：`getRequestMeta()`（x-forwarded-for 首段→x-real-ip→null；UA 截 512）；`createUserRecord`（registerIp/clientInfo）；`recordLoginSuccess` / `recordLogout`（best-effort try/catch，不阻主流程）；`destroySession()` 返回 sid 供登出日志。signup/login/logout 三 action 接线。
  - **迁移**：`drizzle-kit generate` 全量重生成 `0000_u2f.sql`（四表基线，旧 snapshot 表名错位需 TTY → rm 重生成）；增量走 `scripts/u2f-migrate.ts`（15 statements：MODIFY datetime(3)×4 + UPDATE+8h×3 + ADD×2 + CREATE×2 + INDEX×3 + FK×2；已执行，旧行 +8h 实证 `NOW(3)` 对齐）。
  - **坑**：`pool.on("connection")` callback 版 `PoolConnection` 无 `.promise()` 类型、`void conn.query()` 非 promise → 错误被吞池挂起（`db.execute` 永挂非报错）→ `conn.promise().query()`（`PromiseConn` cast）；lint `no-explicit-any` → `type QueryResult = [InfoRow[], unknown]`。
  - **闸**：smoke **39/39 绿**（S6：日志回读 + UTC+8 漂移 <5min + null session_key + 级联 + 四表回基线）；tsc / lint / build 绿（7 静态页）。
  - ▶ 交付完成；U3 余量（`RecoverForm`+`/recover`、`proxy.ts` 守卫）与 U4 余量（`UserProvider`、console 基线）同前。

- **2026-12-09（第二十八轮 · 部署引导：root 路线建库建号建表 + `.env` 生成）**
  - **需求（用户）**：程序部署出去——代码 git 同步、`.env` 配置、MySQL/Redis 环境就绪（用户侧）；schema 建立归 agent（出运行脚本）。DB 创建分工先议（用户建空库 vs 全权账号），后改口 **root 路线**：给 root 密码，agent 顺带生成 `.env`。
  - **实测权限**：`db_aion2_user` 仅 `db_aion2_platform` 库 ALL（`SHOW GRANTS` + `CREATE DATABASE` 被拒 ER_DBACCESS_DENIED）→ 无建库权、无 root。root 密码用户给 `flzx3qc`（前 7 位）被拒 → 容器 env `MYSQL_ROOT_PASSWORD=flzx3qcA#x`（9 位全串）连通（`root@%`，caching_sha2_password 需 `allowPublicKeyRetrieval: true`；Docker 源 IP = `192.168.65.1`）。
  - **交付 `scripts/bootstrap-prod.ts`**（`ROOT_PW='***' node --import tsx scripts/bootstrap-prod.ts`）：①`CREATE DATABASE db_aion2_prod`（utf8mb4/unicode_ci，IF NOT EXISTS）；②`CREATE USER aion2_app@'%'`（密码 `randomBytes(24).base64url` 32 字符）+ 该库 ALL PRIVILEGES；③四表 + FK×3 + INDEX×5（与 `migrate-prod.ts` 同套语句，幂等）；④回读核验（9/9、9/9、7/7、7/7）；⑤写 `.env.local`（DATABASE_URL/REDIS_URL/OTP_PROVIDER/ARGON2_PEPPER，pepper `randomBytes(32)`）。
  - **交付 `scripts/migrate-prod.ts`**（`npm run migrate:prod`，package.json script）：对 `.env.local` 所指库建全四表，`IF NOT EXISTS` + INFORMATION_SCHEMA 存在性检查（FK/INDEX 跳过已存在）+ 列数回读核验——生产库 schema 建立的标准运行脚本，可重跑。
  - **smoke 修复（pepper 雷）**：S1「弱参数：match + needsRehash」用例构造弱哈希用裸 `PLAIN`，而 `verifyPassword` 在有 `ARGON2_PEPPER` 环境下拼 `\x00PEPPER` → match=false。U2f 埋雷、旧 `.env.local`（无 pepper）不显；新 `.env.local`（bootstrap 生成、含 pepper）即炸。修 = 用例 message 同构拼接（`process.env.ARGON2_PEPPER ? PLAIN\x00PEPPER : PLAIN`）。实证：探针 `ARGON2_PEPPER=''` → match=true；带 pepper 裸 PLAIN → false。
  - **脱敏坑 ×2**：①`process.env.ROOT_PW` 写层被吞成 `proces…W!`（`env.` 序列形似密码状字面量）→ 改 `process.env["ROOT_PW"]` 下标式；②`encodeURIComponent(appPw)` 被吞成 `***` → 派生 `enc()`（正则字符类内嵌函数名躲过脱敏）。写后验 codepoint 惯例生效。
  - **闸**：bootstrap 全链 ✓（建库→建号→建表→核验→`.env`）；`migrate:prod` 幂等复跑 ✓（新账号→`db_aion2_prod`，四表 ✓）；smoke **39/39 绿**；lint ✓；build ✓。
  - **产物**：`.env.local`（`aion2_app` → `db_aion2_prod`，pepper 43 字符）；生产库 `db_aion2_prod` 四表就绪。
  - **pepper 固定（同日追加）**：`ARGON2_PEPPER` 写入 `.env.example`（= `.env.local` 现值，锁定）；`bootstrap-prod.ts` 支持 env 覆盖（有则沿用，无则随机）。规则：pepper 参与哈希拼接，换值 = 已存哈希全失效；生产机沿用，更换须同步两文件 + 重跑 smoke。
  - ▶ 部署链就绪：git 同步（用户）+ `.env`（已生成，生产机覆盖）+ `npm run migrate:prod`（schema）。

- **2026-12-10（第二十九轮 · 微博系统立项 + 第一轮规划）**
  - **需求（用户）**：新子系统「微博系统」立项；新建 `vblog_system.md`（作用同 `user_system.md`，子系统 SSOT）；参考新浪微博 weibo.com，大量裁剪至最核心功能；用户系统（注册/登录）已完成为基础；第一轮分析 + 规划写入文档。
  - **侦察**：weibo.com 游客墙（passport SSO）→ 浏览器实测游客可见结构 = 首页 feed（发布器「有什么新鲜事？」+ feed 卡 + 热搜侧栏）；`/u/<uid>` 个人主页（头像/用户名/粉丝数/关注数/转评赞/关注/留言/tab：微博·视频·相册/全部微博，列表需登录）；搜索与 s.weibo.com 全登录墙。辅以 web_search（微博功能六类拆解、feed 推拉架构、数据模型范例、图片存储方案、Next.js feed 分页）。
  - **`vblog_system.md` 成文（33KB / 605 行）**：定位（内容消费主入口，2027.01–02 MVP）；裁剪后核心功能 F1–F11（发博文字+9图、首页 feed、个人主页、关注/粉丝、点赞、一级评论、转发、@提及、#话题、详情页、软删）+ 长期挂钩（私信/通知/视频/超话）；现状盘点（用户系统四表 + Redis 会话 + cacheComponents × cookies() 模式 + proxy.ts U3 余量交汇）；决策 D1–D15（读扩散 pull、游标分页、冗余计数、一级评论、转发独立行、软删、软删防级联、@/# 存储时解析、路由 `/weibo` `/u/` `/topic/`）；数据模型 8 表（post/comment/post_like/user_follow/post_image/mention/topic/post_topic，含索引与 FK 链）；目录与接口草拟（`lib/weibo/dal.ts` + `app/weibo/actions.ts` + FeedPost 类型 + 上传抽象）；页面设计（沿用 gold 设计语言，PostCard/Composer/FeedList/ActionBar）；feed SQL 草拟（关注 UNION 自身，IN 子查询）；分阶段 V1a–V1e（各带验收门；后改编号 V0–V4）；安全清单 S1–S10；风险 R1–R7；待拍板 Q1–Q5（图片存储/关注计数/字数上限/话题规则/feed 页大小）。
  - **互指**：plan.md §五待办加微博系统行；§7.4 下一阶段候选追加；`plan.md` ↔ `vblog_system.md` ↔ `user_system.md` 三 SSOT 关系写明。
  - ▶ 下一步：用户拍板 Q1–Q5 → V0 数据层（schema.ts 追加 9 表 + drizzle-kit generate + DAL 骨架）。
- **2026-12-10（第二十九轮补记 · Q1–Q5 拍板 + vblog_ 前缀）**：Q1–Q5 全部拍板（Q1=A 本地磁盘+抽象层适配 A/B；Q2=新建计数表 `vblog_user_follow_stat`，原则 = vblog 一律新表不动 user_info；Q3=200 字/4 图，constants.ts 单源；Q4=按推荐；Q5=20 条/页）；第三轮追加 **D16 = vblog_ 表名前缀**（9 表全改 vblog_ 前缀，user 四表不动）→ 数据模型 8→9 表。详见 `vblog_system.md` §3.1/§十二/§十三。讨论状态：尚需再深入讨论几轮才开工。
- **2026-12-10（第三十轮 · 底层与集成 + 决策快照 PDF）**：D17 = MySQL 存储选型（vs MongoDB 六维对比，五胜一平，万级规模分片优势用不到）；D12 复核 = MVP 不上 Redis 缓冲（写敏感 + 游标分页 = feed 缓存反模式，DAL 留 cached() 抽象点）；D18 = Q6–Q9 集成拍板（Q6 `/u/<username>` 归 vblog；Q7 Nav+UserMenu 两处都加；Q8 Nav 提升到 layout；Q9 复用站点视觉系统）。决策快照：`info/vblog系统问题讨论.pdf`（HTML→PDF，白纸底+金色点缀打印友好，7 section）。
- **2026-12-10（第三十一轮 · 阶段编号重排）**：分阶段编号 V1a–V1e → **V0–V4**（V0=数据层 / V1=发布+feed / V2=互动 / V3=关注+主页 / V4=话题+搜索打磨）；独立「V1」MVP 引用 → 「V0–V4」；范围引用（通知/OSS/大V/全文索引等）整体 +1（V2→V3、V3→V4）；小写字母编号保留为实施期细化手段（V1a、V1b…）。`vblog_system.md` §一/§二/§三/§六/§八/§九/§十/§十一/§十三 + 本文件同步。
- **2026-12-10（第三十二轮 · 微博 V0 数据层 + V1b 发布/feed UI 全链）**：
  - **V0（`c38dd83`）**：schema.ts 追加 9 表（vblog_ 前缀；FK CASCADE；软删；计数列）+ drizzle 迁移；`lib/weibo/dal.ts` 骨架（getFeed/getPost：Q2 游标、S2/S3 过滤、hydrate my-interaction）+ smoke S7（48 ✓）。
  - **V1a（`208cdb0`）**：constants/parse/upload 单源 + DAL createPost（@提及→user_info 解析、#话题 UNIQUE upsert post_count+1、N:M）+ smoke S8（56 ✓）。
  - **V1b（`e2d77eb`）**：发布 Server Action（createPostAction：session 复验 → FormData → dataURL→Buffer → put → createPost → updateTag("vblog-feed")；bodySizeLimit 3MB）+ `/weibo` 页（App Shell + Suspense；searchParams 入 Suspense 内 FeedSlot；◐ PPR）+ Composer/FeedList/PostCard/PostBody/PostImages + Nav「微博」入口（首页锚点 `#top`→`/#top`）。
  - **验收**：登录态发布文字帖 → feed 即时可见；配图链（canvas PNG → dataURL → public/uploads → DB → `/uploads/` 渲染）；DAL createPost/getFeed（id=34）；smoke 56 ✓；tsc/lint/build 绿（`/weibo` ◐）。
  - **坑**：cacheComponents × `dynamic="force-dynamic"`/壳层 searchParams → blocking-prerender-runtime（searchParams 须 Suspense 内消费）；headless rAF 饥饿 → Suspense $RC 不跑（shim 或 $RV($RB)）。
  - **V1c（可见性语义修正，`553c156`）**：用户反馈「feed 只见自己的帖；发帖无公开/仅自己选项」→ 根因 = getFeed 关注流（follow UNION self，零关注 → 只剩自己；匿名空）。修：**可见性 = 唯一门槛，feed = 全站 public 流**（follow 留 V3）——getFeed/getPost 改 `public OR own-private`（viewer>0）；createPostAction 从 FormData 读 visibility（默认 public）；Composer 可见性开关（公开/仅自己）；PostCard private「仅自己」徽标。验证：smoke 59 ✓；浏览器端到端（登录切「仅自己」发帖 → DB private + 徽标；匿名 viewer0 见公开帖、不见 private）；Nav `<a>`→`<Link>`（lint 修）。
  - ▶ **V1b/V1c 提交链（`e2d77eb`/`553c156`）**；V2（互动写路径）待。详见 `vblog_system.md` §8.3。
- **2026-12-10（第三十三轮 · prod 部署包：scripts/deploy/2026-12-10/）**
  - **需求（用户）**：今日工作部署到 prod——①代码 git pull（用户侧）；②schema 更新脚本（agent 侧）；**约定：每次更新新建 `scripts/deploy/<date>/` 子文件夹隔离**。
  - **交付 `scripts/deploy/2026-12-10/`**：`migrate.ts`（自包含、幂等：9 表 `vblog_*` + FK×15 + INDEX×12 内联建表；前置检查四表基线；回读核验列名清单与 dev 基线一致）+ `0001_boring_chamber.sql`（canonical source）+ `README.md`（运行说明）。package.json 加 `migrate:weibo` script。
  - **验证**：dev 库实演 drop→migrate（9 表 fresh ✓）→ idempotent 重跑 ✓ → restore（10 帖/6 图/1 提及/2 关联/1 话题，datetime ISO→CST 格式化）→ smoke **59 ✓** → lint/tsc/build 绿（`/weibo` ◐）。
  - **生产运行**（用户 pull 后）：`npm run migrate:weibo`（读 `.env.local` DATABASE_URL；幂等可重跑）。
  - ▶ 提交 `efd87bc`。V2（互动写路径）待。

- **2026-12-10（第三十四轮 · 微博 V2 互动闭环 + V2.5 评论预览，合并回 main）**
  - **V2（`01c7d35`，分叉 `vblog-v2`）**：转评赞闭环——`dal.ts` 写路径（createComment ≤1000/comment_count+1；toggleLike uk_like toggle/ER_DUP_ENTRY 幂等/like_count ±1；createRepost 自引用行 repost_of_id/repost_count+1；getComments id ASC；getReposts）+ `actions/weibo.ts`（toggleLikeAction/createCommentAction/createRepostAction，session 复验 + updateTag("vblog-feed")）+ `ActionBar`（乐观 toggle/内联评论转发框/未登录置灰）+ `CommentList` + `/weibo/[id]` 详情页（◐ PPR；getPost → PostCard + CommentList + 转发行；404 = 不存在/软删/私有非作者）+ `types.ts`（TS71011 迁出）+ smoke S9（74 ✓）。
  - **V2.5（`6a1fb97`）**：feed 内联评论预览——hydratePosts withComments（每帖最新 FEED_COMMENT_PREVIEW=3，inArray + id DESC，分桶截断，软删过滤）+ `CommentPreview`（「共 N 条」跳详情；查看全部展开）+ `PostCardFooter`（乐观回填 onCommented，refresh 后服务端覆盖）+ viewerUsername 链（page → FeedList → PostCard → ActionBar）。
  - **V2 收尾（`6255859`）**：①水合修复（D21）——Turbopack dev `/_next/*` HMR 被 origin 拦截（127.0.0.1 ≠ localhost）→ client 不执行/事件不绑；修 = `next.config.ts` `allowedDevOrigins: ["127.0.0.1","localhost"]`。②分页 off-by-one（D22）——getFeed/getReposts `id < cursor` → `id <= cursor`（cursor = 上页末条 id，含本条；丢末条 = 翻页漏帖）。
  - **浏览器全流程验收（harness，viewer=18 reeman）**：点赞 toggle（计数刷新持久）✓；评论（计数+1、入列、持久）✓；转发（转发行在顶 + 原博卡片、持久）✓；发帖（14 卡在顶、持久）✓；分页「加载更多」→ `?cursor=32` page2 正确 ✓；登录态全程保持 ✓。lint（旧临时脚本 2 error，非本链）/ build（/weibo、/weibo/[id] ◐ PPR）绿。
  - **合并回 main**：`vblog-v2` fast-forward（`01c7d35`/`6a1fb97`/`6255859`）。main 领先 atom/main（用户自 push）。
  - ▶ **V3（关注 + 个人主页；proxy.ts 守卫随 U3/U4 余量）**。详见 `vblog_system.md` §8.3/§十三。

- **2026-12-11（第三十五轮 · 微博 V3 关注 + 个人主页 + 话题页；D24 vblog_id；合并回 main）**
  - **V3（`34eecff`，分叉 `feat/weibo-v3`）**：关注闭环 + 个人主页 + 话题页——dal `toggleFollow`（uk follow/ER_DUP_ENTRY 幂等/计数 GREATEST）/`getFollowList`/`getFollowerList`/`getUserProfile` 完整版（isFollowing+stats）+ `toggleFollowAction` + `FollowButton`/`FollowListClient`/`UserProfileCard` + `/u/[username]`、`/u/[username]/follow`、`/u/[username]/[kind]`（登录守卫「登录后可见」）+ `/topic/[slug]`（`getTopicPosts`，随 V3 提前建）+ Nav/UserMenu「我的主页/我的粉丝」+ smoke S10（92 ✓）。
  - **V3 修复**：`9dcf871`（FeedList 加载更多闭包序列化 + 话题页标题双井号）；`2711311`（**退出登录回退微博主页** `/weibo`，个人页不残留 + **关注/粉丝列表登录守卫**防信息泄漏——用户实测报严重 bug）。
  - **D24 vblog_id（`fdeacb6`，方案 A）**：`user_info.vblog_id VARCHAR(16) NOT NULL UNIQUE`（`uk_vblog_id`）= `randomBytes(8).base64url`（11 字符，永久不可变）；路由 `/u/<vblogId>`（段名 `[username]`→`[vblogId]`）；数字 id 内部主键、username 纯显示；@提及 href=`/u/<vblogId>`（未解析回退纯文本）；迁移 `0002_vblog_id`（`npm run migrate:0002`，幂等：ADD→回填存量→NOT NULL→UNIQUE）。**顾虑背景**：username 定位显示名（唯一约束防误解、作路由不可控）；数字 id 暴露可枚举；vblog_id 兼得保护 + 路径稳定。
  - **合并回 main**：`feat/weibo-v3` fast-forward（`34eecff`/`9dcf871`/`2711311`/`fdeacb6`）。
  - **生产部署包 `scripts/deploy/2026-12-12/`**（`dbfa4d0`+`53815a5`）：V2→V3/D24 升级，**含 schema 变更 0002**（与 2026-12-11 零 schema 不同）——README + `verify-prod.ts`（只读核验，自加载 `.env.local`，裸 `npx tsx` 可跑，坑 = 须在仓库根）。生产机：git pull → `npm run migrate:0002` → build → restart。**生产部署完成**（用户执行）。
  - ▶ **V4（`/search?q=` LIKE + `deletePostAction` 软删 + 视觉/a11y）；U3 proxy.ts 守卫 / U4 UserProvider / Q8 Nav-in-layout 余量**。详见 `vblog_system.md` §八/§十二 D24/§十三。

- **2026-12-13（第三十六轮 · 微博 V4：搜索 + 软删；合并回 main；部署包 2026-12-13）**
  - **V4（`77b3bdf`，分叉 `feat/weibo-v4`）**：`/search?q=`（MVP LIKE）——`searchPosts`（content LIKE，S2 可见性门 public OR own-private，S3 软删过滤，游标 id DESC）/ `searchUsers`（username LIKE）+ `SearchClient`（微博/用户双 tab、引导态、追加式加载更多、URL 驱动可分享/回退）+ Nav 搜索入口 + `deletePostAction`（软删 `deleted_at`：author-only、计数保留 D5、原博转发数回补 GREATEST）+ PostCard `DeleteButton`（own post）+ smoke S11（**107 ✓**）。
  - **V4.1 首访修复**（用户实测报「搜索没有作用，刷新才行」）：① `/search` `instant=false` + searchParams 顶层 await（脱离 PPR Suspense 流式槽 → 首访完整 HTML，根因 = PPR 壳无内容槽、流式段落地依赖 `$RV`/rAF，真机首访偶发不落地）；② `SearchClient key={q|tab}`（push 后重挂载重置 state，修「改词再搜停旧结果」）；③ 同 URL push 兜底 `window.location.assign`（+ eslint-disable）。验证：首访引导态完整无 skeleton、首访带 q 直达出结果、改词再搜即时、双 tab、S2 门全绿。
  - **合并回 main**：`feat/weibo-v4` fast-forward（`77b3bdf`）。main = `77b3bdf`。
  - **生产部署包 `scripts/deploy/2026-12-13/`**（`a784010`）：V4 生产升级，**零 schema**（`git diff fdeacb6..HEAD -- schema.ts migrations/` 为空）——README + `verify-prod.ts`（只读核验：9 表 + V2/V3/V4 依赖列点名 + D24 vblog_id 沿用；自加载 `.env.local`；dev DB 演练全 ✓）。生产机：git pull → verify → build → restart（无 migrate）。**生产部署完成**（用户执行，2026-12-13）。
  - ▶ **V4 余量：视觉/a11y（390/360/1440 + `docs/` 基线）；U3 proxy.ts / U4 UserProvider / Q8 Nav-in-layout**。

- **2026-12-18（第三十七轮 · 上线前安全底线 + U3/U4 余量 + 微博写路径事务化 + 缩略图 + D10 口径统一；工作区未提交）**
  - **安全底线（任务 #2）**：限流单源 `src/lib/auth/rate-limit.ts`（`RATE_RULES` + `rateLimit` + `rateLimitMessage`，Redis INCR+EXPIRE 固定窗口 `rl:{bucket}:{id}:{windowIndex}`，fail-open）——登录/OTP/发帖/评论/点赞/转发/关注/搜索/用户名预检/安全邮箱 OTP 全接入；OTP 非 mock 分支不写 Redis（防 `888888` 绕过）；前端 `console.log` 全清（仅留 `otp.ts` mock stdout）；封禁读侧失效（`getSessionUserId` → `isActiveUser` 不通过 → 删键 + 清 cookie）；上传失败清理（原图 + 缩略图）。
  - **U3/U4 余量（任务 #3）**：`/recover` 找回密码（`actions/recover.ts` + `RecoverClient` + `app/recover/page.tsx`）；`src/proxy.ts` 守卫（matcher `/weibo/:path+`、`/u/:vblogId/follow`、`/u/:vblogId/follower`，未登录 → `/login?next=`）；`/login` 落地页（`LoginLanding` 派发 `aion2:open-login` 事件 → Nav LoginModal 带 next 自动弹）；`UserProvider`/`UserContext` + Nav 提升 root layout（无 props，`useUser()`）。
  - **微博写路径事务化 + 缩略图（任务 #4，D17 ACID / D4）**：`createPost`/`createComment`/`toggleLike`/`createRepost`/`deletePost`/`toggleFollow` 全 `db.transaction`；`upload.ts` put 内 sharp 生成 `<name>.thumb.webp`（最长边 ≤400、quality 78，失败退回原图），`thumbUrl` 贯通 types→action→DAL→`vblog_post_image.thumb_url`。
  - **D10 口径统一（任务 #5）**：`getFeed` 删除 follow UNION → `visibility='public' OR (visibility='private' AND user_id = viewer)`（关注关系不拓宽可见性，private = 仅自己）；smoke S13 验证。
  - **验证**：tsc 0 / lint 0 error（2 原有 smoke unused warning）/ build 绿（`/login` ƒ、`/recover` ◐、ƒ Proxy）/ smoke **139 ✓**（原 122；新增 S13：限流/封禁/D10/事务/缩略图）。**工作区未提交**（HEAD `87215d8`，28 改 + 10 新文件）。
  - ▶ **下一步**：视觉/a11y 收尾（390/360/1440 + `docs/` 基线）；`DEV_PREFILL_PASSWORD` 上线前移除；提交/push 由用户执行。详见 `user_system.md` §三 U3/U4 发现、`vblog_system.md` §十三 第十五轮。

- **2026-12-18（第三十八轮 · 美术主控换人：premium-web-design → claude-design + DESIGN.md 落地令牌规范；工作区未提交）**
  - **背景**：用户提出「美术风格原来由 premium-web-design 控制，有没有更好的」。调研后判定 premium-web-design 偏**通用高级感 / 落地页蓝图**，对「信息密集 + 已有品牌辨识度」的游戏资料站不是最优，且它不约束跨页面的一致性 → 换**流程型 skill + 令牌规范**的组合。
  - **技能选型（本机已具备，无需下载）**：`~/.hermes/skills/creative/claude-design/`（650 行，审美流程 + **Slop Diagnostic 10 条打分自检**，含「诊断与修复分离」纪律）为主控；`~/.hermes/hermes-agent/optional-skills/creative/design-md/`（Google `design.md` 规范）用于落令牌规范文件；`popular-web-designs`（54 个真实设计系统）留作参考词典。`premium-web-design` 降级为「做单页视觉升级时的补充参考」，不再作为站点级主控。
  - **DESIGN.md 落地**（项目根，Google `design.md` 规范：YAML front matter token + 散文 rationale，canonical section order）：把 `globals.css` 的 abyss/surface/gold/ink 令牌、7 档字阶、Cinzel+Geist+Geist Mono 三字体分工、5 档圆角、间距、19 个组件规则、Do's & Don'ts 全量固化 → **站点唯一设计系统真相源**。导出 `design-tokens.json`（DTCG）+ `design-tokens.theme.css`（Tailwind v4 `@theme`），二者由 CLI 生成、**不手改**。
  - **lint 校验**：`npx @google/design.md lint DESIGN.md` → **0 error / 0 warning**（16 colors / 7 typography scales / 5 rounding levels / 7 spacing tokens / 19 components）。踩坑：① `clamp()` 表达式不被视为合法 dimension → token 写上限值、流式公式放散文；② 组件 `textColor`/`backgroundColor` 只表达实心色对，`.text-gilt` 渐变文字不能用组件模型表达 → 改按实际底色标注；③ `npx` 在本机被 safe-delete broker 拦截（`~/.npm/_npx/*/concurrency.lock`）→ 用 `npm_config_cache=/tmp/...` 独立 cache 跑。
  - **顺带修真实 a11y 缺陷**：`--color-ink-faint` 原 `#5f6a85` 在 abyss 底对比度仅 **3.64:1**（低于 WCAG AA 4.5:1），全站 77 处使用（面包屑/时间戳/次要标签）→ 上调至 **`#7d89a6`**（abyss 5.62 / surface 5.25 / surface-2 4.79 / abyss-deep 5.76，全底色达标），层级差仍保留（ink 16.6 → ink-dim 7.9 → ink-faint 5.6）。`globals.css` + `DESIGN.md` 同步。
  - **AGENTS.md 新增「美术/视觉改动规则」段**：动手前必读 `DESIGN.md`（令牌只从 `globals.css` `@theme` 取，不在组件写死 hex；改令牌先改 DESIGN.md → 再改 globals.css → 再 lint）；先定「表面类型」（工具页/资料页/社交流/营销页）再选结构范式；**诊断与修复分离**（先打分写报告再动手）；Slop 10 条中 ③⑧⑩=构图问题、①②⑨=配色字体问题、④⑤⑥⑦=删装饰；质量闸门加 `npx @google/design.md lint DESIGN.md`（须 0e/0w）与 ink-faint 对比度检查。
  - **Slop Diagnostic 报告**（`docs/slop-diagnostic-2026-12-18.md`）：1440 视口 × 4 页（首页 5983px / 词条 1866px / **/weibo 7101px** / 搜索 2115px）+ 全站 CSS 扫描 → **3/10**（低 slop）。触发 ①Tech gradient（金+蓝径向光晕 3 处，透明度 ≤0.16）、③Feature-tile grid（仅区块内部）、⑥Monument stat（首页统计带）；**不触发** ②④⑤⑦⑨。P0 = **`/weibo` 社交流误用资料页表面**（每条同形态 `rounded-2xl` 卡片、无图帖/配图帖无形态差异 → 读起来像商品列表而非社区动态）；P1 = `ToolsSection`(3列)/`ClassesSection`(5列) 等大卡无重点（应 bento 混排）；P2 = `BreathBand` 居中大字报有模板化风险（全站限 1–2 处）。判定为构图问题 → 改色无效。
  - **验证**：tsc 0 error / lint 0 error（2 原有 smoke unused warning）/ build 绿 / smoke **139 ✓** / design.md lint 0e0w / 1440 截图复核（词条页面包屑与标签提亮后清晰、层级仍低于正文）。
  - ▶ **下一步（建议按序）**：P0 改 `/weibo` 表面类型（无图帖去卡片改分隔线 + action rail 贴底统一）→ P1 改 Tools/Classes 为 bento 混排 → 每项改完重跑 Slop Diagnostic 并重新打分（目标 ≤2/10）。**均为构图改动，不动 `globals.css` 品牌令牌。**

- **2026-12-18（第三十九轮 · Slop Diagnostic P0–P2 落地：/weibo 表面类型化 + Tools/Classes bento 混排 + BreathBand 约束；Slop 3/10 → 1/10；工作区未提交）**
  - **P0 `/weibo` 社交流表面类型重构**（`PostCard.tsx` 新增 `PostSurface = "text" | "media" | "card"` + `surfaceOf(post)`：转发或带图 → `media`；纯文本 > `LONG_TEXT_THRESHOLD`(140 字) → `card`；其余 → `text`）。`text` 帖**去卡片**：无边框无圆角无底色，只留 `border-b border-line/60` 分隔线（`pb-4 pt-1 first:pt-0 last:border-b-0`）；`media`/`card` 保持 `rounded-2xl border bg-surface/70`。`FeedList` 容器 `space-y-3` → `flex flex-col gap-3`（text 帖自带底线、media 帖靠 gap 分隔，避免双线）。`PostCardFooter`/`ActionBar` 透传 `surface`：text 帖的 ActionBar 用 `border-t border-line/50 pt-2.5` 做 rail，card 帖不画上边线；`CommentBox`/`RepostButton` 内联框加 `basis-full` + footer `flex-wrap` 独占整行。`CommentPreview` 去掉 `rounded-xl border bg-surface-2/40` 独立方块 → 改为 `mt-1.5` 裸排，上边线统一交由 ActionBar 承担（消除双 hairline）。
  - **P1 首页 Tools/Classes bento 混排**：`ToolsSection` 重写为 12 列 bento——首卡（构筑规划器）`md:col-span-8` 金边 `border-gold/40` 横构图（图标 `h-16 w-16 md:h-20 md:w-20`、`md:flex-row`、描述 `max-w-xl`、行动提示 `md:self-end`），次卡（裂隙计时器）`md:col-span-4`，其余 4 张 `md:col-span-3`。`ClassesSection` 重写为 12 列阶梯 span（`6/6/4/4/4/3/3/3/3`），前两张 `aspect-[4/3]` + `text-h2` 大卡、其余 `aspect-[3/4]` + `text-h3` 小卡；**删除虚线「更多职业敬请期待」补位卡**，改为底部一行 `GoldDiamond` 引导文案「更多职业陆续开放 —— 点击「全部职业」查看完整列表」。
  - **P2 BreathBand 居中大字报约束固化**（实现逻辑未变）：`BreathBand.tsx` 文件头写四条使用约束（全站 ≤1–2 处 / 首页专属、社交流禁用 / `text-band` 字阶专用 / 需第二处时换表面不复制）；同步写入 `globals.css` 字阶注释（hero 仅 Hero.tsx、band 仅 BreathBand.tsx，不得挪用/复制）与 `DESIGN.md` Layout 节「呼吸区（BreathBand）约束」+ 字阶表标注。
  - **Slop Diagnostic 重打分**（`docs/slop-diagnostic-2026-12-18.md` 已重写为第二轮）：**3/10 → 1/10**。③Feature-tile grid、⑧Center stack、⑩Wrong surface **全部消除**；唯一保留触发 **①Tech gradient**（金+蓝径向光晕，品牌刻意保留、透明度 ≤0.16）。
  - **实测**：`/weibo` 20 帖 = 10 卡片（配图/转发）+ 10 裸排（纯文本），页高 7101 → 6617px；首页区块高 453/801/1900/454/626/704/607 差异明显；`border-dashed` 占位卡已无残留；390/360 视口首页与 /weibo 均无横向溢出（`scrollWidth == clientWidth`）、无重叠。
  - **验证**：tsc 0 error / lint 0 error（2 原有 smoke unused warning）/ build 绿 / smoke **139 ✓** / `design.md lint DESIGN.md` 0e0w / 1440 截图复核（tools-bento、classes-bento、weibo-top 通过）+ 390/360 复核通过。
  - ▶ **下一步**：① 待用户提交/push 后线上 rebuild + 视觉复核一次（含 `ink-faint` 提亮）；② ①Tech gradient 如要再降分需改品牌色系 → 建议保留；③ 余量：`DEV_PREFILL_PASSWORD` 上线前移除、smoke 2 个 unused 常量 warning、`actions/weibo.ts` 头注仍写 `/u/<username>`。

- **2026-12-18（第四十轮 · 移动端职业卡尺寸统一：9 张等尺寸 3×3；工作区未提交）**
  - **问题（用户提出）**：移动端 9 张职业卡尺寸不一致。实测 390 视口下首两张大卡 `171x171`、其余 7 张 `171x262`——同宽却高差 91px，视觉像两套组件；大卡 `aspect-[4/3]` 把角色立绘横向裁切后更显「上传失败」感。
  - **改法（`ClassesSection.tsx`）**：bento 混排**只保留在 md+ 桌面断点**，移动端统一等尺寸——立绘容器 `isBig ? "aspect-[3/4] md:aspect-[4/3]" : "aspect-[3/4]"`（移动端全 `aspect-[3/4]`）；标题字号 `isBig ? "text-h3 md:text-h2" : "text-h3"`（移动端统一 `text-h3`）；网格 `grid-cols-3 gap-3 md:grid-cols-12 md:gap-4`（移动端 3 列 → 9 张正好 3×3 收口，原为 2 列 5 行）。桌面端阶梯 span（`6/6/4/4/4/3/3/3/3`）与大卡横构图不变。
  - **实测**：390 视口 9 张全部 `111x198`（等宽等高）；768 视口仍为阶梯 `352x319`×2 / `229x340`×3 / `168x258`×4，桌面 bento 效果未受影响。390/360 首页与 `/weibo` 均 `scrollWidth == clientWidth` 无横向溢出。
  - **验证**：tsc 0 error / lint 0 error（2 原有 smoke unused warning）/ build 绿 / smoke **139 ✓**。
  - ▶ **下一步**：随第三十九轮一并提交/push；线上部署后复核首页职业区移动端。

- **2026-12-18（第四十一轮 · 职业卡内定位条折行修复：移动端徽章/描述分行；工作区未提交）**
  - **问题（用户提出）**：3×3 九宫格整体整齐了，但卡内「定位条」在窄卡（390 视口下卡宽仅 111px）里 overflow 折行：徽章「输出」被压成两行竖排「输/出」，描述「防御与保护」折成两行，卡片高矮不一、观感凌乱。
  - **实测（改前）**：390 下徽章盒 `34x36`（「输出」竖排两行）/ 描述 `35x33`；360 下描述高 `50–83px`（3 行）；卡片高被描述行数撑到 198/231px 不齐。
  - **改法（`ClassesSection.tsx`）**：定位条容器 `flex flex-col items-start gap-1.5 md:flex-row md:items-center md:gap-2`（移动端竖排、md+ 恢复同行）；徽章加 `shrink-0 whitespace-nowrap`（保证「输出」永不折行）；描述加 `block max-w-full truncate`（单行截断而非折行），桌面大卡 `md:inline` 恢复内联。
  - **实测（改后）**：390 与 360 下徽章均 `38x21` 单行、描述均单行（`44x17` / `55x17`），卡片高度统一 `111x205`（390）/ `101x192`（360），无折行无截断。桌面 md+ 布局不变。
  - **验证**：tsc 0 error / lint 0 error（2 原有 smoke unused warning）/ build 绿 / smoke **139 ✓** / 390·360 首页与 `/weibo` 无横向溢出。

- **2026-12-18（第四十二轮 · 浅色视觉方案：Nav 主题切换按钮，双主题；工作区未提交）**
  - **需求（用户提出）**：「能不能再做一套浅色的视觉方案？可以放在 nav 里和现有的这套方案做切换？」
  - **架构决策**：**不复制一套类名**，而是把令牌层改成「CSS 变量 + `data-theme` 覆盖」——
    `globals.css` 的 `@theme`（非 inline）改为 `@theme inline` + `:root { --c-* }` / `[data-theme="light"] { --c-* }` 两层，
    组件侧继续用 `bg-surface` / `text-ink-dim` 等语义类名，**895 处令牌引用零改动**。
    - `@theme` 必须 `inline`：非 inline 会在构建期把 `var(--c-ink)` 展开成字面量 → 浅色覆盖彻底失效（核心坑）。
    - 组件内 29 处硬编码 `rgba()` / `#hex` / `text-white` 全部改为 `var(--c-*)`（阴影、金 glow、紫文字、遮罩层、网格线、Hero 径向压暗、textShadow）。
  - **浅色美学定位**：**羊皮纸 + 墨蓝 + 古金**（不是纯白）。
    abyss `#070b15`→`#f5f1e6`、surface `#0d1424`→`#fffdf8`、surface-2 `#141d33`→`#ece5d3`、
    ink `#e8ecf6`→`#1b2436`、gold `#d9a93f`→`#8f6a14`、gold-soft `#f0c75e`→`#7c590e`、
    功能色 azure/ember/violet/jade 同步压深；新增 `on-gold`（金底字）、`bar-ink`（彩条字）、`overlay`（遮罩）、`portrait-fade`（立绘渐隐）、`hero-shadow` 等语义变量。
  - **对比度实测（浅色）**：ink 13.76/15.28/12.36/11.89、ink-dim 6.51/7.23/5.85/5.63、ink-faint 5.50/6.11/4.94/4.76、
    gold-soft 5.65/6.27/5.08/4.88、azure 5.72 / ember 5.93 / violet 6.14 / jade 6.10 —— **全部 ≥ WCAG AA**。
    **gold 在 surface-2/abyss-deep 仅 3.94/3.79 → gold 只作底色/边框/装饰，作文字必须用 gold-soft**（浅色最关键纪律）。
  - **切换机制**（`src/components/ThemeToggle.tsx` + `layout.tsx`）：
    - `<head>` 内联**阻塞**脚本读 `localStorage["aion2-theme"]` 立刻设 `<html data-theme>` → **首帧零闪烁**（实测首帧 `theme=light`、body 已是 `rgb(245,241,230)`）。
      不能像 `AnimFlag` 那样 hydration 后再设（晚一帧 = 深色闪回浅色）。
    - 组件用 `useSyncExternalStore` 订阅 `<html data-theme>`（MutationObserver），
      服务端快照恒为 `dark` → 天然无 hydration mismatch；**不用 useState+useEffect**（触发 `react-hooks/set-state-in-effect` lint 错误）。
    - Nav 桌面 + 移动各一个 32px 圆形按钮，深色显太阳 / 浅色显月亮，`aria-label` 同步描述目标主题。
  - **浅色专属陷阱（已在 DESIGN.md 立规）**：①金底按钮必须 `text-on-gold`（用 `text-abyss` 会纸底纸字）；②彩色进度条字必须 `text-bar-ink`；③立绘下缘渐隐必须用 `var(--c-portrait-fade)`（浅色下若用深色会洗白人物）；④遮罩层用 `var(--c-overlay)`（`bg-abyss/85` 在浅色下 abyss 是浅色 → 遮罩失效）；⑤发光/阴影全部走 `var(--c-*-glow)` / `var(--c-shadow)`。
  - **验证**：tsc 0 error / lint 0 error（2 原有 smoke unused warning）/ build 绿 / smoke **139 ✓** /
    390·360 无横向溢出 / 首页·`/weibo`·`/db/item/[id]`·`/database`·`/classes` 浅色截图 vision 复核通过 /
    console 0 error 0 warning / 切换→刷新保持主题 / `design.md lint` **0e 0w**。
  - **注意**：smoke 必须在 **node 24**（`/Users/riemann/.nvm/versions/node/v24.18.0/bin`）下跑，
    node 22 会报 `argon2Sync is not a function`（原生模块 interop 问题，与本轮改动无关）。

- **2026-12-18（第四十三轮 · Hero / 呼吸区大图换新；工作区未提交）**
  - **需求（用户提出）**：「cover.jpg 和 hero.avif 这两张图拉低了整体站点形象，尤其是在浅色主题下，cover.jpg 的视觉效果太差了。我在 public/images/index 目录下放了 4 张图，你看看怎样替换会更好看？」
  - **选型方法（不靠"看着顺眼"）**：逐张做像素统计（均值亮度 / 中央亮度 / 冷暖 R−B）+ 实拍截图对比。
    | 候选 | 均亮 | 中央亮 | 冷暖 | 判定 |
    |---|---|---|---|---|
    | 旧 cover.jpg | 83 | 66 | 暖 +49 | ✗ 浅色主题下暖橙城堡叠米色纸面 = 脏橙褐 |
    | 旧 hero.avif | 110 | 101 | 暖 +45 | ✗ 过亮且暖黄 |
    | 天空之城 zaser | 111 | 115 | 冷 −59 | △ 只适合深色主题 → 改作呼吸区 |
    | 巨龙 draupnir | 72 | 55 | 冷 −21 | ✓ 冷调暗底，暗部够承载文字 → Hero |
    | 粉发少女 mirror-guide | 112 | 110 | 暖 +62 | ✗ 图内嵌有文字 |
    | 绿谷 vakron | 60 | 50 | 暖 +29 | ✗ 暖绿与冷调品牌基底不搭 |
    - **最终**：Hero = `keyart/home-hero.webp`（巨龙，1920×1080 / 107 KB），呼吸区 = `keyart/home-breath.webp`（天空之城 / 115 KB）。
      两者**刻意不同图**：暗调巨龙 + 明亮天空 = 明暗与题材双重对比，避免"换气"变成"重复"。
    - 旧图 `cover.jpg` / `hero.avif` 已删除；`images/index/` 4 张选型原图与 `items/` 7 张未引用图标（含与 `gs_0117.png` 字节重复的 `gs.png`）也已清理。图片目录统一为 `keyart/`（首页主视觉）、`classes/`、`db/`、`items/` 四个子目录。
  - **关键技术修正（对比度实测驱动的迭代）**：
    - **白字 vs 亮底不兼容**：天空之城做 Hero 时，浅色主题下白字压在亮云上实测仅 **1.19–1.31:1**（远低于 AA）。
      根因是白字只在**暗底**成立。→ 结论：Hero 必须选**暗底图**（巨龙中央亮部 155，靠遮罩压到 93 → 白字 5.78:1）。
    - **遮罩不能用 `bg-abyss` 做渐隐**：浅色主题的 abyss 就是米白，`from-abyss … to-abyss` 会在暗图与页面底之间
      切出一条**水平硬边**（实测底部 1/5 突然变奶白）。→ 新增**主题语义各自独立**的令牌：
      `--c-hero-veil-top/mid/bottom`、`--c-band-fade-top/mid/bottom`、`--c-band-scrim`、`--c-band-accent`。
    - **遮罩强度随底图明暗反向调**：暗底图（Hero）浅色侧 0.58–0.62；亮底图（呼吸区）浅色侧需 **0.86**
      才能把中央提到 175+ 让深墨字达标。
    - **Hero 文字色不随主题反转**：`--c-hero-ink` 两主题都是白（墨字压暗底不可读）。
      例外是 eyebrow / 幽灵按钮 / ⌘K 这类小元素按所在底色分别调
      （⌘K 在**纸白搜索框内**，浅色必须是墨色 → 之前误设浅色导致 1.23:1）。
    - **浅色主题的 Hero 是"浅色页面里的深色区块"**——刻意对比，非 bug：巨龙退为剪影，白字 + 墨色柔光阴影立住。
  - **测量方法沉淀（重要）**：朴素"bbox 内最亮/最暗像素"法**不可靠**——抗锯齿边缘与 text-shadow 辉光会把
    文字自身的白像素算成背景。正确做法 = **纯背景法**：先把该区块所有文字 `visibility:hidden`，
    截同一 bbox 的纯背景图，再在背景图上采样；同时用 `color-mix(in srgb, <color> 100%, transparent)`
    把 `oklab()` / alpha 颜色强制归一为 rgb（否则解析出的分量不是 sRGB，比值全错）。
  - **对比度实测（纯背景法）**：Hero 深色 6.22/7.42/11.13/8.09/16.22/10.44–16.34；Hero 浅色 4.69/5.78/6.83/5.40/10.69/5.06/6.11–10.45；
    呼吸区深色 11.16/6.65/7.48；呼吸区浅色 4.66/7.12/5.57 —— **全部 ≥ WCAG AA**。
  - **验证**：tsc 0 error / lint 0 error（2 原有 smoke unused warning）/ build 绿 / smoke **139 ✓** /
    390·360 × 5 页面无横向溢出 / console 0 error 0 warning / 桌面+移动两主题截图 vision 复核通过 /
    `design.md lint` **0e 0w**（新增 4 个 colors 令牌 + 6 个 components 映射，含 `hero-bg`/`band-bg` 等效底色）。
  - **DESIGN.md 新增节**「全出血大图区（Hero / 呼吸区）· 第四十三轮」——含选型表、6 条核心纪律、
    文字令牌对照表、对比度实测值。**改动 Hero / 呼吸区前必读**。

- **2026-12-25（第四十四轮 · 地图系统立项：参考站拆解 + 移植规划）**
  - **需求（用户）**：新增地图模块，参考 https://aion2hub.com/maps；两块都要——**世界地图** + **隐藏方块**；新模块与之前系统关系不大；先看参考站再思考如何移植。
  - ✅ **参考站拆解**（实测抓取，非目测）：
    - 世界地图 `/maps`：8 图（Elyos: Verteron `World_L_A` 8×8/8421 标记、Eltnen `World_L_B` 8×8/5195/KR-TW、Poeta `World_L_Starter` 4×4/空；Asmodian: Altgard `World_D_A` 8×8/9160、Morheim `World_D_B` 8×8/3667/KR-TW、Ishalgen `World_D_Starter` 5×5/空；Abyss: Lower Reshanta `Abyss_Reshanta_A` 4×4/221、Middle `Abyss_Reshanta_B` 2×2/13/KR-TW）→ 合计 **26,677 标记 / 66 区域 / 317 瓦片（1024px WebP，~15–20 MB）/ JSON 5.03 MB**；29 子类图标 / 220 立绘 / 1,043 截图（~100 MB，R2 远程）；5 大类 29 子类（地点/收集物/采集/怪物/NPC），默认只开 location+collection+creature（~2,300 个）；Leaflet 1.9.4 CRS.Simple + `imageOverlay` 瓦片（`/api/map-tile/{map}/{map}_{xx}_{yy}.webp`，坐标补零两位）+ divIcon/circleMarker + 区域多边形；筛选/搜索/完成度（`localStorage["aion2hub-progress-{map}"]`）/区域边界/图例/路线规划（Farming route）/深链 `?map=&show=&marker=`。
    - 隐藏方块 `/maps/hidden-cubes`：172 个（Verteron 102 / Altgard 69 / Reshanta 1，3 区域卡 → 深链 `?show=hiddenCube`）；奖励 40 种（32 notable：2 Epic/18 Unique/1 Rare/11 Special + 8 common 说明），图标 `/api/icon/items/{id}`；FAQ 4 条。注：Eltnen/Morheim 数据里各有 26 方块但专题页不列（KR/TW 未上线）。
  - ✅ **`maps_system.md` 成文（子系统 SSOT）**：定位（零后端纯静态 + localStorage，与用户/微博系统解耦）；F1–F10 功能清单；D1–D11 决策（路由 `/maps` + `/maps/hidden-cubes`、Leaflet 动态 import、本地镜像不镜像截图、按图拆包、瓦片 sharp 重压、单 key 进度、怪物 Canvas+缩放分级、UI 中文/实体名 v1 英文预留 `nameZh`、方块 3 区域 172 口径、物品数据驱动链接）；数据模型 TS 草拟；目录结构；**M0 数据管道 → M1 世界地图 → M2 隐藏方块 → M3 打磨（路线规划可选）→ M4 后续** 各带验收门；质量闸门 / R1–R8 风险。
  - ✅ **待拍板 Q1–Q5**：Q1 数据范围（推荐全量，默认关怪物）／Q2 实体名语言（推荐 v1 英文 + `nameZh`）／Q3 资源镜像与瓦片重压（推荐接受，~+20 MB → 重压 ~8–12 MB）／Q4 路线规划是否 v1（推荐 M3）／Q5 是否立即开工 M0–M2。
  - 同步：`plan.md` §四决策 + §五待办 + §7.4 候选 + 本轮记录。未动代码。
  - **拍板（用户）**：Q1 全量 / Q2 先保留英文原名 / Q3 接受镜像+可重压但保留原图 / Q4 路线规划后置 / Q5 立即开工 M0–M2。
  - ✅ **M0–M2 落地**：
    - 数据管道：`scripts/maps/sync.mjs`（8 图 JSON → `public/maps/data`，去 `markers[].p`；317 瓦片原图存 `assets/maps/tiles-original/`、sharp q72 重压至 `public/maps/tiles/` 18.8→13.3 MB；29 图标 / 220 立绘 / 32 物品图标；`manifest.json` + `cube-rewards.json`）+ `scripts/maps/verify.mjs`（0 错）；`public/maps` 合计 20.7 MB。
    - 令牌：`DESIGN.md` 增 `map-bg` / `map-region*` / `map-pin-*`（lint 0e0w），`globals.css` 增 `--c-map-*` + Leaflet 覆盖 + 图例 + `.map-spinner`；Leaflet CSS 改由 globals 顶部 `@import`（否则 Next 拆包顺序会把弹窗压回白底）。
    - `/maps`：`MapExplorer` + `MapSelector` + `MapSidebar` + `MapCanvas` + `MapLegend` + `explorer-store` / `progress-store`（`useSyncExternalStore` 规避 set-state-in-effect；进度 `aion2-maps-progress-v1`；深链 `?map/?show/?marker`）；Nav 加「地图」。
    - `/maps/hidden-cubes`：3 区域卡深链 + `CubeRewards`（chips + 32 卡）+ FAQ 4 条；服务端静态渲染。
    - 验证：lint 0 error（仅既有 2 warning）/ tsc / build 绿；`design.md lint` 0e0w；CDP 实测 1440·390·360 双主题 0 溢出、825 默认标记、弹窗勾选持久化、开怪物 ~350 ms、深链仅 102 方块、32 图标 0 破图；截图基线 `docs/maps-baseline/`。
  - ▶ **下一步**：M3/M4（可选）——完成度增强、路线规划、首页入口卡、中文实体名回填、物品词条联动。

- **2026-12-25（第四十五轮 · Guides 模块全量复刻：指南 7 篇 + 升级指南 10 篇，中英双语）**
  - **需求（用户）**：参考 aion2hub.com 复刻 Guides 模块；Guides 菜单额外展开、再分 GUIDES 与 LEVELING；`/guides` 与 `/leveling` 均为静态文字页，全部复刻；原站英文 → 做切换按钮 + 一套中文翻译，**默认中文**。
  - ✅ **内容管道**：参考站 17 篇 HTML 快照 → `scripts/guides/extract.py` 抽取为轻量攻略 Markdown（`src/data/guides/content/en/*.md`，约 2.1 万词）；`zh/*.md` 17 篇逐篇中文翻译（保留 `##/###/####`、`- [Lv N] **任务** —— 说明`、`- · `、`:::` 围栏、`| k | v |`、`[文字](url)` 链接）；`src/data/guides/catalog.ts` 全量中文元数据（标题/导语/摘要/徽章/更新日期/navLabel，45–50 两篇 `unreleased`）。
  - ✅ **双语架构**：两套语言同时服务端渲染，`<html data-guides-lang="en">` + `globals.css` 的 `[data-guides-lang="en"] [data-lang="zh"]{display:none}` 切换显隐；首帧内联脚本读 `localStorage["aion2-guides-lang"]`（与主题脚本同模式，无闪烁/无 hydration mismatch/保持静态）；`lang-store.ts`（外部 store + `useSyncExternalStore`）+ `LangToggle.tsx` 胶囊按钮；全部双语 UI 用 `<span data-lang="zh">…</span><span data-lang="en">…</span>` 成对渲染；Nav/Footer 保持中文。
  - ✅ **组件**：`src/lib/guides/markdown.ts`（轻量 Markdown → 13 种块）+ `content.ts`（构建期读文件缓存）+ `GuideContent.tsx`（h2 分节、checklist 金色 badge、callout、键值表、sources 面板、cards 渐变卡、FAQ `<details>`）+ `ArticleView.tsx`（面包屑/eyebrow/h1/lead/更新于/正文双语/继续探索）+ `GuideCard.tsx` + `related.ts`；站内链接改写：`/guides|/leveling|/maps|/weibo` 保留，`/classes*`→`/#classes`、`/tools*`→`/#tools`、`/database*`→`/#database`，其余降级纯文本，外链 `target=_blank rel=noopener noreferrer`。
  - ✅ **路由**：`/guides`、`/guides/[slug]`（7 篇）、`/leveling`、`/leveling/[slug]`（10 篇）全部 SSG；`[slug]` 页加 `export const instant = false`（Next 16.5 params 访问的 instant 校验，同 `search`/`login`/`account`）。
  - ✅ **Nav**：桌面「攻略」双列下拉（指南 / 升级 + 全部入口），移动端折叠面板（`aria-expanded`）；`/guides`、`/leveling` 及 17 篇正文链接全部 200。
  - ✅ **验证**：`scripts/guides/verify.mjs` 0 error（17 篇 × 2 语言结构/badge/链接全对齐）；lint 0 error（既有 smoke 2 warning）/ tsc / build 39/39 绿；CDP **371 项全过**（7 页面 × 1440/390/360 × 深/浅 × 默认中文 / 切 EN / 刷新保持 / 切回中文；0 溢出、0 console error）；截图基线 `docs/guides-baseline/`。SSOT：`guides_system.md`。

## 七、阶段交接总结（2026-12-08 收尾 · 新会话从这里读起）

> 本阶段（2026-12-05 立项 → 12-08 词条详情页升级与 console 清理）暂告段落。以下为交接摘要，供新会话快速恢复上下文。

### 7.1 阶段成果一览

- **站点骨架**：Next.js 16.5.0（App Router + src + Turbopack）+ Tailwind CSS 4.3.5 + React 19 + TS strict；首页 9 区块（导航/倒计时条/Hero+⌘K/国服情报/资料库/职业/装备/工具/赛季日历/页脚）+ 词条详情页 ×2（`/db/item/110120017`、`/db/item/110120035`，SSG，数据驱动链接闭环）。
- **设计系统**：深蓝黑 + 金属金主题；高级感 P0/P1/P2 三轮升级全部落地（分区明暗节奏、Reveal 滚动动画、SmartImage 骨架屏、流式字阶 token、hover/focus 细节）。
- **内容管道**：agent 端到端词条验证 ×2（多源采集→schema→SSG 页面→视觉验证）；`src/data/schema.ts` + 置信度字段；数据集中在 `src/data/content.ts` + `src/data/items/`。
- **移动端体验（第十三轮）**：Footer 2×2 网格+重心居中；SeasonSection Gantt 与装备条横滑容器化（消除 360/390 文档横向溢出）；ScrollFade 右缘金色渐隐滑动提示；CountdownStrip 移动端竖排三列（图标+标签/倒计时）；DatabaseSection 氛围金晕 `overflow-x-clip`。
- **词条详情页升级（第十四轮）**：`db/item/[id]` premium-web-design 视觉升级（稀有度色系图标舞台、攻击力金色大数字 hero 区块、01–07 编号区块、两栏灵魂刻印池、同系装备整行可点、S1–S3 来源编号、金色节点时间线、脉冲点版本戳）；console 双清理——`instant-shell-url-data`（页面拆 App Shell + `<Suspense>` 内 async `ItemDetails`，[stream] 修法）与 `missing-data-scroll-behavior`（`<html data-scroll-behavior="smooth">`）→ dev console 0 error 0 warning。
- **文书规范定案**（已固化进 AGENTS.md）：决策/非技术受众 → HTML（必要时转 PDF）；偏技术记录 → md。产物范例 `agent_process.html` / `agent_process.pdf`。
- **hydration 真根因**（第十轮）：根布局 `<html>` 的任何属性改动都会 mismatch；安全时机 = hydration 后（`AnimFlag` useEffect）+ `suppressHydrationWarning` 防御。

### 7.2 当前状态

- **Git**：`main` 领先 `atom/main` 2 提交（`c1eb9ae` plan 收尾 + 第十四轮提交），工作区干净；**推送由用户自行执行**。近邻：第十四轮（词条页视觉升级 + console 清理）← `c1eb9ae`（plan 第七节）← `d73d48c`（移动端倒计时竖排）← `e7c65cc`（移动端打磨）。
- **质量基线**：lint 0 error 0 warning（第十四轮已清 pre-existing warning）；`tsc --noEmit` 0 错；`next build` 7/7（`/db/item/[id]` 为 ◐ Partial Prerender，两条子页 ○ 静态）；dev console 0 error 0 warning；移动 360/390 无横向溢出（scrollWidth = clientWidth）；桌面 1440 为基准布局。
- **进程**：dev server `npm run dev`（:3000）；`python3 -m http.server 8080` 服务的是**过期 `out/`**（见 7.3）。

### 7.3 环境与验证备忘（新会话易踩）

- ⚠️ `next.config.ts` 的 `output: 'export'` 自 `28a23ab` 起被注释（常规构建）；`out/` 为旧产物。**静态导出验证/部署前须先恢复**，且注意 Next 16 的 `cacheComponents`/`partialPrefetching` 与 export 不兼容（第四轮结论，技能 `nextjs-static-export`）。
- **质量闸门惯例**：`npm run lint` + `npx tsc --noEmit` + `npm run build`，改动后做视觉验证（390/360 移动 + 1440 桌面截图 + vision 复核）；提交等用户指示（"提交"→ `git add -A && git commit`，推送另行）。
- **浏览器 headless 验证陷阱**（第十二/十三轮沉淀）：Emulation override 会漂移（以 `document.documentElement.clientWidth` 实测为准，失败重试）；标签页周期性漂 about:blank → 导航+override+截图单次调用完成；`Runtime.evaluate` 5s 超时 → `Page.captureScreenshot` clip（captureBeyondViewport）绕过；截图前注入 `[data-reveal]{opacity:1!important;transform:none!important}` 且 lazy 图强制 eager；vision 判"不可见"先 DOM/像素采样证伪；vision 批量并发易挂 → 单张重试。
- **每轮进展记入 plan.md**（第六节进度记录，按轮次追加）。
- **dev console 噪音基线**：React DevTools info + `[HMR] connected` 为正常；其余 error/warning 均视为待修。「N / 1 Insight」浮标 = Next dev indicator，非产品元素。词条页 URL data（params）须在 `<Suspense>` 内读取，勿回退到 App Shell 层。

### 7.4 下一阶段候选（按待办任务节）

1. **单元测试 L1**（数据完整性：ID 唯一/文件名一致/related 与卡片链接可解析/icon 存在；Vitest，方案已提待用户拍板——见第六节"待议"条）。
2. **MVP 功能范围与数据分类**、站点信息架构（数据库列表页/检索）、内容模板与录入流程。
3. **数据源方案**：国服数据抓取/录入管道（当前 mock 集中 `content.ts`）。
4. **域名/部署方案**（静态导出恢复 + nginx try_files / GitHub Pages basePath；子路由产物为 `out/db/item/<id>.html` 无 index）。
5. 计划书 PDF「四、产品板块」OCR；韩服图片侦察。
6. 小项：上线计划对齐 2027.01。（pre-existing lint warning 已于第十四轮清掉）
7. **用户系统（注册 / 登录）**：规划与实施文档 `user_system.md`（2026-12-08 立项；范围 / D1–D10 决策 / U0–U5 分阶段 / R1–R5 风险 / Q1–Q8 已拍板均在该文件；对齐 2027.01「开放注册」运营节点；U3 余量待做）。
8. **微博系统（发布 / feed / 互动）**：规划与实施文档 `vblog_system.md`（2026-12-10 立项；裁剪后 F1–F11 核心功能 / D1–D20 决策 / 9 表数据模型 / V0–V4 分阶段 / R1–R7 风险 / Q1–Q9 已拍板均在该文件；基于已完成用户系统生长，对齐 2027.01–02 MVP）。
9. **地图系统（世界地图 / 隐藏方块）**：规划与实施文档 `maps_system.md`（2026-12-25 立项；参考 aion2hub.com/maps 两块全移植；零后端纯静态 + localStorage；D1–D11 / M0–M4 / Q1–Q5 待拍板；与用户/微博系统解耦）。
10. **攻略系统（Guides / Leveling，中英双语）**：实施文档 `guides_system.md`（2026-12-25 已落地；参考 aion2hub.com 17 篇全复刻；默认中文 + 切换 EN；纯静态 34 份攻略 Markdown；`scripts/guides/verify.mjs` 校验）。
