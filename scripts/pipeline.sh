#!/usr/bin/env bash
#
# The calendar-notes-web pipeline. Stages run fastest first, and a failing stage stops the run.
#
#   Stage 0, pipeline checks: format check of this script.
#   Stage 1, quick checks:    format check, type check, lint with code analysis, security scan, script tests.
#   Stage 2, unit tests:      with a coverage report that never stops the run.
#   Stage 3, build:           the web image and its test image, which holds the end-to-end tests, and a security scan of each, on the main branch only.
#                             Passing images get the next version, and are pushed to the registry.
#                             The version is then sent to calendar-notes-gitops's pin.sh as a test version, pinned with the web image's registry fingerprint, with a line for each image that says whether the registry already held it. Only the latest build of each image is kept on this machine.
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

# The two images this pipeline builds, each under its local name <name>:build: the web app, and the test image that holds its end-to-end tests, built from e2e.Dockerfile. Both get the same version, and each has its own repository in the registry under its name. calendar-notes-gitops runs the test image of the version it tests.
readonly app_image="calendar-notes-web"
readonly test_image="calendar-notes-web-e2e"

# This app's name in calendar-notes-gitops, which pins the app's image as calendar-notes-<app>.
readonly app_name="web"

# refuse_reused_version: fails when the registry already lists the version for the image.
# A version is never reused.
# Use it as: refuse_reused_version "<image name>" "<version>"
refuse_reused_version() {
  local name=$1 version=$2
  curl -sf "http://$registry/v2/$name/tags/list" | grep -q "\"$version\"" || return 0
  echo "The registry already has $name version $version. A version is never reused."
  return 1
}

# push_or_untag: pushes an image, and removes its name again when the push fails, so only <name>:build is left to remove.
# Use it as: push_or_untag "<image>"
push_or_untag() {
  local image=$1
  docker push "$image" && return 0
  docker image rm "$image" > /dev/null 2>&1
  return 1
}

# push_image: gives one scanned image its versioned name and pushes it to the registry.
# Use it as: push_image "<image name>" "<version>"
push_image() {
  local name=$1 version=$2
  local image="$registry/$name:$version"
  refuse_reused_version "$name" "$version" || return 1
  docker tag "$name:build" "$image" && push_or_untag "$image"
}

# build_image_id: prints the local image ID of <name>:build, or nothing when there is none.
# Use it as: build_image_id "<image name>"
build_image_id() {
  local name=$1
  docker image inspect --format '{{.Id}}' "$name:build" 2> /dev/null
}

# drop_failed_build: runs when the pipeline ends, once the images are being built. When the run failed, it removes both images' <name>:build, so those names only ever stay for builds that were sent on. "$?" is the run's exit code, which is 0 only for a pass.
drop_failed_build() {
  local result=$?
  [ "$result" -eq 0 ] || docker image rm "$app_image:build" "$test_image:build" > /dev/null 2>&1
}

# registry_fingerprint: asks the registry for the fingerprint of one image's pushed version, such as sha256:..., which the deploy side pins beside the version and the image lines name. The registry is asked, not local Docker, because the cluster fetches by the registry's own fingerprint, and local Docker may remember an older one for the same image. It works the same whether the registry held the image before the push or not.
# The registry sends it in the "Docker-Content-Digest" header of the version's manifest. "tr" removes the carriage returns that end each header line.
# Use it as: registry_fingerprint "<image name>" "<version>"
registry_fingerprint() {
  local name=$1 version=$2 fingerprint
  fingerprint=$(curl -s -I -H "Accept: $image_types" "http://$registry/v2/$name/manifests/$version" | tr -d '\r' | sed -n 's/^[Dd]ocker-[Cc]ontent-[Dd]igest:[[:space:]]*//p' | head -n 1)
  [[ "$fingerprint" == sha256:* ]] && echo "$fingerprint" && return 0
  echo "The registry gave no fingerprint for $name version $version." >&2
  return 1
}

