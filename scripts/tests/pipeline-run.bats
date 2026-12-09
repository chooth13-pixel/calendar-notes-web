#!/usr/bin/env bats
# Behavioral tests for pipeline.sh: each test runs the whole script in a throwaway web repo, with a throwaway gitops repo next to it and mock tools for npm, docker, trivy and curl, and a mock pin.sh in the gitops folder. They check a release on a test branch, with the web image and its test image, the branch check's refusals, and how main moves. The layout follows TESTS.md.

load helpers

setup() {
  use_fakes
  set_up_repos
}

# Feature: Image build

# GIVEN a new commit after v0.2.0 on a test branch
# WHEN the pipeline runs
# THEN the test image is built from e2e.Dockerfile
# AND the test image is scanned for high and critical findings
@test "given a new commit after v0.2.0 on a test branch, when the pipeline runs, then the test image is built from e2e.Dockerfile and the test image is scanned for high and critical findings" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  set_branch test/change
  stub_registry_versions 0.2.0
  stub_registry_answer 404

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  run grep --extended-regexp --line-regexp "docker build --provenance=false --pull --build-arg UPGRADE_DAY=[0-9]{4}-[0-9]{2}-[0-9]{2} -f e2e.Dockerfile -t calendar-notes-web-e2e:build \." "$FAKE_LOG"
  assert_success
  run grep --fixed-strings --line-regexp "trivy image --scanners vuln --severity HIGH,CRITICAL --exit-code 1 --ignore-unfixed calendar-notes-web-e2e:build" "$FAKE_LOG"
  assert_success
}

# Feature: Image push

# GIVEN a new commit after v0.2.0 on a test branch
# WHEN the pipeline runs
# THEN the image is pushed as 0.2.1
# AND the test image is pushed as 0.2.1
@test "given a new commit after v0.2.0 on a test branch, when the pipeline runs, then the image is pushed as 0.2.1 and the test image is pushed as 0.2.1" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  set_branch test/change
  stub_registry_versions 0.2.0
  stub_registry_answer 404

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  run grep --fixed-strings --line-regexp "docker push localhost:5001/calendar-notes-web:0.2.1" "$FAKE_LOG"
  assert_success
  run grep --fixed-strings --line-regexp "docker push localhost:5001/calendar-notes-web-e2e:0.2.1" "$FAKE_LOG"
  assert_success
}

# Feature: Version tagging

# GIVEN a new commit after v0.2.0 on a test branch
# WHEN the pipeline runs
# THEN the commit is tagged v0.2.1
@test "given a new commit after v0.2.0 on a test branch, when the pipeline runs, then the commit is tagged v0.2.1" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  set_branch test/change
  stub_registry_versions 0.2.0
  stub_registry_answer 404

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  run git -C "$WEB" tag --points-at main^
  assert_output "v0.2.1"
}

# GIVEN a new commit after v0.2.0 on a test branch
# WHEN the pipeline runs
# THEN the v0.2.1 tag is annotated
# AND its message is "Version 0.2.1"
# AND it has a tagger and a date
@test "given a new commit after v0.2.0 on a test branch, when the pipeline runs, then the v0.2.1 tag is annotated and its message is \"Version 0.2.1\" and it has a tagger and a date" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  set_branch test/change
  stub_registry_versions 0.2.0
  stub_registry_answer 404

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  run git -C "$WEB" cat-file -t v0.2.1
  assert_output "tag"
  run git -C "$WEB" for-each-ref --format="%(contents:subject)" refs/tags/v0.2.1
  assert_output "Version 0.2.1"
  run git -C "$WEB" for-each-ref --format="%(taggername) %(taggeremail)" refs/tags/v0.2.1
  assert_output "Test <test@example.invalid>"
  run git -C "$WEB" for-each-ref --format="%(taggerdate:unix)" refs/tags/v0.2.1
  assert_output --regexp '^[0-9]+$'
}

# Feature: Test version hand-off

# GIVEN a new commit after v0.2.0 on a test branch
# WHEN the pipeline releases 0.2.1
# AND the registry gives sha256:abc for the image and the test image
# THEN it calls gitops's pin.sh with web, 0.2.1 and sha256:abc, in the pin and in the image line
# AND pin.sh gets the test image line with sha256:abc
@test "given a new commit after v0.2.0 on a test branch, when the pipeline releases 0.2.1 and the registry gives sha256:abc for the image and the test image, then it calls gitops's pin.sh with web, 0.2.1 and sha256:abc, in the pin and in the image line and pin.sh gets the test image line with sha256:abc" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  set_branch test/change
  stub_registry_versions 0.2.0
  stub_registry_answer 404
  stub_registry_fingerprint sha256:abc

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  run grep --fixed-strings --line-regexp "pin.sh web 0.2.1 sha256:abc Web image: sha256:abc (for cleanup purpose)" "$FAKE_LOG"
  assert_success
  run grep --fixed-strings --line-regexp "Web e2e image: sha256:abc (for cleanup purpose)" "$FAKE_LOG"
  assert_success
}

