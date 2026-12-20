---
name: gpt-63-astra-team
title: GPT-6.3 Astra Agent 工程：搭建你自己的 AI 开发团队（完整教程）
summary: 在仓库里用 Codex 和 GPT-6.3 Astra 搭一支四角色 agent 团队，从额度分流、AGENTS.md 写法到持久模式通宵冲刺，附可直接粘贴的模板与 prompt。
date: 2026-12-20
source: https://x.com/beamnxw/status/2132619201038680210
author: "@beamnxw"
translated: true
tags: [codex, gpt-6.3-astra, agents-md, multi-agent, playwright, long-running]
related: []
---

![题图：夜色中的地球弧面，城市灯光点点，右上角有一颗星光；中间白字标题 GPT-6.3 Astra Agent Engineering，副题 Build Your Own AI Development Team](/sdlc-playbook/articles/gpt-63-astra-team/cover.jpg)

**12 月 11 日，OpenAI 发布了 GPT-6.3 Astra，用 AI 开发软件的工作流一下子换了一个档位。**

OpenAI 直接用这个模型做出了自己的发布短片，把付费套餐的使用额度提到原来的三倍，还上线了 1,050,000 token 的上下文窗口、原生的音频和视频理解，以及 Codex 里的 24 小时持久模式（Persistent）。

> 12 月 11 日
>
> GPT-6.3 Astra 能够端到端地完成过去任何模型都无法完成的事情。包括制作这段视频。它在编程、视觉设计和专业工作领域树立了新标杆，同时在协作中也表现得更加出色。即日起逐步推出，Plus、Pro 和 Business 套餐的使用额度是同档 GPT-6.2 Astra 的 3 倍。

**Sam Altman** 在发布当晚开场的话说得格外直白：

> **「GPT-6.3 Astra 来了！请原谅我们上一个模型。我们这次真的回来了。团队这次真是太拼了。」**

> 12 月 11 日
>
> GPT-6.3 Astra 来了！请原谅我们上一个模型。我们这次真的回来了。团队这次真是太拼了。它自己做了发布视频，我超喜欢。

90% 的人还是打开一个空白聊天窗口，把给旧模型写的规则贴进去，然后二十分钟就烧完一周的额度。

把 Codex 配好之后，GPT-6.3 Astra 能直接在你的仓库里跑起一支分工明确的四角色开发团队：**架构师（Architect）** 划定里程碑，**构建者（Builder）** 交出干净的 diff，**UI 审查员（UI Reviewer）** 在 Chromium 里查看桌面端和移动端的实时截图，**QA 验证员（QA Verifier）** 在交付前把每一道测试关卡都执行到位。

整套 7 个文件的目录今晚 15 分钟就能搭好，睡前就能启动你的第一次通宵冲刺。

