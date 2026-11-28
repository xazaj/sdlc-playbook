---
name: actions-speedup
title: actions-speedup（GitHub Actions 提速）
summary: 查 GitHub Actions 慢在哪并提速，附前后对比，不靠少测换时间。
category: verify
kind: skill
invoke: install
origin: external
provider: yuwen-cool/actions-speedup
asset: actions-speedup
upstream: https://github.com/yuwen-cool/actions-speedup
license: MIT
pairs_with: []
agents:
  - Claude Code
  - Codex
  - pi
release_source: git
evaluated_version: "58ff9987"
evaluated_at: "2026-11-28"
---

## 何时用

CI 跑在 GitHub Actions 上，慢的原因从 workflow 文件上看不出来，这时用它。三个信号：PR 等 check 的时间拖住了合并；agent 提 PR 比 CI 消化得快；同一套测试在 Actions 上比本地慢好几倍。它先读运行历史和日志，把每个 job 的耗时拆出排队和准备两段，再单列真正执行步骤的时间，然后从最慢的步骤追进测试辅助代码和构建脚本，最后交出改动清单和一张前后对比表。

最该走到这里的是两种判定。一种是时间花在测试或构建代码内部，例如几个用例各自真实等待 30 秒，断言辅助函数为了拼错误信息把被测函数再调一遍，或者 configure 脚本对着两万多条的列表做线性查找。另一种是要一组能复现的前后数字，向团队证明该跑的测试一个没少。

动手前它先定三件事，缺哪件问哪件。一是优化目标是等待时间还是 runner 分钟数，两者常反向，用户不说明时按缩短等待算。二是哪些测试与系统矩阵不能动。三是范围到哪些 workflow，PR 检查、发布流水线和定时任务分开看。

不适用：从零搭 CI，它诊断已有的慢，不设计流水线；Jenkins、GitLab CI 等其他系统，脚本全走 GitHub API；纯安全审计；排查某一次失败的运行；仓库还没有可读的运行历史，画像里标着 too few 的样本只能当线索。只想降费用的话要留意，上游唯一一次真实运行里等待降了七成多，runner 分钟数没有降。

## 这一版怎么样（58ff9987）

本卡通读了这一版的全部 14 个文件，从 SKILL.md 与两份 references 到五个脚本和 evals/results.md。本机（Python 3.14.3）上跑过三样：10 个离线测试，对公开仓库 vercel-labs/skills 的一次真实诊断，以及临时目录里的项目级安装；让 agent 带着技能走完十个步骤的效果没有测。

- 默认只读。它分 inspect 与 experiment 两种模式，前者不执行仓库代码也不改文件，后者要用户同意才进入；GitHub 上的任何写操作都要单独确认，包括 push、开 PR 和改设置。脚本只用 Python 标准库，对 GitHub 只发 GET 请求，下载的日志写在仓库之外的临时目录，脚本不负责清理。
- 诊断脚本的代价可控。在 vercel-labs/skills（2020 次运行、4 个 workflow 文件）上，`ci_diagnose.py --limit 40 --logs 2` 跑了 77 秒，按限流余额的前后差估计约 70 次 API 调用，与上游自报的 60–100 次相符。静态扫描报出的线索里，ci.yml 缺 `cancel-in-progress` 与 publish.yml 用了 `fetch-depth: 0` 两条，对照文件属实。
- 报告约束严格。不许靠少测提速，删测试、缩减矩阵，或把合并前的检查挪到夜间，这类降低保障的改动它一律交回给用户决定。每个数字要有来源和样本数，改动后没有真实运行就不许写「快了 N 倍」，预期收益与实测收益分开列。
- 「30–35 分钟降到 6–9 分钟」是上游自报，只来自作者自己的一个私有仓库，每边两次运行。测试仍是同样的 4,121 个，runner 分钟数没有降（约 32 对 30–35）。提速来自把一个串行 job 拆成六个并行，加上删掉测试里的重复工作，这组改动对该仓库成立，换一个仓库没有保证。
- 盲测里它与 10 条提示词基本打平。上游拿 25 个公开仓库做对照，评分依据是维护者后来合并的提速 PR。这一技能检查单的第 1–10 项改编自 @HiTw93 的 10 条 CI 提示词。七轮下来两者总分都在噪声范围内，提示词略高：前四轮 44 分制 23.5 对 25，第 6、7 两轮 62 分制 25.25 对 28.25，两名打分者都把提示词排在前面。两者的强项不同，它更常找到测试与构建代码内部的原因，提示词更肯改收益小的卫生项。每种方法每个仓库只跑了一到两次，上游自己也说这些分数只能当参考。

本机实测踩到两处误报，读它的报告时先核对这两类：

- `test_times.py` 解析逐测试耗时时不去掉 ANSI 转义。node:test 的结果行带颜色码，vercel-labs/skills 的日志里有几百行测试结果，它只认出 1 行，紧接着给出一条假线索，说最慢的 15 个测试占了全部测试时间的 100%。其他默认带色输出的 runner 大概率同样漏读，未逐一验证。
- 日志信号 `compiled-tool` 把 npm 自己的升级提示（`To update run: npm install -g …`）当成每次运行都在装工具，对应的 e2e.yml 里并没有这条命令。

待验证（本卡未实测）：agent 按十个步骤走完的真实效果与 token 消耗；改动推上去之后 `ci_profile.py` 的前后对比；Claude Code、Codex 与 pi 在新会话里的实际触发，本卡只确认了三者的安装落点。

