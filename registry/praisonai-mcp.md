---
name: praisonai-mcp
title: PraisonAI MCP（给 coding agent 加子代理与记忆）
summary: 子代理（可走本地模型）与持久记忆，经 MCP 接进 coding agent。
category: build
kind: mcp
invoke: install
origin: external
provider: MervinPraison/PraisonAI
asset: praisonai-mcp
upstream: https://github.com/MervinPraison/PraisonAI
license: MIT
pairs_with: []
agents:
  - Claude Code
  - Codex
  - Cursor
release_source: pypi
evaluated_version: "0.2.3"
evaluated_at: "2026-11-28"
---

## 何时用

主 coding agent 之外还要一类按固定职责办事的子代理，并且这些子代理要走另一个模型（本地模型，或更便宜的模型），用 YAML 定义、随仓库走，这时用它。在项目根放一份 `agents.yaml`，每个 agent 写 role、goal、instructions，要换模型的再写 `llm`。MCP server 带上 `--agents agents.yaml` 启动后，每个 agent 成为一个 `ask_<agent>` 工具：主 agent 把任务当消息发过去，带上一次返回的 `session_id` 可以让同一个 agent 接着谈，不带就各开新会话。`llm` 指向本机的 Ollama、vLLM 或 LM Studio 时，发给子代理的提示和模型推理留在本机。

另一种判定也会走到这里：要一份不绑定任何 agent 产品、跨会话的持久记忆（`praisonai.memory.*`，SQLite 落盘，没有 key 也能读写）。

这张卡登记的是 PraisonAI 仓库里的 `praisonai-mcp` 一个包。那是一个 13 个包的 monorepo，本卡只管「给现有 coding agent 加工具」这一种用法。

不适用，四种：

- **只想给 agent 加网页搜索、文件读写、shell、容器。** coding agent 自带这些，接进来是重复。默认模式一次暴露 85 个内置工具，全部标 destructive，没有一个是只读，客户端无法按注解放行。
- **要隔离执行不可信或模型生成的代码。** 上游 SECURITY.md 写明内置 Python 执行、按字符串过滤的 shell 检查（含 CLI 的 SandboxExecutor）都不是安全边界。要隔离用容器或 VM，见 `registry/boxery.md`。
- **在 Python 或 TypeScript 项目里选 agent 应用的开发框架。** 那是产品依赖的选型，本卡不评估 `praisonaiagents` SDK 本身。
- **想换一个终端里的 coding agent。** 那是同仓库的 `praisonai-code`，与 Claude Code、Codex 同类，不是给现有 agent 加的东西。

## 这一版怎么样（0.2.3）

本卡读了 v4.8.3 标签下的 README、ARCHITECTURE.md、SECURITY.md 与各包的 pyproject；在 macOS、Python 3.12 的临时环境里分别装了 `praisonai-mcp[all]` 和完整包 `praisonai` 4.8.3（核心包 `praisonaiagents` 都是 1.8.4），用官方 Python MCP SDK 的 stdio 客户端做握手和调用。没有接真实模型：成功路径连的是本地一个即时应答的假 OpenAI 兼容端点，只证明管线通，不说明回答质量。

装法与体积：

- `praisonai-mcp[all]` 单包是 60 个发行版，环境 79 MB，不带 litellm 和 chromadb。`uv tool install "praisonai-mcp[all]"` 能装进隔离环境，`uv tool list` 直接显示版本号。子代理要接本地模型，再加 `--with "praisonaiagents[llm]"`，本卡用这条路径连到了 Ollama。
- 完整包 `pip install praisonai` 是 93 个发行版，261 MB，本机网络下装了 567 秒。它连带 `praisonai-code`、`praisonai-bot`、`praisonai-train`、`praisonai-browser`、`praisonai-sandbox`、`praisonai-deploy` 六个同为 0.2.3 的包；chromadb、mem0ai、playwright 仍不在其中，各自在额外的 extra 里。

