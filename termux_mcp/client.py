"""Guarded Termux MCP companion. Agent commands never pass through a shell."""
import getpass, json, os, re, secrets, shlex, subprocess, sys, time, urllib.request, urllib.error
from pathlib import Path

BASE = "https://termux-mcp-bridge.bentleyplayz37.workers.dev"
CFGDIR = Path(os.environ.get("XDG_CONFIG_HOME", str(Path.home()/".config"))) / "termux-mcp-bridge"
CFG = CFGDIR / "config.json"
T1 = set("""pwd ls tree realpath dirname basename stat file du df head tail wc nl grep egrep fgrep rg fd ack strings xxd hexdump od diff cmp comm md5sum sha1sum sha256sum sha512sum echo printf sort uniq cut paste join tr fold fmt column rev tac jq yq xmllint whoami id groups uname hostname uptime date cal free vmstat iostat ps pgrep pidof lsof printenv env which whereis type command getprop ip ifconfig netstat ss ping traceroute dig nslookup host whois""".split())
T2 = set("""mkdir touch cp mv rm rmdir ln chmod chown tee truncate tar zip unzip gzip gunzip bzip2 bunzip2 xz unxz 7z sed awk gawk patch dos2unix unix2dos curl wget ssh scp sftp rsync nc netcat socat kill pkill nohup screen tmux termux-wake-lock termux-wake-unlock termux-reload-settings termux-open-url termux-clipboard-get termux-clipboard-set termux-notification termux-toast python python3 node deno go rustc cargo make cmake gcc clang javac java npx yarn pnpm bun""".split())
G1=set("status log diff show branch tag remote rev-parse blame shortlog reflog".split())
G2=set("init clone add commit push pull fetch merge rebase checkout switch restore reset stash clean".split())
SUB={"pkg":({"list-installed","list-all","search","show"},{"install","upgrade","update","uninstall"}),"apt":({"list"},{"install","update","upgrade"}),"apt-cache":({"search","show"},set()),"dpkg":({"-l"},set()),"npm":({"list"},{"install","run","test","build"}),"pip":({"list"},set()),"cargo":({"tree"},set())}
BLOCK={"cat","sh","bash","zsh","eval","exec","source","find","dd","mkfs","mkfs.ext4","mkfs.vfat","mkfs.f2fs","fdisk","gdisk","parted","wipefs","badblocks","shred","wipe","srm","stress","stress-ng","fallocate","su","tsu","sudo","doas","chroot","unshare","nsenter","umount","reboot","shutdown","halt","poweroff","killall","ncat"}
BAD=[re.compile(x,re.I) for x in [r"\brm\s+.*(?:-[a-z]*r[a-z]*f|--recursive)",r"\bfind\b.*(?:-delete|-exec\s+rm)",r"\b(dd|mkfs(?:\.\w+)?|fdisk|gdisk|parted|wipefs|badblocks)\b",r"/dev/(?:zero|urandom|random|block/)",r"\b(stress|stress-ng|fallocate)\b",r"\b(curl|wget)\b.*\|\s*(sh|bash)",r"\b(eval|exec)\b|\b(bash|sh|zsh)\s+-c\b",r"\b(su|tsu|sudo|doas|chroot|unshare|nsenter|umount)\b",r"\b(reboot|shutdown|halt|poweroff)\b",r"\b(am\s+(start|broadcast)|pm\s+(uninstall|clear)|settings\s+put)\b",r"\bchmod\b.*(?:-R\s+777|777\s+/)|\bchown\b.*-R",r"\b(killall|pkill\s+-9)\b|\bkill\s+-9\s+-1\b",r"\b(nc|ncat)\b.*-e\b"]]
META=set(";|&<>$\n\r")|{chr(96)}
class GuardError(Exception): pass

