---
name: jub0t-Concat
title: Concat：大半提交带 AI 共同署名的开源视频编辑器
summary: Rust 加 Slint 的视频编辑器：MCP 是 API 的薄适配层，回归测试不存基准图，模块文档先写防住的故障。
repo: https://github.com/jub0t/Concat
description: The open-source CapCut alternative.
stars: 22687
forks: 2798
contributors: 57
language: Rust
languages:
  Rust: 74.2
  Slint: 14.8
  Kotlin: 4.2
  Inno Setup: 2.3
  Python: 2.2
  WGSL: 1.4
avatar: /projects/jub0t.png
license: AGPL-3.0
tags: [video-editor, rust, slint, mcp, agent-automation, verification, desktop, local-first]
pinned_commit: 22dcbdc776e4906d43a343f309c61e09bdf3c239
evaluated_at: 2026-11-28
updated_at: 2026-11-28
related: []
---

Concat 是一个只在自己机器上运行的视频编辑器，macOS/Windows/Linux/Android 四个平台各有构建：Rust 写引擎，Slint 写窗口，FFmpeg 链接进二进制，字幕、配音和抠像用的模型下载一次后离线运行。仓库 2026-08-25 建立，评估钉在 94 天后的 commit，约 27 万行，其中 Rust 22.4 万行，Slint 4.1 万行。1,760 个提交里 1,192 个带 Claude 或 Cursor 的 Co-Authored-By 尾注，主作者一人占 89%。评估当天 22,687 星，AGPL-3.0，v0.2.13，README 自称 beta。这张卡主张两件事值得看：agent 与脚本怎样用和窗口相同的编辑语义剪片；提交大半带 AI 共同署名的原生代码库，靠什么让「做完了」站得住。窗口本身的验证还离不开人盯着屏幕，这一半它没有解决。

## 它解决什么问题

发布帖（Discussion #3）给项目定了硬约束：不接任何第三方云 API，功能必须在消费级台式机上本地跑得动，原话里连「土豆」都提了。视频编辑又要求帧级精确，一次剪切差一帧，预览和成片就对不上。在这个前提下，README 多写了一句「Also for machines」：内置 MCP server 和 JSON-RPC API，Claude 和脚本也可以剪。

于是有三个设计问题。桌面应用的自动化入口通常是二等公民，宏和插件各有各的语义，与窗口里的操作对不上；Concat 要让人在窗口里做的编辑，和 agent 或脚本提交的编辑，是同一种东西。渲染结果要跨操作系统、GPU 和编码器去验证，逐张存基准图既贵又脆。代码的提交大半带着模型的共同署名，一个决定如果只活在某次对话里，下一个来改代码的 agent 就读不到。

## 怎么解的

22 个 crate 组成一个 Cargo workspace，依赖只朝一个方向流：`concat-core` 没有任何依赖，`concat-media` 是唯一知道 FFmpeg 存在的 crate（[src/README.md](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/README.md)）。

