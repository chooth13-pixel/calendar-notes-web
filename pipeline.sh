#!/usr/bin/env bash
#
# The calendar-notes-web pipeline. Stages run fastest first, and a failing stage stops the run.
#
#   Stage 0, pipeline checks: format check of this script.
#   Stage 1, quick checks:    format check, type check, lint with code analysis, security scan, script tests.
#   Stage 2, unit tests:      with a coverage report that never stops the run.
#   Stage 3, build:           the web image and a security scan of it, on the main branch only.
#                             A passing image gets the next version, and is pushed to the registry.
#                             The version is then sent to calendar-notes-gitops as a test version, with a line that says whether the registry already held the image. Only calendar-notes-web:build is kept on this machine.
#
# Its script conventions are in SCRIPTS.md.

########################
### Pipeline definitions
########################

# (-u) treat an unset variable as an error, and (-o pipefail) treat a chain of commands joined by "|" fail when any command in it fails.
set -uo pipefail

## Stages and steps

# fail_run: prints which step failed, and ends the whole run.
# "current_stage" is a local variable of run_stage. Bash lets a function see the local variables of the functions that called it, so every step inside a stage can read it.
# Use it as: fail_run "<step name>"
fail_run() {
  local step_name=$1
  echo
  echo "FAILED: $current_stage, at \"$step_name\". The run stops here."
  exit 1
}

# step_header: prints the name of the step that starts now.
# Use it as: step_header "<name>"
step_header() {
  local name=$1
  echo
  echo "--- $name"
}

# step: runs one step of a stage. A failing step ends the whole run.
# Use it as: step "<name>" <command> <arguments>
step() {
  # Keep the first argument as the step's name, visible only in this function.
  local name=$1
  # Drop the name from the arguments, so only the command is left.
  shift
  step_header "$name"
  # Run the command, and end the run when it fails.
  "$@" || fail_run "$name"
}

# run_stage: runs one stage, then prints its result and time.
# The stage's name and start time are local, so they end with the stage.
# "printf '\n%s\n'" prints an empty line, then the text.
# Use it as: run_stage "<name>" <stage function>
run_stage() {
  local current_stage=$1 stage_function=$2
  local stage_start=$SECONDS
  printf '\n%s\n' "=== $current_stage"
  "$stage_function"
  printf '\n%s\n' "PASSED: $current_stage ($((SECONDS - stage_start))s)"
}

## Versions

# The local image registry that the versioned image is pushed to.
readonly registry="localhost:5001"

# newest_version_tag: prints the newest plain version tag, such as v0.1.0, among the tags git lists.
# Use it as: newest_version_tag <options for "git tag">
newest_version_tag() {
  # Newest version first. The grep keeps only plain version tags, and "head" keeps the first one.
  git tag "$@" --sort=-version:refname | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | head -n 1
}

# version_base: prints the "major.minor" part of the version in package.json.
# Major and minor are set by hand in package.json, and its patch number is not used.
version_base() {
  node -p "require('./package.json').version.split('.').slice(0, 2).join('.')"
}

