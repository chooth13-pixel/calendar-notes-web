#!/usr/bin/env bash
#
# The reminder-web pipeline. Stages run fastest first, and a failing stage stops the run.
#
#   Stage 0, pipeline checks: format check of this script.
#   Stage 1, quick checks:    format check, type check, lint with code analysis, security scan.
#   Stage 2, unit tests:      with a coverage report that never stops the run.
#   Stage 3, build:           the web image and a security scan of it, on the main branch only.
#                             A passing image gets the next version, and is pushed to the registry.
#                             The version is then sent to reminder-manifest as a test version.
#
# Each function's body has five lines of code or fewer, so each one does a single job.
# A function's first line names its arguments, such as "local version=$1".
# No function changes a global variable. Values set at the top level are read-only, and everything else is passed as an argument or kept in a function's local variables.

########################
### Pipeline definitions
########################

# (-u) treat an unset variable as an error, and (-o pipefail) treat a chain of commands joined by "|" fail when any command in it fails.
set -uo pipefail

# Move to the folder this script lives in, so it works from any folder.
cd "$(dirname "$0")"

# Remember when the run started. SECONDS is bash's built-in timer.
# "readonly" makes bash refuse any later change to the value.
readonly run_start=$SECONDS

# The branch this run checks. Stage 3 runs only on main.
readonly branch=$(git branch --show-current)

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
  if curl -sf "http://$registry/v2/reminder-web/tags/list" | grep -q "\"$version\""; then
    echo "The registry already has version $version. A version is never reused."
    return 1
  fi
}

# push_image: gives the scanned image its versioned name and pushes it to the registry.
# Use it as: push_image "<version>"
push_image() {
  local version=$1
  local image="$registry/reminder-web:$version"
  refuse_reused_version "$version" || return 1
  docker tag reminder-web:build "$image" && docker push "$image"
}

## Manifest test version

# The folder of the reminder-manifest repo, which receives the test version.
# It is the folder next to this one, unless MANIFEST_REPO names another.
readonly manifest_repo="${MANIFEST_REPO:-../reminder-manifest}"

# has_manifest_main: fails when there is no reminder-manifest repo with a main branch.
has_manifest_main() {
  # "git rev-parse --verify" succeeds only when the named branch exists.
  # "2>&1" hides git's own error line too, because the line below says it more clearly.
  if ! git -C "$manifest_repo" rev-parse --verify --quiet refs/heads/main > /dev/null 2>&1; then
    echo "No reminder-manifest repo with a main branch at \"$manifest_repo\"."
    return 1
  fi
}

# test_branch_free: fails when reminder-manifest already has the test branch.
# Use it as: test_branch_free "<test branch>"
test_branch_free() {
  local test_branch=$1
  if git -C "$manifest_repo" rev-parse --verify --quiet "refs/heads/$test_branch" > /dev/null; then
    echo "reminder-manifest already has a branch named $test_branch."
    return 1
  fi
}

# manifest_ready: succeeds when reminder-manifest can take the test branch.
# Use it as: manifest_ready "<test branch>"
manifest_ready() {
  local test_branch=$1
  has_manifest_main && test_branch_free "$test_branch"
}

