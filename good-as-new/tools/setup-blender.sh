#!/usr/bin/env bash
# Puts Blender, as a Python library, into good-as-new/.venv. Needs Python 3.13, about 1 GB of disk
# and, once, 430 MB from PyPI. Only for building models: the game itself never needs it.
#
#   tools/setup-blender.sh           does nothing if it's already there
#   tools/setup-blender.sh --again   throws the old one away first
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
venv="$here/.venv"

works() { "$1/bin/python" -c 'import bpy, numpy, PIL' >/dev/null 2>&1; }

if [[ "${1:-}" == --again ]]; then
  # In a worktree .venv may be a link to the main checkout's, which others use.
  if [[ -L "$venv" ]]; then rm "$venv"; else rm -rf "$venv"; fi
fi

if [[ -e "$venv" ]] && works "$venv"; then
  echo "Blender is already in $venv"
  exit 0
fi

# A worktree borrows from the main checkout instead of filling the disk once more.
main="$(git -C "$here" worktree list --porcelain | sed -n '1s/^worktree //p')/good-as-new/.venv"
if [[ "$main" != "$venv" && ! -e "$venv" ]] && [[ -d "$main" ]] && works "$main"; then
  ln -s "$main" "$venv"
  echo "Linked $venv to $main"
  exit 0
fi

python=''
for candidate in python3.13 python3; do
  if command -v "$candidate" >/dev/null && [[ "$("$candidate" -c 'import sys; print("%d.%d" % sys.version_info[:2])')" == 3.13 ]]; then
    python="$candidate"
    break
  fi
done
[[ -n "$python" ]] || { echo 'This version of Blender needs Python 3.13, which is not installed.' >&2; exit 1; }

"$python" -m venv "$venv"
"$venv/bin/python" -m pip install --quiet --disable-pip-version-check --only-binary :all: \
  bpy==5.3.1 numpy==2.5.3 pillow==13.0.0

if ! works "$venv"; then
  echo 'Installed, but it does not start:' >&2
  "$venv/bin/python" -c 'import bpy, numpy, PIL' >&2
  exit 1
fi
echo "Blender $("$venv/bin/python" -c 'import bpy; print(bpy.app.version_string)' | tail -1) is ready in $venv"