风险：SKILL.md 有 18.8 KB，触发后整份进上下文，两份 references 按需再读。仓库在评估前一天建仓，只有 2 个 commit 和 1 位作者，没有 tag 与 release，SKILL.md 自称 trial。找到原因的主要是模型本身，脚本只负责把线索列全，上游盲测的结论也是这一句。评估当天 `npx skills` 的评估面板给它标了 Snyk Med Risk，没有附理由，上面关于只读的结论来自本卡对脚本源码的通读。

## 安装 prompt

复制整块，贴进目标项目的 agent 会话。prompt 描述结果而不写命令，任何 agent 都能执行：

````text
请让 actions-speedup（GitHub Actions 提速技能）在本项目可用，按 1→5 顺序做完再继续别的事：

1. 【检测】检查两个级别的安装状态，只报告结论：
   - 用户级：~/.claude/skills/actions-speedup/、~/.agents/skills/actions-speedup/、
     ~/.codex/skills/actions-speedup/
   - 项目级：.claude/skills/actions-speedup/、.agents/skills/actions-speedup/
   同时确认两个前置条件：gh CLI 已登录，Python 在 3.9 及以上。缺哪个就报哪个
   并停下，不要替用户登录 gh。
   结论写清：装了/没装；装了则对应上游哪个 commit、从哪个文件读到（用
   npx skills 装的，项目级记录在 skills-lock.json 的 commit 字段）。上游没有
   tag 和 release，SKILL.md 也没有 version 字段；读不到 commit 就如实说
   读不到，不要猜。

2. 【对版本】已安装时：查 https://github.com/yuwen-cool/actions-speedup/commits/main
   的最新 commit，与第 1 步读到的记录比较。
   - 一致 → 不动它，说明判断依据。
   - 读不到本地记录 → 如实说明，不要猜。
   - 落后 → 更新到最新，更新后重新读 commit 确认。
   用 npx skills 装的，它自带的 list / check / update 三个命令可以完成这几步
   （附注，不是唯一路径）。

3. 【安装】未安装时装最新版，默认装到项目级，让版本随仓库走：
   - 技能目录必须完整：SKILL.md，scripts/ 下的五个脚本，以及 references/ 下的
     checklist.md 与 code-layer.md，缺任何一项都不算装好，SKILL.md 要调用
     这些脚本和参考文件。
   - 用 npx skills 的环境（需要 Node.js 22.20 以上）：
     npx skills add yuwen-cool/actions-speedup。文件落在
     .agents/skills/actions-speedup/，Claude Code 的目录里是指向它的软链
     （附注，不是唯一路径）。
   - 其他 agent：把上游仓库根目录整份取下来，放进本项目 agent 读取的技能
     目录，目录名为 actions-speedup。Claude Code 读 .claude/skills/，Codex
     与 pi 读 .agents/skills/。
   - 已有同名目录就整目录更新，不要留出两份。
   - 装完运行技能自带的离线测试 scripts/test_scripts.py，应全部通过。

4. 【加载确认】确认技能本会话真的可用：actions-speedup 的触发描述（含
   「CI 太慢、Actions 提速、PR 等太久」）应出现在你的可用技能里。新装技能
   本会话不可见时，不要装作可用，告诉用户怎么让它生效（通常是重开会话），
   然后停下等确认。

5. 【边界】在本项目 AGENTS.md（没有则创建）追加下面这一节，同名小节
   整节替换，不要重复追加：

## CI speedup (actions-speedup)

- Use actions-speedup when the wait for GitHub Actions is the bottleneck:
  PR checks take too long, or agents open PRs faster than CI finishes them.
- Do NOT use it to set up CI from scratch, on Jenkins, GitLab CI or any
  other system, for a security-only audit, or to debug one failed run.
- It starts in inspect mode: it may read workflow files, run history and
  logs, and run its own scripts. It must not run this repository's code or
  edit files until the user agrees. Keep downloaded CI logs outside the
  repository.
- Every write on GitHub needs its own confirmation first: push, opening a
  PR, re-running a workflow, commenting, changing settings.
- A speedup must not come from testing less. Dropping tests, shrinking the
  matrix, loosening assertions or moving pre-merge checks to nightly is
  the user's decision; propose it separately, never count it as a speedup.
- Every number in its report needs a source and a sample size. Estimates
  are labelled as estimates; no "N times faster" without runs after the
  change.

完成后：列出改动或新增的文件，并给出第 1–4 步每步的结论。
````

确认方式：在一个有 Actions 运行历史的仓库里对 agent 说「CI 太慢，帮我看看」。装对了它会先定下优化目标是等待时间还是 runner 分钟数，哪些测试与矩阵不能动，以及范围到哪些 workflow，缺哪件问哪件；然后跑诊断脚本，给出带样本数的耗时画像和一张编号线索表，逐条标明证实或排除，没有你的同意不改文件，也不在 GitHub 上写任何东西。上来就改 workflow，或者报出一个没有来源的「快了 N 倍」，都是没装对。

## 版本

上游不发 release，也不打 tag，SKILL.md 没有 version 字段，版本只能按 commit 认。评估记录里把它称作 v11，安装记录里只有 commit，没有这个编号。本库不记录上游当前版本号，只记录评估时基于的那一版（见 frontmatter 的 `evaluated_version`）。

当前版本查询：<https://github.com/yuwen-cool/actions-speedup/commits/main>。用 `npx skills` 装的项目级副本在 `skills-lock.json` 里记着安装时的 commit，`npx skills check` 拿它与上游比较。

评估历史：58ff9987（2026-11-28）
