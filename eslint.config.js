import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['dist/', 'node_modules/', 'playwright-report/', 'test-results/']),
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.json', './tsconfig.node.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // PLAT-17: CSP の style-src 'self' は style 属性の文字列を止める。見た目は CSS のクラスか style オブジェクトで行う。
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute[name.name='style'] > :matches(Literal, JSXExpressionContainer > Literal, JSXExpressionContainer > TemplateLiteral)",
          message: 'style="..." の文字列は CSP（style-src \'self\'）で止まる。CSS のクラスか style オブジェクトを使う。',
        },
      ],
    },
  },
  {
    files: ['**/*.js'],
    extends: [tseslint.configs.disableTypeChecked],
  },
);
