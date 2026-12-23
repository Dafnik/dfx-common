import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideMoon, lucideSun, lucideSunMoon } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { Theme, ThemeService } from 'dfx-theme';
import { GithubButton, Layout, NpmButton, PackageManagerInstall, ThemeSwitch } from 'playground-lib';

import { Scene } from './scene';

@Component({
  template: `
    <app-scene />

    <playground-layout project="dfx-theme" size="lg">
      <nav>
        <playground-theme-switch />
        <playground-github-button />
        <playground-npm-button />
      </nav>

      <section class="hero">
        <h2 class="max-w-md text-4xl leading-[1.05] font-bold text-balance sm:text-5xl">Light, dark and system themes for Angular</h2>

        <div class="bg-background mt-7 inline-flex gap-1 rounded-xl p-1" role="group" aria-label="Theme">
          @for (option of options; track option.theme) {
            <button
              class="h-11 rounded-lg px-3 text-base sm:px-4"
              [variant]="theme() === option.theme ? 'default' : 'ghost'"
              [attr.aria-pressed]="theme() === option.theme"
              (click)="themeService.setTheme(option.theme)"
              hlmBtn
              type="button">
              <ng-icon [name]="option.icon" />
              {{ option.label }}
            </button>
          }
        </div>
      </section>

      <section class="mb-6 py-2" hlmCard>
        <div class="px-2" hlmCardContent>
          <dl class="divide-border grid grid-cols-1 px-4 pt-1 pb-3 sm:grid-cols-3 sm:divide-x sm:px-0 sm:pt-2 sm:pb-4">
            @for (state of states; track state.name) {
              <div class="flex items-baseline justify-between gap-3 py-1 sm:block sm:px-4 sm:py-0">
                <dt class="text-muted-foreground font-mono text-sm">{{ state.name }}</dt>
                <dd class="text-xl font-bold sm:text-2xl">{{ state.value() }}</dd>
              </div>
            }
          </dl>

          <pre
            class="bg-background rounded-md p-4 font-mono text-sm leading-relaxed whitespace-pre-wrap sm:text-base"><code>&lt;html <span class="whitespace-nowrap">class="<b>{{ resolvedTheme() }}</b>"</span> <span class="whitespace-nowrap">data-theme="<b>{{ resolvedTheme() }}</b>"</span> <span class="whitespace-nowrap">style="color-scheme: <b>{{ resolvedTheme() }}</b>"&gt;</span></code></pre>
        </div>
      </section>

      <playground-pm-install hasGenerator />
    </playground-layout>
  `,
  styles: `
    :host {
      --scene-height: 36rem;
      --wheel-top: 6.5rem;
      --wheel-left: min(50% + 23rem, 78%);

      display: block;
      position: relative;
      isolation: isolate;
    }

    /* Reaches to the end of the scene, below the header and the margin of the layout */
    .hero {
      min-height: calc(var(--scene-height) - 5rem);
      padding-top: 3rem;
    }

    @media (width < 48rem) {
      :host {
        --wheel-top: 19rem;
        --wheel-left: 78%;
      }

      .hero {
        padding-top: 1rem;
      }
    }
  `,
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [provideIcons({ lucideSun, lucideMoon, lucideSunMoon })],
  imports: [GithubButton, Layout, NpmButton, ThemeSwitch, HlmButtonImports, HlmCardImports, PackageManagerInstall, NgIcon, Scene],
})
export class App {
  protected readonly themeService = inject(ThemeService);
  protected readonly theme = this.themeService.theme;
  protected readonly resolvedTheme = this.themeService.resolvedTheme;

  protected readonly options: { theme: Theme; label: string; icon: string }[] = [
    { theme: 'light', label: 'Light', icon: 'lucideSun' },
    { theme: 'dark', label: 'Dark', icon: 'lucideMoon' },
    { theme: 'system', label: 'System', icon: 'lucideSunMoon' },
  ];

  protected readonly states = [
    { name: 'theme()', value: this.themeService.theme },
    { name: 'systemTheme()', value: this.themeService.systemTheme },
    { name: 'resolvedTheme()', value: this.themeService.resolvedTheme },
  ];
}
