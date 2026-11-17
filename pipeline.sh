#!/usr/bin/env bash
# The line above tells the system to run this file with bash.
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
# Run it from anywhere: ./pipeline.sh
#
# Each function's body has five lines of code or fewer, so each one does a single job.

########################
### Pipeline definitions
########################

# (-u) treat an unset variable as an error, and (-o pipefail) treat a chain of commands joined by "|" fail when any command in it fails.
set -uo pipefail

# Move to the folder this script lives in, so it works from any folder.
cd "$(dirname "$0")"

# Remember when the run started. SECONDS is bash's built-in timer.
run_start=$SECONDS

current_stage=""

# When the running stage started, in seconds on the same timer.
stage_start=0

## Stages and steps

# fail_run: prints which step failed, and ends the whole run.
# Use it as: fail_run "<step name>"
fail_run() {
  echo
  echo "FAILED: $current_stage, at \"$1\". The run stops here."
  exit 1
}

# step: runs one step of a stage. A failing step ends the whole run.
# Use it as: step "<name>" <command> <arguments>
step() {
  # Keep the first argument as the step's name, visible only in this function.
  local name=$1
  # Drop the name from the arguments, so only the command is left.
  shift
  echo
  echo "--- $name"
  # Run the command, and end the run when it fails.
  "$@" || fail_run "$name"
}

# end_stage: prints the result and time of the stage that just finished. Do nothing when no stage has started yet (the name is still empty).
end_stage() {
  if [ -n "$current_stage" ]; then
    echo
    echo "PASSED: $current_stage ($((SECONDS - stage_start))s)"
  fi
}

# start_stage: closes the stage before, then starts a new one.
# Use it as: start_stage "<name>"
start_stage() {
  # Print the result of the stage before, if there was one.
  end_stage
  current_stage=$1
  stage_start=$SECONDS
  echo
  echo "=== $current_stage"
}

## Versions

# The local image registry that the versioned image is pushed to.
registry="localhost:5001"

# The version this run gives out. Empty until next_version has run.
version=""

