# Termux Debian Maker

A native Termux toolchain and guarded MCP device companion. The packaged companion is a Bash program and does **not** require Python, Node.js, Ruby, Perl, or another language runtime.

## Requirements

- Termux Bash
- `curl` for HTTPS requests
- `base64`, `tr`, `tee`, and `mkfifo` from Termux core utilities
- `dpkg-deb` only when using the optional package builder

The companion checks for required commands and reports what's missing. It does not install or update anything.

## Install

Download the `termux-mcp-deb` artifact from the latest successful run of the [Native Termux package workflow](https://github.com/bentleyplayz59-creator/termux-debian-maker/actions/workflows/tests.yml). GitHub provides the artifact as a ZIP; extract it, then install the included package:

```sh
dpkg -i termux-mcp.deb
```

The package payload uses Termux's Android prefix path (`data/data/com.termux/files/usr/bin/termux-mcp`), not Debian's `/usr/bin`. It installs one command: `termux-mcp`.

## Commands

```text
termux-mcp setup       Pair the phone; securely prompts for the Cloudflare pairing password
termux-mcp on          Clear the terminal, show the live MCP URL, and start the foreground listener
termux-mcp off         Ask the listener to stop
termux-mcp logs        Show the last 80 lines of listener activity
termux-mcp status      Check the saved device token against Cloudflare
termux-mcp toggle git  Toggle the local Git write policy
termux-mcp unpair      Revoke the device pairing and remove its local token
termux-mcp package init NAME
termux-mcp package build DIRECTORY
```

The Worker address is built in: <https://termux-mcp-bridge.bentleyplayz37.workers.dev>. The pairing password is sent over HTTPS and is not stored. The device token is saved under `~/.config/termux-mcp-bridge/` with restrictive file permissions.

## MCP OAuth is separate from phone pairing

ChatGPT and other MCP clients authenticate directly with the Cloudflare Worker. The Termux companion is a device-pairing and command-polling client; it does not hold MCP OAuth client credentials and does not perform the browser authorization flow.

The Worker supports dynamic client registration, OAuth authorization code with PKCE S256, public clients using `token_endpoint_auth_method: none`, refresh tokens, and the `termux` scope (with optional `offline_access`). Access and refresh tokens have one-year lifetimes. OAuth metadata is published at:

- <https://termux-mcp-bridge.bentleyplayz37.workers.dev/.well-known/oauth-authorization-server>
- <https://termux-mcp-bridge.bentleyplayz37.workers.dev/.well-known/oauth-protected-resource>
- <https://termux-mcp-bridge.bentleyplayz37.workers.dev/.well-known/oauth-protected-resource/mcp>

The MCP endpoint is <https://termux-mcp-bridge.bentleyplayz37.workers.dev/mcp>. It supports JSON-RPC POST and authenticated GET/SSE. Running `termux-mcp on` clears the terminal and prints this exact endpoint as “Link Your Agent At” before starting the listener. See [OAuth compatibility details](docs/OAUTH-COMPATIBILITY.md).

Pairing the phone is not the same as authorizing an MCP client. Complete MCP OAuth in the MCP client, and complete device pairing with `termux-mcp setup`.

## Safety and execution model

- The Worker sends structured, base64-framed commands to the native Bash companion.
- The companion reconstructs an argv array and executes it as `"\${argv[@]}"`. It never uses `eval`, `bash -c`, `sh -c`, or command-string expansion.
- Tier 1 is automatically accepted only after local allowlist checks.
- Python script execution (`python` and `python3`) is Tier 2 and always requires fresh on-device approval. For example, `python ~/tiktok_cover.py` is approved on-device, and the companion safely expands the leading `~/` without invoking a shell.
- Tier 2 commands are sent to the foreground listener as approval requests. The listener displays the exact command and request ID, then accepts `Y`/`yes` or `N`/`no` on the phone. If the prompt is missing or inconvenient, open a second Termux session and run `termux-mcp authorize REQUEST_ID`; it displays the exact command and asks for a separate yes/no decision. Both paths use the same one-time server-side decision, so only the first explicit decision counts. Chat messages and tool arguments cannot approve. The device companion independently refuses any Tier 2 task without an explicit `YES` approval marker, and the Worker exposes no chat-based approval tool.
- Hard-blocked commands, including `cat`, shell interpreters, and destructive system utilities, are never executed.
- Git publishing and repository creation are rejected with guidance to use `git-upload`.
- High-risk alerts from the Worker appear in red with the attempted command and reason.
- Commands are run one at a time through the Worker's shared FIFO queue.
- `termux-mcp on` runs the listener in the foreground and keeps approval requests, blocked requests, and command results visible in the active Termux terminal. Open another Termux session for normal shell commands.
- `termux-mcp off` is the only `termux-mcp` command the agent may request. It is Tier 2 and requires a fresh yes/no confirmation in the foreground Termux terminal, or the backup `termux-mcp authorize REQUEST_ID` prompt in a second session; without that approval it cannot stop the listener. Other `termux-mcp` subcommands remain unavailable to agents.
- Command stdout and stderr are streamed into the foreground terminal as they are produced using Termux core utilities (`mkfifo` and `tee`), while the same output is saved for the final command result. The listener does not wait for a command to finish before showing its output.
- Listener activity is also written to `~/.config/termux-mcp-bridge/listener.log`; use `termux-mcp logs` from another session to inspect it.

The `delete_files` MCP tool accepts a comma-separated list of 1–20 simple filenames and queues one `rm -- file1 file2` operation; the entire batch waits for the fresh on-device `Y`/`N` confirmation prompt or the second-session `termux-mcp authorize REQUEST_ID` prompt, and no response means nothing is deleted. The companion independently restricts deletion to existing regular, non-symlink files directly inside `$HOME`; directories, path components, traversal, and protected Termux configuration paths are rejected. Recursive deletion remains hard-blocked.\n\nThe listener intentionally takes over its terminal in the foreground so requests and results remain visible. Open another Termux session for other commands. Use `termux-mcp off` from that other session to stop it, `termux-mcp status` to check pairing, and `termux-mcp logs` to inspect recent activity.

## Debian package builder

`termux-mcp package init NAME` creates a package skeleton with `DEBIAN/control` and a Termux-compatible payload directory. Add payload files under `data/data/com.termux/files/usr/bin`, `share`, and other prefix-relative paths. Then run `termux-mcp package build DIRECTORY` to invoke Termux's existing `dpkg-deb`. It does not run package maintainer scripts.
