# Harness 引入 dsh-mnemon 工作步骤

> 前提：Harness 已集成 DSH；Harness 上游有频控、鉴权；Harness 服务可以单独运行。开发机是 Windows，大部分外网访问不了；部署机是 Linux。Embedding 可以复用现有服务，也可以新建。
> 依据：dsh-mnemon 0.5.58 源码与文档、mnemon CLI 源码、DSH 0.2.2-rc.5 源码。标注 **[待验证]** 的步骤需要实际跑通才算数。

## 阶段 0：已确认的接入前提，以及它们带来的约束

| # | 问题 | 已确认 | 对 Mnemon 的影响 |
|---|---|---|---|
| 0.1 | Harness 怎么驱动 DSH | **SDK（JSON-RPC）**。每个会话的每一轮起一个 one-shot server，同一会话的多轮靠磁盘文件串起来 | **idle review 基本不会执行**：它要等 turn 结束后至少 `idleReviewMs`（默认 30 s，最小 5 s）才启动，而 one-shot server 在 turn 结束后就退出，dispose 时会取消定时器。活跃度、review 次数这些状态都在进程内存里，每一轮都会清零。Memory System 界面也用不上 |
| 0.2 | 多用户怎么隔离 | 上游传入**用户维度的 datadir**，Harness 拼出完整路径写数据，session 是它下面的子目录 | 隔离天然成立，前提是 **Mnemon 根目录挂在用户 datadir 下面、和 session 子目录平级**，不能放进 session 目录（放进去就成了每个会话一份记忆）。同一用户多个会话并发时，会有多个进程同时写同一个根目录（见 5.3） |
| 0.3 | 模型请求链路 | DSH 走 **Harness 的 LLM 代理**。Harness 层没有频控，只有被动的退避重试，和主对话**共享额度和频率** | Mnemon 的后台模型调用（写入 worker、Runtime 压缩、Documents 冷归档）和主对话抢同一份额度。被限流时只能靠退避重试，会拉长这一轮的耗时 |
| 0.4 | 需不需要语义召回 | **需要** | 必须装 **Mnemon CLI**（Native Space），并配 **embedding**。阶段 4 从"可选"变成"必做" |

**据此定下的方案**：

- **存储**：`storageScope: global`，Harness 在拉起 one-shot server 时设环境变量 `MNEMON_DATA_DIR=<用户datadir>/mnemon`（`src/host/config/paths.ts:31`）。每次拉起进程都要设，不需要按用户生成 YAML。
- **自动沉淀**：第一期关掉 idle review（`idleReview.enabled: false`），只靠主 agent 在对话里按提示词写入（`mnemon_runtime_memory`、`mnemon_document_manage`、`mnemon_remember`）。想要自动沉淀的话，第二期再按 5.5 的方案评估。
- **后台模型**：`taskAgentModel` 固定成便宜模型，减少和主对话抢额度。
- **语义召回**：Native Space + 统一的 embedding 服务，Windows 和 Linux 用**同一个模型**。

## 阶段 1：检查版本和兼容性（Windows 开发机）

1. **DSH 版本**：`dsh --version`（或者看 Harness 依赖的 `@deepseek-ai/dsh` / SDK 包版本）。
   - dsh-mnemon 0.5.58 声明的范围：`engines.dsh = ">=0.2.0-rc.2 <0.2.1-0 || >=0.2.1-rc.1 <0.3.0-0"`。不在范围内，安装和启动都会被拒绝。
   - **实际验证过的**：`0.2.2-rc.1/2/3/4/5`、`0.2.1-rc.3`、`0.2.0-rc.2`。**alpha 版本（比如 0.2.3-alpha.x）虽然在范围内，但官方不再测试**。建议把 Harness 里的 DSH 固定在 `0.2.2-rc.5`。
   - DSH 是 0.1.x 或 0.2.1-alpha.x 的话，只能用旧版 dsh-mnemon（0.5.16 / 0.5.30），或者先升级 DSH。
