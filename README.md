# shared-docs

Docs shared to network-restricted machines that can reach GitHub.

## dsh-mnemon

- [harness-mnemon-integration-plan.md](dsh-mnemon/harness-mnemon-integration-plan.md) — Harness × dsh-mnemon integration plan
- [dsh-mnemon-guide.html](dsh-mnemon/dsh-mnemon-guide.html) — dsh-mnemon guide (see section 11 and figure 4); download and open locally in a browser

## mnemon-cli

Official [mnemon](https://github.com/mnemon-dev/mnemon) v0.2.15 release binaries (Apache-2.0), mirrored for offline install. Static single-file builds; no Go or Node needed. Verify with `sha256sum -c --ignore-missing checksums.txt`.

- [mnemon_0.2.15_windows_amd64.zip](mnemon-cli/v0.2.15/mnemon_0.2.15_windows_amd64.zip) — Windows x64; unzip to `%LOCALAPPDATA%\Programs\mnemon`
- [mnemon_0.2.15_linux_amd64.tar.gz](mnemon-cli/v0.2.15/mnemon_0.2.15_linux_amd64.tar.gz) — Linux x86_64; extract to `/opt/mnemon/0.2.15` and link `/usr/local/bin/mnemon`
- [checksums.txt](mnemon-cli/v0.2.15/checksums.txt) — upstream SHA256 list for all v0.2.15 archives