# The image types the registry may hold. Naming them lets the registry answer about an image of any of these types.
readonly image_types="application/vnd.oci.image.index.v1+json, application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.list.v2+json, application/vnd.docker.distribution.manifest.v2+json"

# registry_answer: asks the registry whether it holds a file of one image by its fingerprint, and prints the answer code: 200 when it does, 404 when it does not, and anything else when it could not answer.
# Use it as: registry_answer "<image name>" "<blobs or manifests>" "<fingerprint>"
registry_answer() {
  local name=$1 kind=$2 id=$3
  curl -s -o /dev/null -w '%{http_code}' -I -H "Accept: $image_types" "http://$registry/v2/$name/$kind/$id"
}

# image_in_registry: prints "yes" when the registry already holds one built image, and "no" when it does not. Docker's build cache gives a commit that leaves a built image unchanged, such as a change to the end-to-end tests only for the web image, or a change to the app only for the test image, the same image as an earlier version. The local image ID is the fingerprint of the image's settings file (a blob) or, with Docker's containerd image store, of the image itself (a manifest), so both are asked. It fails when the registry cannot answer. It must run before the push.
# Use it as: image_in_registry "<image name>"
image_in_registry() {
  local name=$1 answers
  answers="$(registry_answer "$name" blobs "$(build_image_id "$name")") $(registry_answer "$name" manifests "$(build_image_id "$name")")"
  [[ "$answers" == *200* ]] && echo yes && return 0
  [ "$answers" = "404 404" ] && echo no && return 0
  echo "The registry could not say whether it holds $name (answers: $answers)." >&2
  return 1
}

# describe_image: prints one image line for the test version's commit, which calendar-notes-gitops's image cleanup reads. The label is "Web image" for the web image and "Web e2e image" for the test image. A new image gets its registry fingerprint, so a failed one can be removed by it. An image the registry already held is shared with an earlier version, so it says so, and image cleanup keeps it.
# Use it as: describe_image "<label>" "<fingerprint>" "<yes or no: in the registry before the push>"
describe_image() {
  local label=$1 fingerprint=$2 known=$3
  [ "$known" = yes ] && echo "$label: Existing image reused (no cleanup needed)" && return 0
  echo "$label: $fingerprint (for cleanup purpose)"
}

# untag_pushed_name: removes the versioned name the push needed, <registry>/<name>:<version>, from this machine. The image still has its <name>:build name, so Docker only untags it, and the image stays. Nothing here fails the run.
# Use it as: untag_pushed_name "<image name>" "<version>"
untag_pushed_name() {
  local name=$1 version=$2
  docker image rm "$registry/$name:$version" > /dev/null || echo "The local name $registry/$name:$version stays."
  return 0
}

# remove_previous_image: removes the previous build of one image from this machine, when this build made a new one. The new build took the <name>:build name, so the previous one is left without a name. A build that came out the same is the same image, so nothing goes. Docker refuses to remove an image that still has another name, such as one given by hand, so that one stays. Nothing here fails the run.
# Use it as: remove_previous_image "<image name>" "<previous image ID>"
remove_previous_image() {
  local name=$1 previous=$2
  [ -z "$previous" ] || [ "$previous" = "$(build_image_id "$name")" ] || docker image rm "$previous" > /dev/null 2>&1
  return 0
}

## Manifest test version

# The folder of the calendar-notes-gitops repo, which receives the test version.
# It is the folder next to this one, unless GITOPS_REPO names another.
readonly gitops_repo="${GITOPS_REPO:-../calendar-notes-gitops}"