2. **Node**：DSH 0.2.2 要求 **Node ≥ 24.9**。Windows 和 Linux 用**同一个小版本**，比如都用 24.x LTS。
3. **pnpm**：DSH 装插件要调用 pnpm，必须在 PATH 里，`pnpm --version` 能输出版本。
4. **确定 dsh-mnemon 版本**：固定一个具体版本（比如 `0.5.58`），不用 `latest`。pnpm 11 有"发布 24 小时内不选新版本"的规则，不固定版本的话，每台机器装出来的版本可能不一样。
5. **Mnemon CLI**：要 ≥ `0.2.9`，**用 embedding 模型检查要 ≥ `0.2.13`**。语义召回是必需的，所以按 ≥ 0.2.13 准备。
6. **SDK 用的 profile**：确认 Harness 的 one-shot server 用的是哪个 profile（headless 或自定义），插件要装进**这个** profile。

产出：一张"版本基线表"（DSH / Node / pnpm / dsh-mnemon / mnemon CLI / embedding 模型和维度），后面所有环境都照这张表来。

## 阶段 2：在联网机器上准备离线包

在一台能联网的机器上（最好也是 Windows x64；Linux 包也在这一步一起准备）：

| 物料 | Windows 开发机 | Linux 部署机 | 说明 |
|---|---|---|---|
| Node 24.x | `node-v24.x-x64.msi` 或 zip | `node-v24.x-linux-x64.tar.xz` | 两边版本一致 |
| pnpm | `pnpm` standalone exe，或 `npm pack pnpm@<版本>` | 同版本 | |
| DSH | Harness 已经带了；没带就 `npm pack @deepseek-ai/dsh@0.2.2-rc.5` 并带上依赖 | 同 | |
| **dsh-mnemon 及依赖** | 见下面三种方案 | 同 | 主包加 18 个子包，加 zod、yaml、fflate、cosmokit、schemastery，**都是纯 JS，没有原生模块**，所以同一份依赖树跨平台能用 **[待验证]** |
| **Mnemon CLI（必需）** | GitHub Release：`mnemon_<v>_windows_amd64.zip` + `checksums.txt` | `mnemon_<v>_linux_amd64.tar.gz` | **直接用 Release 二进制**，不走 npm 包（npm 包按平台拉可选依赖，离线容易缺东西），然后用 `cliPath` 或 `MNEMON_CLI_PATH` 指定路径 |
| Embedding 模型（新建时） | Ollama 安装包 + 模型文件（比如 `bge-m3`、`qwen3-embedding:0.6b`） | 同，或者部署成独立服务 | 复用现有服务就不需要这一行。Windows 开发机连不上现有服务的话，本地起一个**同名同版本**的模型 |

**dsh-mnemon 离线安装，三种方案（按推荐顺序）：**

- **方案 A：内网 npm 仓库（推荐）**。在 Nexus / Verdaccio 里代理或上传 `dsh-mnemon@0.5.58` 及全部依赖，然后在 Windows 和 Linux 上都执行 `pnpm config set registry <内网地址>`。DSH 安装插件时会读 pnpm 的 registry 配置（`plugin-manager/src/operations.ts:652`）。以后升级也最省事。
- **方案 B：预装目录 + `link:`**。在联网机器上 `mkdir mnemon-pkg && cd mnemon-pkg && pnpm add dsh-mnemon@0.5.58 --node-linker=hoisted`，把整个目录打包拷过去，然后执行 `dsh plugin --profile <p> add "link:<绝对路径>/node_modules/dsh-mnemon"`。DSH 支持 `link:` 路径安装（`install-spec.ts:18`）**[待验证：依赖能否从上级 node_modules 正确解析]**。
- **方案 C：pnpm store 离线**。联网机器上 `pnpm store path` 找到 store，预先拉好包，把 store 拷过去，再配置 `pnpm config set offline true`（或 `prefer-offline`）。DSH 调用 pnpm 时会走本地 store **[待验证]**。

物料清单都记 SHA256，导入内网时逐一校验。

## 阶段 3：Windows 开发机跑通 DSH + Mnemon（最小闭环）

目标：**不接 Harness**，先用单独的 DSH 跑通，排除 Harness 本身的干扰。用 headless 一次性运行来模拟 one-shot server 的生命周期。

