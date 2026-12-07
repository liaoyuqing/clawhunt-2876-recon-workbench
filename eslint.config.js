import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * 金额格式化只允许走 src/lib/money.ts。
 * 其他文件出现 .toFixed( 即报错，避免组件里各自拼「￥ + 数字 + 两位小数」。
 */
const noInlineMoneyFormat = {
  meta: {
    type: 'problem',
    docs: { description: '金额格式化必须复用 lib/money.ts' },
    schema: [],
    messages: {
      noInline: '不要在组件里手写 toFixed 格式化金额，请使用 src/lib/money.ts 的导出函数。',
    },
  },
  create(context) {
    const filename = String(context.filename ?? context.getFilename());
    if (filename.replace(/\\/g, '/').endsWith('/src/lib/money.ts')) {
      return {};
    }
    return {
      CallExpression(node) {
        const callee = node.callee;
        if (
          callee.type === 'MemberExpression' &&
          !callee.computed &&
          callee.property.type === 'Identifier' &&
          callee.property.name === 'toFixed'
        ) {
          context.report({ node, messageId: 'noInline' });
        }
      },
    };
  },
};

const localMoneyRule = {
  rules: { 'no-inline-money-format': noInlineMoneyFormat },
};

export default tseslint.config(
  { ignores: ['dist/', 'coverage/', 'node_modules/', 'public/mockServiceWorker.js'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.browser, ...globals.node },
    },
    plugins: { local: localMoneyRule },
    rules: {
      'local/no-inline-money-format': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['tests/**/*.{ts,tsx}', 'scripts/**/*.mjs'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.node, ...globals.browser },
    },
    rules: { 'local/no-inline-money-format': 'off' },
  },
);
