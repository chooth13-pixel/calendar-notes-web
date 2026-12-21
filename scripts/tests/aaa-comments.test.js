import { Linter } from 'eslint';
import { describe, expect, it } from 'vitest';
import aaaComments from '../eslint/aaa-comments.js';

const config = [
  {
    plugins: { local: { rules: { 'aaa-comments': aaaComments } } },
    rules: { 'local/aaa-comments': 'error' },
  },
];

const lint = (code) =>
  new Linter().verify(code, config).map((message) => message.message);

const testWith = (comments) => `
it('a test', () => {
  ${comments.map((comment) => `// ${comment}\n  const x${comments.indexOf(comment)} = 1;`).join('\n  ')}
});
`;

describe('aaa-comments', () => {
  it(`GIVEN a test with Arrange, Act and Assert comments, in that order
    WHEN it is linted
    THEN it passes`, () => {
    // Arrange
    const code = testWith(['Arrange', 'Act', 'Assert']);

    // Act
    const messages = lint(code);

    // Assert
    expect(messages).toEqual([]);
  });

  it.each([
    ['Arrange', ['Act', 'Assert']],
    ['Act', ['Arrange', 'Assert']],
    ['Assert', ['Arrange', 'Act']],
  ])(
    `GIVEN a test missing its %s comment
    WHEN it is linted
    THEN it fails, naming that comment as missing`,
    (missing, comments) => {
      // Arrange
      const code = testWith(comments);

      // Act
      const messages = lint(code);

      // Assert
      expect(messages).toEqual([`Test is missing its ${missing} comment.`]);
    },
  );

  it(`GIVEN a test with its Act comment before its Arrange comment
    WHEN it is linted
    THEN it fails, saying the comments are out of order`, () => {
    // Arrange
    const code = testWith(['Act', 'Arrange', 'Assert']);

    // Act
    const messages = lint(code);

    // Assert
    expect(messages).toEqual([
      'Test has its Arrange, Act and Assert comments out of order.',
    ]);
  });

  it(`GIVEN a test whose Arrange comment has words after it
    WHEN it is linted
    THEN it passes`, () => {
    // Arrange
    const code = testWith([
      'Arrange: the shared setup arranges everything',
      'Act',
      'Assert',
    ]);

    // Act
    const messages = lint(code);

    // Assert
    expect(messages).toEqual([]);
  });

  it.each([
    ['a parameterized it.each test', "it.each([[1]])('case %s', (n) => {\n});"],
    ['a Playwright test', "test('a flow', async ({ page }) => {\n});"],
  ])(
    `GIVEN %s with no comments
    WHEN it is linted
    THEN it fails like a plain it`,
    (_kind, code) => {
      // Arrange
      const source = code;

      // Act
      const messages = lint(source);

      // Assert
      expect(messages).toEqual([
        'Test is missing its Arrange, Act, Assert comment.',
      ]);
    },
  );

  it(`GIVEN a beforeEach, a describe body and a helper function with no comments
    WHEN they are linted
    THEN they pass`, () => {
    // Arrange
    const code = `
describe('a group', () => {
  beforeEach(() => {
    setUp();
  });
});
const helper = () => {
  doSomething();
};
`;

    // Act
    const messages = lint(code);

    // Assert
    expect(messages).toEqual([]);
  });
});
