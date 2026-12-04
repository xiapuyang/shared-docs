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
