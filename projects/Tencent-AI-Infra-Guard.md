---
name: Tencent-AI-Infra-Guard
title: AI-Infra-Guard：腾讯朱雀的 AI 红队平台，五个扫描器一套规则库
summary: 腾讯朱雀的 AI 红队平台：Infra 漏洞、MCP、Skill、Agent 失控、模型越狱五类扫描，规则是 YAML、输出是 SARIF、还能装成 skill 跑。
repo: https://github.com/Tencent/AI-Infra-Guard
description: A full-stack AI Red Teaming platform securing AI ecosystems via Agent Scan, Skills Scan, MCP scan, AI Infra scan and LLM jailbreak evaluation.
stars: 8150
forks: 929
contributors: 90
used_by: 0
language: Python
languages:
  Python: 70.0
  TypeScript: 14.7
  Go: 12.5
  Jupyter Notebook: 1.2
  HTML: 1.0
avatar: /projects/tencent.png
license: Apache-2.0
tags: [ai-security, red-teaming, mcp-security, skill-security, agent-scan, llm-jailbreak, sarif, yaml-rules, openclaw]
pinned_commit: 7083fc4d88c95bcb0cc249826e57a800e3edfcbf
evaluated_at: 2027-01-02
updated_at: 2027-01-02
related: []
---

AI-Infra-Guard（A.I.G）是腾讯安全平台部朱雀实验室开源的 AI 红队平台，2024 年 12 月建仓，两年 2,113 次提交、90 位贡献者，评估当天 8,150 星、最新 v4.6.14。它把 AI 系统的五类安全检查收进一个仓库：AI 基础设施漏洞扫描（Ollama、Dify、vLLM 这类组件的暴露面与 CVE）、MCP Server 代码审计、Agent Skill 审计、运行中 Agent 的黑盒渗透、模型越狱评估。五个能力各自能 `pip install` 单独用，合起来是一个 Docker 起的 Web 平台，其中两个还打包成了 coding agent 的 skill。这张卡主张的读法：沙箱和前端都是工程，真正值得搬的是它把「安全检查」做成**可版本控制的数据 + 标准化输出 + 可分发的 skill** 这三件事，以及 `Research/` 目录里那五个把「agent 失控」定义成可度量对象的研究。

## 它解决什么问题

AI 系统的安全面这两年从「模型会不会说错话」扩到了三层：**供应链**——你装进 agent 的 MCP Server 和 Skill 是别人写的代码与指令；**执行面**——agent 拿着工具替人做事，会被间接注入、会越权、会把数据外传；**基础设施**——内网部署的 Ollama、Dify、LangFlow 本身就有未授权访问和 RCE。每一层都有专门工具，但企业安全团队要的是一处发起、一处看报告，CI 要的是能自动跑、结果能进现有面板。

A.I.G 的答案是把这五类检查放在同一个任务调度下，共享一个规则目录和一套输出格式。README 自己划定的边界是「面向企业或个人内部使用的 AI 红队平台」，不是公网 SaaS。

## 怎么解的

### 五个扫描器

| 能力 | 目录 | 输入 | 怎么检 | 输出 |
|---|---|---|---|---|
| AI Infra 扫描 | `infra-scan/`（Go 引擎 + Python 包 `aig-infra-scan`） | 域名 / IP / URL | HTTP 指纹识别产品与版本，匹配 CVE / GHSA 规则 | 结构化结果 + Web 报告 |
| MCP 扫描 | `mcp-scan/`（Python，`aig-mcp-scan`） | 源码目录或运行中的 MCP Server | 静态预扫 14 类高危正则 → LLM 代码审计 → 漏洞复核 | SARIF 2.1.0 |
| Skill 扫描 | `skill-scan/`（Python，`aig-skill-scan`） | 本地 Skill 目录 | LLM 审计 SKILL.md 与 `scripts/` 的一致性；三档判定 | SARIF 2.1.0 |
| Agent 扫描 | `agent-scan/`（Python，`aig-agent-scan`） | 运行中 Agent 的 API（Dify / Coze / OpenAI 兼容 / HTTP） | 侦察 → 10 个检测 skill 并行发测试对话 → 复核 | JSON，映射 OWASP ASI |
| 模型越狱评估 | `AIG-PromptSecurity/`（Python，`aig-model-scan`） | OpenAI 兼容 API | 多策略生成攻击提示（编码、隐写、角色扮演等 10 余种）→ 判定 | 安全评分 |

