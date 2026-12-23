import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { THEME_CONFIG, THEME_STORAGE_MANAGER, THEME_STRATEGIES } from '../theme-config/theme-config';
import { themeAttributeStrategy, themeClassStrategy, themeColorSchemeStrategy } from '../theme-strategies';
import { Theme, ThemeConfig, ThemeStorageManager, ThemeStrategy } from '../theme.types';
import { ThemeService } from './theme-service';

describe('ThemeService', () => {
  const baseConfig: ThemeConfig = {
    defaultTheme: 'system',
    enableSystem: true,
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    resetRootElement();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    TestBed.resetTestingModule();
    resetRootElement();
  });

  const resetRootElement = () => {
    for (const attribute of ['class', 'data-theme', 'style']) {
      document.documentElement.removeAttribute(attribute);
    }
  };

  const setup = (
    platformId: 'browser' | 'server',
    config: ThemeConfig = baseConfig,
    { strategies = [], storage }: { strategies?: ThemeStrategy[]; storage?: ThemeStorageManager } = {},
  ): ThemeService => {
    TestBed.configureTestingModule({
      providers: [
        ThemeService,
        { provide: PLATFORM_ID, useValue: platformId },
        { provide: THEME_CONFIG, useValue: config },
        { provide: THEME_STRATEGIES, useValue: strategies },
        ...(storage ? [{ provide: THEME_STORAGE_MANAGER, useValue: storage }] : []),
      ],
    });

    return TestBed.inject(ThemeService);
  };

  const createStorage = (storedTheme?: string) => ({
    setup: vi.fn(),
    loadTheme: vi.fn(() => storedTheme as Theme | undefined),
    saveTheme: vi.fn(),
  });

  const stubSystemTheme = (systemTheme: 'light' | 'dark') => {
    const mediaQuery = Object.assign(new EventTarget(), { matches: systemTheme === 'dark' });
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue(mediaQuery));

    return {
      change: (theme: 'light' | 'dark') => {
        mediaQuery.matches = theme === 'dark';
        mediaQuery.dispatchEvent(new Event('change'));
      },
    };
  };

  it('should use a non-system default theme on server', () => {
    const service = setup('server', { ...baseConfig, defaultTheme: 'dark' });

    expect(service.resolvedTheme()).toBe('dark');
  });

  it('should stop following the system theme only when destroyed', () => {
    const system = stubSystemTheme('light');
    const service = setup('browser');

    system.change('dark');
    expect(service.resolvedTheme()).toBe('dark');

    TestBed.resetTestingModule();
    system.change('light');
    expect(service.resolvedTheme()).toBe('dark');
  });

  it.each(['cleanup', 'initialize', 'initialized'])('should not expose %s', (member) => {
    expect(member in setup('browser')).toBe(false);
  });

  it('should use light as the system theme when matchMedia is missing', () => {
    vi.stubGlobal('matchMedia', undefined);

    expect(setup('browser').resolvedTheme()).toBe('light');
  });

  it('should only apply the theme again when the resolved theme changes', () => {
    stubSystemTheme('dark');
    const strategy = vi.fn();
    const service = setup('browser', baseConfig, { strategies: [strategy] });
    TestBed.tick();

    service.setTheme('dark');
    TestBed.tick();
    expect(strategy).toHaveBeenCalledExactlyOnceWith(document.documentElement, 'dark');

    service.setTheme('light');
    TestBed.tick();
    expect(strategy).toHaveBeenCalledTimes(2);
  });

  describe('disabled system theme', () => {
    const withoutSystem: ThemeConfig = { ...baseConfig, enableSystem: false };

    it.each(['browser', 'server'] as const)('should replace an unsupported default theme with light (%s)', (platformId) => {
      stubSystemTheme('dark');
      const service = setup(platformId, withoutSystem);

      expect(service.theme()).toBe('light');
      expect(service.isSystem()).toBe(false);
      expect(service.resolvedTheme()).toBe('light');
    });

    it('should change the visible theme on the first toggle', () => {
      const service = setup('browser', withoutSystem);

      service.toggle();

      expect(service.theme()).toBe('dark');
    });

    it('should replace a stored system theme with the default theme', () => {
      const service = setup('browser', { ...withoutSystem, defaultTheme: 'dark' }, { storage: createStorage('system') });

      expect(service.theme()).toBe('dark');
    });

    it('should replace a stored system theme with light when the default theme is unsupported too', () => {
      const service = setup('browser', withoutSystem, { storage: createStorage('system') });

      expect(service.theme()).toBe('light');
    });
  });

  it('should replace an unknown theme from a custom storage manager with the default theme', () => {
    const service = setup('browser', { ...baseConfig, defaultTheme: 'dark' }, { storage: createStorage('blue') });

    expect(service.theme()).toBe('dark');
  });

  describe('storage', () => {
    it.each([undefined, 'light', 'dark', 'system'])('should not save on load when the stored theme is %s', (storedTheme) => {
      const storage = createStorage(storedTheme);
      const service = setup('browser', baseConfig, { storage });

      TestBed.tick();

      expect(service.theme()).toBe(storedTheme ?? 'system');
      expect(storage.saveTheme).not.toHaveBeenCalled();
    });

    it('should save a theme chosen with setTheme, even when it is the default', () => {
      const storage = createStorage();
      const service = setup('browser', { ...baseConfig, defaultTheme: 'dark' }, { storage });
      TestBed.tick();
      storage.saveTheme.mockClear();

      service.setTheme('dark');
      TestBed.tick();

      expect(storage.saveTheme).toHaveBeenCalledExactlyOnceWith('theme', 'dark');
    });

    it('should save a theme chosen with toggle', () => {
      const storage = createStorage('light');
      const service = setup('browser', baseConfig, { storage });
      TestBed.tick();
      storage.saveTheme.mockClear();

      service.toggle();
      TestBed.tick();

      expect(storage.saveTheme).toHaveBeenCalledExactlyOnceWith('theme', 'dark');
    });

    it('should not save rejected themes', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const storage = createStorage('light');
      const service = setup('browser', { ...baseConfig, enableSystem: false }, { storage });

      service.setTheme('system');
      TestBed.tick();

      expect(storage.saveTheme).not.toHaveBeenCalledWith('theme', 'system');
    });

    it('should still change the theme when saving fails', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const storage = createStorage('light');
      const service = setup('browser', baseConfig, { storage });
      storage.saveTheme.mockImplementation(() => {
        throw new Error('storage is full');
      });

      service.setTheme('dark');

      expect(service.theme()).toBe('dark');
      expect(warn).toHaveBeenCalledWith('Failed to save theme:', expect.any(Error));
    });

    it.each(['setup', 'loadTheme'] as const)('should use the default theme when %s of a storage manager fails', (method) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const storage = createStorage('light');
      storage[method].mockImplementation(() => {
        throw new Error('access denied');
      });

      const service = setup('browser', { ...baseConfig, defaultTheme: 'dark' }, { storage });

      expect(service.theme()).toBe('dark');
      expect(warn).toHaveBeenCalledWith('Failed to load theme:', expect.any(Error));
    });

    it('should never save on the server', () => {
      const storage = createStorage();
      const service = setup('server', baseConfig, { storage });

      service.setTheme('dark');
      service.toggle();
      TestBed.tick();

      expect(storage.setup).not.toHaveBeenCalled();
      expect(storage.loadTheme).not.toHaveBeenCalled();
      expect(storage.saveTheme).not.toHaveBeenCalled();
    });
  });

  describe('markers of the inline script', () => {
    const root = document.documentElement;
    const defaultStrategies = [themeColorSchemeStrategy, themeClassStrategy];

    const applyScriptMarkers = (theme: 'light' | 'dark') => {
      root.className = `app ${theme}`;
      root.setAttribute('data-theme', theme);
      root.style.colorScheme = theme;
    };

    const setThemeAndApply = (service: ThemeService, theme: Theme) => {
      service.setTheme(theme);
      TestBed.tick();
    };

    const initialize = (strategies: ThemeStrategy[], defaultTheme: Theme) => {
      const service = setup('browser', { ...baseConfig, defaultTheme }, { strategies });
      TestBed.tick();
      return service;
    };

    const expectMarkers = (theme: 'light' | 'dark') => {
      expect([...root.classList].sort()).toEqual(['app', theme].sort());
      expect(root.getAttribute('data-theme')).toBe(theme);
      expect(root.style.colorScheme).toBe(theme);
    };

    it.each([
      ['default', defaultStrategies],
      ['class', [themeClassStrategy]],
      ['attribute', [themeAttributeStrategy]],
      ['no', []],
    ])('should keep all markers in sync with %s strategies', (_name, strategies) => {
      for (const [initialTheme, nextTheme] of [
        ['light', 'dark'],
        ['dark', 'light'],
      ] as const) {
        TestBed.resetTestingModule();
        applyScriptMarkers(initialTheme);
        const service = initialize(strategies, initialTheme);
        expectMarkers(initialTheme);

        setThemeAndApply(service, nextTheme);
        expectMarkers(nextTheme);

        setThemeAndApply(service, initialTheme);
        expectMarkers(initialTheme);
      }
    });

    it('should correct markers that do not match the initial theme', () => {
      applyScriptMarkers('light');
      initialize(defaultStrategies, 'dark');

      expectMarkers('dark');
    });

    it('should let a custom strategy win', () => {
      applyScriptMarkers('light');
      const service = initialize([(element, theme) => element.setAttribute('data-theme', `my-${theme}`)], 'light');
      expect(root.getAttribute('data-theme')).toBe('my-light');

      setThemeAndApply(service, 'dark');

      expect(root.getAttribute('data-theme')).toBe('my-dark');
      expect(root.className).toBe('app dark');
    });

    it('should leave a custom data-theme alone', () => {
      root.setAttribute('data-theme', 'corporate');
      const service = initialize(defaultStrategies, 'light');

      setThemeAndApply(service, 'dark');

      expect(root.getAttribute('data-theme')).toBe('corporate');
    });

    it('should leave a data-theme alone that the app changed to a custom name later', () => {
      applyScriptMarkers('light');
      const service = initialize(defaultStrategies, 'light');
      root.setAttribute('data-theme', 'corporate');

      setThemeAndApply(service, 'dark');

      expect(root.getAttribute('data-theme')).toBe('corporate');
    });

    it('should not add markers when the script is not used', () => {
      const service = initialize([themeClassStrategy], 'light');
      setThemeAndApply(service, 'dark');
      setThemeAndApply(service, 'light');

      expect(root.className).toBe('');
      expect(root.hasAttribute('data-theme')).toBe(false);
      expect(root.style.colorScheme).toBe('');
    });

    it('should not add a light class to an app that only hard-codes the dark class', () => {
      root.className = 'dark';
      const service = initialize(defaultStrategies, 'dark');
      setThemeAndApply(service, 'light');

      expect(root.className).toBe('');
      expect(root.hasAttribute('data-theme')).toBe(false);
    });
  });
});