1. 用独立的 `DSH_HOME`，不污染 Harness 的配置：PowerShell 里 `$env:DSH_HOME = "D:\dsh-sandbox"`。
2. 安装插件（以方案 A 为例）：
   ```powershell
   dsh plugin --profile headless add dsh-mnemon@0.5.58
   dsh plugin --profile web add dsh-mnemon@0.5.58   # 可选：只为了在 Memory System 界面里查看数据
   ```
   失败的话先看错误：`incompatible with DSH`（版本范围不对）/ `pnpm was not found` / registry 连不上。
3. 写一份**最小配置**（`$DSH_HOME/profiles/headless/cordis.patch.yml` 里的 `mnemon` 段）：
   ```yaml
   mnemon:
     storageScope: global
     taskAgentModel: { mode: fixed, provider: <便宜模型的 provider>, model: <便宜模型> }
     idleReview: { enabled: false }
   ```
   数据目录用环境变量给：`$env:MNEMON_DATA_DIR = "D:\harness-data\user-1\mnemon"`。
   注意：不要把插件自带的 `cordis.patch.yml` 的 `insert` 块复制进 profile，会产生重复 ID，设置就存不下了。
4. **功能验收**（每条都要看到结果，每条都用**新的进程**跑，模拟 one-shot）：
   - Runtime：`dsh --profile headless "记住我偏好简洁回答"`，`$MNEMON_DATA_DIR/runtime/memories.json` 里出现 `target=user` 的条目；下一次运行时 Wake 快照里有这一条。
   - Documents：让它"把刚才的讨论整理成项目文档"，`documents/active/*.md` 里出现新文件；下一次运行问相关问题，模型会调用 `mnemon_document_search`。
   - 隔离：换一个 `MNEMON_DATA_DIR` 再跑，上面写的内容都看不到。
   - `writeEnabled` 开关切一次，确认关掉后不再写入。`confirmWrites` 在 SDK 无人值守场景下**保持关闭**（打开后写入要等人确认）。

## 阶段 4（必做）：Mnemon Native + Embedding

1. 解压 Windows 版 CLI，校验 checksum，`mnemon.exe --version` 确认 ≥ 0.2.13。
2. 指定路径：`mnemon.cliPath: 'D:\tools\mnemon\mnemon.exe'`，或者设置环境变量 `MNEMON_CLI_PATH`（`native-cli.ts:180`）。one-shot server 每次启动都要能看到这个变量。
3. **Embedding**：
   - 复用现有服务：如果是 OpenAI 兼容接口，`endpoint` 写到 `/v1`，再填 `apiKey`；不是 `/v1` 结尾的，加 `protocol: openai`。确认维度，必要时设 `MNEMON_EMBED_DIMENSIONS`。
   - 新建服务：在 Linux 上部署 Ollama + 模型，开发机和部署机都连这一个服务，保证**同一个模型**。Windows 开发机连不过去的话，本地起同名同版本的模型，只用于开发数据。
   ```yaml
   mnemon:
     embedding: { enabled: true, endpoint: http://<embed-host>/v1, model: <model>, apiKey: '<key>', protocol: auto }
   ```
   - ⚠️ **向量和模型绑定**，换模型就得 `mnemon embed --all` 重新算；开发和生产必须用同一个模型，否则 Space 数据没法互相迁移。
   - Embedding 服务不可用时，记忆仍然能写入，只是标记为 `embedded:false`，语义召回会漏掉这些条目。可以用 `mnemon embed --status` 检查。embedding 服务恢复后，要有一个补算任务（`mnemon embed --all` 或只补未嵌入的）**[待验证：具体参数]**。
4. 验收：用 `/mnemon remember <内容>`（或让模型调用 `mnemon_remember`）写一条，`$MNEMON_DATA_DIR/data/<space>/mnemon.db` 的 `insights` 表里多一行，`embedding` 列不为空；**换一个新进程**用同义词提问，`mnemon_recall`（smart 模式）能命中。
5. **冷启动耗时**：one-shot 模式下每轮都要重新 spawn CLI、打开 SQLite。量一下"带 Mnemon"和"不带 Mnemon"单轮首 token 延迟的差值，记进基线表。

## 阶段 5：接入 Harness（Windows 上联调）

