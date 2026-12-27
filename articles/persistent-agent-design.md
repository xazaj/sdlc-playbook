---
name: persistent-agent-design
title: Claude Duet、Dots、Muse 这类持久化 agent 的完整设计
summary: 关掉应用，agent 还在盯着每晚的数据导出任务。进程中途退出，谁来接手？日志里没报错，就算导出成功了吗？从状态文件到远程审批，逐一看这套系统的 36 个机制。
date: 2026-12-28
source: https://x.com/LeDonTizi/status/2136875705434530143
author: Le Don（@LeDonTizi）
translated: true
tags: [persistent-agents, architecture, memory, reliability]
related: []
---

![题图：从状态、记忆到自主运行，搭建自己的持久化 agent，免费课程共 36 课](/sdlc-playbook/articles/persistent-agent-design/00.jpg)

关掉应用，Claude Duet、Dots 和 Muse 还会接着干活。单靠语言模型做不到这一点。推理是无状态的，两次调用之间，模型什么也留不住。要让 agent 能一直做下去，得靠模型周围的那套系统。我把它拆成了 36 个机制，逐一讲清楚各自防什么故障、怎么运作、谁已经在用，以及无论如何都得保证哪条原则成立。

过去两三个月，我一直在搭建和测试这类 agent，边做边把心得写成了[一门免费课程](https://melboucierayane.com/courses/persistent-agents)。这篇文章是课程的精简版，更侧重技术细节。

我不知道 Duet、Dots 和 Muse 内部是怎么做的。这里给出的是这类 agent 的一种参考设计。大多数机制比语言模型的历史还长，来自数据库、操作系统和分布式系统。遇到 LangChain、Anthropic、OpenAI、Letta、Temporal、Stripe 等团队做得好或讲得清楚的地方，我都附了链接。插图从头到尾用同一个例子，讲一个 agent 怎么盯着每晚的数据导出任务。正文讲的是通用做法。

## 基本概念与故障模型

**持久化 agent** 可以分许多次运行，始终朝着同一个目标工作。每次进程结束，状态还在。整个系统分三部分。**模型**根据上下文生成文本。**控制程序（harness）**用确定性的代码组装上下文、校验输出、执行操作。**运行时（runtime）**提供进程、磁盘和时钟。

设计时，我做了五个假设。进程可能停在任何一条指令上，连清理代码都来不及跑。写入要等磁盘确认才算持久化。同一条消息可能送到两次，回执也可能丢。两个进程可能同时运行。最后，模型的输出要当作不可信的输入来处理。内容可能有误，格式可能不对，还可能受攻击者写的文字影响。

### 控制循环

agent 需要两个入口，一个接消息，一个接定时器。两个入口得共用同一份状态。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="控制循环，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/01.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/01.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 1</span>夜里由时钟触发检查，早上 7:40，等到你在手机上点头。</figcaption></figure>

消息一到，就启动一次运行。先把消息追加到日志，再组装上下文、调用模型、校验输出、提交变更，随后退出。定时器触发的是另一次运行。程序按确定的规则，逐个对照事实检查目标。只有目标尚未达成、预算还有余量时，程序才会调用模型，而且模型只能提方案。等人来批准，已经是第三次运行了。

**实际用例**　LangChain 在[《构建持久化 agent 的常用模式》](https://www.langchain.com/blog/patterns-for-building-persistent-agents)里用一页篇幅讲了另一个 agent 的完整设计。Anthropic 的[《搭建常驻 agent》](https://claude.com/resources/articles/building-always-on-agents)回答了云端 agent 面临的同一组问题。[完整课程](https://melboucierayane.com/courses/persistent-agents/whole-architecture)

> 模型提方案。控制程序负责校验、提交和执行。

## 1. 把状态保存在进程之外

### 状态外置

聊天时，模型好像还记得前面聊过什么，因为客户端每次调用都会把对话历史再发一遍。要是没把历史记下来，进程一结束，它就没了。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="状态外置，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/02.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/02.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 2</span>先记下问题。到了星期四，上次没答的那一句还在。</figcaption></figure>

在磁盘上保留一份只追加的日志。调用模型前先写用户的消息，调用结束后再写回复。下次启动，从日志重建上下文。顺序很要紧。哪怕进程在调用途中就死了，问题还在，下次运行也看得出它还没得到回答。

**实际用例**　[Claude API](https://platform.claude.com/docs/en/build-with-claude/working-with-messages) 要求每次调用都传入完整对话。[OpenAI Agents SDK](https://openai.github.io/openai-agents-python/sessions/) 提供会话来代管历史，[LangGraph](https://docs.langchain.com/oss/python/langgraph/persistence) 则用检查点保存历史。[完整课程](https://melboucierayane.com/courses/persistent-agents/first-run)

> 任何一项输入，都要在第一次用它做计算之前持久化。

### 每次只跑一小会儿

一个进程连续跑上几周，内存泄漏会逐渐累积，配置还是旧的，有些状态也只存在内存里。重启一次，这些状态就全丢了。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="每次只跑一小会儿，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/03.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/03.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 3</span>凌晨 2:15，时钟再次启动程序，读回上次留下的状态。</figcaption></figure>

可以把 agent 看作一个函数，输入是（状态，事件），输出是（新状态，副作用）。每次运行加载状态，处理一个事件，提交后退出。下次运行由操作系统的调度器启动。这样，只要状态还在、调度照常，「常驻」就成立了，进程不必一直活着。

**实际用例**　Anthropic 把它们叫作[常驻 agent](https://claude.com/resources/articles/building-always-on-agents)，描述的也是短暂运行、暂停、再运行的循环。LangChain 叫它们[持久化 agent](https://www.langchain.com/blog/building-persistent-agents)，因为目标比任何一次运行都长久。[完整课程](https://melboucierayane.com/courses/persistent-agents/runs-and-state)

> 在两次运行之间，状态文件就是整个 agent。

### 存下来的东西，未必记得住

一条事实可以存得好好的，到了该用的时候却一点作用也没起。原因很简单，那次运行的上下文里没有它。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="存下来的东西，未必记得住，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/04.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/04.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 4</span>规则写进了笔记。这一次，它有没有进到模型看到的上下文里？</figcaption></figure>

把读写分开看。写入时决定留什么，读取时决定什么能进入上下文。长期有效的规则必须无条件读取，每次要调用模型，都得把它放进去。直接测试读取这一步，在测试里断言组装好的上下文包含这条规则。

**实际用例**　LangChain 有篇文章讲得很好，谈的是[存下来的文字什么时候才算记忆](https://www.langchain.com/blog/how-to-give-your-agent-memory)。Claude Code 每次启动都加载[记忆文件](https://code.claude.com/docs/en/memory)，解决了其中一部分问题。[完整课程](https://melboucierayane.com/courses/persistent-agents/what-stays)

> 信息只有进入某次运行的上下文，才能影响这次运行。

### 四种记忆

把所有东西都存到一处，就会把有效期不同、归不同的人管、读取方式也不同的事实混在一起。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="四种记忆，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/05.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/05.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 5</span>发生过的事和以后要做的事，分别记在日志和目标里。</figcaption></figure>

分四处存。**情景记忆**用日志，只追加，按需搜索。**语义记忆**用简短的笔记，每次都加载。**程序性记忆**是人写的指令和技能，匹配时才加载。**前瞻记忆**存的是目标，由代码定时检查。这样分开，agent 一出错，就知道该修哪一环。

**实际用例**　语义记忆、情景记忆和程序性记忆这几个说法来自心理学，[CoALA 论文](https://arxiv.org/abs/2309.02427)把它们引入了 agent 研究。[LangChain](https://www.langchain.com/blog/how-to-give-your-agent-memory) 和 [Mem0](https://mem0.ai/library/agent-memory/episodic-memory) 也沿用了这些概念。[完整课程](https://melboucierayane.com/courses/persistent-agents/memory-types)

> 每种记忆都有固定的存放位置、负责人和加载规则。

![先确认项目需不需要记住这件事。发生过什么查日志，始终要遵守的写进笔记，做事方法归技能，待办事项归目标](/sdlc-playbook/articles/persistent-agent-design/06.jpg "一条信息该放在哪儿？先问以后怎么用它。")

### 给上下文分配预算

窗口大了，模型也未必能同样充分地利用里面的每一段文字。无关文字越多，准确率越低。[2023 年的一项研究](https://arxiv.org/abs/2307.03172)发现，长上下文里，模型用得最少的是中间那部分信息。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="给上下文分配预算，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/07.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/07.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 6</span>今晚用不上的内容先拿掉，留下「绝不重启支付服务」这条规则。</figcaption></figure>

按优先级分配 token 预算。先放指令和规则，再依次放当前目标、最近几轮对话和检索到的段落。每类都设上限。把不常变的部分放在开头，方便复用提示词缓存。逐类做对照测试，看看加上和去掉这类内容时任务各得多少分。上下文多了，得分反而可能下降。

**实际用例**　[Chroma](https://www.trychroma.com/research/context-rot) 测了 18 个模型，包括 GPT-4.1、Claude 4、Gemini 2.5 和 Qwen3。输入越长，模型表现越不可靠。Anthropic 把应对这个问题的方法叫作[上下文工程](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)。[完整课程](https://melboucierayane.com/courses/persistent-agents/context-rot)

> 按任务挑选内容。窗口大小是上限，不必填满。

### 故障出在哪一层

「什么也没做」这个症状，三层里哪一层出问题都可能引起。很多人上来就换模型，这只对其中一层有用。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="故障出在哪一层，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/08.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/08.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 7</span>关掉电脑再看，模型、控制程序和运行时，哪一层还留下了记录？</figcaption></figure>

从底往上查。先看运行时，有没有启动记录？再看调用前的控制程序，存下来的上下文里，该有的信息都有吗？接着看模型，给它这份上下文，它答对了吗？最后看调用后的控制程序，正确的输出有没有被解析、放行并提交？这样查有个前提，每一层都得留下证据。所以要记下启动情况、上下文、原始输出和最终决定。

**实际用例**　LangChain 把模型和控制程序比作[医生和医院](https://www.langchain.com/blog/building-persistent-agents)。Claude Code 和 Codex 本身也是控制程序。在这套设计里，你写的程序还要在它们外面再包一层。[完整课程](https://melboucierayane.com/courses/persistent-agents/harness-and-runtime)

> 每次运行留下的证据，都要足以判断故障出在哪一层。

![先查运行有没有启动，再查模型有没有拿到必要信息，最后查正确的输出有没有被执行，依次定位运行时、调用前后的控制程序和模型](/sdlc-playbook/articles/persistent-agent-design/09.jpg "从上往下查，第一个答不上「是」的问题指向故障所在。")

## 2. 状态文件的一致性

### 原子替换

以覆盖写模式打开文件，原内容会先被清空。从清空到写完最后一笔之间，进程一旦崩溃，就只剩半个文件，旧版也没了。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="原子替换，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/10.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/10.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 8</span>一边直接覆盖，另一边先写临时文件。下次启动时，分别能读到什么？</figcaption></figure>

先把新版写到同一目录下的临时文件里，用 `fsync` 刷到磁盘。再把临时文件改成原文件名，覆盖旧版。POSIX 规定这一步是原子操作。最后把目录也刷到磁盘，确保改名本身也能持久保存。在 macOS 上，单用 `fsync` 不能强制硬盘清空写缓存，`F_FULLFSYNC` 才能。

**实际用例**　[SQLite](https://www.sqlite.org/atomiccommit.html) 用图解说明了安全保存的每一步。不想自己处理文件写入，直接用 SQLite 数据库就有这套保证。[完整课程](https://melboucierayane.com/courses/persistent-agents/written-whole)

> 无论何时读取，看到的要么是完整的旧版，要么是完整的新版。

### 更新丢失

两个进程都读到了第 1 版，各自改完再写回去。第二次写入合法，也符合原子性，却把第一次的改动抹掉了。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="更新丢失，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/11.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/11.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 9</span>两个进程各拿到一份旧副本，后写入的那份覆盖了先前的改动。</figcaption></figure>

原子写入解决不了这个问题，竞争发生在读和写之间。先拿到排他性的建议锁，持锁重新读文件，修改、替换，再释放锁。最后一个文件描述符关闭时，内核会释放 `flock` 锁，进程被强行终止也一样。调用模型时千万别持锁，一次调用可能要好几分钟。要拿多把锁，就始终按同一个顺序拿。

**实际用例**　[Git](https://git-scm.com/docs/api-lockfile) 改动自己的文件前会先创建锁文件。[SQLite](https://www.sqlite.org/lang_transaction.html) 如果发现读写之间有别人写过，就会拒绝这次写入。[完整课程](https://melboucierayane.com/courses/persistent-agents/one-at-a-time)

> 同一次更新，从读到写都要持有同一把锁。

## 3. 跨会话、跨模型保留上下文

### 换模型

各家工具保存会话的格式和位置都不一样。对话只存在厂商的工具里，就没法带到另一个模型上。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="换模型，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/12.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/12.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 10</span>从 Claude Code 换到 Codex，对话仍从同一份记录接着往下走。</figcaption></figure>

由控制程序保管一份各家通用的对话记录，记下角色、作者、时间和内容。每个工具都通过接口接入，各配一个适配器，负责转换记录格式、启动工具、解析输出。权限和结构化输出等能力上的差异，也在适配器里处理。格式能互通，行为未必一致，所以每次换模型都要重跑评测。

**实际用例**　Codex 可以[从另一个 agent 导入会话](https://learn.chatgpt.com/docs/import)。[Agent Client Protocol](https://agentclientprotocol.com/get-started/introduction) 让代码编辑器能用同一套协议跟多种 agent 通信。[完整课程](https://melboucierayane.com/courses/persistent-agents/two-ais)

> 对话记录归控制程序保管。厂商的会话由这份记录生成。

### 上下文游标

会话里已经有了完整日志，再发一遍既费 token，又会重复消息。发少了则会悄悄漏掉消息，连报错都没有。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="上下文游标，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/13.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/13.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 11</span>同一份日志，两个会话各自记住读到了哪一行。</figcaption></figure>

每个会话存一个偏移量，标明日志读到了哪里。调用前先读出日志末尾的位置 E，把偏移量到 E 之间的行发过去，成功收到回答后再提交 E。如果等调用结束才去读末尾位置，期间新到的一行就会被永远跳过。要是进程在提交前退出，这几行下次还会再发。这就是「至少一次」投递。

**实际用例**　这和 [Apache Kafka](https://kafka.apache.org/44/design/design/#consumer-position) 的消费位置一样。一份日志，每个读者各记一个数。[完整课程](https://melboucierayane.com/courses/persistent-agents/only-news)

> 游标最多只能前进到调用前读到的位置。

### 重建会话

厂商可能删除或丢失会话，会话也可能到期。那时，拿着标识符也找不到对应的会话了。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="重建会话，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/14.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/14.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 12</span>工具里的会话不见了，自己的日志还在。</figcaption></figure>

把会话当作日志的物化视图。恢复会话时报「找不到」，就新建一个会话，把摘要和最近几行日志重新放进去，保存新标识符，再试一次。只对这一种错误重试，且只试一次。遇到什么错误都重放，会掩盖真正的故障，还可能重复执行操作。

**实际用例**　数据库和银行系统把这种做法叫作事件溯源。[Martin Fowler](https://martinfowler.com/eaaDev/EventSourcing.html) 写过一篇经典文章。[Claude Code](https://code.claude.com/docs/en/claude-directory#cleaned-up-automatically) 会删除 30 天没用过的会话，所以这种情况并不少见。[完整课程](https://melboucierayane.com/courses/persistent-agents/lost-session)

> 任何会话都可以删掉而不损失信息，因为随时能从日志重新生成。

### 压缩时留下理由

摘要是有损压缩，丢什么由模型决定。它往往留下决定，略去证据和已经否决的方案。后面几次运行又会把那些方案试一遍。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="压缩时留下理由，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/15.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/15.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 13</span>回到 12 月 2 日。如果只记下决定，还能知道当时为什么这样选吗？</figcaption></figure>

压缩前，先把做了什么决定、为什么、试过什么、观察到什么，提取成结构化记录，作为独立条目追加到日志。再给其余内容写摘要，摘要里留下指向原文行的引用。每次都从原文生成摘要。拿上次的摘要再做摘要，误差会越积越多。

**实际用例**　[Factory](https://factory.com/news/evaluating-compression) 把自己的历史压缩方法与 OpenAI、Anthropic 的方法做了比较。[Manus](https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus) 把文件系统当作真正的上下文，这样丢掉的内容总能找回来。[完整课程](https://melboucierayane.com/courses/persistent-agents/context-compaction)

> 一条理由如果只写在即将压缩的文字里，就得先另存一份。

### 从长日志里检索

查询和原文用词不同，词法检索（BM25）就可能找不到。向量检索能找到意思相近的内容，却也会带回看似相近、其实无关的段落，碰到标识符和数字时表现也不好。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="从长日志里检索，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/16.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/16.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 14</span>日志里有八行，模型会选中哪几行？</figcaption></figure>

两种检索都跑，合并排名，再让模型读每个命中位置前后的原文。还有两处会出错。过时的事实可能排在更正记录前面，所以要一并返回日期，优先采用最新记录。也可能压根没人去搜。模型得知道有这份日志，也得知道什么时候去查。检索召回率要和回答质量分开测。

**实际用例**　后来创办 Letta 的团队在 [MemGPT 论文](https://arxiv.org/abs/2310.08560)里让模型自己检索历史记录。Anthropic 的[上下文检索](https://www.anthropic.com/engineering/contextual-retrieval)会在检索前给每个片段加一小段说明。[完整课程](https://melboucierayane.com/courses/persistent-agents/memory-retrieval)

> 检索有两处可能出错，一处是怎么排，另一处是要不要搜。

### 按需展开

每次调用都加载所有操作规程，既费 token，又分散注意力。一份也不加载，agent 只能临场发挥。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="按需展开，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/17.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/17.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 15</span>八份操作规程，先看目录，选中后才打开全文。</figcaption></figure>

先只加载索引，每项技能一个名字、一段描述。描述和任务对得上，模型才请求全文。描述实际上起着分类器的作用，得写清什么时候用，光写主题不够。评测也照分类器的办法来，准备一组应该打开全文的请求，再准备一组不该打开的，算出精确率和召回率。

**实际用例**　Claude 的 [Agent Skills](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) 就这么工作。名称和描述大约占 100 个 token，用到时才加载全文。这套开放格式还有一份[描述编写指南](https://agentskills.io/skill-creation/optimizing-descriptions)。[完整课程](https://melboucierayane.com/courses/persistent-agents/instructions-and-skills)

> 一项技能如果从来没被选中，就等于不存在。

## 4. 持久执行

### 一启动就恢复

进程收到 `SIGKILL`，或是机器突然断电，都不会执行任何清理程序。如果恢复工作指望上次能正常关机，偏偏到了最需要恢复的时候，它就派不上用场了。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="一启动就恢复，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/18.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/18.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 16</span>写入前、写到一半、写完后，分别试一次突然断电。</figcaption></figure>

把恢复写进启动流程。每次运行先查一遍有哪些工作还没完成。有没有问题还没回答、请求还没打上处理标记、工作进程还没交回结果？每种情况都事先定好怎么处理。能安全重试就重试，也可以注明原因后结案，或是请人判断。每次启动都跑这段代码，等于每天都在测试它。

**实际用例**　[Temporal](https://docs.temporal.io/workflow-execution) 在大型系统里做的就是这件事，称之为持久执行。[Pydantic AI](https://pydantic.dev/docs/ai/capabilities/durable_execution/overview/) 能把 agent 接到 Temporal、DBOS、Prefect 或 Restate 上。[LangGraph](https://docs.langchain.com/oss/python/langgraph/persistence) 让 agent 在故障后从检查点继续运行。[完整课程](https://melboucierayane.com/courses/persistent-agents/crash-recovery)

> 启动就是恢复。没有另一套专供正常启动的流程。

### 把模型输出当作不可信输入

「我会记住的」只是一句话。界面把它显示出来，背后却没有代码去存，用户就会以为一件压根没发生的事已经办好了。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="把模型输出当作不可信输入，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/19.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/19.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 17</span>模型交出请求，接下来由控制程序逐项检查。</figcaption></figure>

所有操作都必须用结构化请求来表达。校验分三步。先查语法，格式符合 schema 吗？再查权限，这个调用方有权在这里请求这项操作吗？最后查语义，请求和当前状态相符吗？schema 只能保证第一点，模型完全可以编个值填进必填字段。每次拒绝都要把原因反馈给模型，也让用户看见。

**实际用例**　[Claude API](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls) 的工具调用规定了每个请求的格式。第三步还得自己做。[OWASP](https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/) 列出了省掉这一步的后果。[完整课程](https://melboucierayane.com/courses/persistent-agents/a-reply-is-input)

> 请求通过校验才能执行。拒绝了，也要明说。

### 让操作具有幂等性

操作已经生效，记录还没写下，进程就崩了。这时有两个选择。重做，可能做两遍。跳过，可能一次都没做。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="让操作具有幂等性，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/20.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/20.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 18</span>同一份回复里的两项请求，各有自己的编号。</figcaption></figure>

给每个请求分配一个键，比如它在日志中的位置，每次尝试都用同一个键。如果操作只改状态文件，就在同一次原子替换中一起提交改动和键，两者之间也就没了空当。涉及外部系统的操作没法这样一起提交。把键传给对方，靠对方去重。

**实际用例**　[Stripe](https://stripe.com/blog/idempotency) 用幂等键普及了这一做法。用同一个键再请求一次，收到的还是第一次的答复，不会再扣一次钱。[完整课程](https://melboucierayane.com/courses/persistent-agents/nothing-twice)

> 操作结果和证明操作已经生效的记录要一起提交。

### 收件箱和发件箱

网络不可靠，就没法保证消息恰好送达一次。发送方没收到回执，无从知道丢的是消息还是回执。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="收件箱和发件箱，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/21.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/21.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 19</span>同一条通知又到了。再确认一次，收件箱里仍然只有一条记录。</figcaption></figure>

收消息时，先把事件连同标识符存下来，再确认收到，最后才处理。见过的标识符不再重复处理。发消息时，先把发送意图写入发件箱，带上固定的键发出去，再记下结果。超时后，状态是「未知」，不能判成「失败」。可以去对方系统查询，也可以趁键还有效，用原键重试。

**实际用例**　[Stripe](https://docs.stripe.com/webhooks#automatic-retries) 收不到确认就会重发 webhook。LangChain 给主动型 agent 的建议也一样，[先记下打算向用户提什么建议，再发出去](https://www.langchain.com/blog/patterns-for-building-persistent-agents)。[完整课程](https://melboucierayane.com/courses/persistent-agents/inbox-and-outbox)

> 消息至少送达一次，加上幂等处理，实际效果就只发生一次。

![对方能识别请求编号就用原编号重发。否则查询对方已有的记录，只补发缺的。两种办法都不行就交给人判断](/sdlc-playbook/articles/persistent-agent-design/22.jpg "收不到回执时，能不能重发取决于对方能认出什么。")

### 故障注入

在测试里抛出异常，`finally` 块和异常处理程序照样会执行。这样测到的是程序怎么处理错误，测不到突然崩溃会怎样。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="故障注入，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/23.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/23.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 20</span>强行中止进程，再由独立的程序清点结果。</figcaption></figure>

把控制程序放在独立进程里运行。在两次持久化写入之间的每个位置，分别试一次发送 `SIGKILL`。重启后，用独立的校验程序检查磁盘上的结果，该有的都在，没有重复，也没有只写了一半的文件。再用变异测试检验测试本身。去掉锁或处理标记，确认测试确实会失败。注意，`SIGKILL` 模拟不了断电，因为操作系统的页缓存还在。

**实际用例**　[SQLite](https://www.sqlite.org/testing.html) 会在测试中故意让自己的数据库崩溃，还会改坏自己的代码，看测试能不能发现。放到大型系统里，这种做法叫[混沌工程](https://principlesofchaos.org/)。[完整课程](https://melboucierayane.com/courses/persistent-agents/kill-it)

> 故意把实现改坏，测试得能查出问题。这样的崩溃测试才有说服力。

## 5. 子 agent

### 把耗时的工作移到对话之外

工具调用耗时一长，对话就得等着。中间输出还会占满原本留给对话的上下文。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="把耗时的工作移到对话之外，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/24.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/24.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 21</span>9:01 有四张工单，只有三个空位，剩下一张排队等。</figcaption></figure>

先在状态里写一张工单，再启动一个脱离主进程、独享一份上下文的工作进程。对话照常继续，最后只有一份简短的报告写回主日志。各个进程共用调用额度，也一起计费，所以要限制并发，超出的任务排队等。互不相干的阅读任务适合并行做，彼此依赖的修改就不太合适。

**实际用例**　[Claude Code](https://code.claude.com/docs/en/sub-agents) 可以在后台运行子 agent。Anthropic 写过[他们的多 agent 研究系统](https://www.anthropic.com/research/multi-agent-research-system)，提到早期有个版本为了回答一个简单问题，竟然启动了 50 个子 agent。[完整课程](https://melboucierayane.com/courses/persistent-agents/keep-talking)

> 工作进程只把结果交回对话，自己的上下文留在本地。

### 报告要有证据

报告也是模型生成的文字。工作进程读完了所有文件，或是一个文件也没读，写出来的「没发现问题」看上去一模一样。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="报告要有证据，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/25.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/25.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 22</span>两个晚上得到了同一句回答。看看各自留下了哪些阅读记录。</figcaption></figure>

证据要在模型之外统计。控制程序记录工具调用，记清打开了哪些文件、读了哪些范围、遇到哪些错误。把实际读过的范围和任务要求逐项比对。只要有遗漏，不管报告怎么写，都标为「未完成」。这只能证明读过，不能证明读懂了。要核实结论，还得另找人复核，或是跑测试。

**实际用例**　[Transluce](https://transluce.org/investigating-o3-truthfulness) 发现，OpenAI 的 o3 在发布前有个版本根本没法运行程序，却声称自己跑过。Anthropic 的 [agent 评测指南](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)会逐条检查来源能否支持相应的说法。[完整课程](https://melboucierayane.com/courses/persistent-agents/nothing-to-report)

> 模型给出结论，控制程序提供证据。

### 工作进程还活着吗

状态栏里写着「运行中」，那是工作进程自己填的。进程死了，没法回来改，进程号还可能被别的进程复用。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="工作进程还活着吗，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/26.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/26.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 23</span>把状态栏里的字和锁的实际状态放在一起看。</figcaption></figure>

让每个工作进程从启动到结束一直持有一把排他锁。无论进程因为什么原因结束，内核都会释放锁。监督进程试着拿这把锁，如果拿到了，状态却还写着「运行中」，就知道原进程已经死了。子进程可能继承锁，所以要在子进程里关闭对应的文件描述符。锁只能证明进程还在，不能证明工作有进展。要发现卡住的进程，还得加心跳或设时限。

**实际用例**　[Kubernetes](https://kubernetes.io/docs/concepts/workloads/pods/probes/) 用存活探针来做这项检查，[Temporal](https://docs.temporal.io/encyclopedia/detecting-activity-failures) 用心跳。[完整课程](https://melboucierayane.com/courses/persistent-agents/dead-thread)

> 进程是否存活，要从外部观察，不能只听进程自己说。

## 6. 权限和信任

### 批准的是哪一次改动

用自然语言说一句「同意」，意思可能有好几种，批准范围就由模型去猜了。要是批准一整类操作，连以后谁都没看过的操作也一并放行了。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="批准的是哪一次改动，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/27.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/27.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 24</span>两项提案各有一张审批卡，批准其中一张，另一张仍不能执行。</figcaption></figure>

把每次变更写成一份不可修改的提案，列出目标、预计目标现在的内容，以及要换上的新内容。批准记录指向提案的标识符，只能用一次。写入前，把目标的实际内容和预期逐一比对，有任何差异就拒绝写入。这样可以缩短检查和使用之间的时间差（TOCTOU）。如果相关程序都遵守同一套加锁约定，排他锁还能进一步缩小这个空当。

**实际用例**　[LangGraph](https://docs.langchain.com/oss/python/langgraph/interrupts) 把这种机制叫作中断。它先保存 agent 的状态，然后一直等人答复，没有时间限制。[Claude Code](https://code.claude.com/docs/en/permissions) 改文件前会先问人。[完整课程](https://melboucierayane.com/courses/persistent-agents/one-yes)

> 一次批准只允许执行一项内容明确的变更，而且只能执行一次。

### 限制可访问的路径

检查路径前缀，查到的只是字符串。路径里的 `..`、符号链接、硬链接，以及不区分大小写的文件系统，都可能让路径写法和实际位置对不上。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="限制可访问的路径，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/28.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/28.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 25</span>沿着 shared 找到 dates.txt，检查它最终落在哪个目录。</figcaption></figure>

先逐一解析链接，得到规范路径，再和同样经过规范化的根路径逐段比较。要新建文件，就先解析父目录。临写入前再查一次。在 Linux 上，可以给 `openat2` 指定 `RESOLVE_BENEATH`，让内核强制执行这项限制。逐个列出允许访问的文件，比放行整个文件夹更严格。

**实际用例**　这种漏洞叫路径遍历，在 [CWE 列表](https://cwe.mitre.org/data/definitions/22.html)里编号为 22。[Snyk](https://security.snyk.io/research/zip-slip-vulnerability) 在数千个项目里发现过它的一种变体 Zip Slip。[Codex](https://learn.chatgpt.com/docs/agent-approvals-security) 就在有这类边界的沙箱里工作。[完整课程](https://melboucierayane.com/courses/persistent-agents/outside)

> 授权要看路径最终指向的对象，不能只看名字。

### 记忆投毒

提示词注入的影响通常随会话结束而消失。可一旦注入的文字被存成笔记，它就留了下来，此后每次运行都会受影响。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="记忆投毒，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/29.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/29.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 26</span>导入日志里的一句评论，怎样变成了每次都会读到的指令？</figcaption></figure>

要追溯来源。每条长期笔记都得引用一段原话，再由代码核实这段话确实出现在用户亲手写的消息里。文件、网页和工具结果里的文字可以供回答时参考，不能据此立规矩。光靠模型检测还不够。在一项测试中，[自适应攻击](https://arxiv.org/abs/2510.09023)突破了 12 种防御措施中的大多数，成功率超过 90%。

**实际用例**　Johann Rehberger 只用一份文档就给 [Gemini 的记忆](https://embracethered.com/blog/posts/2025/gemini-memory-persistence-prompt-injection/)投了毒。[OWASP](https://genai.owasp.org/agentic-applications-2026/asi06-memory-context-poisoning/) 现在也有了记忆投毒的专门条目。Simon Willison 介绍过一种[用两个模型来防范这类攻击的设计](https://simonwillison.net/2023/Apr/25/dual-llm-pattern/)。[完整课程](https://melboucierayane.com/courses/persistent-agents/your-words)

> 只有用户的原话才能成为长期指令。

### 凭据留在上下文之外

密钥一进上下文，就会被复制到对话记录、模型服务商和每个子 agent 那里。注入的指令还可以诱使模型说出密钥。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="凭据留在上下文之外，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/30.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/30.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 27</span>模型按名称请求操作。模型和日志只拿到结果。</figcaption></figure>

只向模型提供有名称、参数有明确类型的操作。控制程序根据名称构造请求，到这时才从钥匙串读取密钥，把请求发往固定主机，再从响应和错误信息里清除敏感内容。每项操作的权限都尽量收窄，默认只读，写入要先获批。即使模型不知道密钥，也可能滥用获准调用的操作，所以限制权限范围比保密更重要。

**实际用例**　[模型上下文协议（MCP）](https://modelcontextprotocol.io/specification/2025-11-25/server/tools)用名称、描述和所需参数定义一项操作。[Stripe](https://docs.stripe.com/keys/restricted-api-keys) 建议给 AI agent 用权限受限的密钥。[完整课程](https://melboucierayane.com/courses/persistent-agents/tools-and-credentials)

> 模型可以请求执行操作，凭据始终留在控制程序手里。

## 7. 自主行动

### 把目标写成能判断真假的条件

「帮我盯着这个任务」没法求值。程序无从判断，什么情况才算没盯住。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="把目标写成能判断真假的条件，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/31.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/31.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 28</span>把「每晚盯着导出任务」写成条件，拿过去两个晚上的记录试算。</figcaption></figure>

把目标写成一个能根据可观察事实判断真假的谓词，列出四项内容。要满足什么条件，拿什么证据证明，证据最迟什么时候该出现，目标到什么时候失效。用历史数据测试这个谓词，里面至少要有一次已知的失败和一次已知的成功。容易衡量的条件和你想要的结果可能有出入，优化程序总能找出这个差别。

**实际用例**　LangChain 说得好，[目标说的是要取得什么结果，而非要做什么动作](https://www.langchain.com/blog/building-persistent-agents)。Claude Code 支持在单次会话里设定[带条件的目标](https://code.claude.com/docs/en/goal)。Google DeepMind 收集了不少[用错办法却达成目标的例子](https://deepmind.google/blog/specification-gaming-the-flip-side-of-ai-ingenuity/)。[完整课程](https://melboucierayane.com/courses/persistent-agents/goal-engineering)

> 目标得写成确定性代码能判为假的谓词。

### 用确定的规则做心跳检查

让模型定时轮询，每查一次都要花 token。许多问题明明有确切答案，交给模型却只能得到一个带随机性的判断。每天查 96 次，哪怕错误率很低，也会经常误报。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="用确定的规则做心跳检查，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/32.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/32.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 29</span>凌晨 2:21 的报告，来自一次状态变化。</figcaption></figure>

把发现问题和诊断问题分开。调度器启动一段代码，逐个计算谓词，不花一个 token。只有当条件从真变为假时，才把证据交给模型，调用一次。记下这次故障的标识，免得同一件事每到一个检查周期就触发一次新运行。

**实际用例**　[OpenClaw](https://docs.openclaw.ai/gateway/heartbeat) 有每 30 分钟唤醒一次模型的心跳机制，也有让代码先看的[条件监视器](https://docs.openclaw.ai/automation/cron-jobs/schedules#event-triggers-condition-watchers)。LangChain 也介绍过一种[心跳机制](https://www.langchain.com/blog/patterns-for-building-persistent-agents)。[完整课程](https://melboucierayane.com/courses/persistent-agents/code-first)

> 检测按确定的规则进行。触发模型调用的是状态变化，而非时钟。

### 没有证据怎么办

如果检查只管搜报错，那么任务压根没跑、日志挪了地方、监控本身坏了，检查都会通过。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="没有证据怎么办，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/33.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/33.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 30</span>星期三凌晨 3 点，检查的是这次导出留下的产物。</figcaption></figure>

要求在期限内拿出任务成功的证据，比如一份日期正确、大小合理的产物。检查结果就有三种。证据齐全，条件满足。还在等，最晚等到截止时间加上宽限期。再等不到，就算失败。监控本身也得这样查。它每次运行都向外部服务发一个信号，信号一停，外部服务就报警。

**实际用例**　[Healthchecks.io](https://healthchecks.io/docs/) 就是做这件事的小服务。任务没按时报到，它会提醒你。[Prometheus](https://prometheus.io/docs/practices/alerting/) 又追问了一句，谁来监控监控系统？[GitLab](https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/) 则公开讲过，2017 年备份悄无声息地失效，让他们付出了什么代价。[完整课程](https://melboucierayane.com/courses/persistent-agents/silence)

> 过了期限还拿不出证据，就算失败。

### 无人值守时的预算

故障往往有关联。一块磁盘写满，可能让十个任务一起失败，每个失败又都可能触发一次模型调用。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="无人值守时的预算，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/34.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/34.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 31</span>星期六 23:45，往回数 24 小时，看看还剩几次额度。</figcaption></figure>

用过去 24 小时的滑动窗口限制无人值守的运行次数。要是用午夜清零的固定计数器，跨零点的一小段时间里，最多能放行两倍的额度。预留预算和创建本次运行必须在同一次原子写入中完成，否则两个进程可能同时通过检查。每次拒绝都要记下来。次数管不住价钱，所以每次运行还要单独设费用上限。

**实际用例**　[Cloudflare](https://blog.cloudflare.com/counting-things-a-lot-of-different-things/) 解释了定时清零的计数器为什么会放行过多请求。[Stripe](https://stripe.com/blog/rate-limiters) 同时用四种限流器。[完整课程](https://melboucierayane.com/courses/persistent-agents/the-worst-day)

> 最坏的情况也不能超过事先定好的上限。

### 整理记忆

笔记积多了，难免有重复、过时和自相矛盾的内容。上下文里如果同时出现两条相互冲突的规则，模型选哪条就没准了。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="整理记忆，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/35.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/35.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 32</span>从五条旧笔记到一张合并建议卡，卡上保留了你的原话。</figcaption></figure>

定期把全部记忆过一遍。找出过期、重复和冲突的内容，提出合并建议，每条都附上来源标识符。由人逐条接受或否决。被替换的笔记打上标记，仍旧保留，这样每次修改都能撤销。让程序自动改写有风险，每改一遍都是一次有损压缩。

**实际用例**　Anthropic 为托管的 agent 提供了 [Dreams](https://platform.claude.com/docs/en/managed-agents/dreams)，始终保留最初的记忆，不改动它。[Letta](https://docs.letta.com/configuration/memory) 也有做梦机制。[LangChain](https://www.langchain.com/blog/patterns-for-building-persistent-agents) 介绍过一个在「做梦」时帮 agent 整理笔记的任务。[完整课程](https://melboucierayane.com/courses/persistent-agents/dreaming)

> 整理记忆要经过审核，能撤销，也要查得到出处。

### 什么时候可以主动做事

只在接到要求时行动，agent 看到问题也会一声不吭。要是完全放手让它做，每一次判断失误又都会产生实际后果。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="什么时候可以主动做事，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/36.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/36.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 33</span>一项看似有用的提议会撤掉已有的保护，能放行吗？</figcaption></figure>

用代码给操作分类，别只写在提示词里。读取、计算、拟稿可以直接做。写入、发送、花钱要先获批。还有一类一律禁止。没见过的操作归到最严格的一类。规则只能朝收紧的方向变。agent 可以建议增加监控、调低限额，绝不能建议放宽对自己的限制。主动打扰人的次数也得有预算。

**实际用例**　[Claude Duet](https://support.claude.com/en/articles/17631495-get-started-with-claude-duet) 的设计要求它在发邮件或付款前先征求同意。LangChain 建议起步时[每 24 小时最多主动提一次建议](https://www.langchain.com/blog/patterns-for-building-persistent-agents)。[完整课程](https://melboucierayane.com/courses/persistent-agents/initiative)

> agent 可以缩小自己的权限，只有人能给它加权限。

## 8. 无人值守运行

### 远程审批

审批接口就算只开在私网上，手机浏览器也能访问。你打开的任何网站，都可以借这个浏览器向接口发请求。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="远程审批，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/37.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/37.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 34</span>手机和工作电脑连在同一张私网上。谁能送来批准？</figcaption></figure>

分三项独立检查。先看能否访问。使用私有覆盖网络，不开放公网端口。再核实身份。通过网络或登录机制认证用户，光认出设备还不够。最后确认意图。检查 `Origin` 或 `Sec-Fetch-Site`，拒绝跨站请求，要求提供一次性令牌，并禁止页面被嵌入框架，防止点击劫持。手机可能丢，远程渠道的权限要比本地少。

**实际用例**　[Tailscale](https://tailscale.com/docs/concepts/what-is-tailscale) 可以组建这样的私网，还能告诉控制程序[是谁发来的请求](https://tailscale.com/docs/features/tailscale-serve#identity-headers)。[OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) 解释了别的网站如何发起这种攻击。[完整课程](https://melboucierayane.com/courses/persistent-agents/phone)

> 能不能访问、来的是谁、是不是本人有意为之，要分开核实。

### 追踪与评测

系统有随机性，答对几次说明不了多少问题。在 [τ-bench](https://arxiv.org/abs/2406.12045) 上，agent 成功做完一次的任务，再做一遍却常常失败。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="追踪与评测，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/38.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/38.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 35</span>同一项提案出现两次。沿着记录找出第一次出错的步骤。</figcaption></figure>

一次运行的追踪记录按嵌套关系列出各个步骤，记下输入、输出、耗时和费用，方便找到最先出错的那一步。评测则把一组固定用例反复跑几遍，比较结果的分布。能用代码评分就用代码。让模型打分，就要拿人工标注来验证它。线上每出一次故障，都把它做成用例。另留一部分用例不用，专门检查有没有过拟合。

**实际用例**　[LangSmith](https://docs.langchain.com/langsmith/evaluation) 能把真实的追踪记录转成测试用例。[Langfuse](https://langfuse.com/docs/observability/overview) 也为此记录运行轨迹。Anthropic 建议先从 [20 到 50 个用例](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)做起。[完整课程](https://melboucierayane.com/courses/persistent-agents/traces-and-evals)

> 比较版本时，用同一批用例、同一个评分器，反复试验。

### 上线标准

一个月没出事，感觉已经很有说服力了。可从统计上看，它能给出的上限还相当宽。

<figure class="fig"><video class="fig-link" style="background:#f9f6f0;aspect-ratio:1/1.09;max-height:580px;object-fit:contain;object-position:top;border-radius:0;cursor:auto" aria-label="上线标准，夜间导出任务演示" src="/sdlc-playbook/articles/persistent-agent-design/39.mp4" poster="/sdlc-playbook/articles/persistent-agent-design/39.jpg" controls muted playsinline preload="none"></video><figcaption><span class="fig-no">演示 36</span>连续 30 晚零故障，失败率的上限仍可能有 10%。</figcaption></figure>

如果 n 次相互独立的运行里一次失败都没有，失败率的 95% 置信区间上限大约是 `3/n`。连续 30 晚平安无事，失败率仍可能高达 10%。连续 300 晚，才降到 1%。这个上限只对测过的配置有效。换模型、换提示词或换工具，n 都得从头算。试验开始前就要定好达标门槛、允许执行的操作，以及怎么紧急叫停。

**实际用例**　[Google](https://sre.google/workbook/canarying-releases/) 把这种谨慎的上线办法叫作金丝雀发布，先放给一小部分人用，再推给所有人。2023 年一项[关于 ChatGPT 的研究](https://arxiv.org/abs/2307.09009)表明，即使模型名称没变，行为也可能发生变化。[完整课程](https://melboucierayane.com/courses/persistent-agents/the-blueprint)

> 要不要放手让 agent 自主行动，按收集数据之前写好的标准来定。

## 最小系统与搭建顺序

最小的持久化 agent 有四个要素。控制程序调用一次模型就退出。状态文件以原子方式替换。一个目标配一个调度器。除此之外，agent 对任何东西都没有写权限。以后每加一种机制，都是为了应对一项具体的新风险。

- **多次运行并发，或工作可能中断**，加文件锁，启动时恢复。

- **开始依赖某项检查**，要求限期拿出成功的证据，另设外部服务，收不到信号就报警。

- **无人值守时调用模型**，先用滑动窗口限制预算，再引入子 agent，要求报告有据可查。

- **开放写权限**，把批准和具体内容绑定，限制可访问的路径。

- **对接外部系统**，提供有名称的操作、只读凭据和发件箱。

- **任务分成好几类**，引入技能，并评测技能描述。

- **日志长到上下文装不下**，压缩时保留理由，采用混合检索。

- **可靠性已经得到验证**，再让 agent 主动做事、整理记忆，开放远程审批。

先后顺序只遵循一条原则。先定好限制，再开放相应的能力。第一次无人值守运行之前就要有预算，第一次写入之前就要有审批。

## 局限

这套设计只考虑一台机器、一个所有者。机器一关，系统就停了，外部告警也只能通知你这件事。多人使用时，需要区分身份、隔离各自的记忆，还得为每个人分别制定规则。模型权重始终不变，所有改进都来自模型周围的文字。还有，这些机制能限制错误输出造成的后果，却不能保证输出正确。

文中每个「完整课程」链接都通往相应一课的全文，里面有例子、问题和参考资料。[整门课](https://melboucierayane.com/courses/persistent-agents)免费，不用注册。如果你也搭过这样的系统，哪一部分用了别的解法，我很想知道你是怎么做的。
