import { themeAttributeStrategy, themeClassStrategy, themeColorSchemeStrategy } from '../theme-strategies';
import { ResolvedTheme, ThemeStrategy } from '../theme.types';

export function applyTheme(theme: ResolvedTheme, strategies: ThemeStrategy[]): void {
  try {
    const element = document.documentElement;

    for (const strategy of strategies) {
      strategy(element, theme);
    }
  } catch (error) {
    console.error('Failed to apply theme:', error);
  }
}

/**
 * Creates a strategy that keeps the markers of the inline flash prevention script in sync.
 * Only markers that are already on the element are updated.
 */
export function createScriptMarkerStrategy(element: HTMLElement): ThemeStrategy {
  const syncClass = element.classList.contains('light') || element.classList.contains('dark');
  const syncAttribute = isResolvedTheme(element.getAttribute('data-theme'));
  const syncColorScheme = isResolvedTheme(element.style.colorScheme);

  return (target, theme) => {
    if (syncClass) {
      themeClassStrategy(target, theme);
    }
    // The app may have switched to a custom name in the meantime.
    if (syncAttribute && isResolvedTheme(target.getAttribute('data-theme'))) {
      themeAttributeStrategy(target, theme);
    }
    if (syncColorScheme) {
      themeColorSchemeStrategy(target, theme);
    }
  };
}

function isResolvedTheme(value: string | null): value is ResolvedTheme {
  return value === 'light' || value === 'dark';
}
