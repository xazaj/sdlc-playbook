---
name: diggerhq-opencomputer
title: OpenComputer：Slack 线程里 @ 一下就开 PR 的团队编程 agent
summary: 群聊工具里发指令写代码，目前最完整的开源参考：线程即会话、worktree 即工作区、审批与打断都有对应物；agent 本体是你自带的 Claude Code。
repo: https://github.com/diggerhq/opencomputer
description: An open-source, faster Devin alternative
stars: 1470
forks: 184
contributors: 15
language: TypeScript
languages:
  TypeScript: 92.2
  Python: 2.8
  Go: 1.9
  Shell: 1.5
  JavaScript: 1.4
avatar: /projects/diggerhq.png
license: Apache-2.0
tags: [ai-agents, slack, claude-code, codex, git-worktree, podman, session-state]
pinned_commit: 40bd39dc4cd581d254daa1b2b7ffe020375f1585
evaluated_at: 2026-11-23
updated_at: 2026-11-23
related: []
---

OpenComputer 是 Digger 团队（原 Terraform CI/CD 公司）2026 年的转型产品：在 Slack 线程里 @Computer，一台组织专属的云端 VM 上跑起 Claude Code 或 Codex 会话，输出流式回到线程，人和同事随时插话，结束时留下分支和 PR。仓库 2025 年 12 月建立，TypeScript 为主，Apache-2.0，评估当天 1,470 星。这张卡主张的读法：它没有一个自己写的模型循环，agent 是用户自带订阅的 Claude Code、Codex 或 OpenCode；真正值得搬的是「把终端编程 agent 搬进群聊」的那层编排工程。同时它也演示了一次开源叙事怎么超前于仓库现实：平台代码删了、死文档留着、自托管文档引用一个从未提交过的脚本，这部分教训同样值钱。

## 它解决什么问题

云 agent 的常态是后台任务：需求扔过去，几分钟后回来看 PR。官方博客把代价说得很直白：反馈环拉长，返工比例上升；响应慢一步，人就被迫切换上下文，而上下文切换是人最贵的开销。所以交互性是产品属性，不是锦上添花。另一面是协作：终端 agent 是一个人的，Slack 线程天然多人可见、可插话，代码讨论本来就在那里发生。OpenComputer 把两件事合一：会话住在 Slack 线程里，同事都看得见、都能参与，而 agent 分得清哪句话是对它说的。

