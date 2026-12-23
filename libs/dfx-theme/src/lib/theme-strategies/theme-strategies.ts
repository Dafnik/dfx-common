import { ResolvedTheme, ThemeStrategy } from '../theme.types';

export const themeClassStrategy: ThemeStrategy = (element: HTMLElement, theme: ResolvedTheme) => {
  element.classList.toggle('light', theme === 'light');
  element.classList.toggle('dark', theme === 'dark');
};

export const themeAttributeStrategy: ThemeStrategy = (element: HTMLElement, theme: ResolvedTheme) => {
  element.setAttribute('data-theme', theme);
};

export const themeColorSchemeStrategy: ThemeStrategy = (element: HTMLElement, theme: ResolvedTheme) => {
  element.style.colorScheme = theme;
};
