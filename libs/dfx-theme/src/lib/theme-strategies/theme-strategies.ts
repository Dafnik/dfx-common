import { ResolvedTheme, ThemeStrategy } from '../theme.types';

export const themeClassStrategy: ThemeStrategy = (element: HTMLElement, theme: ResolvedTheme) => {
  if (theme === 'dark') {
    element.classList.add('dark');
  } else {
    element.classList.remove('dark');
  }
};

export const themeAttributeStrategy: ThemeStrategy = (element: HTMLElement, theme: ResolvedTheme) => {
  element.setAttribute('data-theme', theme);
};

export const themeColorSchemeStrategy: ThemeStrategy = (element: HTMLElement, theme: ResolvedTheme) => {
  element.style.colorScheme = theme;
};