# GIVEN a new commit after v0.2.0 on a test branch
# WHEN the pipeline runs
# AND the registry gives no fingerprint
# THEN it fails
# AND pin.sh is not called
@test "given a new commit after v0.2.0 on a test branch, when the pipeline runs and the registry gives no fingerprint, then it fails and pin.sh is not called" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  set_branch test/change
  stub_registry_versions 0.2.0
  stub_registry_answer 404
  stub_registry_fingerprint ""

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  assert_failure
  run grep --fixed-strings "pin.sh" "$FAKE_LOG"
  assert_failure
}

# Feature: Local image tidy-up

# GIVEN a new commit after v0.2.0 on a test branch
# WHEN the pipeline runs
# THEN the local image localhost:5001/calendar-notes-web:0.2.1 is removed
@test "given a new commit after v0.2.0 on a test branch, when the pipeline runs, then the local image localhost:5001/calendar-notes-web:0.2.1 is removed" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  set_branch test/change
  stub_registry_versions 0.2.0
  stub_registry_answer 404

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  run grep --fixed-strings --line-regexp "docker image rm localhost:5001/calendar-notes-web:0.2.1" "$FAKE_LOG"
  assert_success
}

# Feature: Main moves forward

# GIVEN a new commit after v0.2.0 on a test branch
# WHEN the pipeline passed
# THEN main moves forward to the changelog commit after the tested commit
# AND the test branch is deleted
# AND the folder is on main
@test "given a new commit after v0.2.0 on a test branch, when the pipeline passed, then main moves forward to the changelog commit after the tested commit and the test branch is deleted and the folder is on main" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  set_branch test/change
  stub_registry_versions 0.2.0
  stub_registry_answer 404
  local tested
  tested=$(git -C "$WEB" rev-parse HEAD)

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  assert_success
  assert_equal "$(git -C "$WEB" rev-parse main^)" "$tested"
  assert_equal "$(git -C "$WEB" branch --list test/change)" ""
  assert_equal "$(git -C "$WEB" branch --show-current)" "main"
}

# GIVEN a new commit after v0.2.0 on a test branch
# WHEN the pipeline runs
# AND pin.sh pins the test version
# AND its gitops pipeline is blocked
# THEN it fails with a warning
# AND main moves forward to the changelog commit after the tested commit
@test "given a new commit after v0.2.0 on a test branch, when the pipeline runs and pin.sh pins the test version and its gitops pipeline is blocked, then it fails with a warning and main moves forward to the changelog commit after the tested commit" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  set_branch test/change
  stub_registry_versions 0.2.0
  stub_registry_answer 404
  export FAKE_PIN_RESULT=2
  local tested
  tested=$(git -C "$WEB" rev-parse HEAD)

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  assert_failure
  assert_output --partial 'WARNING: test version 0.2.1 is pinned in calendar-notes-gitops, but its pipeline is blocked'
  assert_output --partial 'Version 0.2.1 is released and main has moved, but its test version waits in calendar-notes-gitops.'
  assert_equal "$(git -C "$WEB" rev-parse main^)" "$tested"
}

# GIVEN a new commit after v0.2.0 on a test branch
# WHEN the pipeline runs
# AND gitops's pipeline fails outside its end-to-end tests
# THEN it fails, saying to start gitops's run by hand
# AND main moves forward to the changelog commit after the tested commit
@test "given a new commit after v0.2.0 on a test branch, when the pipeline runs and gitops's pipeline fails outside its end-to-end tests, then it fails, saying to start gitops's run by hand and main moves forward to the changelog commit after the tested commit" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  set_branch test/change
  stub_registry_versions 0.2.0
  stub_registry_answer 404
  export FAKE_PIN_RESULT=4
  local tested
  tested=$(git -C "$WEB" rev-parse HEAD)

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  assert_failure
  assert_output --partial "Version 0.2.1 is released and main has moved, but calendar-notes-gitops's pipeline failed outside its end-to-end tests"
  assert_output --partial "start that repo's pipeline by hand"
  assert_equal "$(git -C "$WEB" rev-parse main^)" "$tested"
}

# Feature: Main stays

