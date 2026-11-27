#!/usr/bin/env bats
# Behavioral tests for pipeline.sh: each test runs the whole script in a throwaway web repo, with a throwaway gitops repo next to it and mock tools for npm, docker, trivy and curl, and a mock pin-web.sh in the gitops folder. They check the happy path of a release on main. The layout follows TESTS.md.

load helpers

setup() {
  use_fakes
  set_up_repos
}

@test "given a new commit after v0.2.0 on main, when the pipeline runs, then the image is pushed as 0.2.1" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  stub_registry_versions 0.2.0
  stub_registry_answer 404

  # Act
  run "$WEB/pipeline.sh"

  # Assert
  run grep --fixed-strings --line-regexp "docker push localhost:5001/calendar-notes-web:0.2.1" "$FAKE_LOG"
  assert_success
}

@test "given a new commit after v0.2.0 on main, when the pipeline runs, then the commit is tagged v0.2.1" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  stub_registry_versions 0.2.0
  stub_registry_answer 404

  # Act
  run "$WEB/pipeline.sh"

  # Assert
  run git -C "$WEB" tag --points-at HEAD
  assert_output "v0.2.1"
}

@test "given a new commit after v0.2.0 on main, when the pipeline runs, then the local image localhost:5001/calendar-notes-web:0.2.1 is removed" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  stub_registry_versions 0.2.0
  stub_registry_answer 404

  # Act
  run "$WEB/pipeline.sh"

  # Assert
  run grep --fixed-strings --line-regexp "docker image rm localhost:5001/calendar-notes-web:0.2.1" "$FAKE_LOG"
  assert_success
}

@test "given the registry gives sha256:abc for 0.2.1, when the pipeline releases 0.2.1, then gitops's pin-web.sh gets 0.2.1 and sha256:abc, in the pin and in the image line" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  stub_registry_versions 0.2.0
  stub_registry_answer 404
  stub_registry_fingerprint sha256:abc

  # Act
  run "$WEB/pipeline.sh"

  # Assert
  run grep --fixed-strings --line-regexp "pin-web.sh 0.2.1 sha256:abc Image: sha256:abc" "$FAKE_LOG"
  assert_success
}

@test "given the registry already holds the image, when the pipeline releases 0.2.1, then pin-web.sh still gets its fingerprint" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  stub_registry_versions 0.2.0
  stub_registry_answer 200
  stub_registry_fingerprint sha256:abc

  # Act
  run "$WEB/pipeline.sh"

  # Assert
  run grep --fixed-strings --line-regexp "pin-web.sh 0.2.1 sha256:abc Image already in the registry" "$FAKE_LOG"
  assert_success
}

@test "given the registry gives no fingerprint, when the pipeline runs, then it fails without calling pin-web.sh" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  stub_registry_versions 0.2.0
  stub_registry_answer 404
  stub_registry_fingerprint ""

  # Act
  run "$WEB/pipeline.sh"

  # Assert
  assert_failure
  run grep --fixed-strings "pin-web.sh" "$FAKE_LOG"
  assert_failure
}

@test "given pin-web.sh fails, when the pipeline releases 0.2.1, then the run fails" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  stub_registry_versions 0.2.0
  stub_registry_answer 404
  export FAKE_PIN_RESULT=1

  # Act
  run "$WEB/pipeline.sh"

  # Assert
  assert_failure
}
