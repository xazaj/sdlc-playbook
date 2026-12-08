---
name: tailscale-tailcat
title: tailcat：把一条 WireGuard 隧道折叠成一个地址
summary: Tailscale 拆掉自家控制平面的产物：netcat 式管道，身份、会合折进一个 tc 地址，地址即能力是主线。
repo: https://github.com/tailscale/tailcat
description: like netcat, but over Tailscale's data plane, without Tailscale's control plane
stars: 9784
forks: 452
contributors: 319
language: Go
languages:
  Go: 95.3
  C: 2.3
  JavaScript: 1.7
  HTML: 0.4
  Shell: 0.2
  Nix: 0.2
avatar: /projects/tailscale.png
license: BSD-3-Clause
tags: [networking, wireguard, nat-traversal, tunnel, cli, go-library]
pinned_commit: e00cdde6ff787f801361ff85ed085775c775d4c5
evaluated_at: 2026-11-15
related: []
---

tailcat 是 Tailscale 官方的实验工具：像 netcat 一样在两台机器之间开管道，但流量走 WireGuard 加密隧道，magicsock 负责打洞，DERP 中继兜底；Tailscale 的控制平面——账号、协调服务器、网络映射——整个被拆掉，换成一个约 140 字节、以 `tc` 开头的地址字符串，由使用者在带外随意传递。2023 年 9 月以 derpcat 之名起稿，2026 年 8 月在 TailscaleUp 大会开源，评估当天 9,784 星、319 位贡献者，BSD-3-Clause。这张卡主张：值得细看的不是「免账号 VPN」这个卖点，而是它把身份、准入、会合三件控制平面的活折叠进一个字符串之后，如何在每个服务面上把「地址即凭证」的后果处理到底。

## 它解决什么问题

两台互在 NAT 后的机器要连一条加密通道，常规路径各有固定成本。完整 VPN 要先有身份与密钥分发体系：账号、协调服务器，或手工交换配置文件并常驻后台。反向代理类（frp、ngrok）需要一台公网服务器，隧道本身通常还得再套 TLS。日常需求常常小得多：把这台机器的某个端口临时给那台机器用一次，用完即弃。

Tailscale 自己的架构里，数据平面早已能独立完成加密与打洞，控制平面负责的只是身份、准入和会合——把谁的公钥告诉谁、双方在哪个 DERP 碰头。tailcat 的问题是：对一次性管道而言，这三件事能否折进一个可以人肉粘贴的字符串。它以 Go 库和 CLI 两种形态交付，全程用户态：不建 TUN/TAP、不改路由表和 DNS、不要 root。

## 怎么解的

