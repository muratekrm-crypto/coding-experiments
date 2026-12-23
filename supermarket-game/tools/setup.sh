#!/bin/sh
# Makes this checkout ready to work in: the installed packages stay in the main checkout, worktrees link to them.
# Run it once in every new checkout. Running it again does no harm.
set -eu
cd "$(dirname "$0")/.."

main="$(git worktree list --porcelain | sed -n '1s/^worktree //p')"
here="$(git rev-parse --show-toplevel)"
folder="$(git rev-parse --show-prefix)"
packages="$main/${folder}node_modules"

if [ "$main" = "$here" ]; then
  # Only if something is missing or the list of packages has changed since.
  [ node_modules/.package-lock.json -nt package-lock.json ] || npm ci
  echo "Ready."
  exit
fi

if [ -d node_modules ] && [ ! -L node_modules ]; then
  echo "Ready: this checkout has packages of its own."
  exit
fi
if [ ! -d "$packages" ]; then
  echo "No packages in $main/$folder yet. Run 'sh tools/setup.sh' there first." >&2
  exit 1
fi
ln -sfn "$packages" node_modules
if ! cmp -s package-lock.json "$main/${folder}package-lock.json"; then
  echo "Careful: package-lock.json differs from the one the linked packages were installed from." >&2
fi
echo "Ready: linked to $packages"
