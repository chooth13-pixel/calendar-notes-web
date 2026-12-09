#!/usr/bin/env bash
#
# The calendar-notes-web pipeline. Stages run fastest first, and a failing stage stops the run.
# It runs only on a test branch, and main moves forward only when a run passes, so main holds only changes whose run passed. A version whose end-to-end tests fail in calendar-notes-gitops fails this run too, so main never holds it.
#
#   Branch check:             the run is on a test branch, everything is committed, main has not moved past it, the commit has no version yet, and every commit on the branch has a typed message (scripts/commit-message.sh).
#   Stage 0, pipeline checks: format check of this script.
#   Stage 1, quick checks:    format check, type check, lint with code analysis, security scan, script tests, which fail when bats is missing.
#   Stage 2, unit tests:      with a coverage report that never stops the run.
#   Stage 3, build:           the web image and its test image, which holds the end-to-end tests, and a security scan of each. Passing images get the next version, are pushed to the registry, and the commit is tagged with the version. The version is then sent to calendar-notes-gitops's pin.sh as a test version, pinned with the web image's registry fingerprint, with a line for each image that says whether the registry already held it, and calendar-notes-gitops's pipeline runs on it. Only the latest build of each image is kept on this machine. When that pipeline's end-to-end tests fail, the run fails here, so main stays where it was and the test branch is kept.
#   Run end:                  a run that tagged its commit but ends, in any way, before main moves removes that tag again, so the next run can use the same version. calendar-notes-gitops's image cleanup frees the version's names in the registry.
#   Move main:                a CHANGELOG.md section for the version is built by git-cliff from the commit messages and committed with the hooks off. main then moves forward to that commit, right after the tagged one, the folder switches to main, and the test branch is deleted. When calendar-notes-gitops's pipeline was blocked at the hand-off, the run then ends with a failure, so the waiting run is not missed. When that pipeline failed outside its end-to-end tests, such as on a stopped cluster, the run also ends with a failure after main has moved, so the untested version is not missed.
#
# Its script conventions are in SCRIPTS.md.

########################
### Pipeline definitions
########################

set -uo pipefail

# The git-cliff to use, which writes the changelog. CLIFF can name another one, such as a copy that is not on the PATH.
readonly cliff="${CLIFF:-git-cliff}"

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
  local name=$1
  shift
  step_header "$name"
  "$@" || fail_run "$name"
}

# run_stage: runs one stage, then prints its result and time. Any arguments after the stage function go to it.
# Use it as: run_stage "<name>" <stage function> <arguments>
run_stage() {
  local current_stage=$1 stage_function=$2
  local stage_start=$SECONDS
  printf '\n%s\n' "=== $current_stage"
  "$stage_function" "${@:3}"
  printf '\n%s\n' "PASSED: $current_stage ($((SECONDS - stage_start))s)"
}

## Versions

readonly registry="localhost:5001"

