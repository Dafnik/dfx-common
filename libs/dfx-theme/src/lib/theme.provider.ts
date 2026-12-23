import { EnvironmentProviders, inject, makeEnvironmentProviders, provideAppInitializer } from '@angular/core';

import { DEFAULT_THEME_CONFIG, THEME_CONFIG, THEME_STORAGE_KEY, THEME_STORAGE_MANAGER, THEME_STRATEGIES } from './theme-config';
import { ThemeService } from './theme-service';
import { ThemeLocalStorageManager } from './theme-storage/theme.storage';
import { ThemeConfigFeature, ThemeFeatureKind, ThemeFeatures, ThemeStorageFeature, ThemeStrategiesFeature } from './theme.feature';
import { Theme, ThemeConfig, ThemeStorageManager, ThemeStrategy } from './theme.types';

export function provideTheme(...features: ThemeFeatures[]): EnvironmentProviders {
  return makeEnvironmentProviders([
    features.map((it) => it.providers),
    // Create the service at startup, so that the theme is applied even if no component injects it
    provideAppInitializer(() => {
      inject(ThemeService);
    }),
  ]);
}

export function withThemeConfig(userConfig: { defaultTheme?: Theme; enableSystem?: boolean }): ThemeConfigFeature {
  const config = { ...DEFAULT_THEME_CONFIG, ...userConfig } satisfies ThemeConfig;
  return {
    kind: ThemeFeatureKind.CONFIG,
    providers: [{ provide: THEME_CONFIG, useValue: config }],
  };
}

export function withThemeStorage(userConfig?: { key?: string; manager?: ThemeStorageManager }): ThemeStorageFeature {
  return {
    kind: ThemeFeatureKind.STORAGE,
    providers: [
      ...(userConfig?.key ? [{ provide: THEME_STORAGE_KEY, useValue: userConfig.key }] : []),
      { provide: THEME_STORAGE_MANAGER, useValue: userConfig?.manager ?? new ThemeLocalStorageManager() },
    ],
  };
}

export function withThemeStrategies(themeStrategies: ThemeStrategy[]): ThemeStrategiesFeature {
  return {
    kind: ThemeFeatureKind.STRATEGIES,
    providers: [{ provide: THEME_STRATEGIES, useValue: themeStrategies }],
  };
}