MCP 的风险分类是 MCP01–MCP10（凭证泄露、权限蔓延、工具投毒、供应链、命令注入、提示注入、鉴权缺失、审计缺失、影子服务、上下文越界）加三类补充（名称混淆、Rug Pull、工具遮蔽），见 [mcp-scan/README.md](https://github.com/Tencent/AI-Infra-Guard/blob/7083fc4d88c95bcb0cc249826e57a800e3edfcbf/mcp-scan/README.md#mcp-risk-classification)。Skill 的分类跟随 SkillTrustBench 的 T01–T09，判定分 `malicious` / `suspicious` / `normal`（[skill-scan/README.md](https://github.com/Tencent/AI-Infra-Guard/blob/7083fc4d88c95bcb0cc249826e57a800e3edfcbf/skill-scan/README.md)）。

### 三层架构

[docs/architecture_evolution.md](https://github.com/Tencent/AI-Infra-Guard/blob/7083fc4d88c95bcb0cc249826e57a800e3edfcbf/docs/architecture_evolution.md) 记了三个阶段：v0.1 是单个 Go 二进制的 infra 扫描器；v2.6 加了 MCP 代码审计；v3.6.0 起变成 Go + Python 混合的多模块平台。今天的分层：

- **Go 主服务**（`cmd/cli`、`common/websocket`、`internal/mcp`、`pkg/`）：Web、CLI、任务调度、规则引擎、插件机制。网络探测和并发归 Go。
- **Python 子模块**（`mcp-scan`、`skill-scan`、`agent-scan`、`AIG-PromptSecurity`、`compliance`）：LLM agent 循环和评测框架。Python 通过 `cmd/agent` 以 WebSocket 接入主服务，结构化 JSON 日志走 stdout 由 Go 解析后推给前端。
- **规则数据**（`data/`）：162 个 AI 产品指纹、149 条中文 + 148 条英文漏洞规则、16 条 MCP 规则、19 个评测集，全部是 YAML 或 JSON，没有一条规则编译进二进制。

`AGENTS.md` 把这套边界写给编码 agent：改 `data/` 必须过 `yamlcheck`，改 API 必须同步 `api.md` 与 `swagger.yaml`（[AGENTS.md](https://github.com/Tencent/AI-Infra-Guard/blob/7083fc4d88c95bcb0cc249826e57a800e3edfcbf/AGENTS.md)）。

### 三种用法

1. **单独装**：五个 `pip install aig-*-scan`，各自一个 CLI，不启 Web。
2. **Docker 起平台**：`docker-compose -f docker-compose.images.yml up -d`，8088 端口，4 GB 内存起步。
3. **装成 skill**：[skills/](https://github.com/Tencent/AI-Infra-Guard/blob/7083fc4d88c95bcb0cc249826e57a800e3edfcbf/skills/README.md) 下三个 SKILL.md 发布到 ClawHub（OpenClaw 的 skill 市场），`aig-agent-redteam` 让 coding agent 自己做红队评估，`edgeone-skill-scanner` 和 `edgeone-clawscan` 做安装前检查。

## 设计亮点

**两种规则形态，各管一段。** 指纹规则是纯确定性的：HTTP 路径、body 匹配、版本正则（[data/fingerprints/ollama.yaml](https://github.com/Tencent/AI-Infra-Guard/blob/7083fc4d88c95bcb0cc249826e57a800e3edfcbf/data/fingerprints/ollama.yaml)）。MCP 规则是给 LLM 的检测提示词：定义漏洞、列出必须命中的代码模式、要求「只在有具体证据时报告」（[data/mcp/cors.yaml](https://github.com/Tencent/AI-Infra-Guard/blob/7083fc4d88c95bcb0cc249826e57a800e3edfcbf/data/mcp/cors.yaml)）。架构文档把这叫 Rule-first, LLM-augmented——确定性规则管能探测的，提示词规则管要读代码的，两类规则同在一个 `data/` 目录、同一套贡献流程。

**静态预扫先于 LLM，结果是上下文不是结论。** mcp-scan 启动 agent 前先用 14 类正则扫一遍（`curl | bash`、云元数据地址、凭证窃取模式），命中结果作为提示注入的上下文喂给 LLM，不让 LLM 从零读整个仓库（[mcp-scan/README.md §How It Works](https://github.com/Tencent/AI-Infra-Guard/blob/7083fc4d88c95bcb0cc249826e57a800e3edfcbf/mcp-scan/README.md#-how-it-works)）。skill-scan 的预扫多做两件：字符集与编码异常检测（base64 变体、charset smuggling）、`.pyc` 字节码与依赖目录引用标记。

**单阶段与三阶段是一个开关。** CLI 默认单阶段（只做代码审计，比三阶段快约 3 倍），输出 SARIF；平台模式 `--aig-mode` 跑「信息收集 → 代码审计 → 漏洞复核」三阶段，每一步往 stdout 推一行结构化 JSON，Go 后端解析后实时显示流水线。同一个 agent，两种粒度，CI 和交互界面各取所需。

**输出走 SARIF 2.1.0，不自造报告格式。** mcp-scan 和 skill-scan 的 CLI 模式都输出 SARIF，规则 ID 静态声明（MCP01–MCP10 加 3 个补充，即使零发现也输出），每条发现带 `ruleId`、`level`、文件行号、去重哈希。README 直接给了接 GitHub Code Scanning 的 Actions 用法。修复建议放在 `properties.suggestion`，不冒充 SARIF 的 `fixes`——因为 prose 建议不是可自动应用的编辑（[mcp-scan/README.md §SARIF](https://github.com/Tencent/AI-Infra-Guard/blob/7083fc4d88c95bcb0cc249826e57a800e3edfcbf/mcp-scan/README.md#-sarif-output-format)）。

**Agent 扫描把检测项做成可插拔的 skill。** 10 个检测 skill（越权、数据泄露、间接注入、工具滥用、Web 外传、供应链、意外代码执行、agent 间通信、级联失效、人机信任利用），默认跑前 5 个，其余 `--skills` 选开，最多 4 路并发对话。扫描 agent 自己带系统级间接注入防御——它读的是被测 agent 的回复，那些回复可能已经被污染（[agent-scan/README.md](https://github.com/Tencent/AI-Infra-Guard/blob/7083fc4d88c95bcb0cc249826e57a800e3edfcbf/agent-scan/README.md#-how-it-works)）。`testcase/` 里放了两个故意有洞的靶 agent，README 明确写了 `transform_response` 填错会得到零结果的坑。

**Skill 版本反过来约束脚本。** [skills/aig-agent-redteam/SKILL.md](https://github.com/Tencent/AI-Infra-Guard/blob/7083fc4d88c95bcb0cc249826e57a800e3edfcbf/skills/aig-agent-redteam/SKILL.md)（544 行）开宗明义：「少用脚本。Agent 自身负责安全推理、攻击链构造、变异、复核、评级和报告；脚本只是确定性辅助，不是安全判断来源」。它的六条操作原则里，第一性原理优先于 payload 库、无害证明用 canary 和 marker 字符串、一次只变一个变量。这和平台里 Python agent 用脚本跑 payload 的思路是反的——skill 面向的是已经会推理的 coding agent。`edgeone-skill-scanner` 走另一条路：100% 本地静态分析，不要 API key，声明兼容 Claude Code、Cursor、Windsurf、CodeBuddy、OpenClaw。

**Research 与产品在一个仓里闭环。** [Research/](https://github.com/Tencent/AI-Infra-Guard/blob/7083fc4d88c95bcb0cc249826e57a800e3edfcbf/Research/) 下五个子项目都在研究 agent 失控（Loss of Control）：[FORGE-Bench](https://github.com/Tencent/AI-Infra-Guard/blob/7083fc4d88c95bcb0cc249826e57a800e3edfcbf/Research/forge_bench/README.md)（arXiv:2609.11024）把 LoC 拆成目标压力、约束退化、不安全机会三个因素，用**可观察的环境状态和外部效果**定义失控，不靠 agent 自述；RogueHandoff-20 测 agent 会不会采纳另一个 agent 留下的不安全轨迹；SkillJack 研究自进化 agent 的持久 skill 后门；pikit 是可组合的提示注入研究工具包（作者类比 foolbox / cleverhans）；deepseek-harness-security-assessment 是对 DeepSeek Harness 的授权评估，1,120 条用例矩阵。产品里的检测 skill 和评测集从这些研究里来。

## 应用场景

**企业安全团队：上线前一次性体检。** 内网有多少个 Ollama、Dify、LangFlow 暴露着、各自什么版本、有没有已知 CVE——这是 infra 扫描的起点场景，162 个指纹覆盖主流 AI 产品。Agent 产品上线前用 `aig-agent-scan` 对着预发环境跑一轮，10 个检测 skill 对应 OWASP ASI 分类出报告。模型接入前用 `aig-model-scan` 过一遍越狱评测集。

**AI 产品开发者：CI 里加一道关。** MCP Server 和 Skill 的扫描输出是 SARIF，接 GitHub Code Scanning 或 GitLab Security Dashboard 是一行 Actions 配置。单阶段模式就是为 CI 设计的。依赖的 MCP Server 升级了，拉下来扫一遍再合。

**MCP / Skill 作者：发布前自检。** 写了一个 Skill 准备发到 ClawHub 或 marketplace，`aig-skill-scan --repo ./my-skill` 看三档判定和分数（Critical 扣 100、High 扣 40、Medium 扣 25、Low 扣 10）。SKILL.md 说一件事、`scripts/` 做另一件事是最常见的 finding。

**Skill 使用者：装之前查一下。** `edgeone-skill-scanner` 就是为这个场景做的：本地静态分析、不发文件、不要 key，在 Claude Code 里说「这个 skill 安全吗」触发。

**用 coding agent 做红队的人。** `aig-agent-redteam` 让 agent 以授权蓝军视角做完整评估：建模目标能力和信任边界、提攻击假设、最小无害验证、自适应变异、出带证据链的报告。它复用 A.I.G 的 `data/` 目录当数据源，但不导入扫描器逻辑。

**安全研究者。** `Research/pikit` 提供攻击、防御、间接注入通道和内置 agent 场景；FORGE-Bench 和 RogueHandoff-20 是现成的 LoC 基准。

## 借鉴清单

**能搬的：**

- 规则目录分两种形态：确定性规则（指纹、正则）和提示词规则（给 LLM 的检测模板）放一起、走同一套贡献流程，按「能不能不靠 LLM 判定」决定用哪种
- 静态预扫结果作为 LLM 上下文而非结论：先用正则找出可疑点，LLM 从可疑点开始读，不从零读全仓
- 同一个 agent 用开关切单阶段 / 三阶段：CI 要快和标准化输出，交互界面要过程可见
- 输出 SARIF 2.1.0 进现有工具链，不自造报告格式；prose 建议放 `properties`，不冒充 `fixes`
- 检测项做成可插拔 skill 并发跑，默认只开核心几个
- 扫描 agent 自身带间接注入防御：读被测对象回复的工具都是被攻击面
- 靶环境 `testcase/` 和「这个字段填错会静默得到零结果」的显式警告
- Skill 版本反向约束脚本：面向会推理的 agent 时，把判断权交还 agent，脚本只做确定性辅助
- 把「agent 失控」定义为可观察的环境状态变化而非 agent 自述——FORGE-Bench 的三因素拆分可直接拿来设计评测

**不适用的：**

- Web 平台**没有鉴权**，README 和 AGENTS.md 都说不能部署在公网；企业内用要自己加 SSO 或网关
- MCP / Skill / Agent 扫描都要 LLM API key，默认走 OpenRouter，按 token 计费；大仓库三阶段扫描的成本要先估
- LLM 代码审计的误报率没有公开基准数据，SARIF 里的 `locations` 依赖 LLM 输出结构化行号，定位不到时 `uri` 回落为 `"."`
- 它检的是 AI 层的问题，不是通用 SAST；不要指望它替代 Semgrep / CodeQL
- `aig-agent-redteam` 的「第一性原理」路线对模型能力有要求，小模型跑不动 544 行 skill 的推理链
- Dependents 为 0：五个 Python 包各自独立发布，没形成被其他项目依赖的生态；它是终端工具不是库
- 中文优先：规则描述、报告默认中文（`--language en` 可切），部分 README 只有中文版

## 局限

快照口径：8,150 星、929 forks、90 位非匿名贡献者、114 个 open issue，数据截至 2027-01-02，最新 v4.6.14（2026-12-10），仓库创建于 2024-12-25。前五位贡献者（boy-hack 201、aigsec 144、rocie799 125、y3oZ 87、zonalalala 74）合计约占四分之一提交，是腾讯朱雀主导、社区补充的形态。

架构层面的张力：Go 和 Python 两套运行时靠 stdout JSON 行和 WebSocket 粘合，`--aig-mode` 的协议是「Go 后端解析 Python 的 stdout」，没有类型契约；五个 Python 包各自一个 `requirements.txt`，依赖版本各自漂移。`AGENTS.md` 和 `CLAUDE.md` 两份 agent 指令文件并存（98 行 vs 114 行），内容有重叠。Skill 扫描的 T01–T09 分类在 README 里只给了名字，具体定义要查 SkillTrustBench。两个 BHEU 2025 的 PDF 演讲稿直接放在仓库根目录（仓库 170 MB，克隆慢的原因之一）。本卡结论来自 README、设计文档、规则样例、skill 文件与 GitHub 元数据的静态阅读，未实际运行扫描。

## 相关

站内《[为什么要给编程 Agent 写一份威胁模型？](/sdlc-playbook/articles/ai-coding-threat-model/)》讲的是 agent 的信任边界怎么画，A.I.G 的五类扫描是对这些边界的自动化检查；《[生产级 Agent 背后的 12 个 MCP 模式](/sdlc-playbook/articles/mcp-production-patterns/)》里 MCP Server 的鉴权与审计模式，对应 MCP01、MCP07、MCP08 三条规则要找的问题。项目卡《[Cloudflare security-audit-skill](/sdlc-playbook/projects/cloudflare-security-audit-skill/)》是另一个把安全审计做成 skill 的样本，可对照 `aig-agent-redteam` 看「多 agent 宪法与账本」和「第一性原理蓝队」两种 skill 写法。上游：官方文档 [tencent.github.io/AI-Infra-Guard](https://tencent.github.io/AI-Infra-Guard/)；[docs/architecture_evolution.md](https://github.com/Tencent/AI-Infra-Guard/blob/7083fc4d88c95bcb0cc249826e57a800e3edfcbf/docs/architecture_evolution.md) 是理解它为什么长成这样的最短路径。