def request(path, data=None, token=None):
    body=None if data is None else json.dumps(data).encode()
    headers={"Accept":"application/json"}
    if body is not None: headers["Content-Type"]="application/json"
    if token: headers["Authorization"]="Bearer "+token
    req=urllib.request.Request(BASE+path,data=body,headers=headers,method="POST")
    try:
        with urllib.request.urlopen(req,timeout=15) as r: out=json.loads(r.read(262144))
    except urllib.error.HTTPError as e: raise GuardError("Bridge HTTP %s: %s"%(e.code,e.read(2048).decode("utf-8","replace")))
    except (urllib.error.URLError,TimeoutError) as e: raise GuardError("Bridge connection failed: "+str(e))
    if not isinstance(out,dict): raise GuardError("Invalid bridge response")
    return out

def config():
    try: d=json.loads(CFG.read_text())
    except Exception: raise GuardError("Not paired. Run termux-mcp setup.")
    if not isinstance(d,dict) or not isinstance(d.get("device_token"),str): raise GuardError("Invalid pairing config; run setup again.")
    return d

def save(d):
    CFGDIR.mkdir(parents=True,exist_ok=True); CFG.write_text(json.dumps(d,indent=2)+"\n")
    try: CFGDIR.chmod(0o700); CFG.chmod(0o600)
    except OSError: pass

def setup():
    print("Pairing with "+BASE)
    pw=getpass.getpass("Pairing password: ")
    if not pw: raise GuardError("Password cannot be empty.")
    r=request("/device/pair",{"password":pw})
    token=r.get("device_token")
    if r.get("paired") is not True or not isinstance(token,str) or len(token)<32: raise GuardError("Pairing failed.")
    save({"bridge_url":BASE,"device_token":token,"paired_at":int(time.time())})
    print("Pairing successful. Password was not saved. Run termux-mcp on.")

def parse(command, argv, tier, git_enabled=True):
    if not isinstance(command,str) or not command or len(command)>2048 or any(c in META or ord(c)<32 or ord(c)==127 for c in command): raise GuardError("Shell syntax, redirection, chaining and control characters are forbidden.")
    try: a=shlex.split(command,posix=True)
    except ValueError: raise GuardError("Malformed command quoting.")
    if not a or len(a)>64 or argv!=a: raise GuardError("Invalid command or server argv mismatch.")
    base=a[0].lower()
    if "/" in base or base.startswith(".") or base=="cat" or base in BLOCK: raise GuardError("Executable is permanently blocked or not a command name.")
    if base=="git":
        sub=a[1] if len(a)>1 else ""
        if sub in {"push","init","clone"} and git_enabled:
            raise GuardError("Git publishing/repository creation is disabled. Use git-upload instead.")
        if sub == "remote" and len(a) > 2 and a[2] in {"add","remove","rename","set-url"}:
            if git_enabled:
                raise GuardError("Changing Git remotes is disabled. Use git-upload for GitHub repository operations.")
            expected = 2
        else:
            expected=1 if sub in G1 else 2 if sub in G2 else 0
    elif base=="gh":
        if len(a)>1 and a[1:3]==["repo","create"]:
            raise GuardError("Use git-upload repo [name] [private] for repository creation.")
        raise GuardError("GitHub CLI operations are blocked. Use git-upload for repository operations.")
    elif base in SUB:
        safe,approval=SUB[base]; expected=1 if len(a)>1 and a[1] in safe else 2 if len(a)>1 and a[1] in approval else 0
    else: expected=1 if base in T1 else 2 if base in T2 else 0
    if expected!=tier or expected==0: raise GuardError("Command is not allowlisted at the supplied tier.")
    if base=="command" and not (len(a)==3 and a[1]=="-v" and a[2] in T1|T2): raise GuardError("command is limited to command -v for allowlisted names.")
    if base=="env" and len(a)!=1: raise GuardError("env is restricted to listing the current environment; it cannot launch commands or alter variables.")
    if base=="ping" and not (len(a)==4 and a[1:3]==["-c","4"] and not a[3].startswith("-")):
        raise GuardError("ping is limited to exactly four packets to one hostname or IP.")
    if base=="ip" and a[1:] not in (["addr"],["route"]):
        raise GuardError("ip is limited to read-only ip addr and ip route.")
    if base=="ifconfig" and len(a)!=1:
        raise GuardError("ifconfig is limited to displaying interface status; configuration changes are blocked.")
    if base=="git":
        sub=a[1] if len(a)>1 else ""
        rest=a[2:]
        if sub=="remote" and rest not in ([],["-v"],["--verbose"]):
            raise GuardError("Only git remote listing is allowed at Tier 1.")
        if sub=="branch" and any(x in rest for x in ("-d","-D","--delete","-m","-M","--move","--set-upstream-to")):
            raise GuardError("Git branch mutation is not permitted through the read-only inspection command.")
        if sub=="tag" and any(x in rest for x in ("-d","-a","-s","-f","--delete","--force")):
            raise GuardError("Git tag creation/deletion is not permitted through the read-only inspection command.")
        if sub=="reflog" and any(x in rest for x in ("expire","delete")):
            raise GuardError("Git reflog mutation is blocked.")
        if any(x in rest for x in ("--output","--ext-diff","--textconv","--exec-path")):
            raise GuardError("Git output redirection and external helpers are disabled.")
    if base=="dpkg" and a[1:]!=["-l"]: raise GuardError("dpkg is limited to dpkg -l.")
    if tier==1 and any(x.startswith(("--output","--exec","-exec")) for x in a[1:]): raise GuardError("This option is not permitted in Tier 1.")
    if base=="git" and any(x in a[1:] for x in ("--ext-diff","--textconv")): raise GuardError("External Git helpers are disabled.")
    return a