# newest_version_tag: prints the newest plain version tag, such as v0.1.0, among the tags git lists.
# Use it as: newest_version_tag <options for "git tag">
newest_version_tag() {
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
    local last_patch=${tag##*.}
    echo $((last_patch + 1))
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
  newest_version_tag --points-at HEAD --list 'v*' | sed 's/^v//'
}

# released_version: prints the version this run released, without the "v": the newest version tag on the branch, as the changelog commit now follows the tagged one.
released_version() {
  newest_version_tag --merged HEAD --list 'v*' | sed 's/^v//'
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

# The version this run tagged its commit with, and whether its images were sent on to calendar-notes-gitops. end_run reads both.
tagged_version=""
images_sent=no

# free_version_tag: removes the version tag this run made, unless main holds its commit, so a version that never reached main can be used again by the next run.
free_version_tag() {
  [ -n "$tagged_version" ] || return 0
  git merge-base --is-ancestor "v$tagged_version" main 2> /dev/null && return 0
  git tag -d "v$tagged_version" > /dev/null && echo "Removed tag v$tagged_version, as main never held it, so the next run can use version $tagged_version again."
}

# end_run: runs when the pipeline ends, once the images are being built. When the run failed, it removes both images' <name>:build, unless they were sent on, so those names only ever stay for builds that were sent on, and frees the version tag (see free_version_tag). "$?" is the run's exit code, which is 0 only for a pass.
end_run() {
  local result=$?
  [ "$result" -eq 0 ] && return 0
  [ "$images_sent" = yes ] || docker image rm "$app_image:build" "$test_image:build" > /dev/null 2>&1
  free_version_tag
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
readonly gitops_repo="${GITOPS_REPO:-../calendar-notes-gitops}"

# A file whose presence means the test version was pinned but calendar-notes-gitops's pipeline is blocked. It lives in the system's temp folder, named after this run, so it lasts only as long as the run.
readonly blocked_mark="${TMPDIR:-/tmp}/calendar-notes-web-blocked-$"

# Files whose presence means calendar-notes-gitops's pipeline ran on the test version and failed: in its end-to-end tests, or in any other way, such as a stopped cluster. Like blocked_mark, each lasts only as long as the run.
readonly tests_failed_mark="${TMPDIR:-/tmp}/calendar-notes-web-tests-failed-$$"
readonly gitops_failed_mark="${TMPDIR:-/tmp}/calendar-notes-web-gitops-failed-$$"

# mark_blocked: notes that the test version was pinned but calendar-notes-gitops's pipeline is blocked, for check_not_blocked at the end of the run.
# Use it as: mark_blocked "<version>"
mark_blocked() {
  local version=$1
  echo "WARNING: test version $version is pinned in calendar-notes-gitops, but its pipeline is blocked (see above)."
  : > "$blocked_mark"
}

# send_test_version: hands this app's name, the version, the web image's registry fingerprint and the image lines to calendar-notes-gitops's pin.sh, which pins them on that repo's own test branch, test/web-<version>, and starts its pipeline. Only calendar-notes-gitops writes its own desired state, so this script knows nothing of its files or branches.
# The pipeline in calendar-notes-gitops runs inside the call. pin.sh ends with 3 when its end-to-end tests failed, noted for check_tests_passed, which stops this run before main moves, and with 4 when it failed in any other way, such as on a stopped cluster, noted for check_gitops_passed, which fails this run once main has moved, as for a blocked run. A pin that can't be made leaves nothing behind there.
# Use it as: send_test_version "<version>" "<image lines>" "<fingerprint>"
# pin.sh ends with 2 when the test version is pinned but its calendar-notes-gitops pipeline is blocked, such as when that folder has uncommitted changes: the hand-off is made, so this run goes on and moves main, then ends with a failure (see check_not_blocked), so the waiting run is not missed.
send_test_version() {
  local version=$1 note=$2 fingerprint=$3
  "$gitops_repo/scripts/pin.sh" "$app_name" "$version" "$fingerprint" "$note" && return 0
  case $? in
    2) mark_blocked "$version" && return 0 ;;
    3) : > "$tests_failed_mark" && return 0 ;;
    4) : > "$gitops_failed_mark" && return 0 ;;
  esac
  echo "The test version was not sent. Version $version is in the registry, and a new test version needs a new commit."
  return 1
}

## Branch check