85 个工具的名实：

- README 的 85 个工具是完整包的数字。按已安装包里的注册代码数，37 个（网页搜索、RAG 查询、guardrails、文件、batch、vector store、assistant、微调、A2A、容器、skills、realtime，以及图像、音频、视频、OCR、embed、rerank、moderate、chat.completion）经 `praisonai.capabilities` 桥转给完整包。单包模式下抽测 `praisonai.search`、`praisonai.skills.list`，报的正是缺 `praisonai` 包。
- 另有 5 个 knowledge 工具在单包下不可用（抽测 `knowledge.add`），3 个 `praisonai.tools.*` 返回空目录。剩下 40 个里，驱动模型的几个（`agent.run`、`research.run`、`workflow.run`、`eval.*`）要 key 或本地模型。
- 装了完整包也不是全部可用：`praisonai.search` 报缺 `ddgs`，`praisonai.tools.search` 仍是空数组，`praisonai.skills.list` 返回空数组。

工具契约：

- 85 个内置工具的注解一模一样：destructiveHint 为 true、readOnlyHint 为 false。`doctor.env`、`session.list` 这类只读工具也是，客户端没法按注解放行任何一项。描述平均 28 个字符，参数没有 description。`--agents` 模式生成的 `ask_*` 相反，三个参数都带说明。
- `tools/list` 每页 50 个，客户端要跟着 cursor 翻页才拿得到 85 个。

实测到的缺陷：

- **模型调用失败可能被报成成功。** 走 OpenAI 兼容路径、上游返回 401 时，`ask_*` 返回 isError 为 false、status 为 ok、text 是字符串 `None`，单包和完整包都复现。走 litellm 路径（`llm: ollama/llama3.2`，模型没拉）则如实返回 isError，但模型不存在这种本机就能判定的 404，等了 22 到 34 秒才报出来。两条路径都会把一个 Rich 诊断面板打到 stdout，stdio 传输下那里是 JSON-RPC 通道，客户端把面板的每一行都记成解析失败的报文。
- 单包模式下，`agents.yaml` 没写 `llm`、环境里也没有 key 时，`ask_*` 抛 `chat_history_length` 未赋值的 UnboundLocalError。内置的 `praisonai.agent.run` 在同样情况下给的是一句可操作的缺 key 提示。
- `praisonai.knowledge.list` 的 schema 没有参数，实现却要求 user_id、agent_id 或 run_id 之一，经 MCP 调不通。
- `praisonai.memory.search` 没有 embedding 模型时，对刚写入的精确关键词也返回空数组，不报错。
- 默认模式的 memory 与 knowledge 工具在服务器进程的工作目录里建 `knowledge.db` 和 `.praisonai/short_term.db`、`long_term.db`，`workflow.list` 也到工作目录里找文件。这个目录由 MCP 客户端启动服务器时决定，`praisonai connect` 写出的配置不含 cwd，落点多半是项目根。

走通的部分：

- stdio 握手 0.4 秒，协议版本 2025-11-25。翻页取全 85 个工具，另有 7 个资源、7 个提示词（deep-research、code-review 等）。
- `--agents agents.yaml` 把两个 agent 变成两个 `ask_*` 加一个 `list_agents`。接本地假端点：首次调用 2.2 秒，之后每次不足 0.1 秒，带回文本和一个 session_id。
- `--tools 'praisonai.memory.*,praisonai.doctor.*'` 把工具收窄到 7 个。
- `memory.add` 之后 `memory.show` 读得回来，全程没有 key。
- http-stream 传输默认只绑 127.0.0.1，`/health` 返回 200。`praisonai connect cursor --print` 输出深链、配置路径和 JSON，前后对比家目录没有新增或改动的文件；`--agents` 写进配置的是 agents.yaml 的绝对路径。
- 遥测默认关闭。源码里 `PRAISONAI_TELEMETRY_ENABLED` 或 `PRAISONAI_PERFORMANCE_ENABLED` 为真才开，`DO_NOT_TRACK` 优先关。posthog 仍是核心包的硬依赖。