def blocked_reason(command):
    try: a=shlex.split(command,posix=True)
    except ValueError: return "Malformed command syntax."
    if any(p.search(command) for p in BAD) or (a and a[0].lower() in BLOCK|{"cat"}): return "Permanently blocked high-risk command or category."
    return None

def risk(command):
    name=command.split()[0] if command.split() else "command"
    if name in {"rm","rmdir","truncate"}: return "May delete files or change stored data. Review every path."
    if name in {"mv","cp","chmod","chown","ln","tee","patch","sed","awk","gawk"}: return "May modify files, content, links or permissions."
    if name in {"pkg","apt","npm","pip","cargo","npx","yarn","pnpm","bun"}: return "May install, remove, update or run build code."
    if name in {"curl","wget","ssh","scp","sftp","rsync","nc","netcat","socat"}: return "May contact remote systems or transfer data."
    if name in {"python","python3"}: return "Runs a Python script or module and may modify files or contact services; review the exact script and arguments."
    if name.startswith("termux-"): return "May invoke a Termux or Android-facing integration."
    return "Tier 2 operation can change device state; review its arguments."

def expand_python_script_path(argv):
    """Expand ~/ only for the Python script filename; never invoke a shell."""
    result = list(argv)
    if len(result) > 1 and result[0] in {"python", "python3"} and result[1].startswith("~/"):
        result[1] = str(Path.home() / result[1][2:])
    return result


def execute(a,tier):
    a = expand_python_script_path(a)
    env=os.environ.copy(); env.update({"GIT_PAGER":"cat","PAGER":"cat","GIT_CONFIG_NOSYSTEM":"1","GIT_OPTIONAL_LOCKS":"0"})
    try:
        r=subprocess.run(a,shell=False,capture_output=True,text=True,timeout=90 if tier==2 else 20,env=env,cwd=str(Path.home()))
        return {"stdout":r.stdout[-16000:],"stderr":r.stderr[-8000:],"exit_code":r.returncode}
    except subprocess.TimeoutExpired: return {"stdout":"","stderr":"Command timed out.","exit_code":124}
    except OSError as e: return {"stdout":"","stderr":str(e),"exit_code":127}

def send_result(cfg,task,out):
    request("/device/result",{"command_id":task["command_id"],"lock_token":task["lock_token"],**out},cfg["device_token"])

def clear_terminal():
    subprocess.run(["clear"], check=False)
    sys.stdout.write("\033[3J")
    sys.stdout.flush()


