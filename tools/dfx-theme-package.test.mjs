import { Tree } from '@angular-devkit/schematics';
import { SchematicTestRunner, UnitTestTree } from '@angular-devkit/schematics/testing';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

// Runs the schematic of the built package like the Angular CLI does. The specs in libs/dfx-theme call the source directly.
const packageRoot = resolve(import.meta.dirname, '../dist/dfx-theme');
const { schematics } = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8'));

// Outside of the repository, the schematic cannot fall back to the script in libs/dfx-theme.
process.chdir(tmpdir());

test('the built package can run ng add', async () => {
  const tree = new UnitTestTree(Tree.empty());
  tree.create(
    '/angular.json',
    JSON.stringify({
      version: 1,
      projects: {
        app: {
          projectType: 'application',
          root: '',
          sourceRoot: 'src',
          architect: { build: { builder: '@angular/build:application', options: { browser: 'src/main.ts' } } },
        },
      },
    }),
  );
  tree.create('/src/main.ts', `import { appConfig } from './app.config';\n\nbootstrapApplication(App, appConfig);\n`);
  tree.create('/src/app.config.ts', `export const appConfig: ApplicationConfig = {\n  providers: [],\n};\n`);
  tree.create('/src/index.html', '<html><head></head><body></body></html>');

  const runner = new SchematicTestRunner('dfx-theme', join(packageRoot, schematics));
  const result = await runner.runSchematic('ng-add', { storageKey: 'app-theme' }, tree);

  assert.match(result.readText('/src/app.config.ts'), /provideTheme\(withThemeStorage\(\{ key: 'app-theme' \}\)\)/);
  assert.match(result.readText('/src/index.html'), /localStorage\.getItem\("app-theme"\)/);
});
