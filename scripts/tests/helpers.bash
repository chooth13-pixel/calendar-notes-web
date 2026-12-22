# Reason: "run --separate-stderr" needs bats 1.5.0 or newer.
bats_require_minimum_version 1.5.0

load 'test_helper/bats-support/load'
load 'test_helper/bats-assert/load'

use_fakes() {
  # Reason: a pipeline that runs these tests passes on its own CLIFF, which names the real git-cliff, so it is cleared here.
  unset CLIFF
  export PATH="$BATS_TEST_DIRNAME/fakes:$PATH"
  export FAKE_LOG="$BATS_TEST_TMPDIR/calls.log"
  : > "$FAKE_LOG"
}

isolate_git() {
  export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
  export GIT_AUTHOR_NAME=Test GIT_AUTHOR_EMAIL=test@example.invalid
  export GIT_COMMITTER_NAME=Test GIT_COMMITTER_EMAIL=test@example.invalid
}

make_web_repo() {
  local dir=$1
  git init --quiet --initial-branch=main "$dir"
  mkdir "$dir/scripts"
  cp "$BATS_TEST_DIRNAME/../pipeline.sh" "$dir/scripts/"
  printf '#!/usr/bin/env bash\necho "commit-message.sh $*" >> "$FAKE_LOG"\n' > "$dir/scripts/commit-message.sh"
  chmod +x "$dir/scripts/commit-message.sh"
  printf '# Changelog\n' > "$dir/CHANGELOG.md"
  echo '{ "version": "0.2.0" }' > "$dir/package.json"
  git -C "$dir" add --all && git -C "$dir" commit --quiet --message "Start"
}

make_gitops_repo() {
  local dir=$1
  mkdir -p "$dir/scripts"
  printf '#!/usr/bin/env bash\necho "pin.sh $*" >> "$FAKE_LOG"\n[ "$1" = "--check" ] && exit "${FAKE_PIN_CHECK_RESULT:-0}"\nexit "${FAKE_PIN_RESULT:-0}"\n' > "$dir/scripts/pin.sh"
  chmod +x "$dir/scripts/pin.sh"
}

set_up_repos() {
  isolate_git
  export WEB="$BATS_TEST_TMPDIR/web" GITOPS_REPO="$BATS_TEST_TMPDIR/gitops"
  make_web_repo "$WEB"
  make_gitops_repo "$GITOPS_REPO"
}

tag_and_add_commit() {
  local version=$1
  git -C "$WEB" tag -a "v$version" -m "Version $version"
  git -C "$WEB" commit --quiet --allow-empty --message "Change after v$version"
}

set_package_version() {
  local version=$1
  echo "{ \"version\": \"$version\" }" > "$WEB/package.json"
  git -C "$WEB" diff --quiet || git -C "$WEB" commit --quiet --all --message "Set version $version"
}

stub_registry_answer() {
  local code=$1
  export FAKE_REGISTRY_ANSWER="$code"
}

stub_registry_versions() {
  local list
  list=$(printf '"%s",' "$@")
  [ $# -gt 0 ] || list=""
  export FAKE_REGISTRY_TAGS="{\"name\":\"calendar-notes-web\",\"tags\":[${list%,}]}"
}

stub_registry_fingerprint() {
  local fingerprint=$1
  export FAKE_REGISTRY_FINGERPRINT="$fingerprint"
}

new_branch_with_change() {
  local name=$1
  git -C "$WEB" switch --quiet -c "$name"
  echo "change" > "$WEB/change.txt"
  git -C "$WEB" add change.txt && git -C "$WEB" commit --quiet --message "Change on $name"
}

tag_current_commit() {
  local version=$1
  git -C "$WEB" tag -a "v$version" -m "Version $version"
}

move_main_past_branch() {
  local name
  name=$(git -C "$WEB" branch --show-current)
  git -C "$WEB" switch --quiet main && git -C "$WEB" commit --quiet --allow-empty --message "Later change on main"
  git -C "$WEB" switch --quiet "$name"
}

add_uncommitted_file() {
  echo "draft" > "$WEB/draft.txt"
}