# next_patch: prints the patch number that comes after a tag, or 0 when there is no tag.
# Use it as: next_patch "<tag>"
next_patch() {
  local tag=$1
  if [ -z "$tag" ]; then
    echo 0
  else
    # "${tag##*.}" is the part after the last dot: the patch number.
    echo $((${tag##*.} + 1))
  fi
}

# report_version: shows the last and the new version, then prints only the new version.
# The message goes to stderr (">&2"), so a caller that captures the output gets just the version.
# Use it as: report_version "<last tag>" "<new version>"
report_version() {
  local last=$1 version=$2
  echo "Last version: ${last:-none}. This run's version: $version" >&2
  echo "$version"
}

# next_version: prints the version for this run.
# The patch number is one higher than the newest version tag in git for the same major and minor.
next_version() {
  local base last
  base=$(version_base) || return 1
  last=$(newest_version_tag --list "v$base.*")
  report_version "$last" "$base.$(next_patch "$last")"
}

# commit_version: prints the version that the current commit already has, without the "v". It prints nothing when the commit has none yet.
commit_version() {
  # "--points-at HEAD" lists only the tags on the current commit, and "sed" drops the leading "v".
  newest_version_tag --points-at HEAD --list 'v*' | sed 's/^v//'
}

## Image

# refuse_reused_version: fails when the registry already lists the version.
# A version is never reused.
# Use it as: refuse_reused_version "<version>"
refuse_reused_version() {
  local version=$1
  if curl -sf "http://$registry/v2/calendar-notes-web/tags/list" | grep -q "\"$version\""; then
    echo "The registry already has version $version. A version is never reused."
    return 1
  fi
}

# push_or_untag: pushes an image, and removes its name again when the push fails, so only calendar-notes-web:build is left to remove.
# Use it as: push_or_untag "<image>"
push_or_untag() {
  local image=$1
  docker push "$image" && return 0
  docker image rm "$image" > /dev/null 2>&1
  return 1
}

# push_image: gives the scanned image its versioned name and pushes it to the registry.
# Use it as: push_image "<version>"
push_image() {
  local version=$1
  local image="$registry/calendar-notes-web:$version"
  refuse_reused_version "$version" || return 1
  docker tag calendar-notes-web:build "$image" && push_or_untag "$image"
}

# build_image_id: prints the local image ID of calendar-notes-web:build, or nothing when there is none.
build_image_id() {
  docker image inspect --format '{{.Id}}' calendar-notes-web:build 2> /dev/null
}

# drop_failed_build: runs when the pipeline ends, once the image is built. When the run failed, it removes calendar-notes-web:build, so that name only ever stays for a build that was sent on. "$?" is the run's exit code, which is 0 only for a pass.
drop_failed_build() {
  local result=$?
  [ "$result" -eq 0 ] || docker image rm calendar-notes-web:build > /dev/null 2>&1
}

# registry_digest: prints the registry fingerprint (digest) of a pushed version, such as sha256:..., from local Docker.
# "RepoDigests" lists names such as localhost:5001/calendar-notes-web@sha256:..., and "sed" keeps the part after "@".
# Use it as: registry_digest "<version>"
registry_digest() {
  local version=$1
  docker image inspect --format '{{range .RepoDigests}}{{println .}}{{end}}' "$registry/calendar-notes-web:$version" | sed -n "s|^$registry/calendar-notes-web@||p" | head -n 1
}

# digest_line: prints the image line for a new image, which carries its registry fingerprint.
# Use it as: digest_line "<version>"
digest_line() {
  local version=$1 digest
  digest=$(registry_digest "$version")
  [ -n "$digest" ] && echo "Image: $digest" && return 0
  echo "No registry fingerprint was found for version $version." >&2
  return 1
}

# The image types the registry may hold. Naming them lets the registry answer about an image of any of these types.
readonly image_types="application/vnd.oci.image.index.v1+json, application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.list.v2+json, application/vnd.docker.distribution.manifest.v2+json"

# registry_answer: asks the registry whether it holds a file of calendar-notes-web by its fingerprint, and prints the answer code: 200 when it does, 404 when it does not, and anything else when it could not answer.
# Use it as: registry_answer "<blobs or manifests>" "<fingerprint>"
registry_answer() {
  local kind=$1 id=$2
  curl -s -o /dev/null -w '%{http_code}' -I -H "Accept: $image_types" "http://$registry/v2/calendar-notes-web/$kind/$id"
}

# image_in_registry: prints "yes" when the registry already holds the built image, and "no" when it does not. Docker's build cache gives a commit that leaves the built web image unchanged, such as a change to the end-to-end tests only, or an exact undo of a web image change, the same image as an earlier version. The local image ID is the fingerprint of the image's settings file (a blob) or, with Docker's containerd image store, of the image itself (a manifest), so both are asked. It fails when the registry cannot answer. It must run before the push.
image_in_registry() {
  local answers="$(registry_answer blobs "$(build_image_id)") $(registry_answer manifests "$(build_image_id)")"
  [[ "$answers" == *200* ]] && echo yes && return 0
  [ "$answers" = "404 404" ] && echo no && return 0
  echo "The registry could not say whether it holds the image (answers: $answers)." >&2
  return 1
}

# describe_image: prints the image line for the test version's commit, which calendar-notes-gitops's image cleanup reads. A new image gets its registry fingerprint, so a failed one can be removed by it. An image the registry already held is shared with an earlier version, so it says so, and image cleanup keeps it.
# Use it as: describe_image "<version>" "<yes or no: in the registry before the push>"
describe_image() {
  local version=$1 known=$2
  [ "$known" = yes ] && echo "Image already in the registry" && return 0
  digest_line "$version"
}

# tidy_local_images: keeps only calendar-notes-web:build on this machine. It removes the versioned name the push needed, and the previous build's image when this build made a new one. Docker refuses to remove an image that still has another name, such as one given by hand, so that one stays. Nothing here fails the run.
# Use it as: tidy_local_images "<version>" "<previous image ID>"
tidy_local_images() {
  local version=$1 previous=$2
  docker image rm "$registry/calendar-notes-web:$version" > /dev/null || echo "The local name $registry/calendar-notes-web:$version stays."
  [ -z "$previous" ] || [ "$previous" = "$(build_image_id)" ] || docker image rm "$previous" > /dev/null 2>&1
  return 0
}

## Manifest test version

# The folder of the calendar-notes-gitops repo, which receives the test version.
# It is the folder next to this one, unless GITOPS_REPO names another.
readonly gitops_repo="${GITOPS_REPO:-../calendar-notes-gitops}"

# has_gitops_main: fails when there is no calendar-notes-gitops repo with a main branch.
has_gitops_main() {
  # "git rev-parse --verify" succeeds only when the named branch exists.
  # "2>&1" hides git's own error line too, because the line below says it more clearly.
  if ! git -C "$gitops_repo" rev-parse --verify --quiet refs/heads/main > /dev/null 2>&1; then
    echo "No calendar-notes-gitops repo with a main branch at \"$gitops_repo\"."
    return 1
  fi
}

# test_branch_free: fails when calendar-notes-gitops already has the test branch.
# Use it as: test_branch_free "<test branch>"
test_branch_free() {
  local test_branch=$1
  if git -C "$gitops_repo" rev-parse --verify --quiet "refs/heads/$test_branch" > /dev/null; then
    echo "calendar-notes-gitops already has a branch named $test_branch."
    return 1
  fi
}

# gitops_clean: fails when the calendar-notes-gitops folder has uncommitted changes, because the test version is written in that folder.
gitops_clean() {
  [ -z "$(git -C "$gitops_repo" status --porcelain)" ] && return 0
  echo "The calendar-notes-gitops folder has uncommitted changes. Commit or remove them first."
  return 1
}

# gitops_ready: succeeds when calendar-notes-gitops can take the test branch.
# Use it as: gitops_ready "<test branch>"
gitops_ready() {
  local test_branch=$1
  has_gitops_main && gitops_clean && test_branch_free "$test_branch"
}

# check_one_newtag: fails unless the file names exactly one version, so the right line is the one that changes.
# Use it as: check_one_newtag "<file>"
check_one_newtag() {
  local file=$1
  # grep -c count lines
  if [ "$(grep -c 'newTag:' "$file")" != "1" ]; then
    echo "Expected exactly one \"newTag:\" line in base/kustomization.yaml."
    return 1
  fi
}

# set_new_tag: replaces what follows "newTag:" in the file with the version.
# Use it as: set_new_tag "<file>" "<version>"
set_new_tag() {
  local file=$1 version=$2
  # "-i.bak" edits the file in place and keeps a copy.
  # It is added so that it is compatible across platforms.
  # The copy is then removed, because nothing needs it.
  sed -i.bak -E "s/^([[:space:]]*newTag:[[:space:]]*).*/\1$version/" "$file" || return 1
  rm "$file.bak"
}

# commit_test_version: commits the changed version in the calendar-notes-gitops folder, with the image line as the message's body.
# The commit starts calendar-notes-gitops's own pipeline through its git hooks, and waits for it. Its result does not change this commit's result.
# Use it as: commit_test_version "<version>" "<image line>"
commit_test_version() {
  local version=$1 note=$2
  # "git diff --quiet" succeeds when nothing changed, which means main already has this version.
  if git -C "$gitops_repo" diff --quiet; then
    echo "The main branch of calendar-notes-gitops already has this version ($version)."
    return 1
  fi
  git -C "$gitops_repo" commit --quiet --all --message "Pin web version $version" --message "$note"
}

# write_test_version: makes the test branch in the calendar-notes-gitops folder and commits the version on it.
# Use it as: write_test_version "<test branch>" "<version>" "<image line>"
write_test_version() {
  local test_branch=$1 version=$2 note=$3
  # The file in calendar-notes-gitops that names the web version to run.
  local file="$gitops_repo/base/kustomization.yaml"
  # "git switch -c" makes the new branch and moves the folder onto it, and "main" is the branch it starts from.
  git -C "$gitops_repo" switch --quiet -c "$test_branch" main || return 1
  check_one_newtag "$file" && set_new_tag "$file" "$version" && commit_test_version "$version" "$note"
}

# discard_test_version: a test version that could not be written leaves nothing behind: the folder goes back to where it was, and the branch is deleted.
# "git checkout --force -" goes back to the branch or commit the folder was on before, and throws away the half-written change. It runs only when the folder reached the test branch.
# It always fails, because the test version was not sent.
# Use it as: discard_test_version "<test branch>" "<version>"
discard_test_version() {
  local test_branch=$1 version=$2
  [ "$(git -C "$gitops_repo" branch --show-current)" != "$test_branch" ] || git -C "$gitops_repo" checkout --quiet --force -
  git -C "$gitops_repo" branch --quiet -D "$test_branch" 2> /dev/null
  echo "The test version was not sent. Image $version is in the registry, and a new test version needs a new commit."
  return 1
}

# place_test_version: writes the test version, or discards it when writing fails.
# Use it as: place_test_version "<test branch>" "<version>" "<image line>"
place_test_version() {
  local test_branch=$1 version=$2 note=$3
  if write_test_version "$test_branch" "$version" "$note"; then
    echo "Sent: branch $test_branch in calendar-notes-gitops."
  else
    discard_test_version "$test_branch" "$version"
  fi
}

# send_test_version: sends the version to calendar-notes-gitops as a test version.
# The test version is one commit on its own branch, such as test/web-0.1.0, made from the main branch in the calendar-notes-gitops folder.
# This script does not change that main branch or the promoted desired state. calendar-notes-gitops's own run moves its main when the tests pass.
# Use it as: send_test_version "<version>" "<image line>"
send_test_version() {
  local version=$1 note=$2
  local test_branch="test/web-$version"
  gitops_ready "$test_branch" || return 1
  place_test_version "$test_branch" "$version" "$note"
}

## Stage 3 decision

# commit_skip_reason: prints why this commit gets no new version, or nothing when it can get one.
commit_skip_reason() {
  # A version must match one commit, so none is given out while this folder has uncommitted changes.
  # "git status --porcelain" prints one line per changed file, and nothing when all is committed.
  if [ -n "$(git status --porcelain)" ]; then
    echo "This folder has uncommitted changes, and a version must match a commit."
  # One version per commit: a new image needs a new commit.
  elif [ -n "$(commit_version)" ]; then
    echo "This commit already has version $(commit_version), and a new version needs a new commit."
  fi
}

# build_skip_reason: prints why stage 3 is skipped, or nothing when it should run.
# It only decides, and changes nothing.
# Use it as: build_skip_reason "<branch>"
build_skip_reason() {
  local run_branch=$1
  if [ "$run_branch" != "main" ]; then
    echo "It runs only on the main branch, and this branch is \"$run_branch\"."
  else
    commit_skip_reason
  fi
}

## Stages

pipeline_checks() {
  step "Format check of the pipeline" npm run --silent format:check:pipeline
}

# "--silent" hides npm's own extra lines.
# The format check goes first because it is the cheapest check.
quick_checks() {
  step "Format check" npm run --silent format:check
  step "Type check" npm run --silent typecheck
  step "Lint and code analysis" npm run --silent lint
  step "Security scan of the libraries" npm run --silent audit
  step "Script tests" npm run --silent test:scripts
}

unit_tests() {
  step "Unit tests with coverage" npm run --silent test
}

# image_steps: builds the image and scans it.
# Once the image is built, a run that fails from then on removes it (see drop_failed_build).
image_steps() {
  # "--provenance=false" leaves out the build record that Docker attaches by default. The record holds the build time, so with it every build gets its own fingerprint, and removing a version from the registry would leave its image and layers behind.
  step "Build the image" docker build --provenance=false -t calendar-notes-web:build .
  trap drop_failed_build EXIT
  # The scan runs twice, because one Trivy run cannot show every finding and stop on only some of them.
  # "--scanners vuln" looks only for known security problems, and "--exit-code" is what Trivy returns when it finds any.
  # First pass: show the lower findings. It never stops the run.
  step "Scan the image, lower findings" trivy image --scanners vuln --severity UNKNOWN,LOW,MEDIUM --exit-code 0 calendar-notes-web:build
  # Second pass: a high or critical finding stops the run.
  step "Scan the image, high and critical findings" trivy image --scanners vuln --severity HIGH,CRITICAL --exit-code 1 calendar-notes-web:build
}

# finish_release: sends the test version, then keeps only calendar-notes-web:build on this machine.
# Use it as: finish_release "<version>" "<previous image ID>" "<image line>"
finish_release() {
  local version=$1 previous=$2 note=$3
  # The test version goes after the tag, so one that fails still never lets the version be reused.
  step "Send the test version" send_test_version "$version" "$note"
  step "Keep only the latest local image" tidy_local_images "$version" "$previous"
  printf '\n%s\n' "Version $version is in the registry, and its test version is in calendar-notes-gitops."
}

# send_described: works out the image line, shows it, then finishes the release.
# The line is captured, not stored globally, so a failure is checked here (see versioned_release).
# Use it as: send_described "<version>" "<previous image ID>" "<yes or no: in the registry before the push>"
send_described() {
  local version=$1 previous=$2 known=$3 note
  step_header "Describe the image"
  note=$(describe_image "$version" "$known") || fail_run "Describe the image"
  echo "$note"
  finish_release "$version" "$previous" "$note"
}

# release_steps: pushes the scanned image, tags the commit, then describes the image and sends the test version.
# Use it as: release_steps "<version>" "<previous image ID>" "<yes or no: in the registry before the push>"
release_steps() {
  local version=$1 previous=$2 known=$3
  # push is still needed even if identical previous image exists in the registry because pull will need it's version tag
  step "Push the image" push_image "$version"
  step "Tag the commit" git tag "v$version"
  send_described "$version" "$previous" "$known"
}

# checked_release: asks the registry whether it already holds the image, then releases it.
# The answer is captured before the push, because after the push the registry always holds it.
# Use it as: checked_release "<version>" "<previous image ID>"
checked_release() {
  local version=$1 previous=$2 known
  step_header "Check whether the registry has the image"
  known=$(image_in_registry) || fail_run "Check whether the registry has the image"
  echo "Already in the registry: $known"
  release_steps "$version" "$previous" "$known"
}

# versioned_release: works out the version, then releases the image.
# Use it as: versioned_release "<previous image ID>"
versioned_release() {
  local previous=$1 version
  step_header "Work out the version"
  # The version is captured, not stored globally. "$(...)" runs in a separate copy of the shell, where "exit" would end only that copy, so a failure is checked here instead.
  version=$(next_version) || fail_run "Work out the version"
  checked_release "$version" "$previous"
}

# build_stage: notes the build before, so it can be removed once a new image is sent, builds and scans the new one, then releases it.
build_stage() {
  local previous
  previous=$(build_image_id)
  image_steps
  versioned_release "$previous"
}

######################
### Pipeline execution
######################

# check_stages: runs the stages that every run has, on any branch.
check_stages() {
  run_stage "Stage 0: pipeline checks" pipeline_checks
  run_stage "Stage 1: quick checks" quick_checks
  run_stage "Stage 2: unit tests" unit_tests
}

# build_or_skip: runs stage 3, or says why it is skipped. Stage 3 runs only on main.
# Use it as: build_or_skip "<branch>"
build_or_skip() {
  local run_branch=$1 skip_reason
  skip_reason=$(build_skip_reason "$run_branch")
  [ -z "$skip_reason" ] || { printf '\n%s\n' "SKIPPED: Stage 3: build. $skip_reason" && return 0; }
  run_stage "Stage 3: build" build_stage
}

# main: runs the pipeline from the folder this script lives in, so it works from any folder.
# "run_start" remembers when the run started. SECONDS is bash's built-in timer.
main() {
  local run_start=$SECONDS
  cd "$(dirname "$0")" || exit 1
  check_stages
  build_or_skip "$(git branch --show-current)"
  printf '\n%s\n' "Pipeline passed ($((SECONDS - run_start))s)."
}

# The run starts only when this file is run, not when the script tests load it with "source" to test its functions one at a time.
if [ "${BASH_SOURCE[0]}" = "$0" ]; then
  main
fi
