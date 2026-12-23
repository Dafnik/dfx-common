(function () {
  'use strict';

  // Keep these values in sync with provideTheme().
  const defaultTheme = 'system';
  const enableSystem = true;
  const useStorage = __DFX_THEME_USE_STORAGE__;

  function isSupported(theme) {
    return theme === 'light' || theme === 'dark' || (theme === 'system' && enableSystem);
  }

  function getStoredTheme() {
    try {
      return useStorage ? localStorage.getItem(__DFX_THEME_STORAGE_KEY__) : null;
    } catch {
      return null; // localStorage is blocked
    }
  }

  const theme = [getStoredTheme(), defaultTheme].find(isSupported);
  const isSystemDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const resolvedTheme = theme === 'dark' || (theme === 'system' && isSystemDark) ? 'dark' : 'light';

  const root = document.documentElement;
  root.classList.remove('light', 'dark');
  root.classList.add(resolvedTheme);
  root.setAttribute('data-theme', resolvedTheme);
  root.style.colorScheme = resolvedTheme;
})();