1. **固定依赖**：把 dsh-mnemon 的安装写进 Harness 的构建或初始化脚本（`dsh plugin --profile <p> add dsh-mnemon@0.5.58` 或 `link:`），做到可重复执行，不依赖手动在 UI 上点。装在 one-shot server 用的那个 profile 里。
2. **配置下发**：
   - 所有用户共用的部分（`storageScope: global`、`taskAgentModel`、`embedding`、`idleReview.enabled: false`）写进 profile 的 `cordis.patch.yml`，跟 Harness 一起发版。
   - 每个用户不同的部分只有数据目录：Harness 拉起 one-shot server 时设 `MNEMON_DATA_DIR=<用户datadir>/mnemon`，同时设 `MNEMON_CLI_PATH`。
   - 密钥（embedding apiKey、第三方 Provider 的凭据）通过环境变量或 Harness 的密钥系统注入，**不要写进仓库**。注意第三方 Provider 的凭据保存在 `<root>/state/memory-providers.json`，也就是每个用户的数据目录里。
3. **多用户隔离和并发**：
   - 目录结构：`<用户datadir>/sessions/<session>/...`（Harness 现有）和 `<用户datadir>/mnemon/`（新增）平级。
   - 不同用户：根目录不同，天然隔离。要写测试：用户 A 写入的内容，用户 B 搜不到。
   - 同一用户的多个会话并发：多个进程同时写同一个根目录。Runtime 和 Documents 用文件锁（`.memories.lock`、`.index.lock`，`wx` 方式创建，等锁最多 5 s，超过 30 s 的锁视为残留并清掉）；`mnemon.db` 用 SQLite WAL。**要专门压测**：同一用户 2～3 个会话同时写，确认没有 `timed out waiting for ... lock`，也没有丢数据 **[待验证]**。
   - 进程被强杀时可能留下锁文件，30 s 后会自动失效；这段时间里同一用户的写入会失败。
4. **鉴权**：
   - Harness 自己做鉴权；SDK 走 JSON-RPC，不暴露 DSH 的 Web 界面，所以不需要 `--trusted-host`、`remoteAccess`。
   - 记忆只能通过对话里的工具读写。需要管理界面的话，由 Harness 自己读 `<用户datadir>/mnemon/` 下的文件来做，不要代理 DSH 的 Memory System 界面。
5. **自动沉淀（第二期，可选）**：one-shot 模式下 idle review 默认不会执行。想要的话有两条路，都需要实测：
   - **延迟退出**：Harness 在 turn 结束后不立即关掉 server，而是多留一段时间；配置 `idleReviewMs: 5000`（允许的最小值）、`idleReview.persistWatermark: true`（把 review 次数和上次时间写到 `<root>/state/idle-review/<sessionId 的 sha256>.json`，让 `maxPerSession`、`minIntervalMs` 跨进程生效）。代价是每个 server 多活"5 s + review 耗时"（review 最多输出 16k token，可能要几十秒），而且 **活跃度分数还在内存里、每轮清零**，单轮活跃度要 ≥ 5 才会触发 **[待验证：SDK 恢复会话时 agent.id 是否不变；单轮能否达到阈值]**。
   - **不用 idle review**：在系统提示词或 Harness 的 skill 里加强"值得记的内容要主动写入"的指引，让主 agent 在本轮里写完。成本可控，效果取决于模型遵循程度。
   - 推荐先走第二条，看一段时间的写入量再决定要不要做第一条。
6. **额度和频控**（对应 0.3）：
   - 本轮内会额外调用模型的地方：`mnemon_remember` 的写入 worker、Runtime 溢出时的压缩 worker、Documents 超 10 MiB 时的冷归档。它们都走同一个 LLM 代理，和主对话共享额度。
   - `taskAgentModel.mode: fixed` + 便宜模型；如果代理能按模型分配额度，给后台模型单独一份。
   - 被限流时代理只做被动退避，worker 会跟着等，这一轮会变慢。要设一个整轮超时，超时后主回复照常返回，记忆写入失败要能在日志里看到。
   - 在代理日志里区分前台和后台请求：后台 task agent 有独立的 session id，形如 `mnemon-task-v1-*`（启用 idle review 时还有 `mnemon-review-v1-*`）**[待验证：代理侧能否拿到这个 id]**。
7. **联调用例**：
   - 两个用户并发对话、写入、召回，互相看不到对方的数据。
   - 同一用户两个会话并发写入，没有锁超时、没有丢数据。
   - 同一会话多轮（多次 one-shot），记忆前后能接上。
   - embedding 服务停掉时主对话正常，写入标记 `embedded:false`；恢复后补算能找回。
   - 代理限流时主对话正常完成，记忆写入的失败在日志里可见。