维护与风险：

- 评估当天 9500 stars、1547 forks、93 位贡献者、164 个 open issue，MIT。11401 次提交里作者本人占 54.2%，`praisonai-triage-agent[bot]` 占 35.7%，机器人合计 40.8%，作者之外的人类贡献者合计约 5%。
- 发布密度高。GitHub release 共 871 个，最近 300 个全部落在近 12 个月内，上游自报近一年 608 个。`praisonai-mcp` 2026 年 1 月首发，发了 44 个版本，仍是 0.2.x。
- v4.8.0（2026-11-19）是一次安全加固发布。发布说明列了三件事：内置服务器默认绑 127.0.0.1，非回环地址没有 token 就拒绝启动；抓取 URL 的工具拒绝私网、回环和云元数据地址；文件工具限制在工作目录内。第一条本卡实测属实，后两条没有测。这之前的默认比现在松，评估日距这次发布 9 天。
- SECURITY.md 把信任边界写得清楚，哪些不是安全边界逐条点名：内置 Python 执行、按字符串过滤的 shell 检查、CLI 的 SandboxExecutor、TypeScript 的 codeMode。要隔离得另装 `praisonai-sandbox` 的 Docker、E2B、Modal 等后端。

待验证（本卡未实测）：真实模型下 `ask_*` 的回答质量、耗时与费用；Claude Code、Codex、Cursor 里的实际接入，上游 `connect` 目录有 22 个客户端，pi 不在其中，要按 pi 自己的 MCP 配置手写启动命令；`praisonai connect` 不带 `--print` 时的写入与备份；37 个桥接工具在完整包下逐个的可用性，本卡只抽测了 search 与 skills.list 两个。

## 安装 prompt

复制整块，贴进目标项目的 agent 会话。prompt 描述结果而不写命令，任何 agent 都能执行：

````text
请让 PraisonAI MCP（praisonai-mcp）接入本项目，按 1→5 顺序做完再继续别的事：

1. 【检测】检查两个级别的安装状态，只报告结论：
   - 用户级：praisonai-mcp 是否已安装。它没有 --version 选项，握手返回的
     serverInfo.version 恒为 1.0.0，都不能当版本号。用 uv tool install 装的，
     从 `uv tool list` 读；用 pip 装的，从包元数据读：
     `python -c "from importlib.metadata import version; print(version('praisonai-mcp'))"`。
     同时报告 praisonaiagents 的版本，以及本机有没有 Ollama、vLLM 或 LM Studio。
   - 项目级：本项目所用 agent 的 MCP 配置里是否已有 praisonai 这一项，启动参数
     里有没有 --agents；项目根是否已有 agents.yaml。
   结论写清：装了/没装；装了则版本号是多少、从哪个文件或命令读到。

2. 【对版本】已安装时：从 https://pypi.org/pypi/praisonai-mcp/json 的
   info.version 查最新版本，与第 1 步读到的本地版本比较。
   - 一致 → 不动它，说明判断依据。
   - 读不到本地版本 → 如实说明，不要猜。
   - 落后 → 升级（uv tool install 装的用 uv tool upgrade praisonai-mcp），升级后
     重新读版本确认，并重做第 4 步。上游一年发几百个版本，升级不是无害操作。

