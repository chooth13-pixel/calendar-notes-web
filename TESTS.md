# Test conventions

Every test in this repo follows these conventions: the unit tests (Vitest), the behavioral script tests (bats) and the end-to-end tests (Playwright).

## Layout

- `scripts/` holds the scripts: `pipeline.sh`, the test runner `script-tests.sh` and the audit check `audit-check.js`.
- `scripts/tests/` holds the script tests: the test files (`*.bats`), their shared setup (`helpers.bash`), the mock tools (`fakes/`), the audit check's unit test (`audit-check.test.js`), and bats with its helpers as pinned git submodules (`bats/` and `test_helper/`).
- The other unit tests sit next to the code they test, in `src/`.
- `e2e/` holds the end-to-end tests.

## Conventions

- **Arrange, act, assert:** each test's body has three sections, in this order, each opened by a comment: `Arrange` sets up what the test needs, `Act` does the one thing under test, and `Assert` checks the result. When the shared setup already arranges everything, the `Arrange` comment says so.
- **Values set in the test:** shared setup, such as bats' `setup`, builds only the common ground, such as the mock tools and throwaway repos. Each test sets the values it depends on in its own `Arrange`, with shared helper functions such as `set_package_version 0.2.0` or `stub_registry_answer 200`, even when they match the setup's defaults.
- **Grouped by function:** unit tests are grouped by the function under test, under a heading named after it, such as `describe('judge', …)` in Vitest.
- **One act per test:** a test checks one action. Two actions to check are two tests.
- **Gherkin names:** a test's name reads "given <starting state>, when <action>, then <expected result>", in plain words, as one sentence. The starting state is only what holds before the action. Something that happens during the action, such as the end-to-end tests failing or a tool failing, joins the action with "and": "when the pipeline runs and the end-to-end tests fail". Several expected results are joined with "and" too.
- **Gherkin comment (bats):** above each `@test`, a comment gives the same name with one part per line: `# GIVEN`, `# WHEN` and `# THEN`, each followed by an `# AND` line for every extra part joined with "and" in the name. The comment and the name always say the same thing, so a change to one is made to both.
- **Grouped by feature (bats):** tests are grouped by the feature they check, each group opened by a `# Feature: <name>` comment and a blank line, such as `# Feature: Image cleanup`. A test belongs to one group.
- **Shared tests for cases that differ only in values:** such cases are one parameterized test, such as Vitest's `it.each`, and each case's values fill in its Gherkin name, so every case still reads as its own sentence.

For example, in bats:

```bash
# GIVEN a new commit after v0.2.0 on main
# WHEN the pipeline releases 0.2.1
# AND pin.sh fails
# THEN the run fails
@test "given a new commit after v0.2.0 on main, when the pipeline releases 0.2.1 and pin.sh fails, then the run fails" {
  # Arrange
  set_package_version 0.2.0
  tag_version 0.2.0
  stub_registry_versions 0.2.0
  stub_registry_answer 404
  export FAKE_PIN_RESULT=1

  # Act
  run "$WEB/scripts/pipeline.sh"

  # Assert
  assert_failure
}
```

And in Vitest:

```js
it('given a clean report, when it is read, then it lists nothing', () => {
  // Arrange
  const report = { vulnerabilities: {} };

  // Act
  const found = listVulnerabilities(report);

  // Assert
  expect(found).toEqual([]);
});
```
