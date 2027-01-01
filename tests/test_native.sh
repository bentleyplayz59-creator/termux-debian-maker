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
check "git status tier" "1" "$(tier_for git status)"
check "git push rejected category" "BLOCK_GIT_UPLOAD" "$(tier_for git push)"
check "cat hard block" "0" "$(is_blocked cat; printf '%s' "$?")"
check "unknown command" "0" "$(tier_for unknown-binary)"
clear() { printf 'CLEAR'; }
check "clear screen and scrollback" $'CLEAR\e[3J' "$(clear_terminal)"
if (( failures == 0 )); then printf 'All native policy checks passed.\n'; else printf '%s policy checks failed.\n' "$failures"; fi
