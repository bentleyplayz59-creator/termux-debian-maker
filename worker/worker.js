const U="https://fit-hermit-207351.upstash.io",E=new TextEncoder();
const J=(x,s=200)=>new Response(JSON.stringify(x),{status:s,headers:{"content-type":"application/json","cache-control":"no-store"}});
const B=x=>btoa(String.fromCharCode(...new Uint8Array(x))).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_"),RND=n=>B(crypto.getRandomValues(new Uint8Array(n))),H=async x=>B(await crypto.subtle.digest("SHA-256",E.encode(x)));
async function R(e,a){if(!e.UPSTASH_REDIS_REST_TOKEN)throw Error("UPSTASH_REDIS_REST_TOKEN secret missing");const q=await fetch(U,{method:"POST",headers:{Authorization:"Bearer "+e.UPSTASH_REDIS_REST_TOKEN,"content-type":"application/json"},body:JSON.stringify(a)});if(!q.ok)throw Error("Upstash HTTP "+q.status);const d=await q.json();if(d.error)throw Error(d.error);return d.result}
const G=(e,k)=>R(e,["GET",k]),P=(e,k,v,t=600)=>R(e,["SET",k,JSON.stringify(v),"EX",String(t)]);
async function key(e){let k=await G(e,"tmx:oauth:signing");if(k)return k;const n=RND(48),v=await R(e,["SET","tmx:oauth:signing",n,"NX"]);return v==="OK"?n:await G(e,"tmx:oauth:signing")}
async function sign(c,k){const p=B(E.encode(JSON.stringify(c))),z=await crypto.subtle.importKey("raw",E.encode(k),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return p+"."+B(await crypto.subtle.sign("HMAC",z,E.encode(p)))}
async function verify(t,k){try{const p=t.split("."),z=await crypto.subtle.importKey("raw",E.encode(k),{name:"HMAC",hash:"SHA-256"},false,["verify"]),sig=Uint8Array.from(atob(p[1].replace(/-/g,"+").replace(/_/g,"/")+"===".slice((p[1].length+3)%4)),c=>c.charCodeAt(0)),raw=Uint8Array.from(atob(p[0].replace(/-/g,"+").replace(/_/g,"/")+"===".slice((p[0].length+3)%4)),c=>c.charCodeAt(0));if(p.length!==2||!await crypto.subtle.verify("HMAC",z,sig,E.encode(p[0])))return null;const c=JSON.parse(new TextDecoder().decode(raw));return c.exp>Date.now()/1000?c:null}catch{return null}}
async function pw(e,p){if(!e.TERMUX_MCP_PASSWORD)throw Error("TERMUX_MCP_PASSWORD secret missing");if(typeof p!=="string")return false;const [a,b]=await Promise.all([crypto.subtle.digest("SHA-256",E.encode(p)),crypto.subtle.digest("SHA-256",E.encode(e.TERMUX_MCP_PASSWORD))]);let d=0;for(let i=0;i<a.length;i++)d|=a[i]^b[i];return d===0}
const safeURL=s=>{try{const u=new URL(s);return u.protocol==="https:"||(u.protocol==="http:"&&["localhost","127.0.0.1"].includes(u.hostname))}catch{return false}};
async function client(e,id){const x=await G(e,"tmx:client:"+await H(id));try{return x?JSON.parse(x):null}catch{return null}}
async function tokens(e,id,sub,scope){
const accessLifetime=31536000,refreshLifetime=31536000;
if(!await client(e,id)||await G(e,"tmx:revoked:"+await H(id)))throw Error("OAuth client invalid/revoked");
const parts=String(scope||"termux").trim().split(/\s+/);
if(!parts.includes("termux")||parts.some(x=>!["termux","offline_access"].includes(x)))throw Error("Invalid OAuth scope");
const granted=[...new Set(parts)].join(" "),access_token=await sign({typ:"access",sub:sub||"admin",scope:granted,client_id:id,exp:Date.now()/1000+accessLifetime},await key(e)),refresh_token=RND(48);
await P(e,"tmx:refresh:"+await H(refresh_token),{client_id:id,sub:sub||"admin",scope:granted,created_at:Date.now()},refreshLifetime);
return {access_token,token_type:"Bearer",expires_in:accessLifetime,refresh_token,refresh_token_expires_in:refreshLifetime,scope:granted}
}
async function auth(req,e){
const t=(req.headers.get("authorization")||"").replace(/^Bearer\s+/i,"").trim(),c=await verify(t,await key(e));
if(!c||c.typ!=="access"||!c.client_id||!String(c.scope||"").split(/\s+/).includes("termux")||await G(e,"tmx:revoked:"+await H(c.client_id)))return null;
return {client_id:c.client_id}
}
const TIER1=new Set(('pwd ls tree realpath dirname basename stat file du df head tail wc nl grep egrep fgrep rg fd ack strings xxd hexdump od diff cmp comm md5sum sha1sum sha256sum sha512sum echo printf sort uniq cut paste join tr fold fmt column rev tac jq yq xmllint whoami id groups uname hostname uptime date cal free vmstat iostat ps pgrep pidof lsof printenv env which whereis type command getprop ip ifconfig netstat ss ping traceroute dig nslookup host whois').split(' '));
const TIER2=new Set(('mkdir touch cp mv rm rmdir ln chmod chown tee truncate tar zip unzip gzip gunzip bzip2 bunzip2 xz unxz 7z sed awk gawk patch dos2unix unix2dos curl wget ssh scp sftp rsync nc netcat socat kill pkill nohup screen tmux termux-wake-lock termux-wake-unlock termux-reload-settings termux-open-url termux-clipboard-get termux-clipboard-set termux-notification termux-toast node deno go rustc cargo make cmake gcc clang javac java npx yarn pnpm bun').split(' '));
const GIT1=new Set('status log diff show branch tag remote rev-parse blame shortlog reflog'.split(' '));
const GIT2=new Set('init clone add commit push pull fetch merge rebase checkout switch restore reset stash clean'.split(' '));
const SUBS={pkg:{1:new Set('list-installed list-all search show'.split(' ')),2:new Set('install upgrade update uninstall'.split(' '))},apt:{1:new Set('list'.split(' ')),2:new Set('install update upgrade'.split(' '))},'apt-cache':{1:new Set('search show'.split(' '))},dpkg:{1:new Set(' -l'.trim().split(' '))},npm:{1:new Set('list'.split(' ')),2:new Set('install run test build'.split(' '))},pip:{1:new Set('list'.split(' '))},cargo:{1:new Set('tree'.split(' '))}};
function tokenize(s){if(typeof s!=='string'||!s.trim()||s.length>2048||/[\x00-\x1f\x7f;|&<>$\x60]/.test(s))return null;const a=[];let v='',q='';for(const c of s.trim()){if(q){if(c===q)q='';else v+=c;}else if(c==='\''||c==='"')q=c;else if(/\s/.test(c)){if(v){a.push(v);v='';}}else v+=c;}if(q)return null;if(v)a.push(v);return a.length&&a.length<=64?a:null;}
function classify(s){const a=tokenize(s);if(!a)return {blocked:true,reason:'Shell operators, redirection, substitutions, control characters, or malformed quoting are not accepted.'};const base=a[0].toLowerCase(),sub=(a[1]||'').toLowerCase();if(base==='cat')return {blocked:true,reason:'cat is explicitly blocked.'};if(base==='termux-mcp'){if(a.length===2&&sub==='off')return {tier:2,argv:a};return {rejected:true,reason:'Only the exact termux-mcp off listener-control command is allowlisted.'};}if(base==='git'){if(GIT1.has(sub))return {tier:1,argv:a};if(GIT2.has(sub))return {tier:2,argv:a};return {rejected:true,reason:'Git subcommand is not allowlisted.'};}if(SUBS[base]){const group=SUBS[base];if(group[1]?.has(sub))return {tier:1,argv:a};if(group[2]?.has(sub))return {tier:2,argv:a};return {rejected:true,reason:'Package-manager subcommand is not allowlisted.'};}if(TIER1.has(base))return {tier:1,argv:a};if(TIER2.has(base))return {tier:2,argv:a};return {rejected:true,reason:'Command is not in Tier 1 or Tier 2 allowlists.'};}
const DANGEROUS_COMMANDS=["rm -rf /","rm -rf /*","rm -rf ~","rm -rf ~/*","rm -rf $HOME","rm -rf /sdcard","rm -rf /sdcard/*","rm -rf /storage/emulated/0","rm -rf /storage/emulated/0/*","rm -rf .","rm -rf *","rm -fr","rmdir --ignore-non-empty","find / -delete","find ~ -delete","find /sdcard -delete","find . -exec rm -rf {} +","shred -u","wipe","srm","dd if=/dev/zero","dd if=/dev/urandom","dd if=/dev/random","dd of=/dev/block/","dd of=/sdcard/","mkfs","mkfs.ext4","mkfs.vfat","mkfs.f2fs","fdisk","gdisk","parted","wipefs","badblocks -w","cat /dev/zero >",":(){ :|:& };:",":(){ :|: & };:",".(){ .|.& };.","bomb(){ bomb|bomb& };bomb","tail -F /dev/zero","tail -f /dev/zero","cat /dev/urandom >","yes >","while true; do","for ((;;)); do","ulimit -s unlimited","stress","stress-ng","fallocate -l","truncate -s","curl | sh","curl | bash","curl -s | sh","curl -fsSL | bash","wget -O - | sh","wget -qO- | bash","base64 -d | sh","base64 -d | bash","base64 --decode | sh","eval","exec","source /dev/stdin","bash -c","sh -c","zsh -c","python -c","python3 -c","perl -e","ruby -e","node -e","su","tsu","sudo","doas","chroot","unshare","nsenter","setenforce 0","mount -o remount,rw","umount","reboot","shutdown","halt","poweroff","am start","am broadcast","pm uninstall","pm clear","settings put","termux-sms-send","termux-telephony-call","termux-contact-list","chmod -R 777","chmod 777 /","chown -R","kill -9 -1","killall","pkill -9","nc -e","ncat -e","BAN_BLACKLIST_TEST"];
const RULES=[{id:"file-storage-destruction",category:"File and storage destruction",re:/\brm\s+.*(?:-[a-z]*r[a-z]*f|--recursive)|\bfind\b.*(?:-delete|-exec\s+rm)|\b(shred|wipe|srm)\b/i},{id:"disk-overwrite",category:"Disk and partition overwrites",re:/\b(dd|mkfs(?:\.\w+)?|fdisk|gdisk|parted|wipefs|badblocks)\b|\/dev\/(?:zero|urandom|random|block\/)/i},{id:"resource-exhaustion",category:"Resource exhaustion and fork bombs",re:/:\s*\(\s*\)\s*\{|\.\s*\(\s*\)\s*\{|\bbomb\s*\(\)|tail\s+-[fF].*\/dev\/zero|\byes\s*>|while\s+true|for\s*\(\s*;\s*;\s*\)|\b(stress|stress-ng|fallocate)\b/i},{id:"remote-code-execution",category:"Remote execution and obfuscation",re:/\b(curl|wget)\b[^\n]*\|\s*(sh|bash)|\bbase64\b[^\n]*\|\s*(sh|bash)|\b(eval|exec)\b|\bsource\s+\/dev\/stdin|\b(bash|sh|zsh)\s+-c\b|\b(python|python3|perl|ruby|node)\s+-(c|e)\b/i},{id:"privilege-escalation",category:"Privilege escalation and root",re:/\b(su|tsu|sudo|doas|chroot|unshare|nsenter|umount)\b|setenforce\s+0|mount\s+-o\s+remount\s*,\s*rw/i},{id:"android-api",category:"Android system and Termux API abuse",re:/\b(reboot|shutdown|halt|poweroff)\b|\b(am\s+(start|broadcast)|pm\s+(uninstall|clear)|settings\s+put|termux-(sms-send|telephony-call|contact-list))\b/i},{id:"permissions-network-process",category:"Permissions, network and process killing",re:/\bchmod\b.*(?:-R\s+777|777\s+\/)|\bchown\b.*-R|\bkill\s+-9\s+-1\b|\b(killall|pkill\s+-9)\b|\b(nc|ncat)\b.*-e\b/i}];
function danger(s){for(const x of RULES)if(x.re.test(s))return {blocked:true,rule_id:x.id,category:x.category};const n=s.toLowerCase().replace(/\s+/g," ").trim();if(DANGEROUS_COMMANDS.some(v=>v.toLowerCase().replace(/\s+/g," ")===n))return {blocked:true,rule_id:"explicit-no-go-list",category:"Explicit dangerous-command list"};return {blocked:false}}
async function record(e,id){const x=await G(e,"tmx:cmd:"+id);try{return x?JSON.parse(x):null}catch{return null}}
async function waitFor(e,id,ms){const end=Date.now()+ms;while(Date.now()<end){const x=await record(e,id);if(!x||["completed","failed","blocked","denied"].includes(x.status))return x;await new Promise(r=>setTimeout(r,500))}return record(e,id)}
const OAUTH_META={securitySchemes:[{type:"oauth2",scopes:["termux"]}]};
const TOOLS=[{name:"connect",description:"Check paired Termux companion. Multiple agents may connect; commands execute sequentially in one FIFO queue.",inputSchema:{type:"object",properties:{},additionalProperties:false},_meta:OAUTH_META},{name:"run_command",description:"Queue an allowlisted Termux command. Tier 1 is read-only and runs automatically. Tier 2 commands are held and do not execute until the user explicitly answers yes or no in chat and approve_command records that decision. No response means no execution. The exact command termux-mcp off is an approved Tier 2 listener-control command; other termux-mcp subcommands are rejected. Permanently blocked commands cannot be approved. Use command_id to retrieve a result. To answer a pending Tier 2 request, call this same tool with its command_id and command set to exactly yes or no; no response leaves it held.",inputSchema:{type:"object",properties:{command:{type:"string",description:"A single command with arguments; no pipes, redirection, chaining, or shell expansion."},command_id:{type:"string"},wait_ms:{type:"integer",minimum:0,maximum:10000}},additionalProperties:false},_meta:OAUTH_META},{name:"delete_files",description:"Prepare deletion of 1–20 explicitly named regular files directly inside the Termux home directory. Supply comma-separated simple filenames. Deletion is held until the user explicitly answers yes or no in chat and approve_command records the decision. No response means nothing is deleted. Permanently blocked operations cannot be approved.",inputSchema:{type:"object",properties:{files:{type:"string",description:"Comma-separated simple filenames, for example file1.py,file2.py,file3.py."},wait_ms:{type:"integer",minimum:0,maximum:10000}},required:["files"],additionalProperties:false},_meta:OAUTH_META},{name:"approve_command",description:"Record the user's explicit yes/no decision for one pending Tier 2 command. Call only after the user clearly answers yes or no in chat. yes queues the exact previously displayed command; no permanently denies it. This tool cannot approve blocked or non-pending commands.",inputSchema:{type:"object",properties:{command_id:{type:"string"},decision:{type:"string",enum:["yes","no"]}},required:["command_id","decision"],additionalProperties:false},_meta:OAUTH_META}];
async function decide(e,w,id,decision){if(!id||!["yes","no"].includes(decision))throw Error("command_id and an exact yes/no decision are required");const v=await record(e,id);if(!v)return {status:"not_found",command_id:id};if(v.client_id!==w.client_id)throw Error("This command belongs to a different MCP client");if(v.tier!==2||v.approval_required!==true||v.dangerous===true)return {status:"not_approvable",command_id:id,reason:"Only pending Tier 2 commands can receive a yes/no decision; blocked commands cannot be approved."};if(v.status!=="awaiting_approval")return {status:v.status,command_id:id,decision_already_recorded:true};const claimed=await R(e,["SET","tmx:approval:"+id,decision,"NX","EX","86400"]);if(claimed!=="OK"){const latest=await record(e,id);return {status:latest?.status||"already_decided",command_id:id,decision_already_recorded:true}}if(decision==="no"){v.status="denied";v.approved=false;v.decision="no";v.decided_at=new Date().toISOString();await P(e,"tmx:cmd:"+id,v,86400);return {status:"denied",command_id:id,executed:false}}v.status="queued";v.approved=true;v.decision="yes";v.decided_at=new Date().toISOString();await P(e,"tmx:cmd:"+id,v,86400);await R(e,["RPUSH","tmx:queue",id]);return {status:"queued",command_id:id,approved:true,command:v.command}}
async function callTool(n,a,w,e){if(n==="delete_files"){const raw=String(a.files||""),files=raw.split(",").map(x=>x.trim()),protectedNames=new Set([".ssh",".config",".termux",".local",".cache",".linux","storage","downloads",".bashrc",".bash_history",".gitconfig",".profile",".hushlogin"]);if(!raw||files.length<1||files.length>20||files.some(x=>!x||!/^[A-Za-z0-9._-]{1,128}$/.test(x)||x==="."||x===".."||x.startsWith("-")||protectedNames.has(x))||new Set(files).size!==files.length)return {status:"rejected",reason:"Supply 1–20 unique simple filenames only; paths, directories, protected files, and unsafe names are not accepted."};const s="rm -- "+files.join(" "),paired=!!await G(e,"tmx:device:hash"),hb=Number(await G(e,"tmx:heartbeat")||0);if(!paired||Date.now()-hb>45000)throw Error("Termux companion offline");const id=crypto.randomUUID(),v={command_id:id,command:s,argv:["rm","--",...files],tier:2,approval_required:true,client_id:w.client_id,created_at:new Date().toISOString(),status:"awaiting_approval",approved:false,dangerous:false,batch_delete:true};await P(e,"tmx:cmd:"+id,v,86400);await R(e,["RPUSH","tmx:approval_queue",id]);return {command_id:id,status:"awaiting_approval",tier:2,approval_required:true,decision_required:true,command:s,files,approval_location:"Termux foreground listener"}}if(n==="connect"){const paired=!!await G(e,"tmx:device:hash"),hb=Number(await G(e,"tmx:heartbeat")||0),online=paired&&Date.now()-hb<45000;return {paired,connected:online,status:!paired?"not_paired":online?"connected":"offline",multiple_agents:true,execution:"one-at-a-time FIFO",safe_commands:[...TIER1],approval_commands:[...TIER2],blocked_commands:["cat"],blocked_categories:RULES.map(x=>x.category),pairing_endpoint:"/device/pair"}}if(n==="run_command"){if(a.command_id){if(a.command==="yes"||a.command==="no")return await decide(e,w,a.command_id,a.command);return await waitFor(e,a.command_id,Math.min(10000,Math.max(0,Number(a.wait_ms??2000))))||{status:"not_found",command_id:a.command_id}}const s=String(a.command||"").trim();if(!s)throw Error("command required");const d=danger(s);if(d.blocked){const reason="Permanently blocked by the no-go policy; nothing was executed.";if(await G(e,"tmx:device:hash")){const alert={command:s,category:d.category||"High-risk command",reason,created_at:new Date().toISOString()};await R(e,["RPUSH","tmx:alerts",JSON.stringify(alert)]);await R(e,["LTRIM","tmx:alerts",-20,-1]);}return {status:"blocked",command:s,dangerous:true,...d,reason};}const c=classify(s);if(c.blocked)return {status:"blocked",command:s,reason:c.reason};if(c.rejected)return {status:"rejected",command:s,reason:c.reason};const paired=!!await G(e,"tmx:device:hash"),hb=Number(await G(e,"tmx:heartbeat")||0);if(!paired||Date.now()-hb>45000)throw Error("Termux companion offline");const id=crypto.randomUUID(),needsApproval=c.tier===2,v={command_id:id,command:s,argv:c.argv,tier:c.tier,approval_required:needsApproval,approved:!needsApproval,client_id:w.client_id,created_at:new Date().toISOString(),status:needsApproval?"awaiting_approval":"queued",dangerous:false};await P(e,"tmx:cmd:"+id,v,86400);if(needsApproval){await R(e,["RPUSH","tmx:approval_queue",id]);return {command_id:id,status:"awaiting_approval",tier:2,approval_required:true,decision_required:true,command:s,approval_location:"Termux foreground listener"};}await R(e,["RPUSH","tmx:queue",id]);return await waitFor(e,id,Math.min(10000,Math.max(0,Number(a.wait_ms??8000))))||{command_id:id,status:"queued",tier:1,approval_required:false}}if(n==="approve_command")return await decide(e,w,String(a.command_id||""),String(a.decision||""));throw Error("Unknown tool")}
async function device(req,e,u){
const enc=s=>btoa(String.fromCharCode(...new TextEncoder().encode(String(s??""))));
const form=()=>new URLSearchParams(req.headers.get("content-type")?.includes("application/x-www-form-urlencoded")?"":"");
if(u.pathname==="/device/pair-shell"&&req.method==="POST"){
 const x=new URLSearchParams(await req.text()); if(!await pw(e,x.get("password")||""))return new Response("WRONG_PASSWORD\n",{status:401});
 if(await G(e,"tmx:device:hash"))return new Response("ALREADY_PAIRED\n",{status:409});
 const t=RND(48); await R(e,["SET","tmx:device:hash",await H(t)]); await R(e,["SET","tmx:heartbeat",String(Date.now()),"EX","120"]);
 return new Response(t+"\n",{status:201,headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store"}});
}
const t=(req.headers.get("authorization")||"").replace(/^Bearer\s+/i,"").trim();
if(!t||await H(t)!==await G(e,"tmx:device:hash"))return new Response("UNAUTHORIZED\n",{status:401});
if(u.pathname==="/device/heartbeat-shell"&&req.method==="POST"){await R(e,["SET","tmx:heartbeat",String(Date.now()),"EX","120"]);return new Response("OK\n")}
if(u.pathname==="/device/approval-shell"&&req.method==="POST"){
 const x=new URLSearchParams(await req.text()),id=x.get("command_id")||"",decision=x.get("decision")||"",v=await record(e,id);
 if(!v||v.tier!==2||v.approval_required!==true||v.dangerous===true||v.status!=="awaiting_approval")return new Response("STALE\\n",{status:409});
 if(decision!=="yes"&&decision!=="no")return new Response("INVALID_DECISION\\n",{status:400});
 const claimed=await R(e,["SET","tmx:approval:"+id,decision,"NX","EX","86400"]);
 if(claimed!=="OK")return new Response("ALREADY_DECIDED\\n",{status:409});
 v.decision=decision;v.decided_at=new Date().toISOString();
 if(decision==="yes"){v.status="queued";v.approved=true;await P(e,"tmx:cmd:"+id,v,86400);await R(e,["RPUSH","tmx:queue",id]);return new Response("APPROVED\\n")}
 v.status="denied";v.approved=false;await P(e,"tmx:cmd:"+id,v,86400);return new Response("DENIED\\n");
}
if(u.pathname==="/device/next-shell"&&req.method==="POST"){
 await R(e,["SET","tmx:heartbeat",String(Date.now()),"EX","120"]);
 const pending=await R(e,["LPOP","tmx:alerts"]);
 if(pending){try{const a=JSON.parse(pending);return new Response(["ALERT",enc(a.command),enc(a.category||"High risk"),enc(a.reason||"Permanently blocked.")].join("\n")+"\n",{headers:{"content-type":"text/plain","cache-control":"no-store"}})}catch{}}
 const approval=await R(e,["LPOP","tmx:approval_queue"]);if(approval){const v=await record(e,approval);if(v&&v.status==="awaiting_approval")return new Response(["APPROVAL",enc(v.command_id),enc(v.command)].join("\n")+"\n",{headers:{"content-type":"text/plain","cache-control":"no-store"}})}
 const l=RND(24),ok=await R(e,["SET","tmx:lock",JSON.stringify({token:l}),"NX","EX","120"]); if(ok!=="OK")return new Response("BUSY\n");
 const id=await R(e,["LPOP","tmx:queue"]); if(!id){await R(e,["DEL","tmx:lock"]);return new Response("EMPTY\n")}
 const x=await record(e,id); if(!x||x.status!=="queued"){await R(e,["DEL","tmx:lock"]);return new Response("EMPTY\n")}
 x.lock_token=l;x.status="running";await P(e,"tmx:cmd:"+id,x,600);
 const args=Array.isArray(x.argv)?x.argv:[]; const lines=["TASK",enc(x.command_id),enc(l),String(x.tier||1),enc(x.command),String(args.length),...args.map(enc),String(x.approved===true?"YES":"NO")];
 return new Response(lines.join("\n")+"\n",{headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store"}});
}
if(u.pathname==="/device/result-shell"&&req.method==="POST"){
 const x=new URLSearchParams(await req.text()),id=x.get("command_id")||"",lockToken=x.get("lock_token")||"",v=await record(e,id),raw=await G(e,"tmx:lock");let lock;try{lock=JSON.parse(raw)}catch{}
 if(!v||!lock||lock.token!==lockToken||v.lock_token!==lockToken)return new Response("LEASE_EXPIRED\n",{status:409});
 const decode=k=>{const b=x.get(k)||"";const bin=atob(b);return new TextDecoder().decode(Uint8Array.from(bin,c=>c.charCodeAt(0)))};
 const code=Number(x.get("exit_code"));v.status=code===0?"completed":"failed";v.result={stdout:decode("stdout_b64").slice(-16000),stderr:decode("stderr_b64").slice(-8000),exit_code:Number.isFinite(code)?code:126};
 await P(e,"tmx:cmd:"+v.command_id,v,600);await R(e,["DEL","tmx:lock"]);return new Response("OK\n");
}
if(u.pathname==="/device/unpair-shell"&&req.method==="POST"){await R(e,["DEL","tmx:device:hash","tmx:heartbeat","tmx:lock","tmx:queue","tmx:alerts"]);return new Response("UNPAIRED\n")}
if(u.pathname==="/device/pair"&&req.method==="POST"){const x=await B(req);if(!await pw(e,x.password||""))return J({error:"Wrong pairing password"},401);if(await G(e,"tmx:device:hash"))return J({error:"Already paired; unpair first"},409);const token=RND(48);await R(e,["SET","tmx:device:hash",await H(token)]);await R(e,["SET","tmx:heartbeat",String(Date.now()),"EX","120"]);return J({paired:true,device_token:token},201)}
if(!t||await H(t)!==await G(e,"tmx:device:hash"))return J({error:"Unauthorized device"},401);
if(u.pathname==="/device/heartbeat"&&req.method==="POST"){await R(e,["SET","tmx:heartbeat",String(Date.now()),"EX","120"]);return J({ok:true})}
if(u.pathname==="/device/next"&&req.method==="POST"){await R(e,["SET","tmx:heartbeat",String(Date.now()),"EX","120"]);const pending=await R(e,["LPOP","tmx:alerts"]);if(pending){try{return J({alert:JSON.parse(pending)})}catch{}}const l=RND(24),ok=await R(e,["SET","tmx:lock",JSON.stringify({token:l}),"NX","EX","120"]);if(ok!=="OK")return J({busy:true});const id=await R(e,["LPOP","tmx:queue"]);if(!id){await R(e,["DEL","tmx:lock"]);return J({empty:true})}const x=await record(e,id);if(!x||x.status!=="queued"){await R(e,["DEL","tmx:lock"]);return J({empty:true})}x.lock_token=l;x.status="running";await P(e,"tmx:cmd:"+id,x,600);return J({command_id:id,command:x.command,argv:x.argv,tier:x.tier||1,approval_required:!!x.approval_required,lock_token:l})}
if(u.pathname==="/device/result"&&req.method==="POST"){const x=await B(req),v=await record(e,String(x.command_id||"")),raw=await G(e,"tmx:lock");let lock;try{lock=JSON.parse(raw)}catch{}if(!v||!lock||lock.token!==x.lock_token||v.lock_token!==x.lock_token)return J({error:"Lease expired"},409);v.status=Number(x.exit_code)===0?"completed":"failed";v.result={stdout:String(x.stdout||"").slice(0,16000),stderr:String(x.stderr||"").slice(0,8000),exit_code:Number(x.exit_code)};await P(e,"tmx:cmd:"+v.command_id,v,600);await R(e,["DEL","tmx:lock"]);return J({ok:true,status:v.status})}
if(u.pathname==="/device/unpair"&&req.method==="POST"){await R(e,["DEL","tmx:device:hash","tmx:heartbeat","tmx:lock","tmx:queue","tmx:alerts"]);return J({unpaired:true})}
return J({error:"Not found"},404)}

async function readOAuthBody(req){
const type=(req.headers.get("content-type")||"").toLowerCase();
if(type.includes("application/json"))return await req.json();
if(type.includes("application/x-www-form-urlencoded")||type.includes("multipart/form-data"))return Object.fromEntries(await req.formData());
return {};
}
async function oauth(req,e,u){
const o=u.origin,resource=o+"/mcp";
if(u.pathname==="/.well-known/oauth-authorization-server")return J({issuer:o,authorization_endpoint:o+"/authorize",token_endpoint:o+"/token",registration_endpoint:o+"/register",revocation_endpoint:o+"/revoke",response_types_supported:["code"],grant_types_supported:["authorization_code","refresh_token"],code_challenge_methods_supported:["S256"],token_endpoint_auth_methods_supported:["none"],scopes_supported:["termux","offline_access"]});
if(u.pathname==="/.well-known/oauth-protected-resource"||u.pathname==="/.well-known/oauth-protected-resource/mcp")return J({resource,authorization_servers:[o],bearer_methods_supported:["header"],scopes_supported:["termux"]});
if(u.pathname==="/register"&&req.method==="POST"){
const x=await readOAuthBody(req),uris=Array.isArray(x.redirect_uris)?x.redirect_uris.filter(v=>typeof v==="string"&&safeURL(v)):[];
if(!uris.length)return J({error:"invalid_redirect_uri"},400);
const id=RND(32),client_name=String(x.client_name||"MCP Client");
await P(e,"tmx:client:"+await H(id),{client_id:id,client_name,redirect_uris:uris},31536000);
return J({client_id:id,client_name,redirect_uris:uris,token_endpoint_auth_method:"none"},201)
}
if(u.pathname==="/authorize"&&req.method==="GET"){
const q=u.searchParams,id=q.get("client_id")||"",r=q.get("redirect_uri")||"",ch=q.get("code_challenge")||"",scope=(q.get("scope")||"termux").trim(),c=await client(e,id),parts=scope.split(/\s+/);
if(!c||!c.redirect_uris.includes(r)||!safeURL(r)||q.get("response_type")!=="code"||!/^[A-Za-z0-9_-]{43,128}$/.test(ch)||q.get("code_challenge_method")!=="S256"||!parts.includes("termux")||parts.some(v=>!["termux","offline_access"].includes(v)))return J({error:"invalid_request"},400);
const fields={client_id:id,redirect_uri:r,challenge:ch,code_challenge_method:"S256",state:q.get("state")||"",scope};
const esc=v=>String(v).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const h=Object.entries(fields).map(([k,v])=>'<input type="hidden" name="'+esc(k)+'" value="'+esc(v)+'">').join("");
return new Response("<meta name=viewport content='width=device-width,initial-scale=1'><title>Authorize Termux MCP</title><style>body{font:16px system-ui;background:#101827;color:white;max-width:420px;margin:8vh auto;padding:22px}input,button{box-sizing:border-box;width:100%;padding:13px;margin:10px 0}input{background:#0b1220;color:white}button{background:#2563eb;color:white}</style><h2>Authorize Termux MCP</h2><p>Sign in to authorize this MCP client.</p><form method=post action=/authorize>"+h+"<input type=password name=password placeholder='Authorization password' required><button>Authorize</button></form>",{headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","x-frame-options":"DENY"}})
}
if(u.pathname==="/authorize"&&req.method==="POST"){
const x=await readOAuthBody(req),id=String(x.client_id||""),r=String(x.redirect_uri||""),ch=String(x.challenge||""),scope=String(x.scope||"termux").trim(),parts=scope.split(/\s+/),c=await client(e,id);
if(!c||!c.redirect_uris.includes(r)||!safeURL(r)||!ch||x.code_challenge_method!=="S256"||!parts.includes("termux")||parts.some(v=>!["termux","offline_access"].includes(v)))return J({error:"invalid_request"},400);
if(!await pw(e,x.password||""))return new Response("Wrong password",{status:401});
const code=RND(32);
await P(e,"tmx:code:"+await H(code),{client_id:id,redirect_uri:r,challenge:ch,scope,sub:"admin"},300);
const cb=new URL(r);cb.searchParams.set("code",code);if(x.state)cb.searchParams.set("state",String(x.state));
return Response.redirect(cb.toString(),302)
}
if(u.pathname==="/token"&&req.method==="POST"){
const x=await readOAuthBody(req);
if(x.grant_type==="refresh_token"){
const raw=await R(e,["GETDEL","tmx:refresh:"+await H(String(x.refresh_token||""))]);
if(!raw)return J({error:"invalid_grant"},400);
let d;try{d=JSON.parse(raw)}catch{return J({error:"invalid_grant"},400)}
if(!x.client_id||String(x.client_id)!==d.client_id)return J({error:"invalid_grant"},400);
return J(await tokens(e,d.client_id,d.sub||"admin",d.scope))
}
if(x.grant_type!=="authorization_code")return J({error:"unsupported_grant_type"},400);
const raw=await R(e,["GETDEL","tmx:code:"+await H(String(x.code||""))]);
if(!raw||!x.code_verifier)return J({error:"invalid_grant"},400);
let d;try{d=JSON.parse(raw)}catch{return J({error:"invalid_grant"},400)}
if(!x.client_id||String(x.client_id)!==d.client_id||d.redirect_uri!==x.redirect_uri||B(await crypto.subtle.digest("SHA-256",E.encode(String(x.code_verifier))))!==d.challenge)return J({error:"invalid_grant"},400);
return J(await tokens(e,d.client_id,d.sub||"admin",d.scope))
}
if(u.pathname==="/revoke"&&req.method==="POST"){
const x=await readOAuthBody(req),c=await verify(String(x.token||""),await key(e));
if(c?.typ==="access")await R(e,["SET","tmx:revoked:"+await H(c.client_id),"1","EX","31536000"]);
return J({revoked:true})
}
return null
}
export default {async fetch(req,e){const u=new URL(req.url);try{if(u.pathname==="/health")return J({ok:true,service:"termux-mcp-bridge",version:"0.1.0",upstash_configured:!!e.UPSTASH_REDIS_REST_TOKEN,password_configured:!!e.TERMUX_MCP_PASSWORD});if(u.pathname.startsWith("/device/"))return await device(req,e,u);const o=await oauth(req,e,u);if(o)return o;if(u.pathname==="/mcp"){
if(req.method==="GET"){
const who=await auth(req,e);
if(!who)return new Response("Unauthorized",{status:401,headers:{"www-authenticate":'Bearer resource_metadata="'+u.origin+'/.well-known/oauth-protected-resource/mcp"'}});
if(!(req.headers.get("accept")||"").includes("text/event-stream"))return new Response("GET /mcp requires Accept: text/event-stream",{status:405,headers:{"allow":"POST, GET"}});
let heartbeat;
const body=new ReadableStream({start(controller){
const send=value=>{try{controller.enqueue(E.encode(value))}catch{}};
send(": MCP stream connected\n\n");
send("event: message\ndata: "+JSON.stringify({jsonrpc:"2.0",method:"notifications/tools/list_changed"})+"\n\n");
heartbeat=setInterval(()=>send(": keepalive\n\n"),15000);
},cancel(){if(heartbeat)clearInterval(heartbeat)}});
return new Response(body,{status:200,headers:{"content-type":"text/event-stream; charset=utf-8","cache-control":"no-cache, no-transform","connection":"keep-alive","x-accel-buffering":"no"}})
}
if(req.method!=="POST")return new Response("POST only",{status:405});
const who=await auth(req,e);
if(!who)return new Response("Unauthorized",{status:401,headers:{"www-authenticate":'Bearer resource_metadata="'+u.origin+'/.well-known/oauth-protected-resource/mcp"'}});
const x=await req.json(),id=x.id??null,m=x.method,p=x.params||{};if(m==="initialize")return J({jsonrpc:"2.0",id,result:{protocolVersion:"2025-03-26",capabilities:{tools:{}},serverInfo:{name:"termux-mcp-bridge",version:"0.1.0"}}});if(m==="notifications/initialized")return new Response(null,{status:202});if(m==="ping")return J({jsonrpc:"2.0",id,result:{}});if(m==="tools/list")return J({jsonrpc:"2.0",id,result:{tools:TOOLS}});if(m==="tools/call"){try{return J({jsonrpc:"2.0",id,result:{content:[{type:"text",text:JSON.stringify(await callTool(String(p.name||""),p.arguments||{},who,e),null,2)}]}})}catch(err){return J({jsonrpc:"2.0",id,result:{isError:true,content:[{type:"text",text:String(err.message||err)}]}})}}return J({jsonrpc:"2.0",id,error:{code:-32601,message:"Method not found"}})}if(u.pathname==="/")return new Response("Termux MCP Bridge online. MCP endpoint: /mcp");return new Response("Not found",{status:404})}catch(err){return J({error:"internal_error",message:String(err.message||err)},500)}}};