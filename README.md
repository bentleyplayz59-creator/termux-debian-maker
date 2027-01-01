# Termux Debian Maker

A Termux-oriented Debian-format package builder and guarded companion for the Termux MCP bridge.

Termux is not a standard Debian installation. It uses a Debian-derived package format with its own repositories, filesystem paths and Android ABI. Packages must use Termux's filesystem layout and target architecture.

## Package builder

```sh
termux-mcp package init my-termux-tool
# Edit DEBIAN/control and the data/data/com.termux/files/usr/ payload.
termux-mcp package build my-termux-tool
```

The builder creates a Debian ar archive with control and data tarballs. It does not run package maintainer scripts. Set Architecture to the device's actual Termux architecture (commonly aarch64) or all for architecture-independent packages. Inspect package contents before installing.

## Install the tool

Python 3 and pip are required. From a checkout, run `python -m pip install --user .` and ensure `$HOME/.local/bin` is on PATH.

## Install the CLI

On Termux, install Python if needed, then install the current project directly from its GitHub source archive:

```sh
python -m pip install --user https://github.com/bentleyplayz59-creator/termux-debian-maker/archive/refs/heads/main.zip
```

This downloads the source archive without requiring a manual repository clone. Ensure `$HOME/.local/bin` is on PATH.

## MCP commands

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

The Worker must forward blocked-request alert records to the device queue for every blocked attempt to appear as a red warning. This behavior still requires separate Worker verification.

## Tests

Run `python -m unittest discover -s tests -v`.
