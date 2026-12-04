# shared-docs

Docs shared to network-restricted machines that can reach GitHub.

## dsh-mnemon

- [harness-mnemon-integration-plan.md](dsh-mnemon/harness-mnemon-integration-plan.md) — Harness × dsh-mnemon integration plan
- [dsh-mnemon-guide.html](dsh-mnemon/dsh-mnemon-guide.html) — dsh-mnemon guide (see section 11 and figure 4); download and open locally in a browser
- [mnemon.config.json](dsh-mnemon/examples/mnemon.config.json) — dsh-mnemon plugin config for a Harness that generates its cordis config per run; validated against dsh-mnemon 0.5.58

  JSON 形式（Harness 每次运行生成配置时用）：内容和 YAML 示例相同，区别是数据目录直接写在配置里（`storageScope: custom` + 按用户拼出的 `dataDir`），因为配置本来就是每次运行按用户生成的，不需要再靠 `MNEMON_DATA_DIR`。外层结构按 Harness 自己的 `plugin.json` 格式包装，关键是这个对象最终要成为 cordis 里 `id: mnemon` 那一项的 `config`。`embed.intra`、`bge-m3`、`<userId>` 都是占位，key 由 Harness 注入环境变量 `HARNESS_EMBED_API_KEY`。注意：拼错的 key 会被插件静默丢弃，不报错。
- [plugin.json](dsh-mnemon/jsonrpc-agent-plugin/plugin.json) — dsh-jsonrpc-agent bundle plugin manifest for dsh-mnemon 0.5.58 (isolated group, host rows, `${ENV:-fallback}` config)
- [index.js](dsh-mnemon/jsonrpc-agent-plugin/index.js) — read-only `settings` host adapter the bundle needs on a runtime without a config editor

## mnemon-cli

Official [mnemon](https://github.com/mnemon-dev/mnemon) v0.2.15 release binaries (Apache-2.0), mirrored for offline install. Static single-file builds; no Go or Node needed. Verify with `sha256sum -c --ignore-missing checksums.txt`.

- [mnemon_0.2.15_windows_amd64.zip](mnemon-cli/v0.2.15/mnemon_0.2.15_windows_amd64.zip) — Windows x64; unzip to `%LOCALAPPDATA%\Programs\mnemon`
- [mnemon_0.2.15_linux_amd64.tar.gz](mnemon-cli/v0.2.15/mnemon_0.2.15_linux_amd64.tar.gz) — Linux x86_64; extract to `/opt/mnemon/0.2.15` and link `/usr/local/bin/mnemon`
- [checksums.txt](mnemon-cli/v0.2.15/checksums.txt) — upstream SHA256 list for all v0.2.15 archives

## skillshare

Official [skillshare](https://github.com/runkids/skillshare) v0.37.1 release assets (MIT), mirrored for offline install. skillshare syncs one set of AI CLI skills and agents to Claude Code, OpenCode, Cursor, Codex, and other tools. The release is a single Go binary with no runtime dependencies. The official Windows installer (`install.ps1`) needs PowerShell, so the steps below use only `cmd`.

- [skillshare_0.37.1_windows_amd64.zip](skillshare/v0.37.1/skillshare_0.37.1_windows_amd64.zip) — Windows x64; contains `skillshare.exe`
- [skillshare_0.37.1_linux_amd64.tar.gz](skillshare/v0.37.1/skillshare_0.37.1_linux_amd64.tar.gz) — Linux x86_64
- [skillshare-ui-dist.tar.gz](skillshare/v0.37.1/skillshare-ui-dist.tar.gz) — web dashboard assets for `skillshare ui`; normally downloaded automatically from the GitHub release, mirrored as a backup
- [checksums.txt](skillshare/v0.37.1/checksums.txt) — upstream SHA256 list for all v0.37.1 assets

### Install on Windows (cmd, no PowerShell, no admin)

1. Download the zip and checksums, verify, and extract:

   ```bat
   mkdir "%LOCALAPPDATA%\Programs\skillshare"
   cd /d "%LOCALAPPDATA%\Programs\skillshare"
   curl -fLO https://github.com/xiapuyang/shared-docs/raw/main/skillshare/v0.37.1/skillshare_0.37.1_windows_amd64.zip
   curl -fLO https://github.com/xiapuyang/shared-docs/raw/main/skillshare/v0.37.1/checksums.txt
   certutil -hashfile skillshare_0.37.1_windows_amd64.zip SHA256
   findstr windows_amd64.zip checksums.txt
   tar -xf skillshare_0.37.1_windows_amd64.zip skillshare.exe
   ```

   The two hashes printed by `certutil` and `findstr` must match. Stop if they differ.
2. Add `%LOCALAPPDATA%\Programs\skillshare` to the user `Path`. Press Win+R, run `rundll32 sysdm.cpl,EditEnvironmentVariables`, edit the user variable `Path`, and add that folder. Avoid `setx PATH`, which truncates long paths and copies the system PATH into the user PATH.
3. Make sure `git` is on `Path`, because `skillshare install` clones skill repos with git. With the Claude Code bundle, add `D:\claude-code\PortableGit\cmd`.
4. Open a new `cmd` window and set up:

   ```bat
   skillshare version
   skillshare init
   ```

   Config and skills live in `%AppData%\skillshare\`. Folders are linked with NTFS junctions, which need no admin rights. File symlinks need Developer Mode; without it, skillshare copies those files instead.

### Install on Linux

```bash
mkdir -p ~/.local/bin && cd /tmp
curl -fLO https://github.com/xiapuyang/shared-docs/raw/main/skillshare/v0.37.1/skillshare_0.37.1_linux_amd64.tar.gz
curl -fLO https://github.com/xiapuyang/shared-docs/raw/main/skillshare/v0.37.1/checksums.txt
sha256sum -c --ignore-missing checksums.txt
tar -xzf skillshare_0.37.1_linux_amd64.tar.gz -C ~/.local/bin skillshare
skillshare version && skillshare init
```

To upgrade later, run `skillshare upgrade`; it fetches the new release from GitHub directly.

## claude-code-win

Claude Code 2.1.336 on Windows x64 for a GitHub-only network, talking to a local vLLM (OpenAI API only) through a LiteLLM proxy. It uses no PowerShell and needs no admin. Components install independently: a component is reinstalled only when its file hash changes. Large files live in GitHub Releases, not in git. Claude Code, Git, ripgrep, and Python download straight from their official releases.

- [README.md](claude-code-win/README.md) — install, vLLM tool-calling requirements, and per-component updates (Chinese)
- [claude-code-win-kit](https://github.com/xiapuyang/shared-docs/releases/tag/claude-code-win-kit) — `setup.cmd`, launchers, config templates, `sources.txt`, `checksums.txt`; download only `setup.cmd` and run it
- [litellm-win-1.108.14](https://github.com/xiapuyang/shared-docs/releases/tag/litellm-win-1.108.14) — 117 hash-pinned wheels for `litellm[proxy]==1.108.14` on CPython 3.12 Windows x64
