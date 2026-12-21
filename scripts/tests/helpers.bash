# Shared setup for the script tests: the bats helpers, the mock tools, and throwaway repos.

# Reason: "run --separate-stderr" needs bats 1.5.0 or newer.
bats_require_minimum_version 1.5.0

load 'test_helper/bats-support/load'
load 'test_helper/bats-assert/load'

# use_fakes: puts the mock tools in scripts/tests/fakes first on this test's PATH, so the script calls them instead of the real docker, curl and npm. Each call is written to a log file. The change ends with the test.
use_fakes() {
  # Reason: a pipeline that runs these tests passes on its own CLIFF, which names the real git-cliff, so it is cleared here.
  unset CLIFF
  export PATH="$BATS_TEST_DIRNAME/fakes:$PATH"
  export FAKE_LOG="$BATS_TEST_TMPDIR/calls.log"
  : > "$FAKE_LOG"
}

# isolate_git: git ignores this machine's own git settings, such as hooks, and commits under a test name.
isolate_git() {
  export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
  export GIT_AUTHOR_NAME=Test GIT_AUTHOR_EMAIL=test@example.invalid
  export GIT_COMMITTER_NAME=Test GIT_COMMITTER_EMAIL=test@example.invalid
}

# make_web_repo: makes a throwaway web repo with a copy of pipeline.sh, a mock scripts/commit-message.sh and a package.json at version 0.2.0, on main with one commit. The mock commit-message.sh records its call and passes, so the tests' own commit messages need no type. A CHANGELOG.md with only its title gives the changelog step a file to add to.
# Use it as: make_web_repo "<folder>"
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

# make_gitops_repo: makes a throwaway gitops folder whose pin.sh is a mock: it records its call in the log, and ends with FAKE_PIN_RESULT, or 0 when it is not set. Called with --check, it ends with FAKE_PIN_CHECK_RESULT, or 0 when it is not set.
# Use it as: make_gitops_repo "<folder>"
make_gitops_repo() {
  local dir=$1
  mkdir -p "$dir/scripts"
  printf '#!/usr/bin/env bash\necho "pin.sh $*" >> "$FAKE_LOG"\n[ "$1" = "--check" ] && exit "${FAKE_PIN_CHECK_RESULT:-0}"\nexit "${FAKE_PIN_RESULT:-0}"\n' > "$dir/scripts/pin.sh"
  chmod +x "$dir/scripts/pin.sh"
}

# set_up_repos: makes both throwaway repos side by side and points the pipeline at the gitops one.
set_up_repos() {
  isolate_git
  export WEB="$BATS_TEST_TMPDIR/web" GITOPS_REPO="$BATS_TEST_TMPDIR/gitops"
  make_web_repo "$WEB"
  make_gitops_repo "$GITOPS_REPO"
}

## Values a test depends on, set in its Arrange section

# tag_version: tags the current commit of the throwaway web repo with the version, as an annotated tag like the pipeline makes, then adds an empty commit after it, so the commit the pipeline runs on has no version yet.
# Use it as: tag_version "<version>"
tag_version() {
  local version=$1
  git -C "$WEB" tag -a "v$version" -m "Version $version"
  git -C "$WEB" commit --quiet --allow-empty --message "Change after v$version"
}

# set_package_version: sets the version in the throwaway web repo's package.json, and commits it when it changed, so the folder stays clean.
# Use it as: set_package_version "<version>"
set_package_version() {
  local version=$1
  echo "{ \"version\": \"$version\" }" > "$WEB/package.json"
  git -C "$WEB" diff --quiet || git -C "$WEB" commit --quiet --all --message "Set version $version"
}

# stub_registry_answer: sets the answer code the mock registry gives when asked whether it holds an image:
# - 200 when it does
# - 404 when it does not
# - anything else when it can't answer
# Use it as: stub_registry_answer <code>
stub_registry_answer() {
  local code=$1
  export FAKE_REGISTRY_ANSWER="$code"
}

# stub_registry_versions: sets the web versions the mock registry lists. With no versions, it lists none.
# Use it as: stub_registry_versions "<version>" ...
stub_registry_versions() {
  local list
  list=$(printf '"%s",' "$@")
  [ $# -gt 0 ] || list=""
  export FAKE_REGISTRY_TAGS="{\"name\":\"calendar-notes-web\",\"tags\":[${list%,}]}"
}

# stub_registry_fingerprint: sets the fingerprint the mock registry gives for a version's manifest. An empty one means the registry sends none.
# Use it as: stub_registry_fingerprint "<fingerprint>"
stub_registry_fingerprint() {
  local fingerprint=$1
  export FAKE_REGISTRY_FINGERPRINT="$fingerprint"
}

# set_branch: makes a branch from the current commit of the throwaway web repo, with one commit that adds a file, and leaves the repo on it.
# Use it as: set_branch "<branch>"
set_branch() {
  local name=$1
  git -C "$WEB" switch --quiet -c "$name"
  echo "change" > "$WEB/change.txt"
  git -C "$WEB" add change.txt && git -C "$WEB" commit --quiet --message "Change on $name"
}

# tag_current_commit: tags the current commit of the throwaway web repo with the version, as the pipeline does, as if an earlier run tagged it and then failed.
# Use it as: tag_current_commit "<version>"
tag_current_commit() {
  local version=$1
  git -C "$WEB" tag -a "v$version" -m "Version $version"
}

# move_main_past_branch: commits on main after the current branch began, then switches back to that branch, so main has moved since it began.
move_main_past_branch() {
  local name
  name=$(git -C "$WEB" branch --show-current)
  git -C "$WEB" switch --quiet main && git -C "$WEB" commit --quiet --allow-empty --message "Later change on main"
  git -C "$WEB" switch --quiet "$name"
}

# add_uncommitted_file: leaves a file in the throwaway web repo that is not committed.
add_uncommitted_file() {
  echo "draft" > "$WEB/draft.txt"
}