# GIVEN a new commit after v0.2.0 on a test branch
# WHEN the pipeline runs
# AND pin.sh fails
# THEN main stays where it was
# AND the test branch is kept
@test "given a new commit after v0.2.0 on a test branch, when the pipeline runs and pin.sh fails, then main stays where it was and the test branch is kept" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  set_branch test/change
  stub_registry_versions 0.2.0
  stub_registry_answer 404
  export FAKE_PIN_RESULT=1
  local before
  before=$(git -C "$WEB" rev-parse main)

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  assert_failure
  assert_equal "$(git -C "$WEB" rev-parse main)" "$before"
  assert_equal "$(git -C "$WEB" branch --show-current)" "test/change"
}

# GIVEN a new commit after v0.2.0 on a test branch
# WHEN the pipeline runs
# AND gitops's end-to-end tests fail on the test version
# THEN it fails, saying the integration tests failed
# AND main stays where it was
# AND the test branch is kept
@test "given a new commit after v0.2.0 on a test branch, when the pipeline runs and gitops's end-to-end tests fail on the test version, then it fails, saying the integration tests failed and main stays where it was and the test branch is kept" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  set_branch test/change
  stub_registry_versions 0.2.0
  stub_registry_answer 404
  export FAKE_PIN_RESULT=3
  local before
  before=$(git -C "$WEB" rev-parse main)

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  assert_failure
  assert_output --partial 'The integration tests failed: version 0.2.1 failed its end-to-end tests in calendar-notes-gitops, so main stays where it was.'
  assert_equal "$(git -C "$WEB" rev-parse main)" "$before"
  assert_equal "$(git -C "$WEB" branch --show-current)" "test/change"
}

# Feature: Version tag freed

# GIVEN a new commit after v0.2.0 on a test branch
# WHEN the pipeline runs
# AND gitops's end-to-end tests fail on the test version
# THEN the v0.2.1 tag is removed
@test "given a new commit after v0.2.0 on a test branch, when the pipeline runs and gitops's end-to-end tests fail on the test version, then the v0.2.1 tag is removed" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  set_branch test/change
  stub_registry_versions 0.2.0
  stub_registry_answer 404
  export FAKE_PIN_RESULT=3

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  assert_failure
  assert_output --partial 'Removed tag v0.2.1, as main never held it, so the next run can use version 0.2.1 again.'
  run git -C "$WEB" tag --list v0.2.1
  assert_output ""
}

# GIVEN a new commit after v0.2.0 on a test branch
# WHEN the pipeline runs
# AND gitops's pipeline fails outside its end-to-end tests
# THEN main moves forward
# AND the v0.2.1 tag stays on the tested commit
@test "given a new commit after v0.2.0 on a test branch, when the pipeline runs and gitops's pipeline fails outside its end-to-end tests, then main moves forward and the v0.2.1 tag stays on the tested commit" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  set_branch test/change
  stub_registry_versions 0.2.0
  stub_registry_answer 404
  export FAKE_PIN_RESULT=4

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  assert_failure
  run git -C "$WEB" tag --points-at main^
  assert_output "v0.2.1"
}

# Feature: Branch check

# GIVEN a commit on dev
# WHEN the pipeline runs
# THEN it is refused before any check runs
@test "given a commit on dev, when the pipeline runs, then it is refused before any check runs" {
  # Arrange
  set_branch dev

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  assert_failure
  assert_output --partial 'not a test branch'
  assert_equal "$(cat "$FAKE_LOG")" ""
}

# GIVEN a test branch with a file that is not committed
# WHEN the pipeline runs
# THEN it is refused, naming the file
@test "given a test branch with a file that is not committed, when the pipeline runs, then it is refused, naming the file" {
  # Arrange
  set_branch test/change
  add_uncommitted_file

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  assert_failure
  assert_output --partial 'draft.txt'
}

# GIVEN a test branch that main has moved past
# WHEN the pipeline runs
# THEN it is refused
# AND main stays where it was
@test "given a test branch that main has moved past, when the pipeline runs, then it is refused and main stays where it was" {
  # Arrange
  set_branch test/change
  move_main_past_branch
  local before
  before=$(git -C "$WEB" rev-parse main)

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  assert_failure
  assert_output --partial 'main has moved'
  assert_equal "$(git -C "$WEB" rev-parse main)" "$before"
}

# GIVEN a test branch whose commit already has version 0.2.1
# WHEN the pipeline runs
# THEN it is refused before any check runs
@test "given a test branch whose commit already has version 0.2.1, when the pipeline runs, then it is refused before any check runs" {
  # Arrange
  set_branch test/change
  tag_current_commit 0.2.1

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  assert_failure
  assert_output --partial 'already has version 0.2.1'
  assert_equal "$(cat "$FAKE_LOG")" ""
}
