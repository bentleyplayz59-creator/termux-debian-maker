import argparse
import sys
from .client import GuardError, setup, status, unpair, agent_on, toggle_git, stop_listener
from .packaging import PackageError, init_package, build_package

def main():
    p = argparse.ArgumentParser(prog="termux-mcp", description="Termux MCP companion and package builder")
    s = p.add_subparsers(dest="action", required=True)
    for name in ("setup", "on", "off", "status", "unpair"):
        s.add_parser(name)
    package = s.add_parser("package", help="Build Termux-compatible Debian packages")
    ps = package.add_subparsers(dest="package_action", required=True)
    pi = ps.add_parser("init")
    pi.add_argument("name")
    pi.add_argument("--directory", default=".")
    pb = ps.add_parser("build")
    pb.add_argument("directory")
    toggle = s.add_parser("toggle")
    toggle.add_argument("policy", choices=["git"])
    a = p.parse_args()
    try:
        if a.action == "toggle":
            toggle_git()
        elif a.action == "package":
            result = init_package(a.name, a.directory) if a.package_action == "init" else build_package(a.directory)
            print(result)
        else:
            {"setup": setup, "on": agent_on, "off": stop_listener, "status": status, "unpair": unpair}[a.action]()
    except (GuardError, PackageError) as e:
        print("Error:", e, file=sys.stderr)

if __name__ == "__main__":
    main()