# check_test_branch: fails unless the run is on a test branch, such as test/month-view.
# Use it as: check_test_branch "<branch>"
check_test_branch() {
  local name=$1
  [[ "$name" == test/* ]] && return 0
  echo "This run is on \"${name:-no branch}\", not a test branch. Put the change on a test/<name> branch (see README.md, Pipeline)."
  return 1
}

# check_committed: fails when any file is uncommitted or untracked, and names those files.
# The stages read the files on disk, but the version tag and main go to the commit, so the two must match.
check_committed() {
  local changes
  changes=$(git status --porcelain)
  [ -z "$changes" ] && return 0
  printf '%s\n%s\n' "These files are not committed. Commit them on the test branch, or remove them, then run again:" "$changes"
  return 1
}

# check_up_to_date: fails when main has moved past this branch, because the two changes were never tested together.
check_up_to_date() {
  git merge-base --is-ancestor main HEAD && return 0
  echo "main has moved since this branch began. Bring the branch up to date with main, which starts a fresh run."
  return 1
}

# check_unversioned: fails when this commit already has a version, such as one main already holds, or one a stopped run could not remove.
# One version per commit: a skipped build would let main move to a version that was never handed off.
check_unversioned() {
  [ -z "$(commit_version)" ] && return 0
  echo "This commit already has version $(commit_version). Add a new commit to the test branch, such as an empty one, to run again."
  return 1
}

## Moving main

# check_not_blocked: fails when the test version was pinned but calendar-notes-gitops's pipeline is blocked, so the run ends red after main has moved, and the waiting run is not missed.
check_not_blocked() {
  [ -e "$blocked_mark" ] || return 0
  rm -f "$blocked_mark"
  echo "Version $(released_version) is released and main has moved, but its test version waits in calendar-notes-gitops. Start that repo's pipeline by hand once its folder is clean (see its README, Pinning an app version)."
  return 1
}

## Changelog

# changelog_start: prints where the new section's commits start: the last changelog commit, or main when there is none yet.
changelog_start() {
  local last
  last=$(git log -1 --format=%H --grep='^docs: changelog for ' HEAD)
  echo "${last:-main}"
}

# write_changelog: puts a section, built by git-cliff from the commit messages since the last changelog commit, above the newest section in CHANGELOG.md. A range with no typed commit gets its heading only.
# Use it as: write_changelog "<heading>"
write_changelog() {
  local heading=$1 section
  section=$("$cliff" --config cliff.toml --unreleased --tag "$heading" "$(changelog_start)..HEAD") || return 1
  section="${section:-## $heading}" awk '!done && /^## /{print ENVIRON["section"]; print ""; done=1} {print} END{if(!done){print ""; print ENVIRON["section"]}}' CHANGELOG.md > CHANGELOG.md.new && mv CHANGELOG.md.new CHANGELOG.md
}

# add_changelog: writes the section and commits it on the test branch as "docs: changelog for <version>", so main moves to that commit. Git hooks are off for the commit, so it starts no run.
# Use it as: add_changelog "<heading>" "<version>"
add_changelog() {
  local heading=$1 version=$2
  write_changelog "$heading" || return 1
  git add CHANGELOG.md && git -c core.hooksPath=/dev/null commit --quiet --message "docs: changelog for $version" || return 1
  echo "CHANGELOG.md has a new section: $heading."
}

# move_main: moves main forward to the current commit.
# "git fetch . HEAD:main" only fast-forwards main, and refuses anything else.
move_main() {
  git fetch --quiet . HEAD:main || return 1
  echo "main is now at $(git rev-parse --short HEAD)."
}

# drop_test_branch: switches this folder to main, which now holds the same commit, so no file changes, then deletes the test branch that passed.
# "git branch -d" deletes only a branch that main already holds, and refuses anything else.
# Use it as: drop_test_branch "<branch>"
drop_test_branch() {
  local name=$1
  git switch --quiet main && git branch --quiet -d "$name" || return 1
  echo "Deleted branch $name. This folder is now on main."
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
  step "Script tests" env REQUIRE_BATS=1 npm run --silent test:scripts
}

unit_tests() {
  step "Unit tests with coverage" npm run --silent test
}

# scan_steps: scans one built image, and stops the run on a high or critical finding. Only those findings are shown, because lower ones would only add noise to every run; the image scanner in the cluster records them for running images.
# The test image is never deployed, so its scan adds "--ignore-unfixed": it stops the run only on a high or critical finding that has a fix, since a fix that exists but wasn't applied is the one thing a rebuild can change. The web image's scan stops on every high or critical finding.
# Use it as: scan_steps "<label>" "<image name>" [--ignore-unfixed]
scan_steps() {
  local label=$1 name=$2 extra=${3:-}
  step "Scan the $label, high and critical findings" trivy image --scanners vuln --severity HIGH,CRITICAL --exit-code 1 ${extra:+"$extra"} "$name:build"
}

# image_steps: builds the web image and the test image, and scans both.
# Once the first image is built, a run that fails from then on removes both (see end_run).
# "--provenance=false" leaves out the build record that Docker attaches by default. The record holds the build time, so with it every build gets its own fingerprint, and removing a version from the registry would leave its image and layers behind.
# "--pull" picks up a newer base image when the registry has one. UPGRADE_DAY, the date in UTC, makes the Dockerfiles' system package upgrade run again once a day, because Docker would otherwise reuse that step's result for as long as the base is unchanged, and package fixes would never arrive.
image_steps() {
  local upgrade_day
  upgrade_day=$(date -u +%F)
  step "Build the image" docker build --provenance=false --pull --build-arg "UPGRADE_DAY=$upgrade_day" -t "$app_image:build" .
  trap end_run EXIT
  step "Build the test image" docker build --provenance=false --pull --build-arg "UPGRADE_DAY=$upgrade_day" -f e2e.Dockerfile -t "$test_image:build" .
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
  images_sent=yes
  step "Keep only the latest local images" tidy_both "$version" "$previous" "$previous_test"
  printf '\n%s\n' "Version $version is in the registry, with its test image, and its test version is in calendar-notes-gitops."
  step "Check the end-to-end tests passed in calendar-notes-gitops" check_tests_passed "$version"
}

# check_tests_passed: fails when calendar-notes-gitops's end-to-end tests failed on this version, so main stays where it was and never holds a version that failed them. The test branch is kept, and a fix needs a new commit. calendar-notes-gitops's image cleanup frees the version's names in the registry, and end_run its tag.
# Use it as: check_tests_passed "<version>"
check_tests_passed() {
  local version=$1
  [ -e "$tests_failed_mark" ] || return 0
  rm -f "$tests_failed_mark"
  echo "The integration tests failed: version $version failed its end-to-end tests in calendar-notes-gitops, so main stays where it was. Fix it with a new commit."
  return 1
}

# check_gitops_passed: fails when calendar-notes-gitops's pipeline failed outside its end-to-end tests, such as on a stopped cluster, so the run ends red after main has moved, and the untested version is not missed.
check_gitops_passed() {
  [ -e "$gitops_failed_mark" ] || return 0
  rm -f "$gitops_failed_mark"
  echo "Version $(released_version) is released and main has moved, but calendar-notes-gitops's pipeline failed outside its end-to-end tests (see its WARNING line above). Once the cause is fixed, start that repo's pipeline by hand on its kept test branch (see its README, Pinning an app version)."
  return 1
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
  tagged_version=$version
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

# Use it as: run_stage "<name>" branch_check "<branch>"
branch_check() {
  local run_branch=$1
  step "Check it is a test branch" check_test_branch "$run_branch"
  step "Check everything is committed" check_committed
  step "Check main has not moved past it" check_up_to_date
  step "Check the commit has no version yet" check_unversioned
  step "Check the commit messages" ./scripts/commit-message.sh --range main..HEAD
}

# Use it as: run_stage "<name>" main_stage "<branch>"
main_stage() {
  local run_branch=$1
  step "Add the changelog section" add_changelog "web $(commit_version) ($(date +%F))" "web $(commit_version)"
  step "Move main forward" move_main
  step "Delete the test branch" drop_test_branch "$run_branch"
  step "Check calendar-notes-gitops's run is not blocked" check_not_blocked
  step "Check calendar-notes-gitops's run did not fail" check_gitops_passed
}

# check_stages: runs the checks and tests, before anything is built.
check_stages() {
  run_stage "Stage 0: pipeline checks" pipeline_checks
  run_stage "Stage 1: quick checks" quick_checks
  run_stage "Stage 2: unit tests" unit_tests
}

# run_stages: runs every stage in order, on the branch the run started on.
# Use it as: run_stages "<branch>"
run_stages() {
  local run_branch=$1
  run_stage "Branch check" branch_check "$run_branch"
  check_stages
  run_stage "Stage 3: build" build_stage
  run_stage "Move main" main_stage "$run_branch"
}

# main: runs the pipeline from the folder this script lives in, so it works from any folder.
main() {
  local run_start=$SECONDS
  cd "$(dirname "$0")/.." || exit 1
  run_stages "$(git branch --show-current)"
  printf '\n%s\n' "Pipeline passed ($((SECONDS - run_start))s)."
}

# The run starts only when this file is run, not when the script tests load it with "source" to test its functions one at a time.
if [ "${BASH_SOURCE[0]}" = "$0" ]; then
  # "trap ... INT" ends the run on Ctrl-C as soon as the command running then returns, with 130, the usual code for Ctrl-C. Without it, bash only stops when that command was killed by the signal, and a tool that catches Ctrl-C and exits on its own, such as Trivy or Docker, could let the run carry on. end_run still runs once the images are being built, because the run ends through EXIT.
  trap 'exit 130' INT
  main
fi
