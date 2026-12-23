import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetRootElement, stubSystemTheme } from './test-helpers';
import { ThemeService } from './theme-service';
import { provideTheme, withThemeConfig, withThemeStorage } from './theme.provider';
import type { ResolvedTheme, Theme } from './theme.types';

interface Scenario {
  defaultTheme: Theme;
  enableSystem: boolean;
  storedTheme: string | null;
  systemTheme: ResolvedTheme;
  useStorage: boolean;
}

const asset = readFileSync('libs/dfx-theme/schematics/ng-add/files/fouc-prevention.js', 'utf8')
  .replace('__DFX_THEME_DEFAULT_THEME__', "'system'")
  .replace('__DFX_THEME_ENABLE_SYSTEM__', 'true')
  .replace('__DFX_THEME_USE_STORAGE__', 'true')
  .replace('__DFX_THEME_STORAGE_KEY__', "'theme'");
const root = document.documentElement;

describe('flash prevention script', () => {
  beforeEach(() => reset());
  afterEach(() => reset());

  it('is the script from the README', () => {
    const readme = readFileSync('libs/dfx-theme/README.md', 'utf8');
    const scripts = [...readme.matchAll(/<script>\n(.*?)<\/script>/gs)].map((match) => withoutIndentation(match[1]));

    expect(scripts).toEqual([withoutIndentation(asset)]);
  });

  it('follows the system theme without a stored theme', () => {
    runScript({ systemTheme: 'dark' });
    expectMarkers('dark');

    runScript({ systemTheme: 'light' });
    expectMarkers('light');
  });

  it('prefers the stored theme', () => {
    runScript({ systemTheme: 'light', storedTheme: 'dark' });

    expectMarkers('dark');
  });

  it('uses the default theme without a stored theme', () => {
    runScript({ systemTheme: 'light', defaultTheme: 'dark' });

    expectMarkers('dark');
  });

  it('keeps other classes', () => {
    root.className = 'app light';

    runScript({ systemTheme: 'dark' });

    expect(root.className).toBe('app dark');
  });

  it('uses the default theme when localStorage throws', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('access denied');
      },
    });

    runScript({ defaultTheme: 'dark', systemTheme: 'light' }, false);

    expectMarkers('dark');
  });

  it('does not read localStorage when storage is disabled', () => {
    runScript({ useStorage: false, storedTheme: 'dark', systemTheme: 'light' });

    expectMarkers('light');
  });

  it('uses light for the system theme when matchMedia is missing', () => {
    vi.stubGlobal('localStorage', createStorage(null));
    vi.stubGlobal('matchMedia', undefined);

    new Function(asset)();

    expectMarkers('light');
  });

  it('resolves every configuration like the service', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    for (const scenario of createScenarios()) {
      reset();
      runScript(scenario);
      const scriptTheme = root.getAttribute('data-theme');

      TestBed.configureTestingModule({
        providers: [
          provideTheme(
            ...(scenario.useStorage ? [withThemeStorage()] : []),
            withThemeConfig({ defaultTheme: scenario.defaultTheme, enableSystem: scenario.enableSystem }),
          ),
          { provide: PLATFORM_ID, useValue: 'browser' },
        ],
      });
      const service = TestBed.inject(ThemeService);

      expect({ ...scenario, theme: scriptTheme }).toEqual({ ...scenario, theme: service.resolvedTheme() });
    }
  });
});

function reset(): void {
  TestBed.resetTestingModule();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  resetRootElement();
}

function runScript(scenario: Partial<Scenario>, stubStorage = true): void {
  const { defaultTheme = 'system', enableSystem = true, storedTheme = null, systemTheme = 'light', useStorage = true } = scenario;

  if (stubStorage) {
    vi.stubGlobal('localStorage', createStorage(storedTheme));
  }
  stubSystemTheme(systemTheme);

  let script = asset;
  for (const [name, value] of Object.entries({ defaultTheme, enableSystem, useStorage })) {
    const declaration = new RegExp(`const ${name} = .*;`);
    expect(script).toMatch(declaration);
    script = script.replace(declaration, `const ${name} = ${JSON.stringify(value)};`);
  }

  new Function(script)();
}

function createStorage(storedTheme: string | null) {
  return {
    getItem: (key: string) => (key === 'theme' ? storedTheme : null),
    setItem: () => undefined,
    removeItem: () => undefined,
  };
}

function createScenarios(): Scenario[] {
  const themes: Theme[] = ['light', 'dark', 'system'];

  return themes.flatMap((defaultTheme) =>
    [true, false].flatMap((enableSystem) =>
      [true, false].flatMap((useStorage) =>
        [null, 'blue', ...themes].flatMap((storedTheme) =>
          (['light', 'dark'] as const).map((systemTheme) => ({ defaultTheme, enableSystem, storedTheme, systemTheme, useStorage })),
        ),
      ),
    ),
  );
}

function expectMarkers(theme: ResolvedTheme): void {
  expect(root.className).toBe(theme);
  expect(root.getAttribute('data-theme')).toBe(theme);
  expect(root.style.colorScheme).toBe(theme);
}

function withoutIndentation(script: string): string {
  return script
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim();
}
