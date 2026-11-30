import { Injectable, computed, signal } from '@angular/core';

const THEME_KEY = 'cms_theme';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export interface ThemeOption {
  readonly value: ThemeMode;
  readonly icon: string;
  readonly labelKey: string;
}

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly options: ReadonlyArray<ThemeOption> = [
    { value: 'light', icon: 'light_mode', labelKey: 'nav.themeLight' },
    { value: 'dark', icon: 'dark_mode', labelKey: 'nav.themeDark' },
    { value: 'system', icon: 'contrast', labelKey: 'nav.themeSystem' },
  ];

  readonly mode = signal<ThemeMode>(this.readSavedMode());
  readonly resolved = signal<ResolvedTheme>('light');

  readonly currentIcon = computed(() => {
    if (this.mode() === 'system') return 'contrast';
    return this.resolved() === 'dark' ? 'dark_mode' : 'light_mode';
  });

  private readonly mediaQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  constructor() {
    this.apply(this.mode());
    this.mediaQuery?.addEventListener('change', () => {
      if (this.mode() === 'system') {
        this.apply('system');
      }
    });
  }

  setMode(mode: ThemeMode): void {
    this.mode.set(mode);
    try {
      localStorage.setItem(THEME_KEY, mode);
    } catch {
      // Ignore storage errors in restricted environments.
    }
    this.apply(mode);
  }

  private readSavedMode(): ThemeMode {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        return saved;
      }
    } catch {
      // Ignore storage errors in restricted environments.
    }
    return 'system';
  }

  private apply(mode: ThemeMode): void {
    const prefersDark = this.mediaQuery?.matches ?? false;
    const next: ResolvedTheme = mode === 'system' ? (prefersDark ? 'dark' : 'light') : mode;
    this.resolved.set(next);
    if (typeof document !== 'undefined') {
      document.documentElement.dataset['theme'] = next;
      document.documentElement.style.colorScheme = next;
    }
  }
}
