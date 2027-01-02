#!/data/data/com.termux/files/usr/bin/bash
set -u
source "$(dirname "$0")/../bin/termux-mcp"
failures=0
check() {
  local label="$1" expected="$2" actual="$3"
  if [[ "$expected" == "$actual" ]]; then printf 'PASS %s\n' "$label"; else printf 'FAIL %s (expected %s, got %s)\n' "$label" "$expected" "$actual"; failures=$((failures+1)); fi
}
check "pwd tier" "1" "$(tier_for pwd)"
check "rm tier" "2" "$(tier_for rm)"
check "python tier" "2" "$(tier_for python)"
check "python3 tier" "2" "$(tier_for python3)"
argv=(python "~/tiktok_cover.py")
expand_python_script_path
check "python tilde path expands without a shell" "$HOME/tiktok_cover.py" "${argv[1]}"
argv=(python "$HOME/tiktok_cover.py")
if local_validate "python ~/tiktok_cover.py" 2; then
  check "python script requires Tier 2 approval" "1" "1"
else
  check "python script requires Tier 2 approval" "1" "0"
fi
touch "$HOME/termux-mcp-policy-a.tmp" "$HOME/termux-mcp-policy-b.tmp"
argv=(rm -- termux-mcp-policy-a.tmp termux-mcp-policy-b.tmp)
if local_validate "rm -- termux-mcp-policy-a.tmp termux-mcp-policy-b.tmp" 2; then
  check "batch rm accepts two regular home files" "1" "1"
else
  check "batch rm accepts two regular home files" "1" "0"
fi
argv=(rm -rf termux-mcp-policy-a.tmp)
if local_validate "rm -rf termux-mcp-policy-a.tmp" 2; then
  check "recursive rm rejected locally" "0" "1"
else
  check "recursive rm rejected locally" "0" "0"
fi
argv=(rm -- ../termux-mcp-policy-a.tmp)
if local_validate "rm -- ../termux-mcp-policy-a.tmp" 2; then
  check "path traversal rejected locally" "0" "1"
else
  check "path traversal rejected locally" "0" "0"
fi
rm -f "$HOME/termux-mcp-policy-a.tmp" "$HOME/termux-mcp-policy-b.tmp"
check "git status tier" "1" "$(tier_for git status)"
check "git push rejected category" "BLOCK_GIT_UPLOAD" "$(tier_for git push)"
check "cat hard block" "0" "$(is_blocked cat; printf '%s' "$?")"
check "unknown command" "0" "$(tier_for unknown-binary)"
clear() { printf 'CLEAR'; }
check "clear screen and scrollback" $'CLEAR\e[3J' "$(clear_terminal)"
if grep -Fq 'clear_terminal || true' "$(dirname "$0")/../bin/termux-mcp" && grep -Fq 'Link Your Agent At:' "$(dirname "$0")/../bin/termux-mcp" && grep -Fq 'MCP_URL="${BASE}/mcp"' "$(dirname "$0")/../bin/termux-mcp"; then
  check "on clears terminal and displays the MCP URL" "1" "1"
if grep -Fq "Listener is already running (PID %s)" "$(dirname "$0")/../bin/termux-mcp" &&
   grep -Fq 'Link Your Agent At: %s\\n' "$(dirname "$0")/../bin/termux-mcp"; then
  check "on displays MCP URL when listener is already running" "1" "1"
else
  check "on displays MCP URL when listener is already running" "1" "0"
fi
else
  check "on clears terminal and displays the MCP URL" "1" "0"
fi
check "termux-mcp off tier" "2" "$(tier_for termux-mcp off)"
check "termux-mcp on is not agent-allowlisted" "0" "$(tier_for termux-mcp on)"
argv=(termux-mcp off)
if local_validate "termux-mcp off" 2; then
  check "exact listener stop command accepted" "1" "1"
else
  check "exact listener stop command accepted" "1" "0"
fi
argv=(termux-mcp on)
if local_validate "termux-mcp on" 2; then
  check "other termux-mcp controls rejected" "0" "1"
else
  check "other termux-mcp controls rejected" "0" "0"
fi
# Approval is plain yes/no and the request ID can be authorized from a second session.
native="$(dirname "$0")/../bin/termux-mcp"
worker="$(dirname "$0")/../worker/worker.js"
if grep -Fq 'Y %s' "$native" || grep -Fq 'challenge' "$native"; then
  check "challenge-code approval removed" "0" "1"
else
  check "challenge-code approval removed" "0" "0"
fi
if grep -Fq 'read -r -t 1 answer </dev/tty' "$native" &&
   grep -Fq 'y|yes)' "$native" &&
   grep -Fq 'n|no)' "$native"; then
  check "foreground approval accepts plain yes/no" "1" "1"
else
  check "foreground approval accepts plain yes/no" "1" "0"
fi
if grep -Fq 'authorize) do_authorize' "$native" &&
   grep -Fq 'termux-mcp authorize %s' "$native"; then
  check "second-session authorize command is available and request ID is displayed" "1" "1"
else
  check "second-session authorize command is available and request ID is displayed" "1" "0"
fi
if grep -Fq '/device/approval-status-shell' "$native" &&
   grep -Fq 'APPROVED FROM SECOND SESSION' "$native"; then
  check "listener observes second-session approval without blocking" "1" "1"
else
  check "listener observes second-session approval without blocking" "1" "0"
fi
if grep -Fq 'u.pathname==="/device/approval-status-shell"' "$worker" &&
   grep -Fq 'tmx:approval:"+id' "$worker"; then
  check "Worker exposes authenticated approval status" "1" "1"
else
  check "Worker exposes authenticated approval status" "1" "0"
fi
pid_line="$(grep -F 'PID_FILE' "$native" | grep -F 'printf' || true)"
if [[ "$pid_line" == *'$$'* ]]; then
  check "listener records its real process ID" "1" "1"
else
  check "listener records its real process ID" "1" "0"
fi
if grep -Fq 'approval_on_device_required' "$worker" &&
   ! grep -Fq 'name:"approve_command"' "$worker" &&
   ! grep -Fq 'if(n==="approve_command")' "$worker"; then
  check "Worker cannot approve Tier 2 commands from chat/tool calls" "1" "1"
else
  check "Worker cannot approve Tier 2 commands from chat/tool calls" "1" "0"
fi
if (( failures == 0 )); then printf 'All native policy checks passed.\n'; else printf '%s policy checks failed.\n' "$failures"; exit 1; fi
