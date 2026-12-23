import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';

import { THEME_CONFIG, THEME_STORAGE_KEY, THEME_STORAGE_MANAGER, THEME_STRATEGIES } from '../theme-config';
import { applyTheme, createScriptMarkerStrategy } from '../theme-dom';
import { ResolvedTheme, Theme } from '../theme.types';

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly config = inject(THEME_CONFIG);
  private readonly themeStrategies = inject(THEME_STRATEGIES);
  private readonly storageKey = inject(THEME_STORAGE_KEY);
  private readonly storageManager = inject(THEME_STORAGE_MANAGER, { optional: true });

  private readonly supportedThemes: Theme[] = this.config.enableSystem ? ['light', 'dark', 'system'] : ['light', 'dark'];

  private readonly themeSignal = signal(this.getInitialTheme());
  private readonly systemThemeSignal = signal<ResolvedTheme>('light');

  readonly theme = this.themeSignal.asReadonly();
  readonly systemTheme = this.systemThemeSignal.asReadonly();
  readonly resolvedTheme = computed(() => {
    const theme = this.themeSignal();
    return theme === 'system' ? this.systemThemeSignal() : theme;
  });

  constructor() {
    if (!this.isBrowser) {
      return;
    }

    if (this.config.enableSystem) {
      this.followSystemTheme();
    }

    // The script markers come first, so that the configured strategies win
    const strategies = [createScriptMarkerStrategy(document.documentElement), ...this.themeStrategies];
    effect(() => applyTheme(this.resolvedTheme(), strategies));
  }

  setTheme(theme: Theme): void {
    if (!this.isSupported(theme)) {
      console.warn(`Theme "${theme}" is not supported. Available themes: ${this.supportedThemes.join(', ')}`);
      return;
    }

    this.themeSignal.set(theme);

    if (this.isBrowser) {
      this.saveTheme(theme);
    }
  }

  toggle(): void {
    const nextIndex = (this.supportedThemes.indexOf(this.themeSignal()) + 1) % this.supportedThemes.length;
    this.setTheme(this.supportedThemes[nextIndex]);
  }

  isDark(): boolean {
    return this.resolvedTheme() === 'dark';
  }

  isLight(): boolean {
    return this.resolvedTheme() === 'light';
  }

  isSystem(): boolean {
    return this.themeSignal() === 'system';
  }

  private isSupported(theme: Theme | undefined): theme is Theme {
    return !!theme && this.supportedThemes.includes(theme);
  }

  private getInitialTheme(): Theme {
    const storedTheme = this.isBrowser ? this.loadTheme() : undefined;

    return [storedTheme, this.config.defaultTheme].find((theme) => this.isSupported(theme)) ?? 'light';
  }

  private followSystemTheme(): void {
    // Test environments such as jsdom have no matchMedia
    const mediaQuery = window.matchMedia?.('(prefers-color-scheme: dark)');

    if (!mediaQuery) {
      return;
    }

    const updateSystemTheme = () => this.systemThemeSignal.set(mediaQuery.matches ? 'dark' : 'light');
    updateSystemTheme();
    mediaQuery.addEventListener('change', updateSystemTheme);
    inject(DestroyRef).onDestroy(() => mediaQuery.removeEventListener('change', updateSystemTheme));
  }

  // Custom storage managers may throw, which must not break the app
  private loadTheme(): Theme | undefined {
    try {
      this.storageManager?.setup();
      return this.storageManager?.loadTheme(this.storageKey);
    } catch (error) {
      console.warn('Failed to load theme:', error);
      return undefined;
    }
  }

  private saveTheme(theme: Theme): void {
    try {
      this.storageManager?.saveTheme(this.storageKey, theme);
    } catch (error) {
      console.warn('Failed to save theme:', error);
    }
  }
}
