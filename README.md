# Termux Debian Maker

A native Termux toolchain. The MCP companion is a Bash program and does **not** require Python, Node.js, Ruby, Perl, or another language runtime.

## Requirements already provided by a normal Termux installation

- Termux's Bash
- `curl` for HTTPS requests
- `base64` and `tr` from Termux core utilities
- `dpkg-deb` only if you use the optional Debian package builder

The companion checks for required commands and reports what's missing. It does not install or update anything.

## Install

Download the `termux-mcp-deb` artifact from the latest successful run of the [Native Termux package workflow](https://github.com/bentleyplayz59-creator/termux-debian-maker/actions/workflows/tests.yml). GitHub provides the artifact as a ZIP; extract it, then install the included package:

```sh
dpkg -i termux-mcp.deb
```

The package payload uses Termux’s actual Android prefix path (`data/data/com.termux/files/usr/bin/termux-mcp`), not Debian’s `/usr/bin`. It installs one command: `termux-mcp`. No Python or Node.js installation is involved.

## Commands

```text
termux-mcp setup       Pair the phone; securely prompts for the Cloudflare pairing password
termux-mcp on          Clear the display and start the listener
termux-mcp off         Ask the listener to stop
termux-mcp status      Check the saved device token against Cloudflare
termux-mcp toggle git  Toggle the local Git write policy
termux-mcp unpair      Revoke the device pairing and remove its local token
termux-mcp package init NAME
termux-mcp package build DIRECTORY
```

The Worker address is built in: `https://termux-mcp-bridge.bentleyplayz37.workers.dev`. The pairing password is sent over HTTPS and is not stored. The device token is saved under `~/.config/termux-mcp-bridge/` with restrictive file permissions.

MCP agents still use the Worker's OAuth authorization flow separately. Pairing the phone is not the same as authorizing an MCP client.

## Safety and execution model

- The Worker sends a structured, base64-framed line protocol to the native Bash companion. No JSON parser or external runtime is needed on the phone.
- The companion reconstructs an argv array and executes it as `"${argv[@]}"`. It never uses `eval`, `bash -c`, `sh -c`, or command-string expansion.
- Tier 1 is automatically accepted only after local allowlist checks.
- Tier 2 prints the exact command and asks `APPROVE? y/N`; anything except an explicit `y` denies it.
- Hard-blocked commands, including `cat`, shell interpreters and destructive system utilities, are never executed.
- Git publishing and repository creation are rejected with guidance to use `git-upload`.
- High-risk alerts from the Worker appear in red with the exact attempted command and reason.
- Commands are run one at a time through the Worker's shared FIFO queue.

The listener runs in the current Termux session. Android controls creation of separate Termux sessions; this program does not pretend to create a new tab. Ctrl+C stops the foreground listener.

## Debian package builder

`termux-mcp package init NAME` creates a package skeleton with `DEBIAN/control` and `usr/`. Add payload files under `usr/bin`, `usr/share`, and other prefix-relative paths. Then run `termux-mcp package build DIRECTORY` to invoke Termux's existing `dpkg-deb`. It does not run package maintainer scripts.
