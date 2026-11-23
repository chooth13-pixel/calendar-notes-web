#!/usr/bin/env bats
# Behavioral tests for pipeline.sh: each test runs the whole script in a throwaway web repo, with a throwaway gitops repo next to it and stand-in tools for npm, docker, trivy and curl. They check the happy path of a release on main. The layout follows TESTS.md.

load helpers

setup() {
  use_fakes
  set_up_repos
}

@test "given a new commit after v0.2.0 on main, when the pipeline runs, then the image is pushed as 0.2.1" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  set_pinned_version 0.1.0
  stub_registry_versions 0.2.0
  stub_registry_answer 404
  stub_digest sha256:feed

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
  set_pinned_version 0.1.0
  stub_registry_versions 0.2.0
  stub_registry_answer 404
  stub_digest sha256:feed

  # Act
  run "$WEB/pipeline.sh"

  # Assert
  run git -C "$WEB" tag --points-at HEAD
  assert_output "v0.2.1"
}

@test "given a new commit after v0.2.0 on main, when the pipeline runs, then the gitops repo gets the commit on test/web-0.2.1 that starts its pipeline" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  set_pinned_version 0.1.0
  stub_registry_versions 0.2.0
  stub_registry_answer 404
  stub_digest sha256:feed

  # Act
  run "$WEB/pipeline.sh"

  # Assert
  run git -C "$GITOPS_REPO" log -1 --format=%s test/web-0.2.1
  assert_output "Pin web version 0.2.1"
}

@test "given gitops pins 0.1.0, when the pipeline releases 0.2.1, then newTag in base/kustomization.yaml on test/web-0.2.1 is 0.2.1" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  set_pinned_version 0.1.0
  stub_registry_versions 0.2.0
  stub_registry_answer 404
  stub_digest sha256:feed

  # Act
  run "$WEB/pipeline.sh"

  # Assert
  run git -C "$GITOPS_REPO" show test/web-0.2.1:base/kustomization.yaml
  assert_line "    newTag: 0.2.1"
}

@test "given a new commit after v0.2.0 on main, when the pipeline runs, then the local image localhost:5001/calendar-notes-web:0.2.1 is removed" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  set_pinned_version 0.1.0
  stub_registry_versions 0.2.0
  stub_registry_answer 404
  stub_digest sha256:feed

  # Act
  run "$WEB/pipeline.sh"

  # Assert
  run grep --fixed-strings --line-regexp "docker image rm localhost:5001/calendar-notes-web:0.2.1" "$FAKE_LOG"
  assert_success
}