# check_one_newtag: fails unless the file names exactly one version, so the right line is the one that changes.
# Use it as: check_one_newtag "<file>"
check_one_newtag() {
  local file=$1
  # grep -c count lines
  if [ "$(grep -c 'newTag:' "$file")" != "1" ]; then
    echo "Expected exactly one \"newTag:\" line in prod/kustomization.yaml."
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

# commit_test_version: commits the changed version in the temporary folder.
# Use it as: commit_test_version "<temporary folder>" "<version>"
commit_test_version() {
  local folder=$1 version=$2
  # "git diff --quiet" succeeds when nothing changed, which means main already has this version.
  if git -C "$folder" diff --quiet; then
    echo "The main branch of reminder-manifest already has this version ($version)."
    return 1
  fi
  git -C "$folder" commit --quiet --all --message "Offer web version $version for testing"
}

# write_test_version: makes the test branch in a temporary folder and commits the version on it.
# Use it as: write_test_version "<test branch>" "<temporary folder>" "<version>"
write_test_version() {
  local test_branch=$1 folder=$2 version=$3
  # The file in reminder-manifest that names the web version to run.
  local file="$folder/prod/kustomization.yaml"
  # "git worktree add" shows a branch in a second folder, so the repo's own folder is never touched.
  # "-b" makes the new branch, and "main" is the branch it starts from.
  git -C "$manifest_repo" worktree add --quiet -b "$test_branch" "$folder" main || return 1
  check_one_newtag "$file" && set_new_tag "$file" "$version" && commit_test_version "$folder" "$version"
}

# keep_test_version: keeps the commit in the repo, and removes the temporary folder.
# Use it as: keep_test_version "<test branch>" "<temporary folder>"
keep_test_version() {
  local test_branch=$1 folder=$2
  git -C "$manifest_repo" worktree remove "$folder"
  echo "Sent: branch $test_branch in reminder-manifest."
}

# discard_test_version: a test version that could not be written leaves nothing behind: no folder and no branch.
# It always fails, because the test version was not sent.
# Use it as: discard_test_version "<test branch>" "<temporary folder>" "<version>"
discard_test_version() {
  local test_branch=$1 folder=$2 version=$3
  git -C "$manifest_repo" worktree remove --force "$folder" 2> /dev/null
  rm -rf "$folder"
  git -C "$manifest_repo" branch --quiet -D "$test_branch" 2> /dev/null
  echo "The test version was not sent. Image $version is in the registry, and a new test version needs a new commit."
  return 1
}

# place_test_version: writes the test version, then keeps it, or discards it when writing fails.
# Use it as: place_test_version "<test branch>" "<temporary folder>" "<version>"
place_test_version() {
  local test_branch=$1 folder=$2 version=$3
  if write_test_version "$test_branch" "$folder" "$version"; then
    keep_test_version "$test_branch" "$folder"
  else
    discard_test_version "$test_branch" "$folder" "$version"
  fi
}

# send_test_version: sends the version to reminder-manifest as a test version.
# The test version is one commit on its own branch, such as test/web-0.1.0, made from the main branch.
# The main branch and the promoted desired state are not changed.
# Use it as: send_test_version "<version>"
send_test_version() {
  local version=$1
  local test_branch="test/web-$version" workbench
  manifest_ready "$test_branch" || return 1
  # "mktemp -d" makes a new, empty temporary folder and prints its path.
  workbench=$(mktemp -d) || return 1
  place_test_version "$test_branch" "$workbench" "$version"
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
}

unit_tests() {
  step "Unit tests with coverage" npm run --silent test
}

# image_steps: builds the image and scans it.
image_steps() {
  step "Build the image" docker build -t reminder-web:build .
  # The scan runs twice, because one Trivy run cannot show every finding and stop on only some of them.
  # "--scanners vuln" looks only for known security problems, and "--exit-code" is what Trivy returns when it finds any.
  # First pass: show the lower findings. It never stops the run.
  step "Scan the image, lower findings" trivy image --scanners vuln --severity UNKNOWN,LOW,MEDIUM --exit-code 0 reminder-web:build
  # Second pass: a high or critical finding stops the run.
  step "Scan the image, high and critical findings" trivy image --scanners vuln --severity HIGH,CRITICAL --exit-code 1 reminder-web:build
}

# release_steps: pushes the scanned image, tags the commit and sends the test version.
# Use it as: release_steps "<version>"
release_steps() {
  local version=$1
  step "Push the image" push_image "$version"
  # The tag goes on last, so it only marks a version that reached the registry.
  step "Tag the commit" git tag "v$version"
  # The test version goes after the tag, so one that fails still never lets the version be reused.
  step "Send the test version" send_test_version "$version"
  printf '\n%s\n' "Version $version is in the registry, and its test version is in reminder-manifest."
}

# build_stage: builds and scans the image, works out its version, then releases it.
build_stage() {
  local version
  image_steps
  step_header "Work out the version"
  # The version is captured, not stored globally. "$(...)" runs in a separate copy of the shell, where "exit" would end only that copy, so a failure is checked here instead.
  version=$(next_version) || fail_run "Work out the version"
  release_steps "$version"
}

######################
### Pipeline execution
######################

run_stage "Stage 0: pipeline checks" pipeline_checks
run_stage "Stage 1: quick checks" quick_checks
run_stage "Stage 2: unit tests" unit_tests

readonly skip_reason=$(build_skip_reason "$branch")

if [ -z "$skip_reason" ]; then
  run_stage "Stage 3: build" build_stage
else
  printf '\n%s\n' "SKIPPED: Stage 3: build. $skip_reason"
fi

printf '\n%s\n' "Pipeline passed ($((SECONDS - run_start))s)."
