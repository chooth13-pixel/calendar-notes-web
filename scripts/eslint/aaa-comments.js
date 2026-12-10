// ESLint rule: each test body has `// Arrange`, `// Act` and `// Assert` comments, in that order, as TESTS.md asks. A comment counts when it starts with the word, so `// Arrange: the shared setup arranges everything` counts too.
// Use it as: plugins: { local: { rules: { 'aaa-comments': aaaComments } } }, rules: { 'local/aaa-comments': 'error' }

const SECTIONS = ['Arrange', 'Act', 'Assert'];
const TEST_NAMES = new Set(['it', 'test']);

const isTestName = (node) =>
  node.type === 'Identifier' && TEST_NAMES.has(node.name);

// Matches `it(...)` and `test(...)`, and the second call of `it.each(...)(...)` and `test.each(...)(...)`.
const isTestCall = ({ callee }) =>
  isTestName(callee) ||
  (callee.type === 'CallExpression' &&
    callee.callee.type === 'MemberExpression' &&
    isTestName(callee.callee.object) &&
    callee.callee.property.name === 'each');

const sectionOf = (comment) => {
  const firstWord = /^\w+/.exec(comment.value.trim())?.[0];
  return SECTIONS.find((section) => section === firstWord);
};

export default {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Require Arrange, Act and Assert comments, in order, in each test body',
    },
    messages: {
      missing: 'Test is missing its {{sections}} comment.',
      order: 'Test has its Arrange, Act and Assert comments out of order.',
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (!isTestCall(node)) return;
        const body = node.arguments.findLast(
          (argument) =>
            argument.type === 'ArrowFunctionExpression' ||
            argument.type === 'FunctionExpression',
        );
        if (!body) return;

        const found = context.sourceCode
          .getCommentsInside(body)
          .map(sectionOf)
          .filter(Boolean);
        const missing = SECTIONS.filter((section) => !found.includes(section));
        if (missing.length > 0) {
          context.report({
            node,
            messageId: 'missing',
            data: { sections: missing.join(', ') },
          });
          return;
        }
        const firstPlaces = SECTIONS.map((section) => found.indexOf(section));
        if (
          firstPlaces.some((place, i) => i > 0 && place < firstPlaces[i - 1])
        ) {
          context.report({ node, messageId: 'order' });
        }
      },
    };
  },
};
