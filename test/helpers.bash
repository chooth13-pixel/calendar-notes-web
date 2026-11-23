# Shared setup for the script tests: the bats helpers, the stand-in tools, and throwaway repos.

# "run --separate-stderr" needs bats 1.5.0 or newer.
bats_require_minimum_version 1.5.0

load 'test_helper/bats-support/load'
load 'test_helper/bats-assert/load'

# use_fakes: puts the stand-in tools in test/fakes first on this test's PATH, so the script calls them instead of the real docker, trivy, curl and npm. Each call is written to a log file. The change ends with the test.
use_fakes() {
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

# make_web_repo: makes a throwaway web repo with a copy of pipeline.sh and a package.json at version 0.2.0, on main with one commit.
# Use it as: make_web_repo "<folder>"
make_web_repo() {
  local dir=$1
  git init --quiet --initial-branch=main "$dir"
  cp "$BATS_TEST_DIRNAME/../pipeline.sh" "$dir/"
  echo '{ "version": "0.2.0" }' > "$dir/package.json"
  git -C "$dir" add --all && git -C "$dir" commit --quiet --message "Start"
}

# make_gitops_repo: makes a throwaway gitops repo whose base/kustomization.yaml pins web version 0.1.0, on main with one commit.
# Use it as: make_gitops_repo "<folder>"
make_gitops_repo() {
  local dir=$1
  git init --quiet --initial-branch=main "$dir"
  mkdir "$dir/base" && printf 'images:\n  - name: calendar-notes-web\n    newTag: 0.1.0\n' > "$dir/base/kustomization.yaml"
  git -C "$dir" add --all && git -C "$dir" commit --quiet --message "Start"
}

# set_up_repos: makes both throwaway repos side by side, and points the pipeline at the gitops one.
set_up_repos() {
  isolate_git
  export WEB="$BATS_TEST_TMPDIR/web" GITOPS_REPO="$BATS_TEST_TMPDIR/gitops"
  make_web_repo "$WEB"
  make_gitops_repo "$GITOPS_REPO"
}

## Values a test depends on, set in its Arrange section

# tag_version: tags the current commit of the throwaway web repo with the version, then adds an empty commit after it, so the commit the pipeline runs on has no version yet.
# Use it as: tag_version "<version>"
tag_version() {
  local version=$1
  git -C "$WEB" tag "v$version"
  git -C "$WEB" commit --quiet --allow-empty --message "Change after v$version"
}

# set_package_version: sets the version in the throwaway web repo's package.json, and commits it when it changed, so the folder stays clean.
# Use it as: set_package_version "<version>"
set_package_version() {
  local version=$1
  echo "{ \"version\": \"$version\" }" > "$WEB/package.json"
  git -C "$WEB" diff --quiet || git -C "$WEB" commit --quiet --all --message "Set version $version"
}

# set_pinned_version: sets the web version that the throwaway gitops repo's base/kustomization.yaml pins, and commits it when it changed, so the folder stays clean.
# Use it as: set_pinned_version "<version>"
set_pinned_version() {
  local version=$1
  printf 'images:\n  - name: calendar-notes-web\n    newTag: %s\n' "$version" > "$GITOPS_REPO/base/kustomization.yaml"
  git -C "$GITOPS_REPO" diff --quiet || git -C "$GITOPS_REPO" commit --quiet --all --message "Pin $version"
}

# stub_registry_answer: sets the answer code the stand-in registry gives when asked whether it holds an image: 200 when it does, 404 when it does not, anything else when it can't answer.
# Use it as: stub_registry_answer <code>
stub_registry_answer() {
  local code=$1
  export FAKE_REGISTRY_ANSWER="$code"
}

# stub_registry_versions: sets the web versions the stand-in registry lists. With no versions, it lists none.
# Use it as: stub_registry_versions "<version>" ...
stub_registry_versions() {
  local list
  list=$(printf '"%s",' "$@")
  [ $# -gt 0 ] || list=""
  export FAKE_REGISTRY_TAGS="{\"name\":\"calendar-notes-web\",\"tags\":[${list%,}]}"
}

# stub_digest: sets the registry fingerprint the stand-in docker gives a pushed image. An empty one means the image has none.
# Use it as: stub_digest "<fingerprint>"
stub_digest() {
  local digest=$1
  export FAKE_DIGEST="$digest"
}
