# Termux Debian Maker

A Termux-oriented package project. The first milestone provides a guarded Termux MCP companion.

Termux is not a standard Debian installation. It uses a Debian-derived package format but has its own package repositories, filesystem paths, ABI and build conventions. A generic desktop Debian package is not automatically compatible with Termux. This project will target Termux-compatible packages.

## Commands

- termux-mcp setup — asks for the pairing password and pairs this device.
- termux-agent-on — clears the current terminal display, prints a connection banner and starts the listener.
- termux-mcp status — checks whether the saved device token is accepted.
- termux-mcp unpair — revokes pairing and removes the local token.

The agent listener runs in the current Termux session. It does not silently create another Android/Termux session; use Termux's session controls if you want a separate tab.

## Install

Python 3 and pip are required. In Termux, install them with the Termux package manager if they are not already present. From this repository directory:

    python -m pip install --user .

If needed, add $HOME/.local/bin to PATH.

Then run:

    termux-mcp setup
    termux-agent-on

Enter the same password stored in the Cloudflare Worker secret TERMUX_MCP_PASSWORD. The password is sent over HTTPS for pairing and is not saved. A device token is saved in ~/.config/termux-mcp-bridge/config.json with restrictive permissions.

## MCP server

Configure the agent's MCP client with:

    https://termux-mcp-bridge.bentleyplayz37.workers.dev/mcp

The MCP client uses the Worker OAuth flow. The pairing password is only for pairing the phone companion; it is not the OAuth login password.

## Safety

- Commands are parsed into argument arrays and executed with subprocess.run(..., shell=False).
- No shell, shell -c, eval, shell expansion, pipes, redirection or command chaining.
- cat and high-risk executables are blocked locally.
- Tier 1 is checked against a local allowlist.
- Tier 2 prints the exact command and a risk explanation, then asks APPROVE? y/N. Any answer other than y denies it.
- Unknown commands, unknown tiers and mismatched server argv are rejected.
- Output is bounded and execution has time limits.

This local check is a second safety layer. The deployed Worker classifier also needs strict per-command argument validation before this should be treated as production-ready. The current Worker classifier primarily classifies the executable and subcommand; do not assume that alone makes every possible argument safe.\n\nThe red terminal alert renderer is present in the companion, but the currently deployed Worker does not yet forward blocked-command alerts to the device queue. A blocked request is still returned to the MCP agent; it will not yet appear as a red message in this Termux session. The Worker update needed for alert forwarding was not applied, so the existing Worker secrets and deployment were left untouched.

## Tests

Run python -m unittest discover -s tests -v.
