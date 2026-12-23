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
  const hasLightClass = element.classList.contains('light');
  const hasDarkClass = element.classList.contains('dark');
  const syncDarkClass = hasLightClass || hasDarkClass;
  const syncAttribute = isResolvedTheme(element.getAttribute('data-theme'));
  // Apps without the script may hard-code the `dark` class. The script also sets `data-theme`.
  const syncLightClass = hasLightClass || (hasDarkClass && syncAttribute);
  const syncColorScheme = isResolvedTheme(element.style.colorScheme);

  return (target, theme) => {
    if (syncLightClass) {
      target.classList.toggle('light', theme === 'light');
    }
    if (syncDarkClass) {
      target.classList.toggle('dark', theme === 'dark');
    }
    // The app may have switched to a custom name in the meantime.
    if (syncAttribute && isResolvedTheme(target.getAttribute('data-theme'))) {
      target.setAttribute('data-theme', theme);
    }
    if (syncColorScheme) {
      target.style.colorScheme = theme;
    }
  };
}

function isResolvedTheme(value: string | null): value is ResolvedTheme {
  return value === 'light' || value === 'dark';
}