## 阶段 6：Linux 部署

1. 用同一份离线物料：Node、pnpm、dsh-mnemon 依赖、`mnemon_<v>_linux_amd64.tar.gz`。
2. **路径和权限**：
   - `cliPath`（或 `MNEMON_CLI_PATH`）改成 Linux 路径，`MNEMON_DATA_DIR` 跟着用户 datadir 走；配置模板按平台分别生成，不要写死 Windows 路径（Windows 用 `D:/...`，YAML 里单引号包住反斜杠路径）。
   - `chmod +x mnemon`，运行 one-shot server 的系统用户对所有用户 datadir 下的 `mnemon/` 有读写权限。
3. **持久化**：用户 datadir 本来就要持久化，`mnemon/` 在它下面，跟着一起挂**持久卷**、一起备份（runtime/、documents/、data/*/mnemon.db、state/）。如果 datadir 在网络文件系统（NFS 等）上，文件锁和 SQLite WAL 都可能不可靠，要先确认存储类型 **[待验证]**。
4. **进程退出**：one-shot server 正常退出时会取消未完成的后台任务、关闭 SQLite。Harness 不要用 `kill -9` 结束它，否则可能留下锁文件和未合并的 WAL。
5. **Embedding 连通性**：从部署机 `curl` 一下 embedding endpoint；用一个测试用户跑一轮 `mnemon_status`，确认 CLI 和 embedding 都正常。
6. **灰度**：先给少数用户开启，观察几天的指标：单轮延迟增量、后台 token 占比、限流重试次数、写入成功率、`embedded:false` 的比例、每个用户的磁盘占用；然后再全量。

## 阶段 7：运维和升级

- **升级顺序**：先在当前 DSH 上升级 dsh-mnemon → 再升级 DSH → 再升级一次 dsh-mnemon（官方要求的顺序）。每次都先在 Windows 用阶段 3、4 的验收清单跑一遍。
- one-shot 模式下每轮都是新进程，升级后不存在"忘了重启"的问题；但要保证升级期间没有正在跑的 server 用到半新半旧的插件目录。
- 卸载插件不会删数据；改数据目录（`MNEMON_DATA_DIR` 的拼法）**不会迁移旧数据**，换目录之前先手动迁移。
- 监控：每个用户 `mnemon.db` 的大小、`oplog`、`gc` 情况；Documents 接近 10 MiB 时会触发冷归档。
- 换 embedding 模型：要对**所有用户**的 Space 跑一遍重新嵌入，做成批处理任务。

## 风险清单

| 风险 | 后果 | 对策 |
|---|---|---|
| Mnemon 根目录放进了 session 子目录 | 每个会话一份记忆，跨会话记不住 | `MNEMON_DATA_DIR=<用户datadir>/mnemon`，和 sessions 平级 |
| one-shot server 下 idle review 不执行 | 没有自动沉淀，只剩主 agent 主动写入 | 第一期接受；第二期按 5.5 评估延迟退出 |
| 同一用户多会话并发写 | 锁超时，写入失败 | 压测；必要时 Harness 按用户串行化写入较多的会话 |
| 后台 worker 和主对话共享额度 | 主对话被限流、单轮变慢 | `taskAgentModel: fixed` 便宜模型；整轮超时；代理侧区分后台请求 |
| 每轮重新 spawn CLI 和打开 SQLite | 单轮延迟增加 | 阶段 4.5 量化；超标再考虑常驻 server |
| 离线依赖不全 / 平台不一致 | 安装失败或运行时找不到模块 | 内网仓库 + 固定版本 + SHA 校验 |
| 开发和生产用的 embedding 模型不同 | 召回失真，数据没法迁移 | 统一模型，换模型时重新 embed |
| embedding 服务故障 | 新写入的记忆召回不到 | 监控 `embedded:false` 比例，恢复后补算 |
| datadir 在网络文件系统上 | 文件锁、SQLite WAL 不可靠 | 部署前确认存储类型 |
| 使用 DSH alpha 版本 | 未经验证的组合 | 固定 0.2.2-rc.5 |