# send_test_version: hands this app's name, the version, the web image's registry fingerprint and the image lines to calendar-notes-gitops's pin.sh, which pins them on that repo's own test branch, test/web-<version>, and starts its pipeline. Only calendar-notes-gitops writes its own desired state, so this script knows nothing of its files or branches.
# The pipeline in calendar-notes-gitops runs inside the call, and its result does not change this one. A pin that can't be made leaves nothing behind there.
# Use it as: send_test_version "<version>" "<image lines>" "<fingerprint>"
send_test_version() {
  local version=$1 note=$2 fingerprint=$3
  "$gitops_repo/scripts/pin.sh" "$app_name" "$version" "$fingerprint" "$note" && return 0
  echo "The test version was not sent. Version $version is in the registry, and a new test version needs a new commit."
  return 1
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

# scan_steps: scans one built image.
# The scan runs twice, because one Trivy run cannot show every finding and stop on only some of them.
# "--scanners vuln" looks only for known security problems, and "--exit-code" is what Trivy returns when it finds any. The first pass shows the lower findings and never stops the run. The second stops it on a high or critical finding.
# The test image is never deployed, so its second pass adds "--ignore-unfixed": it stops the run only on a high or critical finding that has a fix, since a fix that exists but wasn't applied is the one thing a rebuild can change. The web image's second pass stops on every high or critical finding.
# Use it as: scan_steps "<label>" "<image name>" [--ignore-unfixed]
scan_steps() {
  local label=$1 name=$2 extra=${3:-}
  step "Scan the $label, lower findings" trivy image --scanners vuln --severity UNKNOWN,LOW,MEDIUM --exit-code 0 "$name:build"
  step "Scan the $label, high and critical findings" trivy image --scanners vuln --severity HIGH,CRITICAL --exit-code 1 ${extra:+"$extra"} "$name:build"
}

# image_steps: builds the web image and the test image, and scans both.
# Once the first image is built, a run that fails from then on removes both (see drop_failed_build).
# "--provenance=false" leaves out the build record that Docker attaches by default. The record holds the build time, so with it every build gets its own fingerprint, and removing a version from the registry would leave its image and layers behind.
image_steps() {
  step "Build the image" docker build --provenance=false -t "$app_image:build" .
  trap drop_failed_build EXIT
  step "Build the test image" docker build --provenance=false -f e2e.Dockerfile -t "$test_image:build" .
  scan_steps "image" "$app_image"
  scan_steps "test image" "$test_image" --ignore-unfixed
}

# tidy_both: keeps only the latest build of each image on this machine, as <name>:build: it untags the push's versioned names and removes the previous builds.
# Use it as: tidy_both "<version>" "<previous image ID>" "<previous test image ID>"
tidy_both() {
  local version=$1 previous=$2 previous_test=$3
  untag_pushed_name "$app_image" "$version" && remove_previous_image "$app_image" "$previous"
  untag_pushed_name "$test_image" "$version" && remove_previous_image "$test_image" "$previous_test"
}

# finish_release: shows the image lines, sends the test version, then keeps only the latest build of each image on this machine.
# Use it as: finish_release "<version>" "<previous image ID>" "<previous test image ID>" "<image lines>" "<fingerprint>"
finish_release() {
  local version=$1 previous=$2 previous_test=$3 note=$4 fingerprint=$5
  step_header "Describe the images" && echo "$note"
  # The test version goes after the tag, so one that fails still never lets the version be reused.
  step "Send the test version" send_test_version "$version" "$note" "$fingerprint"
  step "Keep only the latest local images" tidy_both "$version" "$previous" "$previous_test"
  printf '\n%s\n' "Version $version is in the registry, with its test image, and its test version is in calendar-notes-gitops."
}

# fetch_fingerprint: asks the registry for one image's fingerprint, shows it, and prints only the fingerprint. What it shows goes to stderr (">&2"), so a caller that captures the output gets just the fingerprint.
# Use it as: fetch_fingerprint "<image name>" "<version>"
fetch_fingerprint() {
  local name=$1 version=$2 fingerprint
  step_header "Ask the registry for the fingerprint of $name" >&2
  fingerprint=$(registry_fingerprint "$name" "$version") || return 1
  echo "Fingerprint: $fingerprint" >&2
  echo "$fingerprint"
}

# send_described: asks the registry for both images' fingerprints, works out the image lines from them, then finishes the release.
# They are captured, not stored globally, so a failure is checked here (see versioned_release).
# Use it as: send_described "<version>" "<previous image ID>" "<previous test image ID>" "<image known: yes or no>" "<test image known: yes or no>"
send_described() {
  local version=$1 previous=$2 previous_test=$3 known=$4 known_test=$5 fingerprint test_fingerprint
  fingerprint=$(fetch_fingerprint "$app_image" "$version") || fail_run "Ask the registry for the fingerprint of $app_image"
  test_fingerprint=$(fetch_fingerprint "$test_image" "$version") || fail_run "Ask the registry for the fingerprint of $test_image"
  finish_release "$version" "$previous" "$previous_test" "$(describe_image "Web image" "$fingerprint" "$known")"$'\n'"$(describe_image "Web e2e image" "$test_fingerprint" "$known_test")" "$fingerprint"
}

# release_steps: pushes both scanned images, tags the commit, then describes the images and sends the test version.
# Use it as: release_steps "<version>" "<previous image ID>" "<previous test image ID>" "<image known: yes or no>" "<test image known: yes or no>"
release_steps() {
  local version=$1 previous=$2 previous_test=$3 known=$4 known_test=$5
  # push is still needed even if identical previous image exists in the registry because pull will need it's version tag
  step "Push the image" push_image "$app_image" "$version"
  step "Push the test image" push_image "$test_image" "$version"
  step "Tag the commit" git tag -a "v$version" -m "Version $version"
  send_described "$version" "$previous" "$previous_test" "$known" "$known_test"
}

# checked_release: asks the registry whether it already holds each image, then releases them.
# The answers are captured before the push, because after the push the registry always holds them.
# Use it as: checked_release "<version>" "<previous image ID>" "<previous test image ID>"
checked_release() {
  local version=$1 previous=$2 previous_test=$3 known known_test
  step_header "Check whether the registry has the images"
  { known=$(image_in_registry "$app_image") && known_test=$(image_in_registry "$test_image"); } || fail_run "Check whether the registry has the images"
  echo "Already in the registry: image $known, test image $known_test"
  release_steps "$version" "$previous" "$previous_test" "$known" "$known_test"
}

# versioned_release: works out the version, then releases the images.
# Use it as: versioned_release "<previous image ID>" "<previous test image ID>"
versioned_release() {
  local previous=$1 previous_test=$2 version
  step_header "Work out the version"
  # The version is captured, not stored globally. "$(...)" runs in a separate copy of the shell, where "exit" would end only that copy, so a failure is checked here instead.
  version=$(next_version) || fail_run "Work out the version"
  checked_release "$version" "$previous" "$previous_test"
}

# build_stage: notes the builds before, so they can be removed once new images are sent, builds and scans the new ones, then releases them.
build_stage() {
  local previous previous_test
  previous=$(build_image_id "$app_image")
  previous_test=$(build_image_id "$test_image")
  image_steps
  versioned_release "$previous" "$previous_test"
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
  cd "$(dirname "$0")/.." || exit 1
  check_stages
  build_or_skip "$(git branch --show-current)"
  printf '\n%s\n' "Pipeline passed ($((SECONDS - run_start))s)."
}

# The run starts only when this file is run, not when the script tests load it with "source" to test its functions one at a time.
if [ "${BASH_SOURCE[0]}" = "$0" ]; then
  # "trap ... INT" ends the run on Ctrl-C as soon as the command running then returns, with 130, the usual code for Ctrl-C. Without it, bash only stops when that command was killed by the signal, and a tool that catches Ctrl-C and exits on its own, such as Trivy or Docker, could let the run carry on. drop_failed_build still runs once the images are being built, because the run ends through EXIT.
  trap 'exit 130' INT
  main
fi
