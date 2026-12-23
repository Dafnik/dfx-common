import { lastValueFrom, of } from 'rxjs';

import { Tree, callRule } from '@angular-devkit/schematics';
import { SchematicTestRunner } from '@angular-devkit/schematics/testing';
import { vi } from 'vitest';

import { ngAdd } from '../../schematics/ng-add';

describe('dfx-theme ng-add schematic', () => {
  const runner = new SchematicTestRunner('dfx-theme', 'libs/dfx-theme/schematics/collection.json');

  it('adds provideTheme and the flash prevention script for a single application project', async () => {
    const tree = await runNgAdd({}, createWorkspaceTree());
    const appConfig = tree.readText('/src/app/app.config.ts');
    const indexHtml = tree.readText('/src/index.html');

    expect(appConfig).toContain("import { provideTheme } from 'dfx-theme';");
    expect(appConfig).toContain('providers: [provideTheme()]');
    expect(indexHtml).toContain('dfx-theme Flash Prevention');
    expect(indexHtml).toContain('localStorage.getItem("theme")');
    expect(indexHtml).toContain('const useStorage = false;');
  });

  it('adds storage support when storage is enabled', async () => {
    const tree = await runNgAdd({ storage: true }, createWorkspaceTree());
    const appConfig = tree.readText('/src/app/app.config.ts');
    const indexHtml = tree.readText('/src/index.html');

    expect(appConfig).toContain("import { provideTheme, withThemeStorage } from 'dfx-theme';");
    expect(appConfig).toContain('providers: [provideTheme(withThemeStorage())]');
    expect(indexHtml).toContain('localStorage.getItem("theme")');
    expect(indexHtml).toContain('const useStorage = true;');
  });

  it('adds storage support with a custom storage key', async () => {
    const tree = await runNgAdd({ storageKey: 'app-theme' }, createWorkspaceTree());
    const appConfig = tree.readText('/src/app/app.config.ts');
    const indexHtml = tree.readText('/src/index.html');

    expect(appConfig).toContain("withThemeStorage({ key: 'app-theme' })");
    expect(indexHtml).toContain('localStorage.getItem("app-theme")');
  });

  it('requires a project when multiple application projects exist', async () => {
    await expect(lastValueFrom(runner.callRule(ngAdd({}), createWorkspaceTree(['app', 'admin'])))).rejects.toThrow(
      'Multiple application projects found (app, admin). Run ng add dfx-theme --project <name>.',
    );
  });

  describe('without a project', () => {
    it.each(['projects/admin', 'projects/admin/src/app'])('uses the application that contains %s', async (workingDirectory) => {
      const tree = await runNgAdd({ workingDirectory }, createWorkspaceTree(['app', 'admin', 'admin-old']));

      expect(tree.readText('/projects/admin/src/app/app.config.ts')).toContain('provideTheme()');
      expect(tree.readText('/projects/admin-old/src/app/app.config.ts')).not.toContain('provideTheme()');
      expect(tree.readText('/src/app/app.config.ts')).not.toContain('provideTheme()');
    });

    it.each([undefined, 'projects/lib', 'docs'])('uses the only application in %s', async (workingDirectory) => {
      const tree = await runNgAdd({ workingDirectory }, createWorkspaceTreeWithLibrary(['admin']));

      expect(tree.readText('/projects/admin/src/app/app.config.ts')).toContain('provideTheme()');
    });

    it.each([undefined, 'projects/lib', 'docs'])('requires a project for multiple applications in %s', async (workingDirectory) => {
      await expect(runNgAdd({ workingDirectory }, createWorkspaceTreeWithLibrary(['app', 'admin']))).rejects.toThrow(
        'Multiple application projects found (app, admin). Run ng add dfx-theme --project <name>.',
      );
    });

    it('prefers the requested project over the current folder', async () => {
      const tree = await runNgAdd({ project: 'app', workingDirectory: 'projects/admin' }, createWorkspaceTree(['app', 'admin']));

      expect(tree.readText('/src/app/app.config.ts')).toContain('provideTheme()');
      expect(tree.readText('/projects/admin/src/app/app.config.ts')).not.toContain('provideTheme()');
    });
  });

  it('does not duplicate the flash prevention script when run again', async () => {
    const tree = await runNgAdd({}, createWorkspaceTree());
    const updatedTree = await runNgAdd({}, tree);
    const appConfig = updatedTree.readText('/src/app/app.config.ts');
    const indexHtml = updatedTree.readText('/src/index.html');

    expect(indexHtml.match(/dfx-theme Flash Prevention/g)).toHaveLength(1);
    expect(appConfig.match(/provideTheme\(\)/g)).toHaveLength(1);
  });

  it('prepends the theme provider to existing providers', async () => {
    const initialTree = createWorkspaceTree();
    initialTree.overwrite(
      '/src/app/app.config.ts',
      `import { ApplicationConfig } from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [existingProvider],
};
`,
    );

    const tree = await runNgAdd({}, initialTree);

    expect(tree.readText('/src/app/app.config.ts')).toContain('providers: [provideTheme(), existingProvider]');
  });

  it('inserts a readable script that runs', async () => {
    const tree = await runNgAdd({ storageKey: `it's </script> $&` }, createWorkspaceTree());
    const scripts = [...tree.readText('/src/index.html').matchAll(/<script>(.*?)<\/script>/gs)];

    expect(scripts).toHaveLength(1);
    expect(scripts[0][1]).toContain("const defaultTheme = 'system';");

    const getItem = vi.fn(() => 'dark');
    new Function('localStorage', scripts[0][1])({ getItem });

    expect(getItem).toHaveBeenCalledExactlyOnceWith(`it's </script> $&`);
    expect(document.documentElement.className).toBe('dark');
  });

  it('treats an empty storage key like the default key', async () => {
    const tree = await runNgAdd({ storageKey: '' }, createWorkspaceTree());

    expect(tree.readText('/src/app/app.config.ts')).toContain('provideTheme(withThemeStorage())');
    expect(tree.readText('/src/index.html')).toContain('localStorage.getItem("theme")');
  });

  describe('enabling storage later', () => {
    it('adds storage to the existing provider', async () => {
      const tree = await runNgAdd({ storage: true }, await runNgAdd({}, createWorkspaceTree()));
      const appConfig = tree.readText('/src/app/app.config.ts');

      expect(appConfig).toContain("import { provideTheme, withThemeStorage } from 'dfx-theme';");
      expect(appConfig).toContain('providers: [provideTheme(withThemeStorage())]');
      expect(tree.readText('/src/index.html')).toContain('localStorage.getItem("theme")');
      expect(tree.readText('/src/index.html')).toContain('const useStorage = true;');
    });

    it('adds the storage key to the provider and the existing script', async () => {
      const tree = await runNgAdd({ storageKey: 'app-theme' }, await runNgAdd({}, createWorkspaceTree()));
      const indexHtml = tree.readText('/src/index.html');

      expect(tree.readText('/src/app/app.config.ts')).toContain("providers: [provideTheme(withThemeStorage({ key: 'app-theme' }))]");
      expect(indexHtml).toContain('localStorage.getItem("app-theme")');
      expect(indexHtml).not.toContain('getItem("theme")');
      expect(indexHtml).toContain('const useStorage = true;');
      expect(indexHtml.match(/dfx-theme Flash Prevention/g)).toHaveLength(1);
    });

    it.each([
      [
        'one line',
        "provideTheme(withThemeConfig({ defaultTheme: 'dark' }))",
        "provideTheme(withThemeStorage(), withThemeConfig({ defaultTheme: 'dark' }))",
      ],
      [
        'multiple lines',
        `provideTheme(
      // Uses :) and withThemeStorage() is not configured
      withThemeConfig({ defaultTheme: 'dark' }),
      withThemeStrategies([(element) => element.setAttribute('title', ')')]),
    )`,
        `provideTheme(
      withThemeStorage(),
      // Uses :) and withThemeStorage() is not configured
      withThemeConfig({ defaultTheme: 'dark' }),
      withThemeStrategies([(element) => element.setAttribute('title', ')')]),
    )`,
      ],
      ['whitespace only', 'provideTheme( )', 'provideTheme(withThemeStorage() )'],
      ['a comment only', 'provideTheme(/* defaults */)', 'provideTheme(withThemeStorage()/* defaults */)'],
    ])('keeps existing features (%s)', async (_name, provider, expected) => {
      const tree = await runNgAdd({ storage: true }, createTreeWithProvider(provider));

      expect(tree.readText('/src/app/app.config.ts')).toContain(`providers: [${expected}, existingProvider]`);
    });

    it('ignores provideTheme() in comments and strings', async () => {
      const initialTree = createWorkspaceTree();
      const comment = `// provideTheme() or 'provideTheme()'`;
      initialTree.overwrite(
        '/src/app/app.config.ts',
        `${comment}\nexport const appConfig: ApplicationConfig = {\n  providers: [log('provideTheme()'), provideTheme()],\n};\n`,
      );

      const appConfig = (await runNgAdd({ storage: true }, initialTree)).readText('/src/app/app.config.ts');

      expect(appConfig).toContain(comment);
      expect(appConfig).toContain("providers: [log('provideTheme()'), provideTheme(withThemeStorage())]");
    });
  });

  describe('inserting a script for an existing withThemeConfig()', () => {
    it.each([
      ["{ defaultTheme: 'dark', enableSystem: false }", "'dark'", false],
      ['{ defaultTheme: "light" }', "'light'", true],
      ['{ enableSystem: false }', "'system'", false],
      ['{}', "'system'", true],
      ["{\n  // Not 'light', {see} docs\n  defaultTheme: 'dark', /* a, b */\n}", "'dark'", true],
    ])('uses the values of %s', async (config, defaultTheme, enableSystem) => {
      const warnings = await collectWarnings(async () => {
        const tree = await runNgAdd({ storage: true }, createTreeWithProvider(`provideTheme(withThemeConfig(${config}))`));
        const indexHtml = tree.readText('/src/index.html');

        expect(indexHtml).toContain(`const defaultTheme = ${defaultTheme};`);
        expect(indexHtml).toContain(`const enableSystem = ${enableSystem};`);
      });

      expect(warnings).toEqual([]);
    });

    it.each([
      'config',
      '{ defaultTheme }',
      '{ defaultTheme: DEFAULT }',
      "{ ...config, defaultTheme: 'dark' }",
      '{ enableSystem: !isKiosk }',
    ])('warns and uses the defaults when the values cannot be read from %s', async (config) => {
      const warnings = await collectWarnings(async () => {
        const tree = await runNgAdd({}, createTreeWithProvider(`provideTheme(withThemeConfig(${config}))`));
        const indexHtml = tree.readText('/src/index.html');

        expect(indexHtml).toContain("const defaultTheme = 'system';");
        expect(indexHtml).toContain('const enableSystem = true;');
      });

      expect(warnings).toEqual([expect.stringContaining('withThemeConfig()')]);
    });
  });

  describe('replacing an existing script', () => {
    const oldScript = `const t=localStorage.getItem('app-theme')||'system'`;
    const createTreeWithScript = (provider: string, script: string, openingTag = '<script>') => {
      const tree = createTreeWithProvider(provider);
      tree.overwrite('/src/index.html', `<head>\n  <!-- dfx-theme Flash Prevention -->\n  ${openingTag}${script}</script>\n</head>`);

      return tree;
    };

    it('replaces the script of an older version and leaves everything else alone', async () => {
      const otherScript = `<!-- Other --><script>localStorage.getItem('theme')</script>`;
      const initialTree = createTreeWithProvider('provideTheme()');
      initialTree.overwrite(
        '/src/index.html',
        `<head>${otherScript}<!-- dfx-theme Flash Prevention --><script>${oldScript}</script>${otherScript}</head>`,
      );

      const indexHtml = (await runNgAdd({}, initialTree)).readText('/src/index.html');

      expect(indexHtml.startsWith(`<head>${otherScript}<!-- dfx-theme Flash Prevention`)).toBe(true);
      expect(indexHtml.endsWith(`</script>${otherScript}</head>`)).toBe(true);
      expect(indexHtml).not.toContain(oldScript);
      expect(indexHtml.match(/dfx-theme Flash Prevention/g)).toHaveLength(1);
      expect(indexHtml).toContain('const useStorage = false;');
    });

    it('uses the values of the provider', async () => {
      const provider = "provideTheme(withThemeConfig({ defaultTheme: 'dark', enableSystem: false }), withThemeStorage())";
      const tree = await runNgAdd({}, createTreeWithScript(provider, oldScript));
      const indexHtml = tree.readText('/src/index.html');

      expect(tree.readText('/src/app/app.config.ts')).toContain(`[${provider}, existingProvider]`);
      expect(indexHtml).toContain("const defaultTheme = 'dark';");
      expect(indexHtml).toContain('const enableSystem = false;');
      expect(indexHtml).toContain('const useStorage = true;');
      expect(indexHtml).toContain('localStorage.getItem("theme")');
    });

    it('keeps the indentation and the attributes of the script', async () => {
      const tree = await runNgAdd({}, createTreeWithScript('provideTheme()', oldScript, '<script nonce="abc">'));

      expect(tree.readText('/src/index.html')).toMatch(
        /^<head>\n {2}<!-- dfx-theme Flash Prevention.*-->\n {2}<script nonce="abc">\n {4}\(function[\s\S]*\n {4}\}\)\(\);\n {2}<\/script>\n<\/head>$/,
      );
    });

    it('keeps the values of the script that cannot be read from the provider', async () => {
      const provider = 'provideTheme(withThemeConfig(config), withThemeStorage({ key: STORAGE_KEY }))';
      const script = `const defaultTheme = 'dark'; const enableSystem = false; const useStorage = false; localStorage.getItem('it\\'s $&')`;
      const initialTree = createTreeWithScript(provider, script);

      const warnings = await collectWarnings(() => runNgAdd({}, initialTree));
      const indexHtml = initialTree.readText('/src/index.html');

      expect(indexHtml).toContain("const defaultTheme = 'dark';");
      expect(indexHtml).toContain('const enableSystem = false;');
      expect(indexHtml).toContain('const useStorage = true;');
      expect(indexHtml).toContain("localStorage.getItem('it\\'s $&')");
      expect(warnings).toEqual([expect.stringContaining('withThemeConfig()'), expect.stringContaining('Could not read the storage key')]);
    });

    it('keeps attributes that contain ">"', async () => {
      const openingTag = `<script nonce="abc" data-note="a > b" data-other='c > "d"'>`;
      const tree = await runNgAdd({}, createTreeWithScript('provideTheme()', oldScript, openingTag));

      expect(tree.readText('/src/index.html')).toContain(`\n  ${openingTag}\n    (function`);
      expect(tree.readText('/src/index.html')).not.toContain(oldScript);
    });

    it('ignores features that are not passed to provideTheme()', async () => {
      const initialTree = createTreeWithScript("provideTheme(withThemeConfig({ defaultTheme: 'dark' }))", oldScript);
      const appConfig = initialTree.readText('/src/app/app.config.ts');
      const otherFeatures = "export const other = [withThemeConfig({ defaultTheme: 'light' }), withThemeStorage({ key: 'other' })];";
      initialTree.overwrite('/src/app/app.config.ts', `${otherFeatures}\n${appConfig}`);

      const warnings = await collectWarnings(() => runNgAdd({}, initialTree));

      expect(initialTree.readText('/src/index.html')).toContain("const defaultTheme = 'dark';");
      expect(initialTree.readText('/src/index.html')).toContain('const useStorage = false;');
      expect(warnings).toEqual([]);
    });

    it('keeps the values of the script when unknown features may override the known ones', async () => {
      const provider = "provideTheme(withThemeConfig({ defaultTheme: 'light' }), withThemeStorage({ key: 'other' }), ...features)";
      const script = `const defaultTheme = 'dark'; const enableSystem = false; const useStorage = true; localStorage.getItem('app-theme')`;
      const initialTree = createTreeWithScript(provider, script);

      const warnings = await collectWarnings(() => runNgAdd({}, initialTree));
      const indexHtml = initialTree.readText('/src/index.html');

      expect(indexHtml).toContain("const defaultTheme = 'dark';");
      expect(indexHtml).toContain('const enableSystem = false;');
      expect(indexHtml).toContain('const useStorage = true;');
      expect(indexHtml).toContain("localStorage.getItem('app-theme')");
      expect(warnings).toEqual([expect.stringContaining('withThemeConfig()'), expect.stringContaining('Could not read the storage key')]);
    });

    it('does not add storage when unknown features may already contain it', async () => {
      const initialTree = createTreeWithScript('provideTheme(...features)', oldScript);
      const appConfig = `const features = [withThemeStorage({ key: 'app-theme' })];\n${initialTree.readText('/src/app/app.config.ts')}`;
      initialTree.overwrite('/src/app/app.config.ts', appConfig);

      const warnings = await collectWarnings(() => runNgAdd({ storage: true }, initialTree));

      expect(initialTree.readText('/src/app/app.config.ts')).toBe(appConfig);
      expect(initialTree.readText('/src/index.html')).toContain('const useStorage = true;');
      expect(initialTree.readText('/src/index.html')).toContain("localStorage.getItem('app-theme')");
      expect(warnings[0]).toContain('withThemeStorage() was not added');
    });

    it.each(['provideTheme(...features)', 'provideTheme(withThemeStrategies([]), storageFeature)', 'provideTheme(withSavedTheme())'])(
      'keeps the values of the script for unknown features in %s',
      async (provider) => {
        const initialTree = createTreeWithScript(provider, oldScript);

        const warnings = await collectWarnings(() => runNgAdd({}, initialTree));

        expect(initialTree.readText('/src/index.html')).toContain('const useStorage = true;');
        expect(initialTree.readText('/src/index.html')).toContain("localStorage.getItem('app-theme')");
        expect(warnings).toEqual([expect.stringContaining('withThemeConfig()'), expect.stringContaining('withThemeStorage()')]);
      },
    );

    it.each([{}, { storage: true }])('keeps the values of the script when the provider is in another file (%o)', async (options) => {
      const initialTree = createTreeWithScript('...SHARED_PROVIDERS', oldScript);
      const appConfig = initialTree.readText('/src/app/app.config.ts');

      const warnings = await collectWarnings(() => runNgAdd(options, initialTree));

      expect(initialTree.readText('/src/app/app.config.ts')).toBe(appConfig);
      expect(initialTree.readText('/src/index.html')).toContain('const useStorage = true;');
      expect(initialTree.readText('/src/index.html')).toContain("localStorage.getItem('app-theme')");
      expect(warnings[0]).toContain('Could not find provideTheme()');
    });

    it('warns when no script follows the comment', async () => {
      const indexHtml = '<head><!-- dfx-theme Flash Prevention --><meta /><!-- Other --><script>other()</script></head>';
      const initialTree = createTreeWithProvider('provideTheme()');
      initialTree.overwrite('/src/index.html', indexHtml);

      const warnings = await collectWarnings(() => runNgAdd({}, initialTree));

      expect(initialTree.readText('/src/index.html')).toBe(indexHtml);
      expect(warnings).toEqual([expect.stringContaining('Could not update the flash prevention script')]);
    });
  });

  describe('storage that is already configured', () => {
    const createTreeWithManualStorage = async (storageCall: string) => {
      const tree = await runNgAdd({}, createWorkspaceTree());
      const appConfig = tree.readText('/src/app/app.config.ts');
      tree.overwrite('/src/app/app.config.ts', appConfig.replace('provideTheme()', `provideTheme(${storageCall})`));

      return tree;
    };

    it.each([{ storage: true }, { storageKey: 'other' }, {}])('matches an outdated script to the provider (%o)', async (options) => {
      const tree = await runNgAdd(options, await createTreeWithManualStorage("withThemeStorage({ key: 'app-theme' })"));

      expect(tree.readText('/src/index.html')).toContain('const useStorage = true;');
      expect(tree.readText('/src/index.html')).toContain('localStorage.getItem("app-theme")');
    });

    it.each([{ storage: true }, { storageKey: 'other' }, {}])('leaves provider and script unchanged (%o)', async (options) => {
      const initialTree = await runNgAdd({ storageKey: 'app-theme' }, createWorkspaceTree());
      const appConfig = initialTree.readText('/src/app/app.config.ts');
      const indexHtml = initialTree.readText('/src/index.html');

      const tree = await runNgAdd(options, initialTree);

      expect(tree.readText('/src/app/app.config.ts')).toBe(appConfig);
      expect(tree.readText('/src/index.html')).toBe(indexHtml);
    });

    it('warns that a different storage key is ignored', async () => {
      const initialTree = await runNgAdd({ storageKey: 'app-theme' }, createWorkspaceTree());

      expect(await collectWarnings(() => runNgAdd({ storageKey: 'app-theme' }, initialTree))).toEqual([]);
      expect(await collectWarnings(() => runNgAdd({ storageKey: 'other' }, initialTree))).toEqual([
        expect.stringContaining('already configured'),
      ]);
    });

    it.each([
      ['provideTheme(withThemeStorage())', 'theme'],
      ["provideTheme(withThemeStorage({ key: 'app-theme' }))", 'app-theme'],
      ['provideTheme(withThemeStorage({ key: "app-theme", manager: new Manager() }))', 'app-theme'],
      ['provideTheme(withThemeStorage({ manager: new Manager() }))', 'theme'],
      ["provideTheme(withThemeStorage({ 'key': 'app-theme' }))", 'app-theme'],
      ["provideTheme(withThemeStorage({ manager: new Manager({ key: 'a' }, 1), key: 'b' /* , */ }))", 'b'],
    ])('inserts a missing script with the configured key for %s', async (provider, key) => {
      const warnings = await collectWarnings(async () => {
        const tree = await runNgAdd({}, createTreeWithProvider(provider));

        expect(tree.readText('/src/app/app.config.ts')).toContain(`[${provider}, existingProvider]`);
        expect(tree.readText('/src/index.html')).toContain(`localStorage.getItem("${key}")`);
        expect(tree.readText('/src/index.html')).toContain('const useStorage = true;');
      });

      expect(warnings).toEqual([]);
    });

    it.each([
      'provideTheme(withThemeStorage({ key: STORAGE_KEY }))',
      "provideTheme(withThemeStorage({ key: 'app-' + name }))",
      'provideTheme(withThemeStorage(options))',
      "provideTheme(withThemeStorage({ key: 'theme', ...options }))",
      "provideTheme(withThemeStorage({ ['key']: 'app-theme' }))",
    ])('warns when the configured key cannot be read from %s', async (provider) => {
      const warnings = await collectWarnings(() => runNgAdd({}, createTreeWithProvider(provider)));

      expect(warnings).toEqual([expect.stringContaining('storage key')]);
    });
  });

  async function collectWarnings(run: () => Promise<unknown>): Promise<string[]> {
    const warnings: string[] = [];
    const subscription = runner.logger.subscribe((entry) => {
      if (entry.level === 'warn') {
        warnings.push(entry.message);
      }
    });
    await run();
    subscription.unsubscribe();

    return warnings;
  }

  async function runNgAdd(options: Parameters<typeof ngAdd>[0], tree: Tree): Promise<Tree> {
    // runner.callRule() discards all log messages
    const schematic = { description: { name: 'ng-add' } } as Parameters<typeof runner.engine.createContext>[0];
    const context = runner.engine.createContext(schematic, { logger: runner.logger });

    return await lastValueFrom(callRule(ngAdd(options), of(tree), context));
  }
});

