import { isPlatformBrowser } from '@angular/common';
import { Injectable, Injector, OnDestroy, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';

import { SystemThemeManager } from '../system-theme-manager';
import { THEME_CONFIG, THEME_STORAGE_KEY, THEME_STORAGE_MANAGER, THEME_STRATEGIES } from '../theme-config';
import { applyTheme, createScriptMarkerStrategy } from '../theme-dom';
import { Theme } from '../theme.types';
import type { ThemeServiceContract } from './theme-service.contract';

@Injectable({
  providedIn: 'root',
})
export class ThemeService implements ThemeServiceContract, OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly injector = inject(Injector);
  private readonly config = inject(THEME_CONFIG);
  private readonly themeStrategies = inject(THEME_STRATEGIES);

  private readonly storageKey = inject(THEME_STORAGE_KEY);
  private readonly storageManager = inject(THEME_STORAGE_MANAGER, { optional: true });

  private readonly supportedThemes: Theme[] = this.config.enableSystem ? ['light', 'dark', 'system'] : ['light', 'dark'];
  private readonly defaultTheme: Theme = this.isSupported(this.config.defaultTheme) ? this.config.defaultTheme : 'light';

  // Managers
  private readonly mediaManager = new SystemThemeManager();
  private readonly systemThemeChangeListener = this.handleSystemThemeChange.bind(this);

  // Private state
  private isInitialized = false;
  private isDestroyed = false;
  private lastAppliedTheme: 'light' | 'dark' | null = null;

  // Signals
  private readonly themeSignal = signal<Theme>(this.defaultTheme);
  private readonly systemThemeSignal = signal<'light' | 'dark'>('light');

  // Public readonly signals
  readonly theme = this.themeSignal.asReadonly();
  readonly systemTheme = this.systemThemeSignal.asReadonly();
  readonly resolvedTheme = computed(() => {
    const theme = this.config.forcedTheme || this.themeSignal();
    if (theme === 'system') {
      if (isPlatformBrowser(this.platformId) && this.config.enableSystem) {
        return this.systemThemeSignal();
      }

      return 'light';
    }

    return theme;
  });

  // Getters
  get initialized(): boolean {
    return this.isInitialized;
  }

  get isForced(): boolean {
    return !!this.config.forcedTheme;
  }

  // Public methods
  initialize(): void {
    if (this.isInitialized || this.isDestroyed) {
      console.warn(this.isDestroyed ? 'ThemeService has been destroyed' : 'ThemeService is already initialized');
      return;
    }

    try {
      if (isPlatformBrowser(this.platformId)) {
        this.setupManagers();
        this.loadInitialTheme();
        this.setupEffects();
      } else {
        // SSR fallback - just set default values without DOM access
        this.themeSignal.set(this.defaultTheme);
        this.systemThemeSignal.set('light');
      }

      this.isInitialized = true;
    } catch (error) {
      console.error('Failed to initialize ThemeService:', error);
      this.setFallbackThemes();
    }
  }

  setTheme(theme: Theme): void {
    if (this.isDestroyed) {
      console.warn('ThemeService has been destroyed');
      return;
    }

    if (this.config.forcedTheme) {
      console.warn('Theme cannot be changed while forced theme is active');
      return;
    }

    if (!this.isSupported(theme)) {
      console.warn(`Theme "${theme}" is not supported. Available themes: ${this.supportedThemes.join(', ')}`);
      return;
    }

    this.selectTheme(theme);
  }

  toggle(): void {
    if (this.isDestroyed || this.config.forcedTheme) {
      console.warn(this.isDestroyed ? 'ThemeService has been destroyed' : 'Theme cannot be toggled while forced theme is active');
      return;
    }

    const currentIndex = this.supportedThemes.indexOf(this.themeSignal());
    const nextIndex = (currentIndex + 1) % this.supportedThemes.length;
    this.selectTheme(this.supportedThemes[nextIndex]);
  }

  // Utility methods
  isDark(): boolean {
    return this.resolvedTheme() === 'dark';
  }

  isLight(): boolean {
    return this.resolvedTheme() === 'light';
  }

  isSystem(): boolean {
    return this.themeSignal() === 'system';
  }

  ngOnDestroy(): void {
    this.isDestroyed = true;

    try {
      this.mediaManager.removeChangeListener(this.systemThemeChangeListener);
      this.mediaManager.cleanup();
    } catch (error) {
      console.warn('Error during ThemeService cleanup:', error);
    }
  }

  // Private methods
  private isSupported(theme: Theme | null | undefined): theme is Theme {
    return !!theme && this.supportedThemes.includes(theme);
  }

  private selectTheme(theme: Theme): void {
    this.themeSignal.set(theme);

    // The storage manager is only set up during initialization in the browser
    if (!this.isInitialized || !isPlatformBrowser(this.platformId)) {
      return;
    }

    try {
      this.storageManager?.saveTheme(this.storageKey, theme);
    } catch (error) {
      console.warn('Failed to save theme:', error);
    }
  }

  private setupManagers(): void {
    this.storageManager?.setup();
    this.mediaManager.setup(this.config);
    this.mediaManager.addChangeListener(this.systemThemeChangeListener);
  }

  private loadInitialTheme(): void {
    const storedTheme = this.storageManager?.loadTheme(this.storageKey);
    this.themeSignal.set(this.isSupported(storedTheme) ? storedTheme : this.defaultTheme);

    const systemTheme = this.mediaManager.updateSystemTheme();
    this.systemThemeSignal.set(systemTheme);
  }

  private setFallbackThemes(): void {
    this.themeSignal.set('light');
    this.systemThemeSignal.set('light');
    this.isInitialized = true;
  }

  private handleSystemThemeChange(): void {
    if (!this.isDestroyed) {
      const systemTheme = this.mediaManager.updateSystemTheme();
      this.systemThemeSignal.set(systemTheme);
    }
  }

  // Effects setup - only called in browser environment
  private setupEffects(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    // The script markers come first, so that the configured strategies win
    const strategies = [createScriptMarkerStrategy(document.documentElement), ...this.themeStrategies];

    effect(
      () => {
        const resolvedTheme = this.resolvedTheme();
        if (resolvedTheme !== this.lastAppliedTheme) {
          applyTheme(resolvedTheme, strategies);
          this.lastAppliedTheme = resolvedTheme;
        }
      },
      { injector: this.injector },
    );
  }
}
