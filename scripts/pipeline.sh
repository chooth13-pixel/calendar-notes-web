#!/usr/bin/env bash

set -uo pipefail

readonly cliff="${CLIFF:-git-cliff}"
readonly registry="localhost:5001"
readonly app_image="calendar-notes-web"
readonly test_image="calendar-notes-web-e2e"
readonly app_name="web"
readonly gitops_repo="${GITOPS_REPO:-../calendar-notes-gitops}"
# Reason: naming the image types the registry may hold lets it answer about an image of any of these types.
readonly image_types="application/vnd.oci.image.index.v1+json, application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.list.v2+json, application/vnd.docker.distribution.manifest.v2+json"

# Reason: global, because end_run runs from a trap, which can't be handed arguments.
tagged_version=""
images_sent=no
# Reason: global, because send_test_version sets it and check_gitops_passed reads it after that call returns.
gitops_failed=no

fail_run() {
  local step_name=$1
  echo
  # Reason: bash lets a function see the local variables of its callers, so "current_stage", a local of run_stage, can be read here.
  echo "FAILED: $current_stage, at \"$step_name\". The run stops here."
  exit 1
}

step_header() {
  local name=$1
  echo
  echo "--- $name"
}

step() {
  local name=$1
  shift
  step_header "$name"
  "$@" || fail_run "$name"
}

run_stage() {
  local current_stage=$1 stage_function=$2
  local stage_start=$SECONDS
  printf '\n%s\n' "=== $current_stage"
  "$stage_function" "${@:3}"
  printf '\n%s\n' "PASSED: $current_stage ($((SECONDS - stage_start))s)"
}

newest_version_tag() {
  git tag "$@" --sort=-version:refname | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | head -n 1
}

package_major_minor() {
  node -p "require('./package.json').version.split('.').slice(0, 2).join('.')"
}