全部机制围绕 `tc` 地址展开。地址本体是 CBOR 编码的 [ConnInfo](https://github.com/tailscale/tailcat/blob/e00cdde6ff787f801361ff85ed085775c775d4c5/tailcat.go#L155-L187)：服务端 WireGuard 公钥、独立的路径发现公钥、一个 256 位预共享密钥，加 DERP 区域信息。DERP 有两种写法：只写区域编号，地址短，客户端启动时取一次公共 DERP map；把完整区域信息嵌进去，地址长一点但自包含，省一次往返（`tailcat resolve` 与 `serve --full-address` 产出这种形式）。CBOR 字段名全部压成单字符，[wire.go](https://github.com/tailscale/tailcat/blob/e00cdde6ff787f801361ff85ed085775c775d4c5/wire.go) 自定义一套线格式类型而不复用上游 tailcfg 的，并用 TestWireFieldNames 把「一个短名对一个 Go 字段」锁死——线格式不随上游重构漂移。

控制平面的位置由 [locoBackend](https://github.com/tailscale/tailcat/blob/e00cdde6ff787f801361ff85ed085775c775d4c5/tailcat.go#L329) 顶上，源码注释自称「like tailscaled's LocalBackend, but crazier」：它凭空构造一份网络映射，自己是节点 1，每个连进来的客户端领一个不重复的 ID（2、3、4……），推给 magicsock 和 netstack，让整套 Tailscale 数据平面以为自己活在一个正常的 tailnet 里。客户端到来由一个 70 行的自举协议完成：[disco.go](https://github.com/tailscale/tailcat/blob/e00cdde6ff787f801361ff85ed085775c775d4c5/disco.go) 定义了裸 DERP 包格式的 "meow" ping（4 字节魔数加节点公钥、发现公钥）与 "meowed" 确认。服务端在 [onMeow](https://github.com/tailscale/tailcat/blob/e00cdde6ff787f801361ff85ed085775c775d4c5/tailcat.go#L1734-L1793) 里把客户端加为对端、重建网络映射，确认包只在客户端完全入册后才发出——它是「可以开始拨号了」的信号。WireGuard 握手随后经 DERP 完成，双方并行跑 disco 协议打洞，成功则升级为直连 UDP，失败继续走中继。

TCP/UDP 的终结在 gVisor 用户态栈，业务代码只见到普通回调：`OnTCP`、`OnUDP` 按端口分发，`Listen` 干脆返回标准 [net.Listener](https://github.com/tailscale/tailcat/blob/e00cdde6ff787f801361ff85ed085775c775d4c5/listen.go#L36)。CLI 的 ssh、cp 子命令不重造客户端，而是给系统 `ssh`/`scp` 塞一个 ProxyCommand，把连接路由进隧道（[cp.go](https://github.com/tailscale/tailcat/blob/e00cdde6ff787f801361ff85ed085775c775d4c5/cmd/tailcat/cp.go#L107-L120)），于是进度条、`-r` 递归这些现成行为全部保留。整个库还能编成 WebAssembly 跑在浏览器里，DERP 走 WebSocket 是上游 derphttp 在 GOOS=js 下的自动行为（[web/main_js.go](https://github.com/tailscale/tailcat/blob/e00cdde6ff787f801361ff85ed085775c775d4c5/web/main_js.go)）。

对上游的依赖方式是这个项目能活下来的原因。它早年是 tailscale.com 仓库的一个 fork，随着上游内部接口演进「bitrot」了数次，后来重写为普通模块客户端——[go.mod](https://github.com/tailscale/tailcat/blob/e00cdde6ff787f801361ff85ed085775c775d4c5/go.mod) 里 `tailscale.com` 就是一个版本化依赖。

## 设计亮点

**地址即能力，且在密钥学上分层。** 预共享密钥混入 WireGuard 握手，作用写在字段注释里：抗量子，以及阻止观察到双方公钥的 DERP 运营者加入隧道；非零时整个地址按秘密对待（[ConnInfo](https://github.com/tailscale/tailcat/blob/e00cdde6ff787f801361ff85ed085775c775d4c5/tailcat.go#L155-L187)）。路径发现公钥与 WireGuard 公钥刻意分开，因为 disco 包在直连路径上明文携带前者——这是对一个真实报告（节点公钥在直连路径上暴露）的修复。默认每次运行生成临时密钥，进程退出地址即作废；`genkey` 落盘的持久密钥则把「任何拿到过地址的人都能再连」的代价在启动行里讲明。

**拒绝即静默。** 不被 `AllowClient` 接受的客户端得不到任何回复，它的握手无法区分「被拒绝」与「服务器不存在」。meow 确认包延迟到客户端完全入册后才发，被拒者连这个信号都拿不到（[onMeow](https://github.com/tailscale/tailcat/blob/e00cdde6ff787f801361ff85ed085775c775d4c5/tailcat.go#L1734-L1793)）。

**准入是钩子，并发契约写成文档。** [AllowClient](https://github.com/tailscale/tailcat/blob/e00cdde6ff787f801361ff85ed085775c775d4c5/tailcat.go#L451-L472) 是 `func(key.NodePublic) bool`，文档写明：不持锁调用、可以阻塞（比如查数据库）、每个密钥同时最多一次调用在飞、被拒客户端每秒重试所以钩子该自己记住否定答案。固定名单场景给出现成实现 [KeySet](https://github.com/tailscale/tailcat/blob/e00cdde6ff787f801361ff85ed085775c775d4c5/keyset.go)。这个 API 形态是从 `AllowedClients` 名单字段经社区 PR 演化来的（[CHANGELOG](https://github.com/tailscale/tailcat/blob/e00cdde6ff787f801361ff85ed085775c775d4c5/CHANGELOG.md)）——名单答不了「依据外部系统决定」的场景。

**只开一扇窗，不开整面墙。** 端口映射 `5555:10.2.200.213:5555` 只代理局域网里一个地址，CHANGELOG 的措辞是暴露单个 LAN 服务而不像 exit-node 那样交出整个网络。包过滤有独立的收窄层：`ServedTCPPorts` 在 `OnTCP` 之外再限一层端口，被过滤的端口连 RST 都不发，拨号方只能超时（[Server 文档](https://github.com/tailscale/tailcat/blob/e00cdde6ff787f801361ff85ed085775c775d4c5/tailcat.go#L536-L546)）。UDP 侧把「不超载隧道」做成了常量：`MaxUDPPayload = 1232`，1280 减 IPv6 头 40 减 UDP 头 8，写明应用不应超过（[tailcat.go](https://github.com/tailscale/tailcat/blob/e00cdde6ff787f801361ff85ed085775c775d4c5/tailcat.go#L578)）。

**写面服务的侧信道当 bug 修。** 只投不取的收件箱（FileServeWO）把每份上传存成服务端选定的名字，客户端无法用命名碰撞探测已有文件（[tailcat_files.go](https://github.com/tailscale/tailcat/blob/e00cdde6ff787f801361ff85ed085775c775d4c5/tailcat_files.go)）；这是两轮外部安全报告（覆写已有文件、以打开行为猜文件名）之后的最终形态，过程记录在 [SECURITY.md](https://github.com/tailscale/tailcat/blob/e00cdde6ff787f801361ff85ed085775c775d4c5/SECURITY.md)。同类判断随处可见：authorized_keys 的 options 一律拒绝，理由是不实现却接受等于默许更宽的权限（[tailcat_ssh_keys.go](https://github.com/tailscale/tailcat/blob/e00cdde6ff787f801361ff85ed085775c775d4c5/tailcat_ssh_keys.go)）；`tailcat ssh` 连 DNS 命名的目的地前先用陌生人的身份探一次，服务器若放行陌生人就拒绝连接并说明原因（[ssh.go](https://github.com/tailscale/tailcat/blob/e00cdde6ff787f801361ff85ed085775c775d4c5/cmd/tailcat/ssh.go#L167)）。

**对共享基础设施有礼。** `tailcat perf` 默认拒绝经公共 DERP 跑吞吐测试，理由是那 mostly measures its rate limit while crowding out everyone else；`--via-derp` 只放行自建中继（[CHANGELOG](https://github.com/tailscale/tailcat/blob/e00cdde6ff787f801361ff85ed085775c775d4c5/CHANGELOG.md)）。免费的公共资源按「可以随时收回」写进 README 的 Stability 一节，自建 derper 的路径同页给足。

## 借鉴清单

**能搬的：**

- 把控制平面折叠成带外字符串的整体思路。凡「双方各跑一段程序、中间需要会合与凭证交换」的工具——调试隧道、P2P 传输、临时暴露面板——都可以把协调成本压成一个可粘贴的对象，而不是先建服务
- bearer capability 的文档纪律：每张能拿到凭证的服务面都写明「知道地址等于得到什么」，并立刻给出对应的收紧手段（临时密钥默认、`--allow`、SSH 公钥），连 DNS TXT 公开地址这种高危用法也有成套安全配置示范
- 静默拒绝作为准入语义：被拒与不存在不可区分，不向探测者泄信息
- 准入钩子的并发契约写法：无锁、可阻塞、单飞、否定答案自缓存——任何回调式授权 API 都值得照这段文档写
- 上线前自探安全：客户端替用户先以陌生人身份打一次自己的服务器，把误配置拦在第一次使用时
- 侧信道的修法是把可观察行为从协议里拿掉（服务端定名），而不是叠加使用规则
- 依赖快速演进的上游时：正常模块依赖代替 fork，自有线格式加字段名锁定测试，跟住上游而不被其重构拖死

**不适用的：**

- 互不信任的双方。SECURITY.md 明说威胁模型历来只含「自己连自己」，给不信任的人开 shell、可写目录、exit-node 属于误用
- 常驻组网。没有 ACL、审计与密钥轮换编排，持久密钥一旦泄露即永久失守；长期场景该用完整 Tailscale 或 Headscale
- 作为稳定依赖。README 的 Stability 一节声明 Go API、CLI 与线格式都可能变，不能当基础设施的地基
- DERP 受限网络。公共中继限速、无 SLA、可随时收回；打洞成功率又取决于双方 NAT，认真使用必须自建 derper，这层运维成本省不掉

## 局限

实验期项目，评估时最新版 v0.7.0。地址里至多嵌一个 DERP 区域（ConnInfo 注释明示），DERP map 随时间漂移的健壮性还是公开 TODO（issue #7）。SFTP 不压缩，大文本传输前得自己压。浏览器的 WASM 形态只走中继、无直连，WebRTC 支持未做（issue #4）。

## 相关

- [tailcat 官网与公共 DERP map](https://tailcat.dev)、[浏览器 demo](https://tailscale.github.io/tailcat/)
- 数据平面组件的上游：[tailscale/tailscale](https://github.com/tailscale/tailscale)（magicsock、disco、derper）、[wireguard-go](https://github.com/WireGuard/wireguard-go)、[gVisor netstack](https://github.com/google/gvisor)
- 自建控制平面的另一条路：[Headscale](https://github.com/juanfont/headscale)；传统反代：[fatedier/frp](https://github.com/fatedier/frp)