3. 【安装】未安装时按用途装，装进隔离环境，不装进系统 Python：
   - 默认：uv tool install "praisonai-mcp[all]"。没有 uv 就建专用虚拟环境，再
     pip install "praisonai-mcp[all]"。子代理要接本地模型时，在同一环境里补
     praisonaiagents[llm]（uv tool install 加 --with "praisonaiagents[llm]"）。
   - 只有确实要用它自带的网页搜索、文件、batch 等内置工具时，才换成完整包
     pip install praisonai。它大得多，而且其中一部分工具还要各自的额外依赖。
   - 在项目根写 agents.yaml：framework: praisonai；每个 agent 一段，写 role、
     goal、instructions；要让这个 agent 走别的模型就写 llm，本地模型形如
     ollama/<模型名>。职责写成一句能核对的话，不要写「帮忙处理各种任务」。
   - 把 server 接进本项目所用的每个 agent，启动命令固定为
     praisonai-mcp serve --transport stdio --agents <agents.yaml 的绝对路径>。
     Claude Code、Codex、Cursor 等在上游 connect 目录里的客户端，可以让
     praisonai connect <client> --agents agents.yaml 代写（附注，需要完整包；
     先用 --print 看它要写什么，真写之前备份原配置）。其他 agent 按各自的
     MCP 配置格式手写同一组 command 与 args。不要用不带 --agents 的默认模式，
     那会暴露 85 个内置工具。
   - 已有同名配置项就整项更新，不要留出两份。

4. 【加载确认】确认本会话真的可用，缺任何一步都停下：
   - 可用工具里应出现 agents.yaml 中每个 agent 对应的 ask_<agent>，外加
     list_agents，并且没有成批的 praisonai.* 内置工具。
   - 调 list_agents，列出的名字应与 agents.yaml 一致。
   - 向其中一个 agent 发一句不需要项目上下文的话（如「只回复 OK」）。返回的
     status 为 ok 且 text 是一句真的回话才算通。text 是 None 说明模型调用
     失败，回到第 3 步查模型与 key，不要当成成功。
   - 新接入的 MCP server 在当前会话不可见时，不要装作可用，告诉用户怎么让它
     生效（通常是重开会话），停下等确认。

5. 【边界】在本项目 AGENTS.md（没有则创建）追加下面这一节，同名小节整节替换，
   不要重复追加。用过默认模式的话，再把 knowledge.db 与 .praisonai/ 加进
   .gitignore，已有的行不重复加：

## PraisonAI MCP

- Use the `ask_*` tools only for the roles defined in agents.yaml (for example
  release notes or security review); do the coding work in the main session.
- A reply whose `text` is "None" is a failed model call, even when `status` is
  "ok": do not use it, report the failure instead.
- Run the server with `--agents agents.yaml` or an explicit `--tools`
  allow-list. Do NOT expose the default built-in tools: they duplicate the
  agent's own tools and every one is annotated destructive.
- Do NOT run untrusted or model-written code through its built-in code
  execution or SandboxExecutor; they are not a security boundary.
- Do NOT use its memory or knowledge tools inside the repository: they write
  `knowledge.db` and `.praisonai/*.db` into the server's working directory.

完成后：列出改动或新增的文件，并给出第 1–4 步每步的结论。
````

确认方式：接入后让 agent 调用 `list_agents`，列出的名字应与 `agents.yaml` 一致，可用工具里不应有成批的 `praisonai.*`。再让它向其中一个 agent 发一句「只回复 OK」：返回的 `status` 为 ok、`text` 是一句真的回话，才算装对。`text` 是 `None`，说明模型调用失败了。

## 版本

上游的版本分两层：`praisonai-mcp` 自己的版本发在 PyPI，本卡评估的是 0.2.3；仓库标签（v4.8.3）对应的是完整包 `praisonai` 的版本号，两者不同步递增。本库不记录上游当前版本号，只记录评估时基于的那一版（见 frontmatter 的 `evaluated_version`）。

当前版本查询：

- PyPI：<https://pypi.org/project/praisonai-mcp/>
- 仓库标签与发布说明：<https://github.com/MervinPraison/PraisonAI/releases>

本地装了哪一版，从包元数据读：`uv tool list`，或 `python -c "from importlib.metadata import version; print(version('praisonai-mcp'))"`。`praisonai-mcp` 没有 `--version` 选项，MCP 握手里的 serverInfo.version 恒为 1.0.0，都不能当版本号。

评估历史：0.2.3（2026-11-28）