编辑语义只定义一次。窗口里的每一次拖拽最终是一条 `concat-doc` 命令，命令在草稿上执行，提交时过 Schema 检查，通过才成为新文档和一步撤销。API 的 `edit.apply` 带的是同一种命令，窗口之外的入口（命令行、socket 服务、MCP，以及 Android 壳用的 UniFFI 绑定）都经过 `concat-api` 这一个分发器。窗口自己不经过分发器，多步编排（探测后添加、渲染前找遮罩和画标题）在窗口代码与 API 里各有一份，[模块注释](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/crates/concat-api/src/lib.rs#L15-L21)把这件事写明了。

效果是文件夹。[packages/](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/crates/concat-effects/build.rs) 下 154 个目录，`effect.toml` 声明参数和后端，WGSL 着色器或 FFmpeg 滤镜链模板就是后端本身，`build.rs` 在编译期把目录列成一张表，Rust 里没有任何一处按名字登记单个效果。导出要跑大量不属于 Concat 的代码（每一帧底下的显卡驱动、FFmpeg 解码器和芯片编码器），桌面版把每一次导出交给 `--worker <name>` 子进程：worker 死在显卡驱动里或者卡住，导出改用 CPU 重画一次，死在别处则当场失败并说明原因（[export_apart.rs](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/crates/concat-host/src/export_apart.rs)）。

## 设计亮点

**MCP 是 API 之上的薄适配层。** [concat-mcp](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/crates/concat-mcp/src/lib.rs) 的 50 个工具，多数是一个 API 方法或一条编辑命令，参数 schema 由 schemars 从 Rust 类型生成，再按方法切开。类型旁写的文档注释就是 agent 读到的字段说明，命令加一个字段，下一次构建自动到达 agent（[schema.rs](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/crates/concat-mcp/src/schema.rs)）。工具名只增不改，agent 的指令和用户的白名单靠名字引用工具（[tools.rs](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/crates/concat-mcp/src/tools.rs#L13)）。50 个里 11 个标只读，5 个标破坏性；`preview_frame` 能带 `output` 覆盖文件，就按破坏性标，宁可多问一次（[tools.rs#L515-L524](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/crates/concat-mcp/src/tools.rs#L515-L524)）。两个测试守着这张表：每个工具都有 schema、样例和不超过 64 字符的唯一名字，每个样例既过 schema 校验，又被对应的 Rust 类型读回（[tools.rs#L1161](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/crates/concat-mcp/src/tools.rs#L1161)）。

**agent 碰不到屏幕上打开的那份工程。** `concat --mcp` 有两个后端。在设置里打开 Automation 后，把地址和令牌写进配置文件夹里一个仅本人可读的 `automation.json`，MCP 优先连它，走窗口自己的工程登记表和唯一的导出槽位；连不上才在本进程里跑一个无窗口的引擎（[backend.rs](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/crates/concat-mcp/src/backend.rs)、[discovery.rs](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/crates/concat-server/src/discovery.rs)）。工程文件夹的归属分两层：进程内窗口与 API 共用一张登记表，进程之间靠操作系统文件锁 `concat.lock`，锁随进程生死，崩溃后下一个打开者直接接管（[lock.rs](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/crates/concat-host/src/lock.rs)）。socket 服务对回环地址也要令牌，没给就生成 128 位随机令牌，只有启动它的进程拿得到（[concat-server](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/crates/concat-server/src/lib.rs)）。直接改窗口里打开的工程（live mode）是 #337，评估时还开着。

**回归测试不存基准图，让媒体自己报身份。** 语料库 52 个用例放在 `src/corpus/cases/`，每个 [case.json](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/corpus/cases/cut/case.json) 写明三件事：要生成哪些媒体，按什么顺序发请求搭起工程，导出必须是什么样。生成的每一帧左上角有 20 个 16×16 的灰度块，编码媒体编号、源帧序号和校验位；电平只取 16 和 235，信息全在亮度里，4:2:0 的色度抽样碰不到它（[code.rs](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/crates/concat-corpus/src/code.rs)）。导出后读回来，一帧报出自己是哪段媒体的第几帧；混帧、黑帧或者被位移缩放过的画面判为不可读，不会误认成另一帧。少一帧，多停一帧，或者切点差一帧，都变成已知位置上的一个错码，在任何操作系统、GPU 和编码器上结论一致，一张参考图也不用存（[concat-corpus](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/crates/concat-corpus/src/lib.rs)）。只能看外观的部分才存 golden，过两道门，NVIDIA 的 FLIP 加逐块 ΔE2000；参考图只在显式 bless 时写入，CI 里永远不写（[golden.rs](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/crates/concat-corpus/src/golden.rs)）。用例的步骤就是 socket 调用方会发的 JSON（[case.rs](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/crates/concat-corpus/src/case.rs)），语料库因此顺带保证每条进入编辑器的路径真实调用方都到得了。

**模块文档先写它防住的故障。** 几乎每个 crate 的 `//!` 开头是同一个句式：以前出过什么错，这里的结构让那种错再也写不出来，后面跟着 issue 号。调度器把四条旧故障写在最前面：保存曾排在导出后面，一崩就丢掉上次存盘后的全部编辑；取消曾靠在错误文本里找 cancel 这个词；失败的分析每次编辑都重跑一遍；每个任务自选线程数，两个核被要求跑六十个。解法逐条对应（[concat-sched](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/crates/concat-sched/src/lib.rs)）。全库 16 处注释带着 `(audit 2026-09-23, #N)`，指向一次内部审计的编号条目，例如 API 拒绝超过 8K 的帧请求（[concat-api#L99-L102](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/crates/concat-api/src/lib.rs#L99-L102)）。文档模型把规则编到 50 条，每条配一个以它命名的测试（[model/mod.rs](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/crates/concat-doc/src/model/mod.rs)）。取舍旁边放测量：有序映射用自写的 B+ 树还是 rpds，由一张基准表决定，条件写全（2026-11-20，Apple M5，rustc 1.93.1，负载约 3），十万条目下算出一次提交改了什么，自写树 259 纳秒，rpds 0.73 毫秒（[map.rs](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/crates/concat-doc/src/map.rs)）。这些注释里的示例是 doctest，CI 单独跑一遍（[ci.yml](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/.github/workflows/ci.yml#L227)）。

**CI 跑的是打好的包，也按最老的 CPU 跑。** x86_64 包承诺只用到 AVX。[isa-scan.sh](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/scripts/ci/isa-scan.sh) 把包里每个二进制反汇编，数 AVX2、FMA 和 BMI 一类指令，逐文件给上限：运行时自己分发的库（FFmpeg、ONNX Runtime）记 `any`，没有登记的文件一条都不许有（[isa-allow.txt](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/scripts/ci/isa-allow.txt)）。反汇编说不清一条指令会不会真被执行，所以冒烟测试再把包放进 Intel SDE，模拟 Ivy Bridge 和 Sandy Bridge 各跑一遍（[smoke-linux.sh](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/scripts/ci/smoke-linux.sh)）。这道检查来自真实事故：0.2.6 在非 AVX2 的机器上一启动就以非法指令崩溃（#313）。`smoke_export` 也是事故催生的：只跑到第一帧的冒烟测试连续放过两个版本，0.2.10 和 0.2.11 在手机上一点导出窗口就卡死（#747、#786）；现在 CI 在窗口自己的事件循环里把一个片段从导入走到导出（[smoke_export.rs](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/crates/concat/src/smoke_export.rs)）。

**给 agent 的仓库技能只讲构建和验证，并划清自己证明不了什么。** 仓库里给 agent 的入口只有一个文件，[.claude/skills/run-concat/SKILL.md](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/.claude/skills/run-concat/SKILL.md)，根目录没有 AGENTS.md 或 CLAUDE.md。它先讲最常见的失败：Cargo workspace 根在 `src/` 而不在仓库根。然后排顺序，先跑便宜的检查（受影响 crate 的测试，加 `cargo check -p concat`，后者才暴露 `.slint` 属性与 Rust 绑定接不上的错误），再起窗口。最后一条是纪律：窗口起起来以后，没有亲眼看到也没有用户告知，不许声称某个界面行为是好的，原话是类型检查和测试验证代码正确，不验证功能正确。迭代速度也写进了构建配置：`quick` 档把窗口 crate 降到 opt-level 0 并开增量，上游自报一次 Rust 改动重编 20 秒，`.slint` 改动 25 秒，起点是 3 分 20 秒（[src/Cargo.toml](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/Cargo.toml)）。

## 借鉴清单

**能搬的：**

- MCP 做薄适配层：工具表从 API 的类型生成，名字只增不改，只读与破坏性的标注从保守处标，再用测试守住 schema 与样例的往返
- agent 的读接口分紧凑与完整两档（`timeline_read` 与 `project_get`），回给 agent 的预览图默认封顶 1280 像素
- 自动化与前台隔离：优先经过正在运行的应用自己的服务，工程归属用进程内登记表加操作系统文件锁，回环也要令牌，写入限定目录
- 自报身份的合成媒体：把「结果对不对」编码进测试素材本身，替代成批的基准图，读不出就判不可读，不猜
- 用例直接使用真实调用方的协议格式，回归测试顺带保证每条入口可达
- golden 只留给只能看外观的部分：两道门，显式 bless，CI 永不写
- 模块头注释的句式：旧故障，现在的结构如何使它写不出来，issue 号；取舍旁边放带条件的测量
- 仓库给 agent 的技能写明最常见的失败、检查的先后顺序，以及自己证明不了什么
- CI 启动打好的包：走一遍真实用户路径的冒烟，外加最老 CPU 的模拟器

**不适用的：**

- 许可：AGPL-3.0 加商业授权双轨，贡献按 MIT-0 授权给所有人（贡献者保留版权），Slint 走 GPL-3.0 选项；代码搬不进闭源产品，这套「单一权利人加 CLA」的安排也只适合一个人拥有全部版权的项目
- 领域绑定：705,600,000 的 tick 基数、WGSL 和链接式 FFmpeg 只对时间线编辑器有意义；由类型生成 schema 需要一个静态类型的单一事实源，动态语言栈里这层保证会弱很多
- 构建与维护成本：本地要 FFmpeg 开发库、cmake 和 C++ 工具链；`src/patches/` 里 4 份 vendored 补丁每次升级上游都要重新套用（[patches/README.md](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/src/patches/README.md)）
- 窗口不是分发器的客户端：多步编排在窗口和 API 各写一份，新项目应该让 GUI 从第一天起就走同一个分发器
- agent 对界面的验证仍是空白：CI 的冒烟脚本是固定剧本，通用的界面驱动和 live mode 都没有；`run-concat` 让 agent 去问用户，这一招在没人盯着屏幕的团队里不成立
- `concat-mobile` 自称 Spike；Windows on ARM 构建暂停（#326）；Windows 包未签名

## 局限

快照口径：22,687 星、2,798 forks、57 位贡献者，v0.2.13（2026-11-27），14 个 release，44 个 tag，340 个 open issue，数据截至 2026-11-28。GitHub 的 dependents 计数为 0，它是应用而非被依赖的包，卡上不列这一栏。1,760 个提交中 1,570 个出自主作者的两个署名；尾注统计自 git 历史，它是作者的自我声明，不等于代码行数的归属比例，11 月的 479 个提交里有 458 个带尾注。行数用 `wc -l` 计，含空行、注释和测试代码。

这张卡的判断是，模块文档里那套写法只有在有人复核时才是资产：团队里没人核对注释里的基准数字，代码一改它们就过期，写下的数字比没有更糟。本卡结论全部来自源码、git 历史与官方文档的静态阅读，未构建也未运行；文中的基准数字均为上游自报，条件见原文。

## 相关

站内《[验证工程](/sdlc-playbook/articles/verification-engineering/)》讲「做完了」只是主张、检查才是证明，Concat 的语料库与按规则命名的测试是这套说法在一个原生工程里的落地。《[Harness Engineering 的五条实战规则](/sdlc-playbook/articles/harness-five-rules/)》主张每次纠正都沉淀成确定性检查，这里 16 处带审计编号的注释展示了纠正落在哪里：类型、测试和 CI 各就各位。项目卡《[kanzo](/sdlc-playbook/projects/emanuele-em-kanzo/)》同样收窄了 agent 侧的接口，可以对照两边怎么划人机边界；《[mcp-server-cloudflare](/sdlc-playbook/projects/mcp-server-cloudflare/)》解决的是多个 MCP 服务的工厂化，Concat 只有一个 API，薄适配层就够。上游：[docs/MCP.md](https://github.com/jub0t/Concat/blob/22dcbdc776e4906d43a343f309c61e09bdf3c239/docs/MCP.md)、开发者文档 [concat.standalones.org/docs](https://concat.standalones.org/docs)、发布与贡献规则所在的 [Discussion #3](https://github.com/jub0t/Concat/discussions/3)。
