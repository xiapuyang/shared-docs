# Claude Code + LiteLLM（Windows x64 离线版）

在离线的 Windows 机器上运行 Claude Code，后端接只提供 OpenAI 接口的本地 vLLM。全程不需要 PowerShell，也不需要管理员权限。

```
Claude Code ──Anthropic /v1/messages──> LiteLLM 127.0.0.1:4000 ──OpenAI /v1/chat/completions──> vLLM
```

## 目录

| 路径 | 内容 |
|---|---|
| `components\claude-code\` | Claude Code 2.1.336 官方 zip |
| `components\portablegit\` | Git for Windows 2.56.1 便携版（Claude Code 的 Bash 工具依赖它） |
| `components\ripgrep\` | ripgrep 16.0.0（备用） |
| `components\python\` | CPython 3.12.16（python-build-standalone 构建） |
| `components\litellm\` | LiteLLM 1.108.14 及其全部依赖的 wheel（117 个），外加带哈希的锁文件 `requirements.win.txt` |
| `config\` | 配置模板，`setup.cmd` 首次运行时复制到 `data\` |
| `checksums.txt` | 每行对应一个组件，记录其 SHA256 |
| `sources.txt` | 每个文件的 GitHub 下载地址，缺少的文件由 `setup.cmd` 自动下载 |
| `setup.cmd` | 安装或更新组件 |
| `claude.cmd` | 启动器：LiteLLM 没在运行时会自动拉起 |
| `start-litellm.cmd` | 在前台启动 LiteLLM，排查问题时用 |

安装后会生成 `bin\`、`PortableGit\`、`python\`、`data\`。用户配置和会话历史都在 `data\`。

## 安装

两种方式，选一种：

**A. 拷整个文件夹（完全离线）**：把这个文件夹拷到 Windows 上，路径里不要有空格、中文和括号，例如 `D:\claude-code`。然后在 `cmd` 里运行 `D:\claude-code\setup.cmd`。

**B. 只能访问 GitHub**：新建一个空目录，只下载 `setup.cmd`，其余文件由它从 GitHub 自动下载：

```bat
mkdir D:\claude-code
cd /d D:\claude-code
curl -fLO https://github.com/xiapuyang/shared-docs/releases/download/claude-code-win-kit/setup.cmd
setup.cmd
```

各个文件的来源都列在 `sources.txt` 里：
- Claude Code、Git、ripgrep、Python 直接从它们各自的官方 GitHub Release 下载。
- LiteLLM 的 wheel 和本套脚本从 shared-docs 的 Release 下载。

全部下载约 410MB，每个组件下载后都会按 `checksums.txt` 校验 SHA256。

装好之后：

1. 编辑 `data\litellm-config.yaml` 里标了 `EDIT` 的三项：
   - `model`：填 `hosted_vllm/<vLLM 的 --served-model-name>`。
   - `api_base`：填 vLLM 的地址，以 `/v1` 结尾，例如 `http://10.0.0.5:8000/v1`。
   - `api_key`：填 vLLM 启动时的 `--api-key`。vLLM 没设 key 的话随便填。
2. 进入项目目录后运行 `D:\claude-code\claude.cmd`。第一次启动时会先在最小化窗口里拉起 LiteLLM，大约需要 10 秒。

冒烟测试：`claude.cmd -p "say hi"`

## vLLM 端要求

Claude Code 离不开工具调用，所以 vLLM 启动时必须开启：

```
vllm serve <model> --served-model-name <name> --enable-auto-tool-choice --tool-call-parser <parser>
```

`<parser>` 要和模型对应：Qwen3 / Qwen2.5 用 `hermes`，Llama 3.x 用 `llama3_json`，其他模型查 vLLM 文档。上下文长度建议不低于 64K（`--max-model-len`）。

先确认 vLLM 能返回 `tool_calls`，再去排查 Claude Code：

```bat
curl http://10.0.0.5:8000/v1/chat/completions -H "Content-Type: application/json" -H "Authorization: Bearer <key>" -d "{\"model\":\"<name>\",\"messages\":[{\"role\":\"user\",\"content\":\"list files\"}],\"tools\":[{\"type\":\"function\",\"function\":{\"name\":\"ls\",\"parameters\":{\"type\":\"object\",\"properties\":{}}}}]}"
```

返回结果里有 `tool_calls` 就说明正常。如果只有一段文字，说明工具解析器没开或者选错了。

## 更新

先关掉正在运行的 Claude Code 和 LiteLLM 窗口，否则文件被占用，无法替换。

**能访问 GitHub 时**：运行 `setup.cmd update`。它会重新下载 `sources.txt`、`checksums.txt` 和脚本、配置模板，然后只下载并重装哈希有变化的组件。`data\` 里你改过的配置不会被覆盖。

**离线时**：

1. 删掉 `components\<组件>\` 里的旧文件，放入新文件。
2. 在 `checksums.txt` 里改掉这个组件那一行（SHA256 和文件名都要改）。
3. 重新运行 `setup.cmd`。

两点说明：
- LiteLLM 每次更新都会装进一份全新的 Python，不会留下旧依赖。
- `checksums.txt` 里 `python` 那一行必须排在 `litellm` 前面。

## 已经处理的细节

- **断网可用。** LiteLLM 启动时默认会去 GitHub 拉取模型价格表，这里用 `LITELLM_LOCAL_MODEL_COST_MAP=True` 关掉了。
- **不用 PowerShell。** 设置了 `CLAUDE_CODE_USE_POWERSHELL_TOOL=0`，`data\settings.json` 里禁止调用 powershell 和 pwsh，`data\CLAUDE.md` 里也要求模型只用 bash。
- **公司代理。** 访问本机 `127.0.0.1` 不走代理（已设 `NO_PROXY`）。如果 vLLM 在内网其他机器上，而系统设置了 `HTTPS_PROXY`，需要把 vLLM 的 IP 也加进 `NO_PROXY`。
- **启动时的 `unrecognized_model` 提示** 只是 Claude Code 不认识 `local-model` 这个名字，不影响使用。
- **OpenCode：** 参考 `config\opencode.example.json`，把 `shell` 指向 `PortableGit\bin\bash.exe`。

## 验证情况

- 已验证：所有组件文件都与上游的 SHA256 一致；117 个 wheel 都按锁文件里的哈希下载。在 macOS 上，用同版本的 Claude Code 2.1.336 和同一份 LiteLLM 配置，在断网条件下接一个模拟 vLLM 的假服务，完整跑通了一轮 Bash 工具调用和最终回复。
- 未验证：`setup.cmd`、`claude.cmd`、`start-litellm.cmd` 还没有在 Windows 真机上运行过。
