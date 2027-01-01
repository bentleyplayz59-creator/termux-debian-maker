import argparse
import sys
from .client import GuardError, setup, status, unpair, agent_on, toggle_git, stop_listener

def main():
    p = argparse.ArgumentParser(prog="termux-mcp", description="Termux MCP companion")
    s = p.add_subparsers(dest="action", required=True)
    for name in ("setup", "on", "off", "status", "unpair"):
        s.add_parser(name)
    t = s.add_parser("toggle")
    t.add_argument("policy", choices=["git"])
    a = p.parse_args()
    try:
        if a.action == "toggle":
            toggle_git()
        else:
            {"setup": setup, "on": agent_on, "off": stop_listener, "status": status, "unpair": unpair}[a.action]()
    except GuardError as e:
        print("Error:", e, file=sys.stderr)

if __name__ == "__main__":
    main()
