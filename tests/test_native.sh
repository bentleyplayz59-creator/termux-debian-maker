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
