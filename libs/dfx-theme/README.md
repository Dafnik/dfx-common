# dfx-theme

`dfx-theme` is a tiny and simple-to-use Angular Theme management library.

[![npm version](https://npmx.dev/api/registry/badge/version/dfx-theme?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-theme)
[![npm bundle size](https://npmx.dev/api/registry/badge/size/dfx-theme?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-theme)
[![npm download per month](https://npmx.dev/api/registry/badge/downloads-month/dfx-theme?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-theme)

**[Live Demo](https://playground.dafnik.dev/theme/)**

Fork of [@slateui/theme](https://github.com/angularcafe/slateui-theme).

## Features

- Automatic Theme Detection - Supports light, dark, and system themes with OS preference detection
- SSR-safe - No hydration mismatch, works with Angular SSR out of the box
- Flexible Strategies - Choose between class, attribute, color-scheme-based theming
- Tiny (<10kB minified)

#### Table of Contents

- [Installation](#installation)
- [Version compatibility](#version-compatibility)
- [Usage](#usage)
- [Configuration](#configuration)

## Version compatibility

| Angular | dfx-theme |
| ------- | --------- |
| 22.x.x  | 22.x.x    |
| 21.x.x  | 21.x.x    |

## Installation

Use `ng add` to install `dfx-theme`, register the provider, and add the inline flash-prevention script to your app:

```bash
ng add dfx-theme
```

To enable localStorage persistence:

```bash
ng add dfx-theme --storage
```

To use a custom localStorage key:

```bash
ng add dfx-theme --storage-key app-theme
```

You can run `ng add` again later to enable storage. It adds `withThemeStorage()` to your existing `provideTheme()` call and updates the key in the inline script. Storage that is already configured stays unchanged.

For workspaces with multiple applications, pass the target project:

```bash
ng add dfx-theme --project my-app --storage
```

Alternatively, install the package manually:

- npm
  ```bash
  npm install dfx-theme
  ```
- pnpm
  ```bash
  pnpm install dfx-theme
  ```

## Usage

If you installed manually, add the theme provider to your `app.config.ts`:

```typescript
import { ApplicationConfig } from '@angular/core';

import { provideTheme, withThemeStorage } from 'dfx-theme';

export const appConfig: ApplicationConfig = {
  providers: [provideTheme(withThemeStorage())],
};
```

### Use in Components

```typescript
import { Component, inject } from '@angular/core';

import { ThemeService } from 'dfx-theme';

@Component({
  selector: 'app-header',
  template: `
    <header>
      <h1>My App</h1>
      <button (click)="toggleTheme()">Toggle Theme</button>
      <p>Current theme: {{ themeService.theme() }}</p>
      <p>Resolved theme: {{ themeService.resolvedTheme() }}</p>
    </header>
  `,
})
export class HeaderComponent {
  private themeService = inject(ThemeService);

  toggleTheme() {
    this.themeService.toggle();
  }
}
```

### Use a Custom Theme Service

Provide an injectable class that implements `ThemeServiceContract` to replace the built-in service. Consumers can continue to inject the existing `ThemeService` token.

```typescript
import { Injectable, signal } from '@angular/core';

import { Theme, ThemeServiceContract, provideTheme, withThemeService } from 'dfx-theme';

@Injectable()
export class CustomThemeService implements ThemeServiceContract {
  private readonly themeSignal = signal<Theme>('light');

  readonly theme = this.themeSignal.asReadonly();
  readonly systemTheme = signal<'light' | 'dark'>('light').asReadonly();
  readonly resolvedTheme = signal<'light' | 'dark'>('light').asReadonly();
  readonly initialized = false;
  readonly isForced = false;

  initialize(): void {}
  setTheme(theme: Theme): void {
    this.themeSignal.set(theme);
  }
  toggle(): void {}
  isDark(): boolean {
    return this.resolvedTheme() === 'dark';
  }
  isLight(): boolean {
    return this.resolvedTheme() === 'light';
  }
  isSystem(): boolean {
    return this.theme() === 'system';
  }
  ngOnDestroy(): void {
    // Remove your listeners here
  }
}

export const appConfig = {
  providers: [provideTheme(withThemeService(CustomThemeService))],
};
```

### Add CSS for Theming

```css
/* Default styles (light theme) */
:root {
  --bg-color: #ffffff;
  --text-color: #000000;
  --primary-color: #3b82f6;
}

/* Dark theme styles */
.dark {
  --bg-color: #1f2937;
  --text-color: #f9fafb;
  --primary-color: #60a5fa;
}

body {
  background-color: var(--bg-color);
  color: var(--text-color);
  transition:
    background-color 0.3s ease,
    color 0.3s ease;
}
```

### How to Prevent Theme Flash (FOUC) with an Inline Script

`ng add` inserts this script for you. If you installed manually, add this **inline** script to your `index.html` `<head>`:

```html
<!-- dfx-theme Flash Prevention - Prevents FOUC in all browsers -->
<script>
  (function () {
    'use strict';

    // Keep these values in sync with provideTheme().
    const defaultTheme = 'system';
    const enableSystem = true;
    const forcedTheme = undefined;

    function isSupported(theme) {
      return theme === 'light' || theme === 'dark' || (theme === 'system' && enableSystem);
    }

    function getStoredTheme() {
      try {
        return localStorage.getItem('theme');
      } catch {
        return null; // localStorage is blocked
      }
    }

    const theme = forcedTheme || [getStoredTheme(), defaultTheme].find(isSupported);
    const isSystemDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    const resolvedTheme = theme === 'dark' || (theme === 'system' && enableSystem && isSystemDark) ? 'dark' : 'light';

    const root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(resolvedTheme);
    root.setAttribute('data-theme', resolvedTheme);
    root.style.colorScheme = resolvedTheme;
  })();
</script>
```

The script runs before Angular and cannot read your configuration. Keep these values in sync with `provideTheme()`:

- `defaultTheme`, `enableSystem` and `forcedTheme`: the values you pass to `withThemeConfig()`
- `'theme'` in `localStorage.getItem('theme')`: the `key` you pass to `withThemeStorage()`

The script sets a `light` or `dark` class, `data-theme` and `color-scheme` on `<html>`, so it works with every built-in strategy. When the theme changes, `ThemeService` keeps these markers in sync, whichever strategies you use. Custom strategies run afterwards and can override them.

**Why inline?** Angular does not provide a way to inject scripts into the HTML `<head>` at build time. For true FOUC prevention, the script must run immediately as the HTML is parsed—before any content is rendered. External scripts or Angular providers/services run too late to prevent a flash. This is why the script must be copied directly into your `index.html` head.

**Note:** This approach is SSR-safe: the server renders nothing theme specific, and the inline script applies the theme in the browser before the first paint.

#### FAQ: SSR, LocalStorage, and Theme Flash

- The server HTML contains no theme class, attribute or color scheme, since user preferences are only available in the browser.
- The inline script applies the correct theme instantly on page load, so users never see a flash of the wrong theme.
- This is the standard, SSR-safe approach used by modern theme libraries (like next-themes).

## Configuration

```typescript
interface ThemeConfig {
  defaultTheme?: 'light' | 'dark' | 'system'; // Default: 'system'
  enableAutoInit?: boolean; // Default: true
  enableSystem?: boolean; // Default: true
  forcedTheme?: 'light' | 'dark' | 'system'; // Default: undefined
}
```

### Strategies

By default, dfx-theme uses both Class and Color scheme strategies to apply themes.

```typescript
import { provideTheme } from 'dfx-theme';

provideTheme();
```

```typescript
import { provideTheme, themeClassStrategy, themeColorSchemeStrategy, withThemeStrategies } from 'dfx-theme';

provideTheme(
  withThemeStrategies([
    themeColorSchemeStrategy, // used by default
    themeClassStrategy, // used by default
  ]),
);
```

#### Class Strategy

```typescript
import { provideTheme, themeClassStrategy, withThemeStrategies } from 'dfx-theme';

provideTheme(withThemeStrategies([themeClassStrategy]));
```

```css
/* CSS */
.dark {
  --bg-color: #1f2937;
  --text-color: #f9fafb;
}
```

```html
<!-- HTML -->
<html class="dark">
  <!-- Dark theme applied -->
</html>
```

#### Attribute Strategy

```typescript
import { provideTheme, themeAttributeStrategy, withThemeStrategies } from 'dfx-theme';

provideTheme(withThemeStrategies([themeAttributeStrategy]));
```

```css
/* CSS */
[data-theme='dark'] {
  --bg-color: #1f2937;
  --text-color: #f9fafb;
}
```

```html
<!-- HTML -->
<html data-theme="dark">
  <!-- Dark theme applied -->
</html>
```

#### Color scheme Strategy

```typescript
import { provideTheme, themeColorSchemeStrategy, withThemeStrategies } from 'dfx-theme';

provideTheme(withThemeStrategies([themeColorSchemeStrategy]));
```

```css
/* CSS */
:root {
  --bg-color: light-dark(#ffffff, #1f2937);
  --text-color: light-dark(#000000, #f9fafb);
}
```

```html
<!-- HTML -->
<html style="color-scheme: dark">
  <!-- Dark theme applied -->
</html>
```

This strategy sets the CSS `color-scheme` property, which controls `light-dark()` and native controls. It does not affect `@media (prefers-color-scheme: dark)`, which always follows the operating system.

#### Custom

```typescript
import { ResolvedTheme, provideTheme, withThemeStrategies } from 'dfx-theme';

provideTheme(
  withThemeStrategies([
    (element: HTMLElement, theme: ResolvedTheme) => {
      // your custom strategy
      element.style.colorScheme = theme;
    },
  ]),
);
```

### LocalStorage support

```typescript
import { ThemeLocalStorageManager, provideTheme, withThemeStorage } from 'dfx-theme';

provideTheme(withThemeStorage());

// OR to customize

provideTheme(
  withThemeStorage({
    key: 'custom-theme-key', // Default is 'theme'
    manager: new ThemeLocalStorageManager(), // Default is ThemeLocalStorageManager
  }),
);
```

Remember to also change the key in the [inline script](#how-to-prevent-theme-flash-fouc-with-an-inline-script).

A theme is only saved after `setTheme()` or `toggle()`. Visitors who never chose a theme follow `defaultTheme`, even if you change it later.

### Other

#### Disable System Detection

```typescript
import { provideTheme, withThemeConfig } from 'dfx-theme';

provideTheme(
  withThemeConfig({
    defaultTheme: 'dark',
    enableSystem: false,
  }),
);
```

`system` is then never the active theme. A stored `system` theme falls back to `defaultTheme`, and `defaultTheme: 'system'`, which is the default, falls back to `light`.

#### Forced Theme (for demos)

```typescript
import { provideTheme, withThemeConfig } from 'dfx-theme';

provideTheme(
  withThemeConfig({
    forcedTheme: 'dark',
  }),
);
```

`setTheme()` and `toggle()` have no effect while a theme is forced. With `forcedTheme: 'system'`, the app always follows the operating system.

## API Reference

### ThemeService

#### Properties

- `theme()` - Readonly signal for current theme setting
- `systemTheme()` - Readonly signal for system theme preference
- `resolvedTheme()` - Computed signal for the actual applied theme
- `initialized` - Boolean property indicating if service is initialized
- `isForced` - Boolean property indicating if forced theme is active

#### Methods

- `setTheme(theme: 'light' | 'dark' | 'system')` - Set the theme
- `toggle()` - Cycle through themes (light → dark → system, or light → dark if `enableSystem` is `false`)
- `isDark()` - Check if current theme is dark
- `isLight()` - Check if current theme is light
- `isSystem()` - Check if using system theme

### Example Usage

```typescript
import { Component, inject } from '@angular/core';

import { ThemeService } from 'dfx-theme';

@Component({
  selector: 'app-example',
  template: `
    <div>
      <h1>Theme Demo</h1>

      <div class="theme-info">
        <p>Current setting: {{ themeService.theme() }}</p>
        <p>System preference: {{ themeService.systemTheme() }}</p>
        <p>Applied theme: {{ themeService.resolvedTheme() }}</p>
        <p>Is dark mode: {{ themeService.isDark() ? 'Yes' : 'No' }}</p>
      </div>

      <div class="theme-controls">
        <button (click)="themeService.setTheme('light')">Light</button>
        <button (click)="themeService.setTheme('dark')">Dark</button>
        <button (click)="themeService.setTheme('system')">System</button>
        <button (click)="themeService.toggle()">Toggle</button>
      </div>
    </div>
  `,
})
export class ExampleComponent {
  private themeService = inject(ThemeService);
}
```

## Lifecycle Management

`ThemeService` lives as long as your application. It follows the operating system theme the whole time and removes its listener when the application is destroyed. You don't need to clean up anything yourself.

## Advanced Usage

### Manual Initialization

```typescript
import { ThemeService, provideTheme, withThemeConfig } from 'dfx-theme';

provideTheme(
  withThemeConfig({
    enableAutoInit: false,
  }),
);

// In your component
export class AppComponent implements OnInit {
  private themeService = inject(ThemeService);

  ngOnInit() {
    // Initialize when ready
    this.themeService.initialize();
  }
}
```

### Conditional Initialization

```typescript
import { provideTheme, ThemeService, withThemeConfig } from 'dfx-theme';

provideTheme(withThemeConfig({
  enableAutoInit: false
}));

// Initialize based on conditions
ngOnInit() {
  if (this.shouldInitializeTheme()) {
    this.themeService.initialize();
  }
}
```

By [Dafnik](https://dafnik.dev)
