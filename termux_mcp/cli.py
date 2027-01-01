import argparse, sys
from .client import GuardError, setup, status, unpair, agent_on

def main():
    p=argparse.ArgumentParser(prog="termux-mcp",description="Pair and manage the Termux MCP companion")
    s=p.add_subparsers(dest="action",required=True)
    for name,helptext in [("setup","Pair this Termux installation"),("status","Check the pairing"),("unpair","Revoke pairing"),("agent-on","Run the foreground listener")]:
        s.add_parser(name,help=helptext)
    a=p.parse_args()
    try:
        {"setup":setup,"status":status,"unpair":unpair,"agent-on":agent_on}[a.action]()
    except GuardError as e:
        print("Error:",e,file=sys.stderr)

def agent_entry():
    try: agent_on()
    except GuardError as e: print("Error:",e,file=sys.stderr)