def confirm_on_device(command, input_fn=None, output=None):
    """Require a fresh, visible one-time code before approving a Tier 2 command."""
    if input_fn is None:
        input_fn = input
    if output is None:
        output = sys.stdout
    while True:
        challenge = secrets.token_hex(4).upper()
        print("\n[ON-DEVICE CONFIRMATION]", file=output, flush=True)
        print("Exact command: " + str(command), file=output, flush=True)
        print("To approve, type exactly: Y " + challenge, file=output, flush=True)
        print("To deny, type: N", file=output, flush=True)
        print("> ", end="", file=output, flush=True)
        try:
            answer = input_fn().strip().lower()
        except EOFError:
            print("\nTerminal input unavailable. Approval remains pending; nothing was executed.", file=output, flush=True)
            time.sleep(1)
            continue
        if answer in ("y " + challenge.lower(), "yes " + challenge.lower()):
            return True
        if answer in ("n", "no"):
            return False
        print("That response did not match this prompt. Nothing was approved; a new code will be shown.", file=output, flush=True)


def agent_on():
    cfg=config(); token=cfg["device_token"]; stop_file=CFGDIR/"stop"; git_enabled=cfg.get("git_restriction", True); stop_file.unlink(missing_ok=True)
    clear_terminal()
    print("Termux connection successful.")
    print("Check with your agent to confirm connectivity.")
    print("Listener active in this Termux session. Ctrl+C stops it.\n")
    while not stop_file.exists():
        try:
            r=request("/device/next",{},token)
            alert=r.get("alert")
            if alert:
                print("\033[1;31m[BLOCKED — HIGH-RISK AGENT REQUEST]\033[0m")
                print("The agent attempted this blocked command:")
                print("Command: "+str(alert.get("command","[unavailable]"))[:500])
                print("Category: "+str(alert.get("category","High risk"))[:160])
                print("Reason: "+str(alert.get("reason","Permanently blocked."))[:300])
                print("Nothing was executed.\n"); continue
            if not r.get("command_id"): time.sleep(1); continue
            cmd=str(r.get("command","")); tier=int(r.get("tier",0))
            if tier not in (1,2):
                send_result(cfg,r,{"stdout":"","stderr":"Unknown safety tier.","exit_code":126}); continue
            reason=blocked_reason(cmd)
            if reason:
                print("\033[1;31m[BLOCKED — HIGH RISK]\033[0m "+reason)
                send_result(cfg,r,{"stdout":"","stderr":reason,"exit_code":126}); continue
            try: argv=parse(cmd,r.get("argv"),tier,git_enabled)
            except GuardError as e:
                send_result(cfg,r,{"stdout":"","stderr":str(e),"exit_code":126}); print("Rejected:",e); continue
            if tier==2:
                print("\n\033[1;33m[APPROVAL REQUIRED]\033[0m")
                print("Potential risk: "+risk(cmd))
                if not confirm_on_device(cmd):
                    send_result(cfg,r,{"stdout":"","stderr":"Denied on device; not executed.","exit_code":125})
                    print("Denied. Not executed.\n"); continue
            out=execute(argv,tier); send_result(cfg,r,out)
            print("Command completed (code %s)."%out["exit_code"])
            if out["stdout"]: print(out["stdout"])
            if out["stderr"]: print(out["stderr"],file=sys.stderr)
            print("\nWaiting for next command...\n")
        except KeyboardInterrupt:
            print("\nListener stopped. Pairing remains saved."); break
        except GuardError as e: print("Bridge error:",e); time.sleep(3)
        except Exception as e: print("Listener error:",e); time.sleep(3)

def status():
    c=config(); request("/device/heartbeat",{},c["device_token"])
    print("Cloudflare accepted the saved device token.")
    print("Git restriction: "+("ON" if c.get("git_restriction", True) else "OFF"))

def toggle_git():
    c=config(); c["git_restriction"]=not c.get("git_restriction", True); save(c)
    print("Git restriction: "+("ON" if c["git_restriction"] else "OFF"))

def stop_listener():
    CFGDIR.mkdir(parents=True,exist_ok=True)
    (CFGDIR/"stop").write_text("stop\n")
    print("Stop signal saved; the active listener will stop on its next poll.")
def unpair():
    c=config(); request("/device/unpair",{},c["device_token"])
    try: CFG.unlink()
    except FileNotFoundError: pass
    print("Device unpaired; local token removed.")
