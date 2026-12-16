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
- Tiny (>10kB minified)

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
  cleanup(): void {}
  ngOnDestroy(): void {
    this.cleanup();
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

Add this **inline** script to your `index.html` `<head>`:

```html
<!-- dfx-theme Flash Prevention - Prevents FOUC in all browsers -->
<script>
  (function () {
    'use strict';
    try {
      const t = localStorage.getItem('theme') || 'system';
      const e =
        t === 'system'
          ? window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
          : t === 'light' || t === 'dark'
            ? t
            : 'light';
      const n = document.documentElement;
      if (n) {
        if (e === 'dark') {
          n.classList.remove('light');
        } else {
          n.classList.remove('dark');
        }
        n.classList.add(e);
        n.setAttribute('data-theme', e);
        n.style.colorScheme = e;
      }
    } catch (e) {
      try {
        const n = document.documentElement;
        if (n) {
          n.classList.remove('dark');
          n.classList.add('light');
          n.setAttribute('data-theme', 'light');
          n.style.colorScheme = 'light';
        }
      } catch (e) {}
    }
  })();
</script>
```

Minified:

<!-- prettier-ignore-start -->
```javascript
<!-- dfx-theme Flash Prevention - Prevents FOUC in all browsers -->
<script>
  // prettier-ignore
  !function(){'use strict';try{const t=localStorage.getItem('theme')||'system',e='system'===t?window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light':'light'===t||'dark'===t?t:'light',s=document.documentElement;s&&('dark'===e?s.classList.remove('light'):s.classList.remove('dark'),s.classList.add(e),s.setAttribute('data-theme',e),s.style.colorScheme=e)}catch(t){try{const t=document.documentElement;t&&(t.classList.remove('dark'),t.classList.add('light'),t.setAttribute('data-theme','light'),t.style.colorScheme='light')}catch(t){}}}();
</script>
```
<!-- prettier-ignore-end -->

**Why inline?** Angular does not provide a way to inject scripts into the HTML `<head>` at build time. For true FOUC prevention, the script must run immediately as the HTML is parsed—before any content is rendered. External scripts or Angular providers/services run too late to prevent a flash. This is why the script must be copied directly into your `index.html` head.

**Note:** This approach is SSR-safe: the initial HTML uses the default theme, and the correct theme is applied instantly on page load.

#### FAQ: SSR, LocalStorage, and Theme Flash

- The SSR HTML always uses the default theme, since user preferences are only available in the browser.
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
@media (prefers-color-scheme: dark) {
  --bg-color: #1f2937;
  --text-color: #f9fafb;
}
```

```html
<!-- HTML -->
<html>
  <!-- Dark theme applied -->
</html>
```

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

Remember to also change the `key` in the FOUC Inline Script.

### Other

#### Disable System Detection

```typescript
import { provideTheme, withThemeConfig } from 'dfx-theme';

provideTheme(
  withThemeConfig({
    enableSystem: false,
  }),
);
```

#### Forced Theme (for demos)

```typescript
import { provideTheme, withThemeConfig } from 'dfx-theme';

provideTheme(
  withThemeConfig({
    forcedTheme: 'dark',
  }),
);
```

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
- `toggle()` - Cycle through themes (light → dark → system)
- `isDark()` - Check if current theme is dark
- `isLight()` - Check if current theme is light
- `isSystem()` - Check if using system theme
- `cleanup()` - Manual cleanup (automatically called on destroy)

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

The ThemeService automatically handles cleanup when the application is destroyed. However, you can also manually manage the lifecycle:

### Manual Cleanup

```typescript
import { Component, OnDestroy, inject } from '@angular/core';

import { ThemeService } from 'dfx-theme';

@Component({
  selector: 'app-example',
  template: `
    ...
  `,
})
export class ExampleComponent implements OnDestroy {
  private themeService = inject(ThemeService);

  ngOnDestroy() {
    // Manual cleanup (optional - automatic cleanup is handled)
    this.themeService.cleanup();
  }
}
```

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
