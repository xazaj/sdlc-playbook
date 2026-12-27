---
name: claude-code-bigger-work
title: 怎样把更大的任务交给 Claude Code
summary: 从「修好这次崩溃」到「每周查完所有崩溃报告」，中间还差什么？Addy Osmani 用 12 个例子，讲他怎样让 Claude 自己验证结果，又把关键决定留给自己。
date: 2026-12-28
source: https://x.com/addyosmani/status/2136723307953262903
author: Addy Osmani
translated: true
tags: [claude-code, verification, testing, automation, subagents]
related: []
---

![题图：How to hand Claude Code bigger work。合上笔记本，云端任务继续运行。](/sdlc-playbook/articles/claude-code-bigger-work/00.jpg)

我以前写过[我怎么用 Claude Code](https://x.com/addyosmani/status/2132737146096353512)，谈到怎么验证结果、怎么用 Projects，以及为什么值得尽量把活儿放到云端去做。我还写过一篇文章，专门讲[怎么让 agent 做测试](https://x.com/addyosmani/status/2133821323004760171)。

这次再往前走一步，多讲几个用法。我建议你先想办法让 Claude 自己[验证](https://x.com/addyosmani/status/2111604705340326393)做出来的东西。等它能启动应用、跑测试、动手检验自己的判断，它能解决的问题就远不止眼前这一个 bug 了。

![从左到右，交代目标、Claude 拆分任务并验证、查看证据。下方列出规则、技能和连接器。](/sdlc-playbook/articles/claude-code-bigger-work/01.jpg "我平时怎么用 Claude Code，从提出目标到查验结果。")

下面还有 12 条建议。第一条讲怎么让 Claude 自己验证结果，后面讲怎么把更大的任务交出去，同时把该由你拍板的事留在自己手里。我主要按桌面应用和云端的用法来写，终端里操作有差别的地方会单独说明。每一条都附了可以直接复制粘贴的例子。今天不妨就挑一条试试。要我选，我会从第一条开始。

## 1. 教 Claude 启动和测试应用，让它自己验证

测试全过了，应用也未必能启动。这件事也该让 Claude 试一遍，不过得先让它摸清楚应用是怎么启动的。项目稍微复杂一点，比如要用令牌、得先把数据库跑起来，或是启动命令不常见，它可能要试上几回。换个会话，说不定还得从头摸索。不如专门开一次会话，让它弄明白，再把做法写成一个技能。

![左侧列出启动命令、令牌和冒烟测试，右侧是端到端测试、性质测试、TLA+ 和 Lean。](/sdlc-playbook/articles/claude-code-bigger-work/02.jpg "先让 Claude 学会跑应用，再给它办法验证自己的判断。")

我拿一个很小的演示服务器试了试。Claude 用了大约半分钟，就写好一个简短的技能，交代了启动命令、要用的令牌和一项基本测试。来回试的过程中，它甚至发现，请求一个未知端口会让整个服务器崩掉。这事可没人问过它。

```shell
/run-skill-generator
```

**提醒**　把技能提交到仓库前，记得先读一遍。你和同事都要用，大家各自的 Claude 也都会执行，云端的也不例外。启动方式写清楚以后，就可以用 [/verify](https://code.claude.com/docs/en/skills#run-and-verify-your-app) 看看改动在测试里能过，在实际运行的应用里是否也管用。用桌面版时，Claude 还能在 Browser 面板里打开应用，一步步点给你看。

相关文档见[运行并验证应用](https://code.claude.com/docs/en/skills#run-and-verify-your-app)和[预览应用](https://code.claude.com/docs/en/desktop#preview-your-app)。

![运行 /run-skill-generator 后，Claude 读取 2 个文件，执行 3 条命令，创建 1 个文件，并发现一个会导致服务器崩溃的请求。](/sdlc-playbook/articles/claude-code-bigger-work/03.jpg "演示项目中的真实 Claude Code 会话，有删节。")

验证本身就够单独讲很久了。我建议团队在这上面多花些时间。端到端测试、功能地图、基于性质的测试、TLA+、Lean，还有让多个 agent 互相挑错的评审，都能在这里派上用场。每种方法都给了你一次机会，趁问题还没闹大就发现它、修掉它。给 agent 一种能自己验证结果的办法，交出来的东西往往会好很多。

## 2. 把你真正想解决的整个问题交给 Claude

你说「修一下这次崩溃」，Claude 就会修好这一次。可你真正想要的，是应用再也不崩。

这个要求你可以直接提。只有一点得留意，Claude 得看得到你能看到的东西。先让它拿到崩溃报告，知道每个版本对应哪次提交，也知道照着哪些步骤能复现问题。

![12 份崩溃报告中，11 份可归为两个根因。两处都已复现、修复并加上测试，剩下 1 份仍未查明。](/sdlc-playbook/articles/claude-code-bigger-work/04.jpg "修一次崩溃，还是把整批崩溃报告查到底？")

一个演示项目里有 12 份崩溃报告。Claude 追查下来，发现其中 11 份可以归到两个根因。两个问题它都复现了，修好了，也分别写了测试。剩下那份报告，它直说自己没看明白。要让它每周独立做一遍这件事，还得给它开通哪些访问权限，它也一项项列了出来。

> 看看 `crash-reports/` 里的崩溃报告，找出能解释其中大多数报告的原因。逐个复现、修复，再让我看到问题确实不再出现。最后告诉我，要是以后每周都由你自己做，不用我插手，你还缺哪些访问权限？

不知道从哪儿下手？看看上次交给它的那件小事，把目标往上提一级。「修好这个测试」可以换成「把所有时好时坏的测试都修好，别让它们再犯老毛病」。「修好这个 bug」可以换成「把反馈队列过一遍，逐个修复并验证里面的 bug」。

**提醒**　先挑一个范围，前几处修复要仔细看。尤其留意 Claude 怎么回答提示词的最后一句。它列出来的，基本上就是你接下来该接入的东西。桌面版里，点输入框旁的「+」，找 Connectors。

![Claude 说明第 12 份报告来自 2.1.0 版，仓库里只有 2.3.0 版。每周执行还需报告读取权限、旧版源码和定时触发器。](/sdlc-playbook/articles/claude-code-bigger-work/05.jpg "真实对话节选。最后一份为什么查不下去，Claude 也交代了。")

## 3. 你定目标，Claude 定步骤

我们很容易忍不住把整个过程都安排好。先做这个，把那个存到文件里，再启动一个 agent，最后把结果给我。即便有更省事的办法，Claude 通常也会照你写的步骤走。任务大了，说清楚你想要什么结果、有哪些限制、怎么才算做到了，剩下的就留给它。

![CSV 导出耗时从 3.2 秒降至约 40 毫秒，输出一致，测试通过。图中标出三处瓶颈。](/sdlc-playbook/articles/claude-code-bigger-work/06.png "从 3.2 秒到约 40 毫秒。首尾是实测值，三处瓶颈各省了多少时间是示意。")

在我们的示例项目里，下面这次 CSV 导出原本要花大约 3.2 秒。Claude 分析后找出了三处瓶颈，把耗时缩短到约 40 毫秒，还核对了导出结果，确认和原来一致。留意一下，提示词里一个字也没提瓶颈在哪儿。

> `src/export.js` 导出 CSV 太慢了。把导出 20,000 条读数的耗时降到 100 毫秒以内，输出要和现在一样，所有测试都得继续通过。怎么做由你决定。把优化前后的耗时给我看。

**提醒**　这里最管用的就是那个数字。Claude 能自己量，没达标就接着改，所以目标大可以定得乐观一点。任务要跑很久的话，用 [/goal](https://code.claude.com/docs/en/goal) 让另一个模型判断是否已经达标。没有合适的数字，就找个别的参照，比如一项没通过的测试、一张截图或上一个版本。有什么限制也要明说，比如「别动这几个文件」。只有当步骤本身很重要时，才值得把步骤写下来，发版就是一例。

相关文档见[给 Claude 一项可以自己执行的检查](https://code.claude.com/docs/en/best-practices#give-claude-a-check-to-run)。[《如何用好 Opus 5.6》](https://claude.dev/blog/getting-the-most-out-of-opus-5-6/)里还有更多这样的提示词。

![Claude 报告导出 20,000 条记录的前后耗时，并确认 CSV 内容逐字节一致、测试全部通过。](/sdlc-playbook/articles/claude-code-bigger-work/07.jpg "会话示意图，耗时取自实际运行。")

## 4. 大任务开工前，让 Claude 先问你

大任务里总有不少决定是你忘了交代的。等你发现，Claude 已经替你做了决定。说白了，它只能猜。小事猜错了也就罢了。可要是跑了好几个小时，到了最后才发现它第一步就猜错了，谁都不愿意。所以，先让它来问你。

> 我想让客户能从这个项目里把自己的历史潮汐数据下载成 CSV。先别做计划，也别动笔。先读代码，再来问我还有哪些地方没说清楚。一次只问一个问题，从那些我的回答会影响设计的问题问起。每次提问也说说你觉得最可能的答案。等剩下的问题已经无关紧要，就停下来，把我们定下来的事总结一下。

![需求是下载历史潮汐数据。第一个分岔点是只生成 CSV，还是一并处理客户身份和下载流程。](/sdlc-playbook/articles/claude-code-bigger-work/08.jpg "先问那些会左右设计的问题。")

还是上一条里的项目。Claude 看完代码，头一个问题就是，这个项目只负责生成文件，还是连客户身份怎么确认、文件怎么下载也要管？它把自己觉得最可能的答案也带上了，我很快就能答复。

**提醒**　趁你还坐在电脑前，先把这一轮问答做完，再把谈好的结果交给云端会话。如果你也不熟悉这套代码，可以先让 Claude 帮你找一遍盲点。Thariq Shihipar 把这叫作「blind spot pass」，请 Claude 指出那些你压根没想到要问的事。

有些问题要等动手以后才会冒出来。可以在提示词里再加一段。

> 边做边记一份 `implementation-notes.md`。如果必须偏离我们说好的方案，选更稳妥的做法，记下做了什么、为什么这么做，然后继续。下次回来先读这个文件。

![Claude 读完代码后列出范围选项，包括仅生成 CSV、处理客户身份和下载，以及其他方案。](/sdlc-playbook/articles/claude-code-bigger-work/09.jpg "真实会话到第一个问题为止，图里的备选回答是虚构的。")

## 5. 换一个 Claude 来质疑结论

让 Claude 核查自己的分析，等于让它检查自己一开始做的假设。换个办法，把结论交给一个全新的、上下文独立的子 agent，让它设法推翻这些结论。我在第一条的示例服务器上试了一次。第二个子 agent 启动应用，发了几个有问题的请求。最后得到一份结论清单，大部分都附了实际执行的命令。第一个子 agent 的几处判断得到了纠正，清单里还列出了两种能让服务器崩溃的办法。

> 让一个子 agent 列出 `server.js` 里的所有问题。再新开一个子 agent，让它实际运行代码，逐条尝试推翻前面的判断。只把经得住检验的那几条给我看，附上实际执行的命令。

![第一个 Claude 列出 10 条判断，第二个运行代码，8 条成立，1 条大致正确，1 条部分有误。](/sdlc-playbook/articles/claude-code-bigger-work/10.png "四项实测举例。两条发现合并后，最终清单有九条。")

**提醒**　用两个子 agent 比用一个贵，这招留给关键代码就好。写文章也能这么做，让第二个子 agent 专挑缺乏依据的说法。桌面版的 Background tasks 面板里能看到它们各自在忙什么。

如果 bug 牵涉竞态条件，比如两个工作进程争抢同一个任务，还可以再往前走一步。让 Claude 用 TLA+ 模拟，找出能触发问题的事件顺序，再试着在实际代码里复现，之后才动手修。详见我写的[《编程 agent 的测试方法》](https://addyo.substack.com/p/testing-for-coding-agents)。

相关文档见[最佳实践](https://code.claude.com/docs/en/best-practices)。

![两个子 agent 分别审读和运行 server.js，列出能使服务器崩溃的请求和复现命令。](/sdlc-playbook/articles/claude-code-bigger-work/11.jpg "演示服务器上的真实对话节选。")

## 6. 用 Stop 钩子触发测试

加一个 Stop 钩子，等 Claude 准备收工时跑测试。只要有一项没过，它就会回去修。这样你回来时，就不至于一边看着「做完了」的消息，一边发现构建已经坏了。

不过，得先确认 Stop 钩子和提示词没有冲突。每次开工前，也要确保测试原本就能通过。

![Claude 准备结束时触发 npm test，失败就返回修改，通过才结束。连续拦截八次后，第九次结束。](/sdlc-playbook/articles/claude-code-bigger-work/12.jpg "提示词只许改一个文件，失败的测试却要求改另一个文件。")

举个简单的例子。在一个示例项目里，我们要求 Claude 只改一个文件，偏偏要修好问题就得再改一个。Claude 遵守提示词，不肯动第二个文件，Stop 钩子又一次次拦着它，不让它结束。两边就这么僵住了，最后 Claude Code 只好介入。

```json
{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          { "type": "command", "command": "npm test >&2 || { echo 'Tests failed'; exit 2; }" }
        ]
      }
    ]
  }
}
```

**提醒**　把钩子加到 `.claude/settings.json` 里，提交到仓库。这样，桌面版和只使用这一个仓库的云端会话都会运行它。Project 里的对话线程不会运行它，那里要靠 CI。连续拦截八次以后，Claude Code 会跳过下一次拦截，结束这一轮。图里之所以显示 9，就是这个缘故。注意，Claude 每用一次工具，计数都会清零。整套测试跑得慢，就只挑一部分放进 Stop 钩子。别忘了，测试只能覆盖你事先想到的情况。回头再看看第一条。

相关文档见 [Stop 钩子](https://code.claude.com/docs/en/hooks#stop)。

![Claude 遵守单文件限制，测试反复失败，Claude Code 显示连续拦截次数已达上限。](/sdlc-playbook/articles/claude-code-bigger-work/13.jpg "这段真实会话有删节，展示了钩子与提示词冲突时会发生什么。")

## 7. 纠正两次，就写成规则

现在直接在对话里纠正 Claude，当然没问题。可下周新开一个会话呢？还得把同样的话再敲一遍吗？所以，同一件事纠正到第二次，就把它写成规则。

![第二次纠正后，Claude 在 CLAUDE.md 拟定一条规则，列出新函数和导入路径，并找到旧用法。](/sdlc-playbook/articles/claude-code-bigger-work/14.jpg "一句话能说清的约定写进 CLAUDE.md，完整流程写成技能。")

一个简单的示例项目里还留着旧版日期处理函数。Claude 用一行话写清了新函数叫什么、在哪儿，还找到了仍在用旧函数的那个文件。它说，自己很可能就是照着那里写错的。

> 你又用了旧的日期处理函数。在 `CLAUDE.md` 里加一条简短的规则，说明新函数在哪儿，免得下次再用错。保存前先把那一行给我看看。

有时候，加规则也没用。你手头有些东西，Claude 压根没见过。这时还可以问它一句。

> 要想头一次就做对，你当时还得看到什么？

也许是一段日志、一张工单，或是一份 Claude 无权访问的设计文档。把这个信息源接进来一次，往后这个项目里的任务都能用上。

**提醒**　尽量把 `CLAUDE.md` 控制在 200 行以内。再长，效果就会打折扣。要交代一整套流程，就让 Claude 写成技能。两者都放在仓库里，云端会话也能拿到。隔一段时间就该清理一下 `CLAUDE.md`，至少换模型时清理一次。用 [/doctor prompt-audit](https://code.claude.com/docs/en/memory#audit-your-instruction-files) `CLAUDE.md` 看看它建议删掉或改写哪些行，理由是什么。你点头之前，文件不会有任何改动。

还可以读读[什么时候该往 CLAUDE.md 里加内容](https://code.claude.com/docs/en/memory#when-to-add-to-claude-md)。

![Claude 给出新旧日期函数和文件路径，指出仍在使用旧函数的文件，等待确认后再保存。](/sdlc-playbook/articles/claude-code-bigger-work/15.jpg "一个小型示例项目里的真实会话。")

## 8. 用白话讲清自动模式的权限

在输入框下方的模式选择器里选中自动模式（Auto mode），Claude 就会自行判断哪些操作可以执行。你得像跟刚入职的同事交代工作一样，用平常说话的方式告诉它，什么能做、什么不能做。比如，项目里有个目录绝对不能替换，这事你不说，它怎么会知道？

![自动模式对重启开发服务器、改写潮汐档案和向外部发送数据分别应用 allow、soft_deny 和 hard_deny。](/sdlc-playbook/articles/claude-code-bigger-work/16.jpg "同样一句请求，放行、软性限制和硬性限制各会怎样处理？")

用 `soft_deny` 告诉自动模式哪些事不要做。遇到经常卡住的日常操作，可以用 `allow` 放行。你要是明确要求执行某个具体操作，就可以破例越过软性限制。硬性限制（`hard_deny`）则不能破例。

```json
{
  "autoMode": {
    "soft_deny": [
      "$defaults",
      "Deleting or rewriting anything under data/tide-archive/"
    ],
    "allow": [
      "$defaults",
      "Restarting the harbor-log dev server on port 4000"
    ]
  }
}
```

**提醒**　每份列表里都要加上 `"$defaults"`，免得覆盖默认行为。这些配置要写在你自己的 `~/.claude/settings.json` 里。项目里的 `settings.json` 对这项配置不起作用。桌面版和终端都会从用户配置里读取。云端会话跑在另一台机器上，读不到这个文件，所以还得在仓库根目录的 `CLAUDE.md` 里用一句平常话把规则写下来。自动模式也会参考它。

还有，如果某个目录绝对不能改，最好别只靠 `soft_deny`。项目内的文件编辑，自动模式通常不查这些规则就会放行。还要在权限配置里加一条拒绝规则，比如 `Edit(data/tide-archive/**)`，写进仓库的 `.claude/settings.json` 并提交。这样，使用这个仓库的云端会话也能读到。原来的 `soft_deny` 要留着，因为它还管得到 `rm` 这样的 shell 命令。

在终端里，也可以打开 `/permissions` 下的 Auto mode 标签页来配置，或用 [/auto-mode-setup](https://code.claude.com/docs/en/auto-mode-config) 先起一份草稿。

详见[配置自动模式](https://code.claude.com/docs/en/auto-mode-config)。

![删除旧潮汐数据的命令被拦截，清理缓存的请求得到执行。](/sdlc-playbook/articles/claude-code-bigger-work/17.jpg "据文档改编，演示自动模式如何应用规则。")

## 9. 把耗时的活儿交到云端，合上笔记本

要跑很久的任务，没必要一直占着你的笔记本。可以直接[在云端启动](https://claude.dev/blog/claude-code-in-the-cloud/)。用桌面版的话，新建会话时在 Cloud 下选一个环境就行。合上电脑，任务照样在后台跑，随时可以上 [claude.ai](https://claude.ai/) 或用手机看进度。本地已经做到一半了也没关系，打开会话标题旁的「⋯」菜单，选 Continue in cloud。

![时间线对比本地和云端会话。合上电脑后，云端继续修改代码、运行测试并报告结果。](/sdlc-playbook/articles/claude-code-bigger-work/18.jpg "任务在哪台机器上跑，决定了你能不能合上笔记本。")

每个会话用的都是各自那份仓库副本，所以可以同时跑好几个。不想自己管八个会话，只想跟一个 Claude 说话，那就用 [Project](https://code.claude.com/docs/en/claude-projects)。你说清楚想要什么结果，由它启动和管理各个会话，再向你汇报。Projects 还在测试，正陆续开放。我们团队里已经有不少人把九成以上的活儿都放到这里做了。

```plaintext
修好 auth.spec.ts 里那个时好时坏的测试。
```

**提醒**　GitHub 只要连一次。记得把当前分支推上去，云端才能从 GitHub 拉下来。从桌面版转到云端时，Claude 会收到一份对话摘要。文件会不会一起传过去，对话框里会写明。

如果任务必须在自己的电脑上跑，又不用坐在旁边盯着，可以用 Remote Control 在手机上看。会话里输入 `/rc` 就行，桌面版和终端都支持。任务还在笔记本上跑，所以电脑要开着，会话也得保持活跃。记得用 Claude 账号登录，不能用 API 密钥。用 Team 或 Enterprise 的话，还得确认组织所有者（Owner）已经启用了 Remote Control。

在终端里，用 `claude --cloud "Fix the flaky test in auth.spec.ts"` 启动云端任务，用 `/desktop` 把会话转到桌面版。要把云端会话接回终端，用 `claude --teleport`。接回来之前，先确认本地改动已经提交或暂存到 stash，当前所在的是同一个仓库，而且 Claude 已经把它的分支推上去了。

相关文档见[云端会话](https://code.claude.com/docs/en/claude-code-on-the-web)、[桌面版](https://code.claude.com/docs/en/desktop)和 [Remote Control](https://code.claude.com/docs/en/remote-control)。

![桌面版的 Continue in cloud 对话框提示会话摘要、仓库副本和文件传输情况。](/sdlc-playbook/articles/claude-code-bigger-work/19.jpg "从本地转到云端的确认界面，示例取自文档。")

最近我越来越喜欢直接开口跟 Claude 说，懒得打字了。[Claude Duet](https://claude.com/resources/articles/claude-duet-waitlist-lifted) 和 Claude Code 的语音功能都很好用。我最喜欢的是，出门散个步，路上交代几个想法，还没走回家，PR 和预览视频就都备好了。Duet 很擅长主动把事情做起来，做完再知会我一声。很值得一试。

## 10. 让反复要做的杂活儿自动跑

有些活儿永远也干不完。测试会坏，文档会过时，没用的代码总有得删。同一件杂活儿，你已经让 Claude 做过两次了？那就把它设成每周执行一次的云端任务。合上笔记本，它也照跑。

![每周一上午 9 点，查找不稳定的测试，复现、修复，连续通过 20 次后再开草稿 PR。](/sdlc-playbook/articles/claude-code-bigger-work/20.jpg "定时任务也要写清楚什么情况下不该开 PR。")

在桌面版侧栏里找到 Scheduled，点 New task，再选 Cloud，选好仓库，时间定在每周一上午 9 点。提示词可以这么写。

> 看看最近几次 CI 运行记录。从目前还没有待合并 PR 的测试里，挑出最不稳定的一个，找到根因并修好。然后开一个草稿 PR，附上证据，让人看得出它原来会失败，现在能连续通过 20 次。要是找不到这样的测试，或者没法复现，就别开 PR，告诉我你查了什么。

最适合拿来练手的，是那种枯燥、好审核、总也做不完的活儿。先挑一个仓库，自动化一件事。要是 Claude 提了个不怎么样的 PR，这次你可以自己动手改，但别忘了让它把任务指令也改了。否则下周你还得再改一遍。

**提醒**　不用每个 PR 都合并！几周下来，Boris Cherny 设的每日例行任务在几个应用里一共开了 388 个 PR，其中 180 个合并了。这些 PR 都有真人审核。你需要订阅 Claude，还要有一个 GitHub 仓库。任务会占用你的使用额度。Claude 在 GitHub 上做的所有操作都记在你名下。默认会带上你的全部连接器，任务用不着的就移除。这个功能还在研究预览阶段。习惯用终端？输入 `/schedule` 就行。

相关文档见[定时任务](https://code.claude.com/docs/en/routines)。

![New scheduled task 对话框里填有任务名、提示词、仓库和每周一上午 9 点的运行计划。](/sdlc-playbook/articles/claude-code-bigger-work/21.jpg "在桌面版设置每周检查一次不稳定的测试。")

## 11. 让 Claude 做完合并 PR 前的准备工作

改动已经做完，最耗时间的却常常是最后这一段。开 PR，等测试，改个错别字，再等测试，回复一条评审意见……用 `/ship` 把这些事交给 Claude，最后由你来合并。

![PR #481 中，Claude 处理 Retry-After 的日期格式与缺省值，更新测试，最终三项检查全部通过。](/sdlc-playbook/articles/claude-code-bigger-work/22.jpg "从评审意见到修复和复查，图中保留了每一步的记录。")

注意，先跑一遍 `git status`。`/ship` 可能把所有还没提交的改动一起提交，连你早就忘了的那个临时文件也算在内。另外，`/ship` 检查有没有密钥时只看文件名，不看文件内容。用桌面版时，`git status` 要敲在 Terminal 面板里，`/ship` 则发到聊天框里。

```shell
git status
/ship
```

**提醒**　桌面版可以先弹出一张确认卡。点 Allow 之前，什么都不会提交或推送。记得保持会话开启，电脑别休眠，当前分支也别切走。想简单审一遍就用 `/ship low`，要停下来就用 `/ship stop`。务必先关掉自动合并，免得检查一通过，PR 就自己合进去了。Claude 独自工作时，Claude Code 会拦截它自己发出的合并命令，但不能保证万无一失。如果这件事很重要，就给分支设保护规则。

云端呢？暂时还没有 `/ship`。你可以直接在会话里创建 PR，再到 Changes 卡片里，打开 PR 标题旁的「⋯」菜单，启用 Auto-fix。之后即使笔记本合上了，Claude 也会处理没通过的检查和评审意见。仓库里得先装好 Claude GitHub App。

用 GitHub 的话，Claude Code 至少要到 2.1.333 版，Windows 上至少要到 2.1.339 版，还得装好 GitHub CLI 并登录。公开仓库里，`/ship` 不会替你提交，得自己在分支上提交。接下来也要在终端里用 `/ship`，因为桌面版不会向公开仓库推送。用 GitLab、Bitbucket 或 Azure DevOps，至少要到 2.1.348 版。在这三个平台上，如果你用的是 API 密钥或云服务商，能用的就只有评审和有限的状态跟踪功能。

相关文档见 [/ship](https://code.claude.com/docs/en/ship-command) 和 [Auto-fix](https://code.claude.com/docs/en/claude-code-on-the-web#auto-fix-pull-requests)。

![桌面版 /ship 确认卡询问是否提交、推送并开 PR，可选 Deny、Allow 或 Other。](/sdlc-playbook/articles/claude-code-bigger-work/23.jpg "文档里的提交确认示例。")

## 12. 提前想好要审哪些改动

任务跑得久，改出来的代码可能多到你根本没时间看完。所以，读代码之前，先弄清楚 Claude 做出了什么、漏了什么，哪些事是它自己拿的主意。

![审查前先问哪些改动难撤销、实际检查了什么、漏了什么、做了哪些决定。示例中仅对比一组数据。](/sdlc-playbook/articles/claude-code-bigger-work/24.jpg "先弄清验证范围，再决定从哪里读代码。")

可以这样问。

> 在我读代码之前，先告诉我，这些改动里，哪一项一旦做错最难撤销？逐项列出你为了验证它实际跑了什么。再列出哪些地方你没检查，以及有哪些决定是你做的、我应该知道的。

拿第三条里的导出来说，Claude 告诉我，它只用了一组数据来比较新旧两个版本。它还提到原代码里有个有意思的细节。如果两个观测站同名，程序会把它们在同一分钟的数据合并到一行。因为提示词要求输出保持一致，它把这个行为留了下来。这两件事都值得在合并前知道。不过，这毕竟还是 Claude 自己的说法，最好挑一项检查亲手再跑一遍。

接下来，点 Changes 卡片里的改动行数，比如 `+12 -1`，就能在对话旁边打开差异视图。把鼠标移到某一行，点「+」就能留言。发出评论后，Claude 会逐条处理。你不用逐行读完它写的所有代码。把精力花在难以撤销或回滚代价高的改动上，比如身份验证、计费、删除数据和迁移。其他改动可以用第 1、5、6 条里的办法检查。

顺便说一句，Claude 还在写代码时，你要是想问问手头的工作，可以按 `Cmd+;` 打开侧边对话，Windows 上按 `Ctrl+;`，也可以输入 `/btw`。侧边对话能读到当前会话截至此刻的内容，回答却不会混进主对话。

**提醒**　云端会话的差异视图里，可能看不到还没推送的改动。让 Claude 把它们提交并推送上去。终端里的 `/diff` 会在侧栏打开变更。要使用它，得在 Git 仓库里，通过 `/tui fullscreen` 启用全屏模式，终端宽度至少要有 110 列。

相关文档见[在桌面版查看改动](https://code.claude.com/docs/en/desktop#review-changes-with-diff-view)和 [/diff](https://code.claude.com/docs/en/interactive-mode#review-changes-with-/diff)。

![对话与代码差异并排显示。Claude 说明了同名观测站的数据合并行为，右侧列出导出函数的改动。](/sdlc-playbook/articles/claude-code-bigger-work/25.jpg "根据一次真实运行绘制的对照图。")

## 结语

每做完一项大任务，回想一下，哪些地方还得你出手帮 Claude 一把？也许你得贴一段日志进去，也许你做了个决定，而这个决定本来可以提前写下来。就把这一处补好，然后试着把目标再定大一点。

哪些事没做成，记一张清单。等新模型出来，再回头试试。别因为觉得 Claude 多半做不到，一上来就把任务砍小了。把想要的都提出来，一起试试它到底能做到哪一步。

希望这篇文章能帮上你的忙！

![Pangram 分析截图显示 AI 5%、AI 辅助 0%、人工撰写 95%。](/sdlc-playbook/articles/claude-code-bigger-work/26.png "作者在文末附上的 Pangram 检测结果。")