next_patch() {
  local tag=$1
  if [ -z "$tag" ]; then
    echo 0
  else
    local last_patch=${tag##*.}
    echo $((last_patch + 1))
  fi
}

report_version() {
  local last=$1 version=$2
  # Reason: the message goes to stderr (">&2"), so a caller that captures the output gets just the version.
  echo "Last version: ${last:-none}. This run's version: $version" >&2
  echo "$version"
}

next_version() {
  local base last
  base=$(package_major_minor) || return 1
  last=$(newest_version_tag --list "v$base.*")
  report_version "$last" "$base.$(next_patch "$last")"
}

commit_version() {
  newest_version_tag --points-at HEAD --list 'v*' | sed 's/^v//'
}

refuse_reused_version() {
  local name=$1 version=$2
  grep -q "\"$version\"" <<< "$(curl -sf "http://$registry/v2/$name/tags/list")" || return 0
  echo "The registry already has $name version $version. A version is never reused."
  return 1
}

push_or_untag() {
  local image=$1
  docker push "$image" && return 0
  docker image rm "$image" > /dev/null 2>&1
  return 1
}

push_image() {
  local name=$1 version=$2
  local image="$registry/$name:$version"
  refuse_reused_version "$name" "$version" || return 1
  docker tag "$name:build" "$image" && push_or_untag "$image"
}

build_image_id() {
  local name=$1
  docker image inspect --format '{{.Id}}' "$name:build" 2> /dev/null
}

free_version_tag() {
  [ -n "$tagged_version" ] || return 0
  git merge-base --is-ancestor "v$tagged_version" main 2> /dev/null && return 0
  git tag -d "v$tagged_version" > /dev/null && echo "Removed tag v$tagged_version, as main never held it, so the next run can use version $tagged_version again."
}

end_run() {
  local result=$?
  [ "$result" -eq 0 ] && return 0
  [ "$images_sent" = yes ] || docker image rm "$app_image:build" "$test_image:build" > /dev/null 2>&1
  free_version_tag
}

registry_fingerprint() {
  local name=$1 version=$2 fingerprint
  # Reason: each header line ends with a carriage return, which "tr" removes.
  fingerprint=$(curl -s -I -H "Accept: $image_types" "http://$registry/v2/$name/manifests/$version" | tr -d '\r' | sed -n 's/^[Dd]ocker-[Cc]ontent-[Dd]igest:[[:space:]]*//p' | head -n 1)
  [[ "$fingerprint" == sha256:* ]] && echo "$fingerprint" && return 0
  echo "The registry gave no fingerprint for $name version $version." >&2
  return 1
}

registry_status_code() {
  local name=$1 kind=$2 id=$3
  curl -s -o /dev/null -w '%{http_code}' -I -H "Accept: $image_types" "http://$registry/v2/$name/$kind/$id"
}

image_in_registry() {
  local name=$1 answers
  # Reason: both are asked, because the local image ID is the settings blob's fingerprint, or with Docker's containerd image store the manifest's.
  answers="$(registry_status_code "$name" blobs "$(build_image_id "$name")") $(registry_status_code "$name" manifests "$(build_image_id "$name")")"
  [[ "$answers" == *200* ]] && echo yes && return 0
  [ "$answers" = "404 404" ] && echo no && return 0
  echo "The registry could not say whether it holds $name (answers: $answers)." >&2
  return 1
}

image_line() {
  local label=$1 fingerprint=$2 known=$3
  [ "$known" = yes ] && echo "$label: Existing image reused (no cleanup needed)" && return 0
  echo "$label: $fingerprint (for cleanup purpose)"
}

untag_pushed_name() {
  local name=$1 version=$2
  docker image rm "$registry/$name:$version" > /dev/null || echo "The local name $registry/$name:$version stays."
  return 0
}

remove_previous_image() {
  local name=$1 previous=$2
  [ -z "$previous" ] || [ "$previous" = "$(build_image_id "$name")" ] || docker image rm "$previous" > /dev/null 2>&1
  return 0
}

send_test_version() {
  local version=$1 note=$2 fingerprint=$3
  "$gitops_repo/scripts/pin.sh" "$app_name" "$version" "$fingerprint" "$note" && return 0
  # Reason: pin.sh ends with 3 when the gitops pipeline failed, and check_gitops_passed then stops this run before main moves.
  [ $? -eq 3 ] && gitops_failed=yes && return 0
  echo "The test version was not sent. Version $version is in the registry, so the next run stops at the version check until its images are removed by hand."
  return 1
}

check_test_branch() {
  local name=$1
  [[ "$name" == test/* ]] && return 0
  echo "This run is on \"${name:-no branch}\", not a test branch. Put the change on a test/<name> branch (see README.md, Pipeline)."
  return 1
}

check_committed() {
  local changes
  changes=$(git status --porcelain)
  [ -z "$changes" ] && return 0
  printf '%s\n%s\n' "These files are not committed. Commit them on the test branch, or remove them, then run again:" "$changes"
  return 1
}

check_up_to_date() {
  git merge-base --is-ancestor main HEAD && return 0
  echo "main has moved since this branch began. Bring the branch up to date with main, which starts a fresh run."
  return 1
}

check_unversioned() {
  [ -z "$(commit_version)" ] && return 0
  echo "This commit already has version $(commit_version). Add a new commit to the test branch, such as an empty one, to run again."
  return 1
}

changelog_range_start() {
  local last
  last=$(git log -1 --format=%H --grep='^docs: changelog for ' HEAD)
  echo "${last:-main}"
}

write_changelog() {
  local heading=$1 section
  section=$("$cliff" --config cliff.toml --unreleased --tag "$heading" "$(changelog_range_start)..HEAD") || return 1
  section="${section:-## $heading}" awk '!done && /^## /{print ENVIRON["section"]; print ""; done=1} {print} END{if(!done){print ""; print ENVIRON["section"]}}' CHANGELOG.md > CHANGELOG.md.new && mv CHANGELOG.md.new CHANGELOG.md
}

add_changelog() {
  local heading=$1 version=$2
  write_changelog "$heading" || return 1
  git add CHANGELOG.md && git -c core.hooksPath=/dev/null commit --quiet --message "docs: changelog for $version" || return 1
  echo "CHANGELOG.md has a new section: $heading."
}

move_main() {
  # Reason: "git fetch . HEAD:main" only fast-forwards main, and refuses anything else.
  git fetch --quiet . HEAD:main || return 1
  echo "main is now at $(git rev-parse --short HEAD)."
}

drop_test_branch() {
  local name=$1
  # Reason: "git branch -d" deletes only a branch that main already holds, and refuses anything else.
  git switch --quiet main && git branch --quiet -d "$name" || return 1
  echo "Deleted branch $name. This folder is now on main."
}

pipeline_checks() {
  step "Lint and layout check of the shell scripts" env REQUIRE_SHELL_TOOLS=1 npm run --silent check:shell
  step "Secret scan of every commit" env REQUIRE_GITLEAKS=1 npm run --silent check:secrets
}

quick_checks() {
  step "Format check" npm run --silent format:check
  step "Type check" npm run --silent typecheck
  step "Lint and code analysis" npm run --silent lint
  step "Code reference check" npm run --silent docs:check
  step "Check the scan exceptions match the decisions" npm run --silent exceptions -- --check
  step "Security scan of the libraries" npm run --silent audit
  step "Script tests" env REQUIRE_BATS=1 npm run --silent test:scripts
}

unit_tests() {
  step "Unit tests with coverage" npm run --silent test
}

build_images() {
  local upgrade_day
  upgrade_day=$(date -u +%F)
  # Reason: without "--provenance=false", the build record holds the build time, so every build gets its own fingerprint, and removing a version from the registry would leave its image and layers behind.
  # Reason: "--pull" and UPGRADE_DAY bring in package fixes, which Docker's reuse of the old base and upgrade step would otherwise keep out.
  step "Build the image" docker build --provenance=false --pull --build-arg "UPGRADE_DAY=$upgrade_day" -t "$app_image:build" .
  trap end_run EXIT
  step "Build the test image" docker build --provenance=false --pull --build-arg "UPGRADE_DAY=$upgrade_day" -f e2e.Dockerfile -t "$test_image:build" .
}

keep_latest_images() {
  local version=$1 previous=$2 previous_test=$3
  untag_pushed_name "$app_image" "$version" && remove_previous_image "$app_image" "$previous"
  untag_pushed_name "$test_image" "$version" && remove_previous_image "$test_image" "$previous_test"
}

send_and_tidy() {
  local version=$1 previous=$2 previous_test=$3 note=$4 fingerprint=$5
  step_header "Describe the images" && echo "$note"
  # Reason: the test version goes after the tag, so one that fails still never lets the version be reused.
  step "Send the test version" send_test_version "$version" "$note" "$fingerprint"
  images_sent=yes
  step "Keep only the latest local images" keep_latest_images "$version" "$previous" "$previous_test"
  printf '\n%s\n' "Version $version is in the registry, with its test image, and its test version is in calendar-notes-gitops."
  step "Check calendar-notes-gitops's run passed" check_gitops_passed "$version"
}

check_gitops_passed() {
  local version=$1
  [ "$gitops_failed" = no ] && return 0
  echo "calendar-notes-gitops's run on version $version failed (see its WARNING line above), so main stays where it was. Once the cause is fixed, start this run again, such as with .githooks/start-pipeline on this branch, or with a new commit."
  return 1
}

fetch_fingerprint() {
  local name=$1 version=$2 fingerprint
  step_header "Ask the registry for the fingerprint of $name" >&2
  fingerprint=$(registry_fingerprint "$name" "$version") || return 1
  echo "Fingerprint: $fingerprint" >&2
  echo "$fingerprint"
}

describe_and_send() {
  local version=$1 previous=$2 previous_test=$3 known=$4 known_test=$5 fingerprint test_fingerprint
  # Reason: the fingerprints are captured, not stored globally, so a failure is checked here (see version_and_release).
  fingerprint=$(fetch_fingerprint "$app_image" "$version") || fail_run "Ask the registry for the fingerprint of $app_image"
  test_fingerprint=$(fetch_fingerprint "$test_image" "$version") || fail_run "Ask the registry for the fingerprint of $test_image"
  send_and_tidy "$version" "$previous" "$previous_test" "$(image_line "Web image" "$fingerprint" "$known")"$'\n'"$(image_line "Web e2e image" "$test_fingerprint" "$known_test")" "$fingerprint"
}

push_tag_and_send() {
  local version=$1 previous=$2 previous_test=$3 known=$4 known_test=$5
  # Reason: the push is needed even when the registry already holds the same image, because a pull needs its version tag.
  step "Push the image" push_image "$app_image" "$version"
  step "Push the test image" push_image "$test_image" "$version"
  step "Tag the commit" git tag -a "v$version" -m "Version $version"
  tagged_version=$version
  describe_and_send "$version" "$previous" "$previous_test" "$known" "$known_test"
}

check_registry_and_release() {
  local version=$1 previous=$2 previous_test=$3 known known_test
  step_header "Check whether the registry has the images"
  # Reason: the answers are captured before the push, because after the push the registry always holds them.
  { known=$(image_in_registry "$app_image") && known_test=$(image_in_registry "$test_image"); } || fail_run "Check whether the registry has the images"
  echo "Already in the registry: image $known, test image $known_test"
  push_tag_and_send "$version" "$previous" "$previous_test" "$known" "$known_test"
}

version_and_release() {
  local previous=$1 previous_test=$2 version
  step_header "Work out the version"
  # Reason: "$(...)" runs in a separate copy of the shell, where "exit" would end only that copy, so a failure is checked here.
  version=$(next_version) || fail_run "Work out the version"
  check_registry_and_release "$version" "$previous" "$previous_test"
}

build_stage() {
  local previous previous_test
  previous=$(build_image_id "$app_image")
  previous_test=$(build_image_id "$test_image")
  build_images
  version_and_release "$previous" "$previous_test"
}

branch_check() {
  local run_branch=$1
  step "Check it is a test branch" check_test_branch "$run_branch"
  step "Check everything is committed" check_committed
  step "Check main has not moved past it" check_up_to_date
  step "Check the commit has no version yet" check_unversioned
  step "Check the commit messages" ./scripts/commit-message.sh --range main..HEAD
  step "Check calendar-notes-gitops can take a test version" "$gitops_repo/scripts/pin.sh" --check
}

main_stage() {
  local run_branch=$1
  step "Add the changelog section" add_changelog "web $(commit_version) ($(date +%F))" "web $(commit_version)"
  step "Move main forward" move_main
  step "Delete the test branch" drop_test_branch "$run_branch"
}

check_stages() {
  run_stage "Stage 0: pipeline checks" pipeline_checks
  run_stage "Stage 1: quick checks" quick_checks
  run_stage "Stage 2: unit tests" unit_tests
}

run_stages() {
  local run_branch=$1
  run_stage "Branch check" branch_check "$run_branch"
  check_stages
  run_stage "Stage 3: build" build_stage
  run_stage "Move main" main_stage "$run_branch"
}

main() {
  local run_start=$SECONDS
  cd "$(dirname "$0")/.." || exit 1
  run_stages "$(git branch --show-current)"
  printf '\n%s\n' "Pipeline passed ($((SECONDS - run_start))s)."
}

# Reason: the run starts only when this file is run, not when the script tests load it with "source" to test its functions one at a time.
if [ "${BASH_SOURCE[0]}" = "$0" ]; then
  # Reason: without "trap ... INT", a tool that catches Ctrl-C and exits on its own, such as Trivy or Docker, could let the run carry on.
  trap 'exit 130' INT
  main
fi
