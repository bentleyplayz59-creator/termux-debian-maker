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
# Approval must be visible on the controlling terminal and require a fresh challenge.
native="$(dirname "$0")/../bin/termux-mcp"
worker="$(dirname "$0")/../worker/worker.js"
if grep -Fq 'read -r -p "Approve this exact command?' "$native"; then
  check "old bare-y approval prompt removed" "0" "1"
else
  check "old bare-y approval prompt removed" "0" "0"
fi
if grep -Fq 'To approve, type exactly: Y %s' "$native" &&
   grep -Fq 'answer </dev/tty' "$native" &&
   grep -Fq '"y $challenge"|"yes $challenge"' "$native"; then
  check "fresh challenge is displayed and required on controlling terminal" "1" "1"
else
  check "fresh challenge is displayed and required on controlling terminal" "1" "0"
fi
if grep -Fq 'y|yes)' "$native"; then
  check "bare Y cannot approve" "0" "1"
else
  check "bare Y cannot approve" "0" "0"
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