function createTreeWithProvider(provider: string): Tree {
  const tree = createWorkspaceTree();
  tree.overwrite(
    '/src/app/app.config.ts',
    `import { ApplicationConfig } from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [${provider}, existingProvider],
};
`,
  );

  return tree;
}

function createWorkspaceTreeWithLibrary(applicationNames: string[]): Tree {
  const tree = createWorkspaceTree(applicationNames);
  const angularJson = JSON.parse(tree.readText('/angular.json'));
  angularJson.projects.lib = { projectType: 'library', root: 'projects/lib' };
  tree.overwrite('/angular.json', JSON.stringify(angularJson));

  return tree;
}

function createWorkspaceTree(projectNames = ['app']): Tree {
  const tree = Tree.empty();

  tree.create('/angular.json', JSON.stringify(createAngularJson(projectNames), null, 2));

  for (const projectName of projectNames) {
    const prefix = projectName === 'app' ? '' : `projects/${projectName}/`;
    tree.create(
      `/${prefix}src/main.ts`,
      `import { bootstrapApplication } from '@angular/platform-browser';

import { App } from './app/app';
import { appConfig } from './app/app.config';

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
`,
    );
    tree.create(`/${prefix}src/app/app.ts`, 'export class App {}\n');
    tree.create(
      `/${prefix}src/app/app.config.ts`,
      `import { ApplicationConfig } from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [],
};
`,
    );
    tree.create(
      `/${prefix}src/index.html`,
      `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Test App</title>
  </head>
  <body>
    <app-root></app-root>
  </body>
</html>
`,
    );
  }

  return tree;
}

function createAngularJson(projectNames: string[]) {
  return {
    $schema: './node_modules/@angular/cli/lib/config/schema.json',
    version: 1,
    projects: Object.fromEntries(projectNames.map((projectName) => [projectName, createAngularProject(projectName)])),
  };
}

function createAngularProject(projectName: string) {
  const root = projectName === 'app' ? '' : `projects/${projectName}`;
  const sourceRoot = projectName === 'app' ? 'src' : `projects/${projectName}/src`;

  return {
    projectType: 'application',
    root,
    sourceRoot,
    architect: {
      build: {
        builder: '@angular/build:application',
        options: {
          browser: `${sourceRoot}/main.ts`,
          index: `${sourceRoot}/index.html`,
        },
      },
    },
  };
}