# newest_version_tag: prints the newest plain version tag, such as v0.1.4, among the tags git lists.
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
  if [ -z "$1" ]; then
    echo 0
  else
    # "${1##*.}" is the part after the last dot: the patch number.
    echo $((${1##*.} + 1))
  fi
}

# next_version: works out the version for this run and keeps it in "version".
# The patch number is one higher than the newest version tag in git for the same major and minor.
next_version() {
  local base last
  base=$(version_base) || return 1
  last=$(newest_version_tag --list "v$base.*")
  version="$base.$(next_patch "$last")"
  echo "Last version: ${last:-none}. This run's version: $version"
}

# commit_version: prints the version that the current commit already has, without the "v".
# It prints nothing when the commit has none yet.
commit_version() {
  # "--points-at HEAD" lists only the tags on the current commit, and "sed" drops the leading "v".
  newest_version_tag --points-at HEAD --list 'v*' | sed 's/^v//'
}

## Image

# refuse_reused_version: fails when the registry already lists this run's version.
# A version is never reused.
refuse_reused_version() {
  if curl -sf "http://$registry/v2/reminder-web/tags/list" | grep -q "\"$version\""; then
    echo "The registry already has version $version. A version is never reused."
    return 1
  fi
}

# push_image: gives the scanned image its versioned name and pushes it to the registry.
push_image() {
  local image="$registry/reminder-web:$version"
  refuse_reused_version || return 1
  docker tag reminder-web:build "$image" && docker push "$image"
}

## Manifest test version

# The folder of the reminder-manifest repo, which receives the test version.
# It is the folder next to this one, unless MANIFEST_REPO names another.
manifest_repo="${MANIFEST_REPO:-../reminder-manifest}"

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
# Use it as: test_branch_free "<branch>"
test_branch_free() {
  if git -C "$manifest_repo" rev-parse --verify --quiet "refs/heads/$1" > /dev/null; then
    echo "reminder-manifest already has a branch named $1."
    return 1
  fi
}

# manifest_ready: succeeds when reminder-manifest can take the test branch.
# Use it as: manifest_ready "<branch>"
manifest_ready() {
  has_manifest_main && test_branch_free "$1"
}

# check_one_newtag: fails unless the file names exactly one version, so the right line is the one that changes.
# Use it as: check_one_newtag "<file>"
check_one_newtag() {
  # grep -c count lines
  if [ "$(grep -c 'newTag:' "$1")" != "1" ]; then
    echo "Expected exactly one \"newTag:\" line in prod/kustomization.yaml."
    return 1
  fi
}

# set_new_tag: replaces what follows "newTag:" in the file with this run's version.
# Use it as: set_new_tag "<file>"
set_new_tag() {
  # "-i.bak" edits the file in place and keeps a copy. It is added so that it is compatible across platforms. The copy is then removed, because nothing needs it.
  sed -i.bak -E "s/^([[:space:]]*newTag:[[:space:]]*).*/\1$version/" "$1" || return 1
  rm "$1.bak"
}

# commit_test_version: commits the changed version in the temporary folder.
# Use it as: commit_test_version "<temporary folder>"
commit_test_version() {
  # "git diff --quiet" succeeds when nothing changed, which means main already has this version.
  if git -C "$1" diff --quiet; then
    echo "The main branch of reminder-manifest already has this version ($version)."
    return 1
  fi
  git -C "$1" commit --quiet --all --message "Offer web version $version for testing"
}

# write_test_version: makes the test branch in a temporary folder and commits the new version on it.
# Use it as: write_test_version "<branch>" "<temporary folder>"
write_test_version() {
  # The file in reminder-manifest that names the web version to run.
  local file="$2/prod/kustomization.yaml"
  # "git worktree add" shows a branch in a second folder, so the repo's own folder is never touched.
  # "-b" makes the new branch, and "main" is the branch it starts from.
  git -C "$manifest_repo" worktree add --quiet -b "$1" "$2" main || return 1
  check_one_newtag "$file" && set_new_tag "$file" && commit_test_version "$2"
}

# keep_test_version: keeps the commit in the repo, and removes the temporary folder.
# Use it as: keep_test_version "<branch>" "<temporary folder>"
keep_test_version() {
  git -C "$manifest_repo" worktree remove "$2"
  echo "Sent: branch $1 in reminder-manifest."
}

# discard_test_version: a test version that could not be written leaves nothing behind: no folder and no branch.
# It always fails, because the test version was not sent.
# Use it as: discard_test_version "<branch>" "<temporary folder>"
discard_test_version() {
  git -C "$manifest_repo" worktree remove --force "$2" 2> /dev/null
  rm -rf "$2"
  git -C "$manifest_repo" branch --quiet -D "$1" 2> /dev/null
  echo "The test version was not sent. Image $version is in the registry, and a new test version needs a new commit."
  return 1
}

# place_test_version: writes the test version, then keeps it, or discards it when writing fails.
# Use it as: place_test_version "<branch>" "<temporary folder>"
place_test_version() {
  if write_test_version "$1" "$2"; then
    keep_test_version "$1" "$2"
  else
    discard_test_version "$1" "$2"
  fi
}

# send_test_version: sends this run's version to reminder-manifest as a test version.
# The test version is one commit on its own branch, such as test/web-0.1.0, made from the main branch.
# The main branch and the promoted desired state are not changed.
send_test_version() {
  local test_branch="test/web-$version" workbench
  manifest_ready "$test_branch" || return 1
  # "mktemp -d" makes a new, empty temporary folder and prints its path.
  workbench=$(mktemp -d) || return 1
  place_test_version "$test_branch" "$workbench"
}

######################
### Pipeline execution
######################

start_stage "Stage 0: pipeline checks"
step "Format check of the pipeline" npm run --silent format:check:pipeline

start_stage "Stage 1: quick checks"
# "--silent" hides npm's own extra lines.
# The format check goes first because it is the cheapest check.
step "Format check" npm run --silent format:check
step "Type check" npm run --silent typecheck
step "Lint and code analysis" npm run --silent lint
step "Security scan of the libraries" npm run --silent audit

start_stage "Stage 2: unit tests"
step "Unit tests with coverage" npm run --silent test

branch=$(git branch --show-current)

if [ "$branch" = "main" ]; then
  start_stage "Stage 3: build"
  # A version must match one commit, so none is given out while this folder has uncommitted changes.
  # "git status --porcelain" prints one line per changed file, and nothing when all is committed.
  if [ -n "$(git status --porcelain)" ]; then
    end_stage
    echo
    echo "SKIPPED: build, scan, version, push and test version. This folder has uncommitted changes, and a version must match a commit."
  elif [ -n "$(commit_version)" ]; then
    # One version per commit: a new image needs a new commit.
    end_stage
    echo
    echo "SKIPPED: build, scan, version, push and test version. This commit already has version $(commit_version), and a new version needs a new commit."
  else
    step "Build the image" docker build -t reminder-web:build .
    # The scan runs twice, because one Trivy run cannot show every finding and stop on only some of them.
    # "--scanners vuln" looks only for known security problems, and "--exit-code" is what Trivy returns when it finds any.
    # First pass: show the lower findings. It never stops the run.
    step "Scan the image, lower findings" trivy image --scanners vuln --severity UNKNOWN,LOW,MEDIUM --exit-code 0 reminder-web:build
    # Second pass: a high or critical finding stops the run.
    step "Scan the image, high and critical findings" trivy image --scanners vuln --severity HIGH,CRITICAL --exit-code 1 reminder-web:build
    step "Work out the version" next_version
    step "Push the image" push_image
    # The tag goes on last, so it only marks a version that reached the registry.
    step "Tag the commit" git tag "v$version"
    # The test version goes after the tag, so one that fails still never lets the version be reused.
    step "Send the test version" send_test_version
    end_stage
    echo
    echo "Version $version is in the registry, and its test version is in reminder-manifest."
  fi
else
  end_stage
  echo
  echo "SKIPPED: Stage 3: build. It runs only on the main branch, and this branch is \"$branch\"."
fi
echo
echo "Pipeline passed ($((SECONDS - run_start))s)."
