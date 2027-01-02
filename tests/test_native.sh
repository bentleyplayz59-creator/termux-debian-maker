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
if grep -Fq 'APPROVE? y/N' "$(dirname "$0")/../bin/termux-mcp"; then
  check "no terminal-only approval prompt" "0" "1"
else
  check "no terminal-only approval prompt" "0" "0"
fi
if grep -Fq 'approved" != "YES"' "$(dirname "$0")/../bin/termux-mcp"; then
  check "Tier 2 fails closed without explicit yes" "1" "1"
else
  check "Tier 2 fails closed without explicit yes" "1" "0"
fi
if grep -Fq '"$0" __listener 2>&1 | tee -a "$LOG_FILE"' "$(dirname "$0")/../bin/termux-mcp"; then
  check "listener starts visibly in foreground" "1" "1"
else
  check "listener starts visibly in foreground" "1" "0"
fi
if grep -Fq 'tee -a "$out_file" <"$out_fifo"' "$(dirname "$0")/../bin/termux-mcp" && grep -Fq 'tee -a "$err_file" <"$err_fifo" >&2' "$(dirname "$0")/../bin/termux-mcp"; then
  check "stdout and stderr are streamed live through tee" "1" "1"
else
  check "stdout and stderr are streamed live through tee" "1" "0"
fi
if grep -Fq 'Command completed (code %s)' "$(dirname "$0")/../bin/termux-mcp" || grep -Fq "sed -n '1,160p' \"\$out_file\"" "$(dirname "$0")/../bin/termux-mcp"; then
  check "delayed post-command output replay removed" "0" "1"
else
  check "delayed post-command output replay removed" "0" "0"
fi
if grep -Fq 'mkfifo "$out_fifo" "$err_fifo"' "$(dirname "$0")/../bin/termux-mcp"; then
  check "separate live stdout and stderr pipes are created" "1" "1"
else
  check "separate live stdout and stderr pipes are created" "1" "0"
fi
if grep -Fq 'nohup "$0" __listener' "$(dirname "$0")/../bin/termux-mcp"; then
  check "background listener launch removed" "0" "1"
else
  check "background listener launch removed" "0" "0"
fi
if (( failures == 0 )); then printf 'All native policy checks passed.\n'; else printf '%s policy checks failed.\n' "$failures"; exit 1; fi

# Approval is handled through the MCP yes/no tool, never by reading listener stdin.
if grep -Fq 'read -r -p "APPROVE?' "$(dirname "$0")/../bin/termux-mcp"; then
  check "no terminal-only approval prompt" "0" "1"
else
  check "no terminal-only approval prompt" "0" "0"
fi
if grep -Fq 'approved" != "YES"' "$(dirname "$0")/../bin/termux-mcp"; then
  check "Tier 2 fails closed without explicit yes" "1" "1"
else
  check "Tier 2 fails closed without explicit yes" "1" "0"
fi

check "termux-mcp off is Tier 2" "2" "$(tier_for termux-mcp off)"
argv=(termux-mcp off)
if local_validate "termux-mcp off" 1; then
  check "termux-mcp off cannot bypass approval as Tier 1" "0" "1"
else
  check "termux-mcp off cannot bypass approval as Tier 1" "0" "0"
fi
if local_validate "termux-mcp off" 2; then
  check "termux-mcp off is accepted only as Tier 2" "1" "1"
else
  check "termux-mcp off is accepted only as Tier 2" "1" "0"
fi
if grep -Fq 'read -r -p "Approve this exact command? [y/N] " answer </dev/tty' "$(dirname "$0")/../bin/termux-mcp" &&
   grep -Fq 'n|no) approval_decision="no"' "$(dirname "$0")/../bin/termux-mcp" &&
   grep -Fq 'The request remains pending.' "$(dirname "$0")/../bin/termux-mcp"; then
  check "approval reads controlling terminal and waits for explicit y/n" "1" "1"
else
  check "approval reads controlling terminal and waits for explicit y/n" "1" "0"
fi
if grep -Fq '*) approval_decision="no"' "$(dirname "$0")/../bin/termux-mcp"; then
  check "blank or invalid input cannot auto-deny" "0" "1"
else
  check "blank or invalid input cannot auto-deny" "0" "0"
fi
if (( failures == 0 )); then printf 'All native policy checks passed.\\n'; else printf '%s policy checks failed.\\n' "$failures"; exit 1; fi
