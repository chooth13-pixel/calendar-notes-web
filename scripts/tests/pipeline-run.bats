#!/usr/bin/env bats
# Behavioral tests for pipeline.sh: each test runs the whole script in a throwaway web repo, with a throwaway gitops repo next to it and mock tools for npm, docker, trivy and curl, and a mock pin.sh in the gitops folder. They check the happy path of a release on main, with the web image and its test image. The layout follows TESTS.md.

load helpers

setup() {
  use_fakes
  set_up_repos
}

# Feature: Image build

# GIVEN a new commit after v0.2.0 on main
# WHEN the pipeline runs
# THEN the test image is built from e2e.Dockerfile
# AND the test image is scanned for high and critical findings
@test "given a new commit after v0.2.0 on main, when the pipeline runs, then the test image is built from e2e.Dockerfile and the test image is scanned for high and critical findings" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  stub_registry_versions 0.2.0
  stub_registry_answer 404

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  run grep --fixed-strings --line-regexp "docker build --provenance=false -f e2e.Dockerfile -t calendar-notes-web-e2e:build ." "$FAKE_LOG"
  assert_success
  run grep --fixed-strings --line-regexp "trivy image --scanners vuln --severity HIGH,CRITICAL --exit-code 1 --ignore-unfixed calendar-notes-web-e2e:build" "$FAKE_LOG"
  assert_success
}

# Feature: Image push

# GIVEN a new commit after v0.2.0 on main
# WHEN the pipeline runs
# THEN the image is pushed as 0.2.1
# AND the test image is pushed as 0.2.1
@test "given a new commit after v0.2.0 on main, when the pipeline runs, then the image is pushed as 0.2.1 and the test image is pushed as 0.2.1" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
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

# GIVEN a new commit after v0.2.0 on main
# WHEN the pipeline runs
# THEN the commit is tagged v0.2.1
@test "given a new commit after v0.2.0 on main, when the pipeline runs, then the commit is tagged v0.2.1" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  stub_registry_versions 0.2.0
  stub_registry_answer 404

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  run git -C "$WEB" tag --points-at HEAD
  assert_output "v0.2.1"
}

# GIVEN a new commit after v0.2.0 on main
# WHEN the pipeline runs
# THEN the v0.2.1 tag is annotated
# AND its message is "Version 0.2.1"
# AND it has a tagger and a date
@test "given a new commit after v0.2.0 on main, when the pipeline runs, then the v0.2.1 tag is annotated, its message is Version 0.2.1 and it has a tagger and a date" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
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

# GIVEN a new commit after v0.2.0 on main
# WHEN the pipeline releases 0.2.1
# AND the registry gives sha256:abc for the image and the test image
# THEN it calls gitops's pin.sh with web, 0.2.1 and sha256:abc, in the pin and in the image line
# AND pin.sh gets the test image line with sha256:abc
@test "given a new commit after v0.2.0 on main, when the pipeline releases 0.2.1 and the registry gives sha256:abc for the image and the test image, then it calls gitops's pin.sh with web, 0.2.1 and sha256:abc, in the pin and in the image line and pin.sh gets the test image line with sha256:abc" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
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

# GIVEN a new commit after v0.2.0 on main
# WHEN the pipeline runs
# AND the registry gives no fingerprint
# THEN it fails
# AND pin.sh is not called
@test "given a new commit after v0.2.0 on main, when the pipeline runs and the registry gives no fingerprint, then it fails and pin.sh is not called" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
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

# GIVEN a new commit after v0.2.0 on main
# WHEN the pipeline runs
# THEN the local image localhost:5001/calendar-notes-web:0.2.1 is removed
@test "given a new commit after v0.2.0 on main, when the pipeline runs, then the local image localhost:5001/calendar-notes-web:0.2.1 is removed" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  stub_registry_versions 0.2.0
  stub_registry_answer 404

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  run grep --fixed-strings --line-regexp "docker image rm localhost:5001/calendar-notes-web:0.2.1" "$FAKE_LOG"
  assert_success
}
