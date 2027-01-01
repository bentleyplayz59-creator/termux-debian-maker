# Termux Debian Maker

A Termux-oriented Python package and guarded companion for the Termux MCP bridge.

Termux is not a standard Debian installation. It uses a Debian-derived package format with its own repositories, filesystem paths and Android ABI. This project targets Termux-compatible installation and packaging.

## Install

Python 3 and pip are required. If Python is not installed, install it through Termux's package manager. From a checkout of this repository:

```sh
python -m pip install --user .
```

Ensure `$HOME/.local/bin` is on PATH if the command is not found.

## One command interface

```text
termux-mcp setup       Pair this device; prompts for the Cloudflare pairing password
termux-mcp on          Clear the terminal and start the companion
termux-mcp off         Signal an active companion to stop
termux-mcp status      Check pairing and local policy
termux-mcp toggle git  Toggle the Git publishing/repository-creation restriction
termux-mcp unpair      Revoke pairing and remove the local device token
```

The bridge URL is built in: `https://termux-mcp-bridge.bentleyplayz37.workers.dev`. The pairing password is sent over HTTPS and never saved. The returned device token is stored in `~/.config/termux-mcp-bridge/config.json` with restrictive permissions.

MCP clients separately use the Cloudflare Worker OAuth flow at `https://termux-mcp-bridge.bentleyplayz37.workers.dev/mcp`. The phone pairing password is not the MCP OAuth login.

## Safety

- Agent commands are parsed into argv arrays and run with `subprocess.run(..., shell=False)`.
- Shell interpreters, shell evaluation, `cat`, shell chaining, pipes, redirection, substitutions and unknown executables are rejected.
- Tier 1 commands use the local allowlist. Tier 2 shows the exact command and a risk explanation, then requires `APPROVE? y/N`; anything other than `y` denies execution.
- High-risk blocked requests produce a red warning and are never executed.
- Git publishing and repository creation are blocked by default. Agents are directed to the user's `git-upload` alternative. Disabling the local restriction still leaves Git write operations in Tier 2.
- No shell is used to execute agent-provided command text.

The listener runs in the current Termux session. This package does not silently create another Termux tab; Android session creation is controlled by Termux. Ctrl+C stops the foreground listener.

The Worker must forward blocked-request alert records to the device queue for every blocked attempt to appear as a red message. This behavior still requires separate Worker verification.

## Tests

```sh
python -m unittest discover -s tests -v
```