作为参照系，同类开源项目多数自己做 harness（模型循环、工具系统），OpenComputer 反着来：harness 全部外购，自研集中在会话基础设施。这个取舍本身见 [怎么解的](#怎么解的) 一节。

## 怎么解的

三个进程、一张小协议，画在 [computer/README.md](https://github.com/diggerhq/opencomputer/blob/40bd39dc4cd581d254daa1b2b7ffe020375f1585/computer/README.md) 的部署图里：gateway、host agent、runner。

**Gateway** 是 Slack 的 HTTP 端点，管事件去重、会话表、GitHub App 令牌铸造，不持有任何会话运行态，随时可重启。生产形态跑在 Cloudflare Workers + Durable Objects 上（`services/managed-agents/`），会话编排、计费、WorkOS 登录都在这一层。

**Host agent** 住在 VM 上，向外拨 WebSocket 连 gateway，没有入站端口。它给每个线程 fork 一个 git worktree、在容器里起一个 runner 进程，重启后重新发现还在跑的 runner，停掉闲置的。

**Runner** 一线程一进程，直接渲染到 Slack，流式输出不经过 gateway。今天挂 Claude Agent SDK 或 Codex，按线程选择，模型分 default、smart、fast 三档（[docs/slack/models-and-harnesses.mdx](https://github.com/diggerhq/opencomputer/blob/40bd39dc4cd581d254daa1b2b7ffe020375f1585/docs/slack/models-and-harnesses.mdx)）。

三个进程只共享一份契约：[computer/src/protocol.ts](https://github.com/diggerhq/opencomputer/blob/40bd39dc4cd581d254daa1b2b7ffe020375f1585/computer/src/protocol.ts)。字段语义变更必须升 `PROTOCOL_VERSION`，gateway 侧的副本同步改（[computer/AGENTS.md](https://github.com/diggerhq/opencomputer/blob/40bd39dc4cd581d254daa1b2b7ffe020375f1585/computer/AGENTS.md) 规则 3）。

会话状态两层：先写 VM 本地盘保速度，再持久化到 git-backed store；两台 VM 争同一会话时，冲突交给 git 解（[docs/getting-started/architecture.mdx](https://github.com/diggerhq/opencomputer/blob/40bd39dc4cd581d254daa1b2b7ffe020375f1585/docs/getting-started/architecture.mdx)）。模型出口单独走一个 Go 写的 modelproxy（`computer/modelproxy/`），管身份、租约、并发限额，支撑自带订阅的安全中继。

隔离是每线程一个 rootless Podman 容器。注意时间线：这个迁移 2026 年 11 月下旬才分步落地（PR #1069、#1084），此前是共享 VM 加 worktree。托管产品另有第二条路：[workerd-runtime](https://github.com/diggerhq/opencomputer/blob/40bd39dc4cd581d254daa1b2b7ffe020375f1585/services/managed-agents/src/workerd-runtime/README.md) 在 Cloudflare workerd 里跑 OpenCode 模型循环，重工具调用时才懒加载沙箱。

## 设计亮点

**群聊里的噪音闸门。** 每条消息带着发送者、频道名和是否 @ 了 bot 到达 agent；不是对它说的（同事间对话、@ 别人的回复），它回一个 `<no-reply/>`，Slack 里什么都不出现。这是群聊 agent 的生死线：没有这道闸，agent 会把每句闲聊都当指令。同一份 [README](https://github.com/diggerhq/opencomputer/blob/40bd39dc4cd581d254daa1b2b7ffe020375f1585/computer/README.md) 里还有完整的终端到 Slack 映射表：token 怎么流、工具调用怎么折成卡片、`!!` 等于 Esc、审批和提问变成按钮、在按钮之外的线程回复也算作答。

**Steering 的粒度是定义出来的。** 工作中途插的话，在下一个工具步生效；要立刻打断就 `!!` 加文本。插话不是排队等本轮结束，也不是粗暴截断，粒度写在产品语义里，用户可以预期。

**网络方向只出不进。** VM 零入站端口，全部主动外连；gateway 无会话态可随意重启。攻击面从「一个方向的出站连接」收缩而来，安全模型跟着变小，而不是靠事后加墙。

**沙箱按需，不按会话。** 每会话一个沙箱是同行的默认做法，这份架构文档给出三条反面理由：起停太慢、成本随会话数线性涨、多数会话（改几行文档）根本用不上。共享 VM 扛数百会话，重构建时才把会话借调给沙箱。这是少见的、把取舍理由写进架构文档的样本。

**工程纪律落在机械上。** 文件超 400 行是拆分信号、超 600 行直接 fail（`scripts/max-lines.mjs` 的 ratchet，只许降不许升）；协议回放用 golden file 固定输入输出；修 bug 必须带一个能表达它的单测，否则扩 dev check。纪律不靠自觉，靠 CI 拦。

## 借鉴清单

**能搬的：**

- 线程到工作区的映射：一个 Slack thread 对一个 git worktree、一条新分支，线程之间物理上踩不到彼此；git 和 gh 用短命 GitHub App 令牌
- `<no-reply/>` 噪音闸门：消息元数据齐全地到达 agent，判定权在模型，静默是显式输出
- 审批、提问、计划折叠成 Slack 按钮，按钮之外的线程回复即作答：人工闸门长在聊天流里，不另开面板
- steering 粒度（下一工具步生效）与 `!!` 打断的产品化定义
- 会话状态本地盘加 git store 双层：速度与可迁移各取一层，冲突让 git 解
- 出站-only VM 加无状态 gateway 的连接拓扑
- 沙箱按需的取舍论证：三条理由各对应一个可度量的成本，可直接套用到自己的架构决策
- secrets 走私聊表单注入环境变量，密钥不进群聊记录
- 协议单文件共享、版本号管语义、golden file 回放、file-size ratchet：进程边界的工程三件套

**不适用的：**

- 没有自研智能层：模型循环、工具系统全部来自 Claude Code、Codex、OpenCode，想学 harness 设计这里没有货
- 控制面绑死 Cloudflare Workers + Durable Objects + WorkOS，等价自建要换整个底座
- 自托管路径在评估时点是半成品：[docs/self-hosting/aws.mdx](https://github.com/diggerhq/opencomputer/blob/40bd39dc4cd581d254daa1b2b7ffe020375f1585/docs/self-hosting/aws.mdx) 的关键步骤引用 `computer/deploy/vm/self-managed-user-data.sh`，该文件从未进过仓库，对应 issue #1053 仍开着
- 托管路径（workerd 运行时、微虚拟机、出口代理）是他们的平台特权，与开源部分不对等
- README 的「比 Devin 快 3.3 倍」出自自家基准：四个仓库 bump zod 依赖各开一个 PR、五轮取中位数，比的是冷启动与管线延迟，且自家完成率 5/6 低于 Devin 的 5/5

## 局限

快照口径：1,470 星、184 forks、15 位贡献者（内含 3 个 bot 账号），数据截至 2026-11-23，star 主体来自 11 月 20 日的 Show HN。仓库三个月内转过一次急弯：2026-11-09 的 [commit b8b96a55](https://github.com/diggerhq/opencomputer/commit/b8b96a55) 删掉了整个 Go 沙箱平台（300 个文件、约 5.9 万行），但根目录 [AGENTS.md](https://github.com/diggerhq/opencomputer/blob/40bd39dc4cd581d254daa1b2b7ffe020375f1585/AGENTS.md) 和 [SELFHOSTING.md](https://github.com/diggerhq/opencomputer/blob/40bd39dc4cd581d254daa1b2b7ffe020375f1585/SELFHOSTING.md) 仍在描述那套已删除的代码，引用的 `internal/`、`cmd/`、`deploy/packer/` 都不存在；`sdks/`、`cli/`、`web/` 面向的沙箱平台服务端同样不在仓库里。「open-source Devin alternative」的说法要打对折：编排层开源可审，agent 能力来自自带订阅。仓库里 Calvin、slack-presence、opensandbox、devin-* 几个名字并存，读代码前先对一遍命名表。本卡结论全部来自源码、git 历史、官方博客与 HN 讨论的静态阅读，未实际运行。

## 相关

站内《[你睡觉时替你干活的 10 个 bot](/sdlc-playbook/articles/bots-while-you-sleep/)》是同一问题的另一极：后台任务怎么做稳；《[Claude 指挥 Codex：一个人的 Human-in-the-Loop 开发循环](/sdlc-playbook/articles/hitl-dev-loop/)》讲审批闸门在单人场景的形态。上游：官网 [opencomputer.dev](https://opencomputer.dev)、基准博客 [Cloud agents as fast as local](https://opencomputer.dev/blog/cloud-agents-as-fast-as-local/)；Show HN 楼里创始人对定位的原话值得一读：「我们对 harness 不持立场，专注它运行的基础设施」。
