# Test conventions

Every test in this repo follows these conventions: the unit tests (Vitest), the behavioral script tests (bats) and the end-to-end tests (Playwright).

## Layout

- `scripts/` holds the scripts: `pipeline.sh`, the test runner `script-tests.sh`, the audit check `audit-check.js`, and the lint rule `eslint/aaa-comments.js`, which checks the arrange, act, assert comments below.
- `scripts/tests/` holds the script tests: the test files (`*.bats`), their shared setup (`helpers.bash`), the mock tools (`fakes/`), the audit check's unit test (`audit-check.test.js`), and bats with its helpers as pinned git submodules (`bats/` and `test_helper/`).
- The other unit tests sit next to the code they test, in `src/`.
- `src/test-setup.ts` runs before the unit tests and gives jsdom the `<dialog>` behaviour it lacks: opening, closing with a `close` event, and Escape cancelling.
- `e2e/` holds the end-to-end tests. Each spec imports `test` and `expect` from `e2e/fixtures.ts`, not straight from Playwright: on every page it stands in for `crypto.randomUUID()`, which browsers leave out on the test stack's plain-http address, so each new event gets the next running number as its id, starting at `1` on each page load.
- `load-test/` holds the k6 load test, run by hand (see the README's Load test section). The test conventions below don't apply to it: it is a load plan with pass rules, not a test of behaviour.

## Conventions

- **Arrange, act, assert:** each test's body has three sections, in this order, each opened by a comment: `Arrange` sets up what the test needs, `Act` does the one thing under test, and `Assert` checks the result. When the shared setup already arranges everything, the `Arrange` comment says so. `npm run lint` checks this in the unit tests: a test fails the lint when a comment is missing or out of order. A comment counts when its first word is `Arrange`, `Act` or `Assert`.
- **Values set in the test:** shared setup, such as bats' `setup`, builds only the common ground, such as the mock tools and throwaway repos. Each test sets the values it depends on in its own `Arrange`, with shared helper functions such as `set_package_version 0.2.0` or `stub_registry_answer 200`, even when they match the setup's defaults.
- **Grouped by function:** unit tests are grouped by the function under test, under a heading named after it, such as `describe('judge', …)` in Vitest.
- **One act per test:** a test checks one action. Two actions to check are two tests.
- **End-to-end exception:** the arrange, act, assert and one-act rules don't apply to the end-to-end tests. Each is a user scenario that may act and check several times along its flow, and the lint skips them.
- **Gherkin names:** a test's name reads "given <starting state>, when <action>, then <expected result>", in plain words. In bats it is one sentence. The starting state is only what holds before the action. Something that happens during the action, such as the end-to-end tests failing or a tool failing, joins the action with "and": "when the pipeline runs and the end-to-end tests fail". Several expected results are joined with "and" too.
- **Gherkin names (Vitest and Playwright):** a test's name is a template string with one part per line, in the same words: a `GIVEN` line, a `WHEN` line and a `THEN` line. It starts right after the opening backtick and ends right after its last part, with the `WHEN`, `THEN` and `AND` lines indented one level deeper than the line the name starts on, so a report shows the `GIVEN` part next to the test's path. Each extra part joined with "and" gets its own `AND` line after the line it adds to, as in the bats comments.
- **Gherkin comment (bats):** above each `@test`, a comment gives the same name with one part per line: `# GIVEN`, `# WHEN` and `# THEN`, each followed by an `# AND` line for every extra part joined with "and" in the name. The comment and the name always say the same thing, so a change to one is made to both.
- **Grouped by feature (bats):** tests are grouped by the feature they check, each group opened by a `# Feature: <name>` comment and a blank line, such as `# Feature: Image cleanup`. A test belongs to one group.
- **Shared tests for cases that differ only in values:** such cases are one parameterized test, such as Vitest's `it.each`, and each case's values fill in its Gherkin name, so every case still reads as its own name.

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

```ts
it(`GIVEN a saved event
  WHEN it is read back
  THEN it is the same event`, async () => {
  // Arrange
  const store = await IndexedDbEventStore.open();
  const saved = await store.add({ title: 'Dentist', date: '2026-11-03' });

  // Act
  const byId = await store.get(saved.id);

  // Assert
  expect(byId).toEqual(saved);
});
```
