import { beforeEach, describe, expect, it, vi } from 'vitest';

import { themeAttributeStrategy, themeClassStrategy, themeColorSchemeStrategy } from './theme-strategies';

describe('Theme Strategies', () => {
  let mockElement: HTMLElement;

  beforeEach(() => {
    mockElement = {
      setAttribute: vi.fn(),
      style: {},
    } as unknown as HTMLElement;
  });

  describe('themeClassStrategy', () => {
    it.each(['light', 'dark'] as const)('should replace the previous class with %s and keep other classes', (theme) => {
      for (const previousClass of ['', ' light', ' dark', ' light dark']) {
        const element = document.createElement('div');
        element.className = `app${previousClass}`;

        themeClassStrategy(element, theme);

        expect([...element.classList].sort()).toEqual(['app', theme].sort());
      }
    });
  });

  describe('themeAttributeStrategy', () => {
    it('should set data-theme attribute to dark', () => {
      themeAttributeStrategy(mockElement, 'dark');

      expect(mockElement.setAttribute).toHaveBeenCalledWith('data-theme', 'dark');
    });

    it('should set data-theme attribute to light', () => {
      themeAttributeStrategy(mockElement, 'light');

      expect(mockElement.setAttribute).toHaveBeenCalledWith('data-theme', 'light');
    });
  });

  describe('themeColorSchemeStrategy', () => {
    it('should set colorScheme style to dark', () => {
      themeColorSchemeStrategy(mockElement, 'dark');

      expect(mockElement.style.colorScheme).toBe('dark');
    });

    it('should set colorScheme style to light', () => {
      themeColorSchemeStrategy(mockElement, 'light');

      expect(mockElement.style.colorScheme).toBe('light');
    });
  });
});
