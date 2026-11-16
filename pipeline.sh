#!/usr/bin/env bash
# The line above tells the system to run this file with bash.
#
# The reminder-web pipeline. Stages run fastest first, and a failing stage stops the run.
#
#   Stage 1, quick checks: format check, type check, lint with code analysis, security scan.
#   Stage 2, unit tests:   with a coverage report that never stops the run.
#   Stage 3, build:        the web image and a security scan of it, on the main branch only.
#
# Run it from anywhere: ./pipeline.sh


### Pipeline definitions

# (-u) treat an unset variable as an error, and (-o pipefail) treat a chain of commands joined by "|" fail when any command in it fails.
set -uo pipefail

# Move to the folder this script lives in, so it works from any folder.
cd "$(dirname "$0")"

# Remember when the run started. SECONDS is bash's built-in timer.
run_start=$SECONDS

# The name of the stage that is running. Empty until the first stage starts.
stage=""

# When the running stage started, in seconds on the same timer.
stage_start=0

# step: runs one step of a stage. A failing step ends the whole run.
# Use it as: step "<name>" <command> <arguments>
step() {
  # Keep the first argument as the step's name, visible only in this function.
  local name=$1
  # Drop the name from the arguments, so only the command is left.
  shift
  echo
  echo "--- $name"
  # Run the command. The "!" makes the block below run only when it fails.
  if ! "$@"; then
    echo
    echo "FAILED: $stage, at \"$name\". The run stops here."
    # End the script with exit code 1, which means failure.
    exit 1
  fi
}

# end_stage: prints the result and time of the stage that just finished.
end_stage() {
  # Do nothing when no stage has started yet (the name is still empty).
  if [ -n "$stage" ]; then
    echo
    echo "PASSED: $stage ($((SECONDS - stage_start))s)"
  fi
}

# start_stage: closes the stage before, then starts a new one.
# Use it as: start_stage "<name>"
start_stage() {
  # Print the result of the stage before, if there was one.
  end_stage
  stage=$1
  stage_start=$SECONDS
  echo
  echo "=== $stage"
}

### Pipeline execution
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
  step "Build the image" docker build -t reminder-web:build .
  # The scan runs twice, because one Trivy run cannot show every finding and stop on only some of them.
  # "--scanners vuln" looks only for known security problems, and "--exit-code" is what Trivy returns when it finds any.
  # First pass: show the lower findings. It never stops the run.
  step "Scan the image, lower findings" trivy image --scanners vuln --severity UNKNOWN,LOW,MEDIUM --exit-code 0 reminder-web:build
  # Second pass: a high or critical finding stops the run.
  step "Scan the image, high and critical findings" trivy image --scanners vuln --severity HIGH,CRITICAL --exit-code 1 reminder-web:build
  end_stage
else
  end_stage
  echo
  echo "SKIPPED: Stage 3: build. It runs only on the main branch, and this branch is \"$branch\"."
fi
echo
echo "Pipeline passed ($((SECONDS - run_start))s)."
