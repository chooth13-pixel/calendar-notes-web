#!/usr/bin/env bash
# Use it as: npm run demo:publish

set -euo pipefail

cd "$(dirname "$0")/.." || exit 1

readonly build_dir="dist"
readonly pages_branch="gh-pages"

build_demo() {
  npm run build -- --mode demo
}

add_view_fallback() {
  local dir=$1
  # Reason: GitHub Pages serves 404.html for an address with no file, so a direct link to a view still opens the app.
  cp "$dir/index.html" "$dir/404.html"
}

commit_build() {
  local dir=$1
  git -C "$dir" init --quiet --initial-branch="$pages_branch"
  git -C "$dir" add --all
  # Reason: the fresh repo has no config of its own, so the commit takes this repo's author instead of a global one.
  git -C "$dir" -c user.name="$(git config user.name)" -c user.email="$(git config user.email)" commit --quiet --message "Publish the demo"
}

push_build() {
  local dir=$1
  git -C "$dir" push --force --quiet "$(git remote get-url origin)" "$pages_branch"
}

publish() {
  local copy
  copy=$(mktemp -d)
  cp -R "$build_dir/." "$copy"
  add_view_fallback "$copy"
  commit_build "$copy"
  push_build "$copy"
  rm -rf "$copy"
}

build_demo
publish
echo "Published the demo to the $pages_branch branch."
