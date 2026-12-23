import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeService } from './theme-service';
import { provideTheme, withThemeConfig, withThemeStrategies } from './theme.provider';

describe('provideTheme', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  const start = (platformId: 'browser' | 'server') => {
    const strategy = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideTheme(withThemeConfig({ defaultTheme: 'dark' }), withThemeStrategies([strategy])),
        { provide: PLATFORM_ID, useValue: platformId },
      ],
    });
    TestBed.tick();

    return strategy;
  };

  it('should apply the theme in the browser without injecting the service', () => {
    expect(start('browser')).toHaveBeenCalledExactlyOnceWith(document.documentElement, 'dark');
  });

  it('should not apply the theme on the server', () => {
    const strategy = start('server');

    expect(TestBed.inject(ThemeService).theme()).toBe('dark');
    expect(strategy).not.toHaveBeenCalled();
  });

  it('should start a service that replaces the built-in one', () => {
    const constructed = vi.fn();
    class CustomThemeService {
      constructor() {
        constructed();
      }
    }
    TestBed.configureTestingModule({
      providers: [provideTheme(), { provide: ThemeService, useClass: CustomThemeService }],
    });
    // Runs the app initializers
    TestBed.inject(PLATFORM_ID);

    expect(constructed).toHaveBeenCalledOnce();
    expect(TestBed.inject(ThemeService)).toBeInstanceOf(CustomThemeService);
  });
});
