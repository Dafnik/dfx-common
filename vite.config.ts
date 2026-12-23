import { defineConfig } from 'vite-plus';

export default defineConfig({
  fmt: {
    ignorePatterns: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      '**/.angular/**',
      '**/.astro/**',
      '**/package.json',
      '**/*.webmanifest',
      'pnpm-lock.yaml',
      '**/CHANGELOG.md',
    ],
    associations: [{ files: ['apps/*/src/app/**/*.html', 'libs/*/src/lib/**/*.html'], language: 'angular-html' }],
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
