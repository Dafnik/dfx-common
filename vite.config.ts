import angularTemplate from 'oxlint-plugin-angular-template/configs/recommended.json' with { type: 'json' };
import { defineConfig } from 'vite-plus';
import type { OxlintConfig, OxlintOverride } from 'vite-plus/lint';

export default defineConfig({
  lint: {
    ignorePatterns: [
      // Spartan manages the Helm components.
      'libs/ui/**',
      // Minified inline script shipped by ng add.
      'libs/dfx-theme/schematics/ng-add/files/fouc-prevention.js',
    ],
    extends: [angularTemplate as OxlintConfig],
    jsPlugins: [{ name: '@angular-eslint', specifier: '@angular-eslint/eslint-plugin' }],
    categories: { correctness: 'error' },
    rules: {
      // Additional ESLint and TypeScript rules outside the correctness category.
      'no-array-constructor': 'error',
      'no-case-declarations': 'error',
      'no-empty': 'error',
      'no-empty-function': 'error',
      'no-fallthrough': 'error',
      'no-prototype-builtins': 'error',
      'no-regex-spaces': 'error',
      'no-unexpected-multiline': 'error',
      'no-useless-assignment': 'error',
      'no-var': 'error',
      'prefer-const': 'error',
      'prefer-rest-params': 'error',
      'prefer-spread': 'error',
      'preserve-caught-error': 'error',
      'typescript/adjacent-overload-signatures': 'error',
      'typescript/array-type': 'error',
      'typescript/ban-ts-comment': 'error',
      'typescript/ban-tslint-comment': 'error',
      'typescript/class-literal-property-style': 'error',
      'typescript/consistent-generic-constructors': 'error',
      'typescript/consistent-indexed-object-style': 'error',
      'typescript/consistent-type-assertions': 'error',
      'typescript/consistent-type-definitions': 'error',
      'typescript/no-confusing-non-null-assertion': 'error',
      'typescript/no-empty-object-type': 'error',
      'typescript/no-explicit-any': 'error',
      'typescript/no-inferrable-types': 'error',
      'typescript/no-namespace': 'error',
      'typescript/no-require-imports': 'error',
      'typescript/no-unnecessary-type-constraint': 'error',
      'typescript/no-unsafe-function-type': 'error',
      'typescript/prefer-for-of': 'error',
      'typescript/prefer-function-type': 'error',

      '@angular-eslint/contextual-lifecycle': 'error',
      '@angular-eslint/no-empty-lifecycle-method': 'error',
      '@angular-eslint/no-input-rename': 'error',
      '@angular-eslint/no-inputs-metadata-property': 'error',
      '@angular-eslint/no-output-native': 'error',
      '@angular-eslint/no-output-on-prefix': 'error',
      '@angular-eslint/no-output-rename': 'error',
      '@angular-eslint/no-outputs-metadata-property': 'error',
      '@angular-eslint/prefer-inject': 'error',
      '@angular-eslint/prefer-on-push-component-change-detection': 'error',
      '@angular-eslint/prefer-standalone': 'error',
      '@angular-eslint/use-pipe-transform-interface': 'error',
      '@angular-eslint/use-lifecycle-interface': 'warn',
      // Restore Angular accessibility checks disabled by the bridge and keep tag style optional.
      '@angular-eslint/template/click-events-have-key-events': 'error',
      '@angular-eslint/template/interactive-supports-focus': 'error',
      '@angular-eslint/template/label-has-associated-control': 'error',
      '@angular-eslint/template/prefer-self-closing-tags': 'off',
    },
    overrides: [
      {
        files: ['libs/dfx-bootstrap-table/**/*.ts'],
        rules: {
          '@angular-eslint/directive-selector': 'warn',
          '@angular-eslint/component-selector': ['warn', { type: 'element', prefix: 'ngb', style: 'kebab-case' }],
          '@angular-eslint/no-inputs-metadata-property': 'warn',
          '@angular-eslint/no-output-rename': 'warn',
          '@angular-eslint/no-input-rename': 'warn',
        },
      },
      ...['helper', 'openapi', 'qrcode', 'theme'].map((lib): OxlintOverride => {
        const prefix = lib === 'openapi' ? 'lib' : '';
        return {
          files: [`libs/dfx-${lib}/**/*.ts`],
          rules: {
            '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix, style: 'camelCase' }],
            '@angular-eslint/component-selector': ['error', { type: 'element', prefix, style: 'kebab-case' }],
          },
        };
      }),
    ],
  },
  fmt: {
    ignorePatterns: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      '**/.angular/**',
      '**/.astro/**',
      '**/package.json',
      'pnpm-lock.yaml',
      '**/CHANGELOG.md',
    ],
    associations: [{ files: ['apps/*/src/app/**/*.html', 'libs/**/src/lib/**/*.html'], language: 'angular-html' }],
    printWidth: 140,
    singleQuote: true,
    bracketSpacing: true,
    bracketSameLine: true,
    trailingComma: 'all',
    htmlWhitespaceSensitivity: 'ignore',
    sortImports: {
      customGroups: [
        { groupName: 'angular', elementNamePattern: ['@angular/**'] },
        { groupName: 'rxjs', elementNamePattern: ['rxjs', 'rxjs/**'] },
        { groupName: 'app', elementNamePattern: ['@app/**'] },
      ],
      groups: [
        'angular',
        'rxjs',
        ['builtin', 'external', 'internal', 'subpath'],
        'app',
        ['parent', 'sibling', 'index', 'style', 'unknown'],
      ],
      newlinesBetween: true,
      sortSideEffects: false,
    },
    sortTailwindcss: true,
  },
});