> 开始之前，关注我获取完整的视频讲解和每周的 agent 工程实战手册：YouTube：[https://www.youtube.com/@beamnxw](https://www.youtube.com/@beamnxw) Substack：[https://substack.com/@beamnxw](https://substack.com/@beamnxw)

**收藏这篇文章，或者直接把链接贴进 Codex。下面是 9 步教程：**

- **第 01 步：** 更新 Codex，确认自己真的在用 gpt-6.3-astra
- **第 02 步：** 设置三档模型分流，让额度撑满一整周
- **第 03 步：** 用 OpenAI 的 3 条 Codex 规则写一份精简的 AGENTS.md
- **第 04 步：** 设计你的四角色 AI 开发团队
- **第 05 步：** 用一条 prompt 在 90 秒内自动生成脚手架
- **第 06 步：** 给团队装上 Playwright 的眼睛，做视觉自检
- **第 07 步：** 在持久模式（∞）下启动第一次通宵冲刺
- **第 08 步：** 今晚就能复制粘贴的 3 个团队任务
- **第 09 步（附加）：** 通过 Responses API 无界面运行 24 小时团队

# 第 01 步：更新工具链，切换到 GPT-6.3 Astra

动 prompt 和 skill 之前，先确认自己跑的是新模型。旧的 ChatGPT 和 Codex 会话可能还固定在 gpt-6.2-astra 上。

OpenAI Codex 负责人 Thibault Sottiaux 确认，付费套餐（Plus、Pro、Business）上线时，只要更新应用或 CLI，使用额度就是此前 Astra 模型的 **3 倍**。

> 12 月 11 日
>
> 我们正在推出 GPT-6.3 Astra，付费套餐的使用额度是此前 Astra 模型的 3 倍。更新桌面应用或 CLI 即可使用。此外，还新增了持久模式，在该模式下，GPT-6.3 Astra 将走得更远、探索更多，并有可能连续数天处理你最棘手的任务。

**做这四项检查：**

1. **更新 Codex CLI：** 运行 npm i -g [@openai/codex](https://x.com/@openai/codex)（0.177.1 或更新版本）。Homebrew 安装或源码安装见 [openai/codex 仓库](https://github.com/openai/codex)。
2. **新开一个会话：** 确认模型选择器里显示的是 GPT-6.3 Astra。
3. **核对确切规格：** 根据 [GPT-6.3 Astra 模型文档](https://developers.openai.com/api/docs/models/gpt-6.3-astra)和[发布文章](https://openai.com/index/introducing-gpt-6-3-astra/)，gpt-6.3-astra 有 **1,050,000 token 的上下文窗口**（输入最多 922,000），**最大输出 128,000 token**，知识截止日期是 **2026 年 5 月 18 日**，原生支持音频输入和 agent 式的视频输入。
4. **迁移现有项目：** 运行[迁移指南](https://developers.openai.com/api/docs/guides/latest-model/gpt-6.3-astra)里 OpenAI 给的命令：

```plaintext
$openai-docs migrate this project to gpt-6.3-astra
```

> 12 月 11 日
>
> GPT-6.3 Astra 是我们面向编程、专业工作和设计的全新旗舰模型。它能更好地理解你的需求、遵循你的指令，并解释自己的工作过程。它还原生支持音频和视频理解。GPT-6.3 Astra 是我们迄今为止最快的前沿模型，现已在 Codex 和 API 中上线。

# 第 02 步：把团队分到三条通道，让额度撑得住

小改动也开最高推理强度，每周额度会很快见底。OpenAI 的[模型选择指南](https://developers.openai.com/api/docs/guides/model-selection)正好可以对应成三条通道：

- **通道 1：快速日常（gpt-6.2-sol）**，用于格式化、样板脚本和小的 PR 修复。
- **通道 2：主力（gpt-6.3-astra，中等强度）**，用于多文件功能、调试、UI 构建和代码审查。
- **通道 3：通宵冲刺（gpt-6.3-astra 持久模式 ∞）**，用于持续数小时的迁移、大型重构和整个应用的构建。

发布周的实测数据说明了中等强度为什么好用。[@shownotover](https://x.com/@shownotover) 在 20 美元的 Codex 套餐上用中等强度测试 gpt-6.3-astra，跑出了 **340 万 token**。[@TokenGremlin](https://x.com/@TokenGremlin) 那边，一款可玩的 3D 游戏 50 分钟就做出来了，只用掉 **200 美元 Pro 套餐额度的 2%**。

> 12 月 11 日
>
> 🚨 我在 $20 的 Codex 套餐上测试了 GPT-6.3 Astra 我用的是中等推理强度 我原本预计能用大约 20 分钟 结果我得到了：- 340 万 tokens!!!!! - 每周额度只用了 3%!! - $2 的 API 用量 - 40 分钟的工作时间!!!! 这简直是颠覆性的改变!!! 我可以连续用 GPT-6.3 Astra 整整 5 小时，而不会耗尽 5……

> 12 月 11 日
>
> 我无话可说。GPT-6.3 Astra 用 50 分钟就做出了这款游戏，仅消耗了 $200 Pro 套餐额度的 2%。一座饱受战火摧残的欧洲城市，正值暴风雨肆虐，有燃烧的车辆、体积雾、实时反射，还有由 19 根骨骼组成、采用程序化动画的僵尸大军。Astra 编写了 Python 脚本，在 Blender 中生成了 80……

默认用中等强度。high、xhigh、max 和持久模式 ∞ 留给范围明确、有自动化测试兜底的里程碑。

# 第 03 步：用 OpenAI 官方的 3 条 Codex 规则写一份精简的 AGENTS.md

如果你的 AGENTS.md 是从旧模型那里抄来的 400 行，今天就把它删短。

发布当天，OpenAI 工程师 Eric Lim（[@ericlim](https://x.com/@ericlim)）分享了四条建议，同时发布的还有[提示词最佳实践](https://developers.openai.com/api/docs/guides/latest-model#prompting-best-practices)和[为 GPT-6 Astra 重新思考 skill 与提示词](https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra)：

1. **删掉旧模型时代积累下来的指令，保留架构约定和安全边界。**
2. **把重点放在期望结果、约束和验收标准上，让 Codex 自己决定实现步骤。**
3. **鼓励 Astra 在任务范围内质疑假设、追查失败原因、尝试替代方案。**
4. **从中等强度开始，只在复杂度确实需要时再往上调。**

> 12 月 11 日
>
> 以下是一些让你充分发挥 6.3 Astra 潜力的小技巧：- 重新审视你的 AGENTS.md 和现有提示词。移除旧模型遗留的不必要指令，同时保留重要的架构约定和安全边界。- 聚焦于期望的结果、相关约束和验收标准。给 Codex 留出自主决定实现方式的空间。-……

根据 [ChatGPT 的 AGENTS.md 文档](https://learn.chatgpt.com/docs/agent-configuration/agents-md)和 [agentsmd/agents.md](https://github.com/agentsmd/agents.md)，Codex 自上而下合并指令，上限 32 KiB：~/.codex/AGENTS.md（全局）→ \<repo-root>/AGENTS.md → 子目录里嵌套的 AGENTS.md。

把发布周公开的 **OpenAI 自家 Codex 系统提示词里的 3 条原文规则**加进去：

> 12 月 11 日
>
> 强烈建议把 OpenAI 自家 Codex 系统提示词中的这 3 条规则加入你的 AGENTS.md。OpenAI 刚刚在新的 GPT-6.3 Astra 指南中分享了这些规则，适用于执行过程中轻易让步、停滞不前或中途沉默的智能体。关于面对质疑：……

把这份干净的 AGENTS.md 模板放进仓库根目录：

```markdown
# 项目 AGENTS.md

## 技术栈与命令
- 包管理器：pnpm（永远不要用 npm 或 yarn）
- 开发服务器：pnpm dev
- Lint 与类型检查：pnpm lint && pnpm typecheck
- 测试：pnpm test
- 构建：pnpm build

## 团队执行规则（OpenAI Codex 核心）
1. 面对质疑：用户质疑你的工作时，按反馈本身的道理来评估。如果你的推理仍然成立，就坚持。如果拿不准，就进一步调查。如果你错了，承认具体错在哪里并改正。
2. 遇到阻碍：如果你选的做法造成了障碍，让你停下或暂停工作，就在任务范围内换一种做法继续，除非用户指令、适用的政策或真实的技术依赖本身就要求停在那里。
3. 长时间运行：工作进行中，争取大约每 60 秒发一条简短的进展说明。在手头这一步之后的自然时机发。然后继续做任务。

## 硬性边界
- 永远不要读取或打印 .env 文件、API key 或凭据。
- 未经用户确认，永远不要执行破坏性的数据库重置、强制推送或对外部署。
- 待在仓库范围内。外部调用失败两次，就记进 PROGRESS.md，改用可测试的 mock。
- 交付前保证 lint、类型检查和相关测试全部通过。
```

要清理现有的 AGENTS.md，在 Codex 里运行这段审计 prompt：

```plaintext
对照 OpenAI 的 GPT-6.3 Astra 指南审计 AGENTS.md 和 .agents/skills/：
- 缩短 skill 的触发描述，让每个 skill 只在严格相关时加载
- 删掉「每次修改前都要跑测试或读文档」这类重复提醒
- 把含糊的规则换成明确的禁止动作和确切的验证命令
提出一份最小 diff，删除任何安全规则之前先问我。
```

# 第 04 步：设计你的四角色 AI 开发团队

从规划、编码到 UI 审查和最终 QA，全混在一个巨大的 prompt 里，持续数小时的运行会被拖慢。用 Codex 的 skill 和 /subagents，把仓库的工作拆给 **4 个分工明确的角色**：

![图 01「四角色 AI 开发团队 + 三通道额度分流」。上排三条通道：通道 1 日常（gpt-6.2-sol），快速修改与样板代码，用于格式化、git 摘要、小辅助脚本、单文件 PR 快修；通道 2 主力（gpt-6.3-astra，中等），团队核心执行，默认工程通道，用于多文件功能、调试、UI 构建、代码审查；通道 3 通宵（持久模式 ∞，最长 24 小时），自主冲刺，用于完整迁移、25 万行清理、以 DONE.md 验收的端到端构建。下排四个角色依次用箭头相连：角色 01 架构师（SKILL.md），读入口文件、类型和现有测试，把任务拆成可测试的里程碑，把硬性验收检查写进 DONE.md，产出范围明确的计划和 DONE.md；角色 02 构建者（SKILL.md），在自己负责的路径内交出干净的 diff，每个里程碑跑单元测试和类型检查，每 30 分钟把状态记到 PROGRESS.md，产出代码和通过的测试；角色 03 UI 审查员（Playwright MCP），在无头 Chromium 中启动应用，截取 1440x900 与 390x844 截图，检查控制台错误、间距和对比度，产出经过验证的截图；角色 04 QA 验证员（把关人），对照 AGENTS.md 规则审计 git diff，重新完整跑 lint、类型检查、构建和测试，只凭实际输出把 DONE.md 标为 PASS，产出可交付的 diff。底栏：并行子代理，在 Codex CLI 中运行 /subagents，合并前并排测试方案 A 和方案 B](/sdlc-playbook/articles/gpt-63-astra-team/team-routing.jpg)

在项目根目录建好这个 7 个文件的结构：

```plaintext
your-project/
  AGENTS.md
  DONE.md
  PROGRESS.md
  .agents/
    skills/
      architect/SKILL.md
      builder/SKILL.md
      ui-reviewer/SKILL.md
      qa-verifier/SKILL.md
```

![图 02「7 文件团队目录 + OpenAI 的 3 条核心规则」。左侧项目文件树：AGENTS.md 放技术栈和 3 条 OpenAI 规则，DONE.md 放可度量的退出检查，PROGRESS.md 是每 30 分钟一次的里程碑日志，.agents/skills/ 下是 architect、builder、ui-reviewer、qa-verifier 四个 SKILL.md；下方注释说明保持快的原因：skill 触发范围要窄，Astra 只加载当前角色的 SKILL.md，不必每一轮都拖着 400 行旧规则。右上「Codex 启动时如何合并指令（上限 32 KiB）」：01 全局 ~/.codex/AGENTS.md，个人在所有仓库的默认设置；02 仓库根目录 AGENTS.md，技术栈命令、规则与边界；03 子目录 nested/AGENTS.md，离得最近的文件覆盖上级。右下「AGENTS.md 里的 3 条 OpenAI Codex 官方系统提示词规则」：规则 01 面对质疑，按道理评估反馈，推理成立就坚持，拿不准就调查，具体错误直接改，不盲目认同；规则 02 遇到阻碍，在任务范围内换做法而不是停住，除非被政策或硬依赖挡住，不过早停下；规则 03 长时间运行，完成步骤后大约每 60 秒发一条简短说明并继续执行，进展实时可见。底部为迁移命令 $openai-docs migrate this project to gpt-6.3-astra，以及「在 Codex 中用第 05 步的自动脚手架 prompt，90 秒生成全部 7 个文件」](/sdlc-playbook/articles/gpt-63-astra-team/team-folder.jpg)

参照 OpenAI 的 [openai/skills 目录](https://github.com/openai/skills)，每个 SKILL.md 都写一条收得很紧的触发描述，这样 Codex 只加载当前角色的规则：

**角色 1：架构师（.agents/skills/architect/SKILL.md）**

```markdown
name: architect
description: 在划定功能范围、重构模块，或在开始改代码前编写 DONE.md 时触发。架构师
提出修改之前，先读入口文件、类型定义和现有测试。
把工作拆成可测试的里程碑，把可度量的检查写进 DONE.md。
为构建者划定文件归属边界，列出边界情况。
```

**角色 2：构建者（.agents/skills/builder/SKILL.md）**

```markdown
name: builder
description: 在写代码、修 bug 或执行 DONE.md 里定义的里程碑时触发。构建者
严格遵守 AGENTS.md 的命令和架构师划定的边界。
交出最小、干净的 diff，复用项目里已有的辅助函数。
每个里程碑跑单元测试和类型检查；每 30 分钟往 PROGRESS.md 记一次进展。
```

**角色 3：UI 审查员（.agents/skills/ui-reviewer/SKILL.md）**

```markdown
name: ui-reviewer
description: 前端修改之后触发，检查桌面端和移动端的实时截图以及浏览器控制台日志。UI 审查员
在 Playwright MCP 里以 1440x900（桌面）和 390x844（移动）打开目标路由。
截图，检查控制台错误、间距、对比度和溢出。
直接修掉视觉 bug，再截一组新的验证截图。
```

**角色 4：QA 验证员（.agents/skills/qa-verifier/SKILL.md）**

```markdown
name: qa-verifier
description: 最终交付前触发，核验 DONE.md 的每一项检查，跑完整测试套件，审计 git diff。QA 验证员
对照 AGENTS.md 的边界审计 git status 和 git diff。
从头跑 lint、类型检查、构建和全部测试。
只有看到实际的命令输出，才把 DONE.md 的条目标为 PASS；失败项记下确切的复现步骤。
```

**用 /subagents 并行测试**

Codex 可以并行派生相互隔离的子 agent，再把结果汇报回主线程。在 Codex CLI 里运行 /subagents，可以查看或切换这些线程。

在两种设计或架构之间拿不定主意时，照搬 [@p\_rabtsevich](https://x.com/@p_rabtsevich) 一周跑了 617 个子 agent 的做法：把方案 A 和方案 B 分别交给不同的子 agent，再把两份实际产出并排对比。

> 12 月 11 日
>
> 那一周我运行了 617 个子代理 如果你在两个想法之间犹豫不决，可以让 Astra 把每个想法交给不同的代理，然后并排展示两个版本给你看 能真正看到它们之后，我觉得选择起来容易多了 2/5

# 第 05 步：一条 prompt 自动生成脚手架（90 秒搞定）

在仓库根目录打开 Codex，选 GPT-6.3 Astra（中等强度），粘贴这段 prompt，自动生成全部 7 个文件：

```plaintext
在这个仓库里为 GPT-6.3 Astra 搭建一支四角色 AI 开发团队。

先检查仓库文件（package.json、pyproject.toml、Cargo.toml 或配置文件），识别技术栈。然后在一条消息里问我 3 个简短问题，并等待回答：
1. 这个仓库未来 7 天的主要目标是什么？
2. 交付前必须通过的确切构建、lint 和测试命令是什么？
3. 有没有受保护、绝不能自动运行的文件、目录或操作？

我回答之后，按我的仓库生成这些文件：
- AGENTS.md（包含 OpenAI 的 3 条核心 Codex 规则：面对质疑、遇到阻碍、长时间运行，以及技术栈命令和边界）
- DONE.md（模板，含结果、自动化检查、视觉检查、不在范围内四部分）
- PROGRESS.md（表格，含时间戳、里程碑、状态、下一步四列）
- .agents/skills/architect/SKILL.md
- .agents/skills/builder/SKILL.md
- .agents/skills/ui-reviewer/SKILL.md
- .agents/skills/qa-verifier/SKILL.md

每个文件都保持简洁，最后给我看最终的目录树和接好的命令。
```

# 第 06 步：给团队一双真正的眼睛（Playwright MCP + 视频/音频）

[@theo](https://x.com/@theo) 等开发者都提到，GPT-6.3 Astra 做出来的 UI 看着很干净，因为模型会从视觉上核验自己的产出。

> 12 月 11 日
>
> 我还是搞不懂，这个模型的设计能力怎么能这么他妈的强。

OpenAI 开发者体验工程师 Dominik Kundel（[@dkundel](https://x.com/@dkundel)）只用一条 6 小时预算的持久模式 prompt，就交付了一个完整的自定义渲染器。做法是让 Astra 检查自己渲染的画面，自主修复视觉 bug。

> 12 月 11 日
>
> 这是在 Persistent 上使用 GPT-6.3 Astra，仅凭一条提示词，并设定 6 小时预算完成的。整个渲染器都是从头构建的。👇 完整提示词 👇 你能渲染一段 40……

用 Microsoft 的 [playwright-mcp](https://github.com/microsoft/playwright-mcp)，一条命令就能给 **UI 审查员**装上实时浏览器视觉：

```bash
codex mcp add playwright -- npx @playwright/mcp@latest
```

现在 UI 审查员会在真实的 Chromium 里打开你的应用，检查控制台错误，截取桌面端（1440x900）和移动端（390x844）截图，在交付前修好崩掉的布局。

录屏形式的 bug 报告或用户通话录音，GPT-6.3 Astra 也能原生处理视频和音频（video\_read 和 input\_audio），详见[视频理解指南](https://developers.openai.com/api/docs/guides/tools-video-understanding)。把一段 .mp4 录屏丢进 Codex，让构建者复现出问题的确切时间点。

# 第 07 步：在持久模式（∞）下跑第一次通宵冲刺

在 Codex App 或 ChatGPT 桌面端，点推理强度滑块旁边的**无穷大按钮（∞）**（或者用 /persistent）。[@OpenAIDevs](https://x.com/@OpenAIDevs) 和 Codex 工程师 Eric Provencher（[@pvncher](https://x.com/@pvncher)）在发布当天说过，持久模式最长可以连续运行 24 小时，不断验证假设、自我纠正，直到你的检查全部通过。

> 12 月 11 日
>
> 借助 Codex 和 API 中的新持久模式，你可以设定一个截止时间，也可以让 GPT-6.3 Astra 不间断地工作，直到任务完成。用它来迁移大型代码库、模拟用户可能使用你应用的数千种方式，或承担那些通常需要你通宵达旦地输入提示词才能完成的项目，而且无需使用 /goal。

> 12 月 11 日
>
> 在 Astra 6.3 中尝试持久模式之前，先读读这个！这是一种全新的工作方式，取代了目标模式，遇到开放式任务时，它可以无限期地持续工作！试试用它来完成你最有雄心或最需要创意的任务吧！

遵守 OpenAI [长时间运行任务文档](https://learn.chatgpt.com/docs/long-running-work)里的这四条规则，醒来就能看到写好的代码：

![图 03「24 小时持久模式（∞）冲刺如何运转」。上排四个阶段依次相连：T+00 分钟·准备「划定范围，点 ∞」，在 DONE.md 写下确切的退出检查（pnpm test 退出码为 0、0 个控制台错误、截图已保存），选 4 到 12 小时预算，把 Codex 切到持久模式；T+30 分钟到 6 小时·循环「构建 + 自检」，架构师规划、构建者交 diff、UI 审查员看 Playwright 截图、QA 验证测试，每 30 分钟往 PROGRESS.md 追加一个里程碑；运行中途·调整「纠偏」，在笔记本或手机上看 PROGRESS.md，针对当前里程碑调整方向，不用重来，阻碍规则是失败两次就换做法；早上·交付「经过验证的交接」，醒来看到测试过的代码、Playwright 截图、git diff 摘要和打过勾的 DONE.md，PASS 表示所有检查都有实际命令输出为证。左下「让通宵运行保持干净的 4 条规则」：开始前写好可度量的 DONE.md 关卡；每 30 分钟记一次 PROGRESS.md 里程碑；范围锁定在目标目录内；必须有真实的 Playwright 和单元测试证据。右下为第 09 步 Responses API 调用代码片段（24 小时 beta）。底栏提醒 3 个 API 陷阱：不要传 effort:"none"，去掉 mode:"pro"，把 service_tier:"ultrafast" 换成 "fast"](/sdlc-playbook/articles/gpt-63-astra-team/persistent-sprint.jpg)

1. **先在 DONE.md 里写好硬性检查：** 把「改进一下仪表盘」这种含糊的 prompt 换成可测试的关卡（「4 个路由返回 200，390px 下没有横向滚动，pnpm test 退出码为 0」）。
2. **每 30 分钟记一次 PROGRESS.md：** 如果使用额度在夜里让运行暂停，你一眼就能看到具体完成了哪些里程碑。
3. **设一个有上限的预算：** 先从 4 到 8 小时开始，参照 [@dkundel](https://x.com/@dkundel) 6 小时的构建，或 [@clairevo](https://x.com/@clairevo) 12 小时清理 25 万行代码的例子。
4. **中途纠偏，不用重来：** 在笔记本或手机上查看 PROGRESS.md，针对当前里程碑发一条简短的修正。

> 12 月 11 日
>
> 是的，当然，我也做过*真正的*工程工作，包括让 gpt-6.3 + codex 持续模式跑了 12 个小时，从我的仓库里删掉了 250,000 行代码

# 第 08 步：今晚就能复制粘贴的 3 个团队任务

**任务 1：端到端交付一个 MVP 功能或落地页**

```plaintext
让我们的四角色团队（架构师 -> 构建者 -> UI 审查员 -> QA 验证员）交付 [功能或页面]。

结果：
- [用户流程、路由和视觉布局]
- 在 1440px 桌面端和 390px 移动端都能自适应

约束：
- 在 [目标目录] 内遵守 AGENTS.md。不经询问，不改数据库 schema 和鉴权路由。

验收（先写进 DONE.md）：
- pnpm lint、pnpm typecheck 和 pnpm build 退出码为 0
- Playwright MCP 截图显示桌面端和移动端都是 0 个控制台错误
- 回归测试覆盖主流程和 2 个边界情况

每 30 分钟记一次 PROGRESS.md。所有检查通过后，报告确切的命令输出和截图路径。
```

**任务 2：通宵清理仓库、清除死代码**

```plaintext
用 [6 小时] 预算运行架构师、构建者和 QA 验证员。

结果：
- 在 [src/] 范围内找出没用到的文件、死掉的导出、重复的辅助函数和过时的依赖包。
- 分批安全删除死代码，每处理完一个模块跑一次测试。

约束：
- 删除任何东西之前，先核对动态导入、CI 脚本和配置里的引用。绝不碰 .env 文件。

验收：
- 每一批之后和最终交付时，完整测试套件都通过
- 删掉的行数和构建体积变化记进 PROGRESS.md
```

**任务 3：并行 A/B 原型对决**

```plaintext
用 Codex 子 agent 为 [组件或流程] 并排做两个相互竞争的实现。

子 agent A（路由 /preview-a）：[精简、快速的服务端渲染版本]
子 agent B（路由 /preview-b）：[交互丰富的客户端版本]

规则：
- 两者都必须通过类型检查，并正常渲染。
- UI 审查员分别以 1440x900 和 390x844 给两者截 Playwright 截图。
- 返回一份并排对比的摘要（取舍、对打包体积的影响、截图路径），让我挑出胜者。
```

# 第 09 步（附加）：通过 OpenAI Responses API 自动化你的 24 小时团队

要从 CI/CD 或 Python 脚本里触发 24 小时运行，用 [Persistent Reasoning API](https://developers.openai.com/api/docs/guides/persistent-reasoning) 和[推理指南](https://developers.openai.com/api/docs/guides/reasoning)。持久模式要求 background=True、tools=\[{"type": "clock"}\]，并且不要设置固定的 reasoning.effort：

```python
from openai import OpenAI

client = OpenAI()

response = client.responses.create(
    model="gpt-6.3-astra",
    background=True,
    tools=[{"type": "clock"}],
    reasoning={"experimental": {"persistent": {"deadline": "24h"}}},
    input=(
        "Follow AGENTS.md and DONE.md in this repo. "
        "Refactor the billing webhook handler, add regression tests, "
        "and log milestones to PROGRESS.md."
    ),
)

print(response.id, response.status)
```

避开 [GPT-6.3 Astra 迁移文档](https://developers.openai.com/api/docs/guides/latest-model/gpt-6.3-astra)和[更新日志](https://developers.openai.com/api/docs/changelog)里提到的 **3 个悄悄埋着的 API 陷阱**：

1. **永远不要传 effort: "none"：** 有效档位是 low、medium、high、xhigh、max。传 "none" 会返回 HTTP 400。
2. **永远不要把 reasoning.effort 和 persistent 一起用：** 持久模式的调用里不要写固定的 effort。
3. **去掉 mode: "pro" 和 service\_tier: "ultrafast"：** mode 已被移除，"ultrafast" 不再支持（改用 "fast" 或者不写）。

如果要在同一条流水线里做自动化的音频或视频审查，把 gpt-6.3-astra 和原生的 input\_audio 搭配使用，见[音频理解指南](https://developers.openai.com/api/docs/guides/audio-understanding)。

# 今晚的检查清单（15 分钟启动）

1. 运行 npm i -g [@openai/codex](https://x.com/@openai/codex)，新开一个 GPT-6.3 Astra 会话（中等强度）。
2. 加上 Playwright MCP：codex mcp add playwright -- npx @playwright/mcp@latest。
3. 粘贴**第 05 步的自动脚手架 prompt**，生成全部 7 个文件。
4. 从**第 08 步**里挑一个任务，在 DONE.md 里写 3 条检查，点 **∞**，让团队通宵交付。

**收藏这篇文章**，每个模板和 prompt 都随手可取；或者直接把链接贴进 Codex，今晚就把仓库接好。

关注我，看更多 agent 工程拆解和视频讲解，还有每周的实战手册：

- YouTube：[https://www.youtube.com/@beamnxw](https://www.youtube.com/@beamnxw)
- Substack：[https://substack.com/@beamnxw](https://substack.com/@beamnxw)
- X：@[beamnxw](https://x.com/beamnxw)

![作者横幅：黑白手绘夜空与连绵山脊，山顶立着一台屏幕显示笑脸 :) 的复古电脑；左上写 beamnxw，右上写 overthinker in AI space](/sdlc-playbook/articles/gpt-63-astra-team/author-banner.png)
