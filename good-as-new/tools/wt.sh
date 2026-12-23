#!/usr/bin/env bash
# One git worktree per task, so several people can build side by side.
#
#   tools/wt.sh new <id>            worktree at $GAN_WT/<id> on the new branch gan/<id>
#   tools/wt.sh rm <id> [--force]   remove the worktree and its branch
#   tools/wt.sh ls                  list them
#
# `new` branches off whatever the checkout this script lies in has checked out.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
base="${GAN_WT:-/tmp/claude-0/s/652568127980/scratchpad/wt}"
# Git lists the main checkout first, also when asked from inside a worktree.
main="$(git -C "$here" worktree list --porcelain | sed -n '1s/^worktree //p')"

die() { echo "wt: $*" >&2; exit 1; }

usage() { sed -n '4,6s/^# *//p' "${BASH_SOURCE[0]}" >&2; exit 2; }

check_id() {
  [[ "$1" =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ && "$1" != *..* && "$1" != *.lock && "$1" != *. ]] ||
    die "'$1' can't be used as an id"
}

# Points <worktree>/good-as-new/<name> at the installed copy, so nothing is installed twice.
link() {
  local tree="$1" name="$2" from
  for from in "$main/good-as-new/$name" "$here/$name"; do
    if [[ -d "$from" ]]; then
      ln -s "$(cd "$from" && pwd -P)" "$tree/good-as-new/$name"
      return
    fi
  done
  return 1
}

new() {
  local id="$1" tree="$base/$1"
  [[ ! -e "$tree" ]] || die "$tree already exists"
  mkdir -p "$base"
  git -C "$here" worktree add -q -b "gan/$id" "$tree" HEAD
  link "$tree" node_modules || echo "wt: no node_modules to link; run 'npm ci' in $main/good-as-new first" >&2
  link "$tree" .venv || true
  echo "$tree"
}

remove() {
  local id="$1" force="$2" tree="$base/$1" branch="gan/$1"
  if [[ -e "$tree" ]]; then
    [[ "$(git -C "$tree" branch --show-current)" == "$branch" ]] || die "$tree is not on $branch"
    if [[ -z "$force" && -n "$(git -C "$tree" status --porcelain)" ]]; then
      git -C "$tree" status --short >&2
      die "$tree has uncommitted changes; use --force to throw them away"
    fi
  elif ! git -C "$main" show-ref -q --verify "refs/heads/$branch"; then
    die "there is no worktree $tree and no branch $branch"
  fi
  # Deleting the branch would lose commits that no other branch has.
  if [[ -z "$force" ]]; then
    local lost
    lost="$(git -C "$main" log --oneline "$branch" --not --exclude="$branch" --branches)"
    [[ -z "$lost" ]] || die "$branch has commits that are merged nowhere; use --force to throw them away"$'\n'"$lost"
  fi
  [[ ! -e "$tree" ]] || git -C "$main" worktree remove --force "$tree"
  git -C "$main" worktree prune
  git -C "$main" branch -q -D "$branch"
  echo "removed $id"
}

list() {
  git -C "$here" worktree list --porcelain | awk '
    /^worktree / { tree = substr($0, 10) }
    /^branch refs\/heads\/gan\// { print substr($0, 23) "\t" tree }'
}

case "${1:-}" in
  new) [[ $# -eq 2 ]] || usage; check_id "$2"; new "$2" ;;
  rm)
    [[ $# -eq 2 || ( $# -eq 3 && "$3" == --force ) ]] || usage
    check_id "$2"; remove "$2" "${3:-}" ;;
  ls) [[ $# -eq 1 ]] || usage; list ;;
  *) usage ;;
esac
