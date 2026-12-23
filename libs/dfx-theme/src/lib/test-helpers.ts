import { vi } from 'vitest';

import type { ResolvedTheme } from './theme.types';

/** Removes everything the inline script and the strategies set on the root element. */
export function resetRootElement(): void {
  for (const attribute of ['class', 'data-theme', 'style']) {
    document.documentElement.removeAttribute(attribute);
  }
}

/** Stubs `matchMedia`. Undo it with `vi.unstubAllGlobals()`. */
export function stubSystemTheme(systemTheme: ResolvedTheme) {
  const mediaQuery = Object.assign(new EventTarget(), { matches: systemTheme === 'dark' });
  vi.stubGlobal('matchMedia', vi.fn().mockReturnValue(mediaQuery));

  return {
    change: (theme: ResolvedTheme) => {
      mediaQuery.matches = theme === 'dark';
      mediaQuery.dispatchEvent(new Event('change'));
    },
  };
}
