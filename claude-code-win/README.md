# Claude Code + LiteLLM（Windows x64 离线包）

在离线的 Windows 机器上运行 Claude Code，后端接只提供 OpenAI 接口的本地 vLLM。全程不需要 PowerShell，也不需要管理员权限。

```
Claude Code ──Anthropic /v1/messages──> LiteLLM 127.0.0.1:4000 ──OpenAI /v1/chat/completions──> vLLM
```

## 下载

所有文件都在 Release 页面 [claude-code-win-2.1.336](https://github.com/xiapuyang/shared-docs/releases/tag/claude-code-win-2.1.336) 上，7 个文件全部下载到同一个文件夹：

| 文件 | 组件 | 大小 |
|---|---|---|
| `setup.cmd` | 安装脚本 | 小 |
| `claude-code-win-kit.zip` | 启动脚本、配置模板、`checksums.txt`、本说明 | 小 |
| `claude-win32-x64.zip` | Claude Code 2.1.336（Anthropic 官方原样文件） | 162 MB |
| `PortableGit-2.56.1.2-64-bit.7z.exe` | Git for Windows 便携版（Claude Code 的 Bash 工具依赖它） | 66 MB |
| `ripgrep-16.0.0-x86_64-pc-windows-msvc.zip` | ripgrep（备用） | 2 MB |
| `cpython-3.12.16-20261110-x86_64-pc-windows-msvc.tar.gz` | Python 3.12.16（python-build-standalone 构建） | 21 MB |
| `litellm-1.108.14-win-py312-wheels.zip` | LiteLLM 1.108.14 及全部依赖，117 个 wheel 加一个锁定哈希的锁文件 | 158 MB |

## 安装

1. 把这 7 个文件放进一个路径里没有空格、中文和括号的文件夹，例如 `D:\claude-code`。
2. 在 `cmd` 里运行：
   ```bat
   D:\claude-code\setup.cmd
   ```
   它会先解压 kit，然后按 `checksums.txt` 逐个校验 SHA256 并安装各个组件。首次安装大约需要 1–2 分钟。
3. 编辑 `data\litellm-config.yaml` 里标了 `EDIT` 的三项：
   - `model`：填 `hosted_vllm/<vLLM 的 --served-model-name>`。
   - `api_base`：填 vLLM 的地址，以 `/v1` 结尾，例如 `http://10.0.0.5:8000/v1`。
   - `api_key`：填 vLLM 启动时的 `--api-key`。vLLM 没设 key 的话随便填。
4. 进入项目目录后运行 `D:\claude-code\claude.cmd`。它会先在最小化窗口里拉起 LiteLLM，第一次大约需要 10 秒。

冒烟测试：`claude.cmd -p "say hi"`

安装完成后，那几个大文件（各组件的 zip、exe、tar.gz）可以删掉。删掉之后再运行 `setup.cmd` 时，已经装好的组件会被跳过。

## 更新

组件之间相互独立。新版本会发布成新的 Release 页面，页面说明里会写明哪些文件有变化。

1. 关掉正在运行的 Claude Code 和 LiteLLM 窗口。
2. 把新的 `claude-code-win-kit.zip` 和有变化的组件文件下载进同一个文件夹，覆盖旧文件。
3. 运行 `setup.cmd`。

只有哈希变了的组件会重装，`data\` 里你改过的配置不会被覆盖。LiteLLM 每次都会装进一份全新的 Python，不会留下旧依赖。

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

## 安装后的目录

| 路径 | 内容 |
|---|---|
| `claude.cmd` | 启动器：LiteLLM 没在运行时会自动拉起 |
| `start-litellm.cmd` | 在前台启动 LiteLLM，排查问题时用 |
| `bin\` | `claude.exe`、`rg.exe` |
| `PortableGit\`、`python\` | 运行时 |
| `config\` | 配置模板 |
| `data\` | 你的配置和会话历史：`settings.json`、`litellm-config.yaml`、`CLAUDE.md` |

## 已经处理的细节

- **断网可用。** LiteLLM 启动时默认会去 GitHub 拉取模型价格表，这里用 `LITELLM_LOCAL_MODEL_COST_MAP=True` 关掉了。Claude Code 的自动更新、遥测和非必要的网络请求也都关了。
- **不用 PowerShell。** 设置了 `CLAUDE_CODE_USE_POWERSHELL_TOOL=0`，`data\settings.json` 里禁止调用 powershell 和 pwsh，`data\CLAUDE.md` 里也要求模型只用 bash。
- **公司代理。** 访问本机 `127.0.0.1` 不走代理（已设 `NO_PROXY`）。如果 vLLM 在内网其他机器上，而系统设置了 `HTTPS_PROXY`，需要把 vLLM 的 IP 也加进 `NO_PROXY`。
- **启动时的 `unrecognized_model` 提示** 只是 Claude Code 不认识 `local-model` 这个名字，不影响使用。
- **OpenCode：** 参考 `config\opencode.example.json`，把 `shell` 指向 `PortableGit\bin\bash.exe`。

## 验证情况

- 已验证：所有组件文件都与上游的 SHA256 一致；117 个 wheel 都按锁文件里的哈希下载。在 macOS 上，用同版本的 Claude Code 2.1.336 和同一份 LiteLLM 配置，在断网条件下接一个模拟 vLLM 的假服务，完整跑通了一轮 Bash 工具调用和最终回复。
- 未验证：三个 `.cmd` 脚本还没有在 Windows 真机上运行过。
