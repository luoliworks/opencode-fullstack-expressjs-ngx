import { Injectable, computed, signal } from '@angular/core';

const THEME_KEY = 'cms_theme';

export type ResolvedTheme = 'light' | 'sepia' | 'sage' | 'dusk' | 'twilight' | 'dark';
export type ThemeMode = ResolvedTheme | 'system';

const VALID_MODES: ReadonlySet<string> = new Set([
  'light',
  'sepia',
  'sage',
  'dusk',
  'twilight',
  'dark',
  'system',
]);
const DARK_THEMES: ReadonlySet<ResolvedTheme> = new Set(['dusk', 'twilight', 'dark']);

export interface ThemeOption {
  readonly value: ThemeMode;
  readonly icon: string;
  readonly labelKey: string;
  readonly swatchBg?: string;
  readonly swatchSurface?: string;
  readonly dividerBefore?: boolean;
}

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly options: ReadonlyArray<ThemeOption> = [
    {
      value: 'light',
      icon: 'light_mode',
      labelKey: 'nav.themeLight',
      swatchBg: '#ede9e0',
      swatchSurface: '#ffffff',
    },
    {
      value: 'sepia',
      icon: 'menu_book',
      labelKey: 'nav.themeSepia',
      swatchBg: '#e2d8c5',
      swatchSurface: '#f3ece0',
    },
    {
      value: 'sage',
      icon: 'eco',
      labelKey: 'nav.themeSage',
      swatchBg: '#dde6df',
      swatchSurface: '#f1f6f2',
    },
    {
      value: 'dusk',
      icon: 'wb_twilight',
      labelKey: 'nav.themeDusk',
      swatchBg: '#262422',
      swatchSurface: '#322f2c',
      dividerBefore: true,
    },
    {
      value: 'twilight',
      icon: 'nights_stay',
      labelKey: 'nav.themeTwilight',
      swatchBg: '#1e2631',
      swatchSurface: '#283342',
    },
    {
      value: 'dark',
      icon: 'dark_mode',
      labelKey: 'nav.themeDark',
      swatchBg: '#11100e',
      swatchSurface: '#1e1c19',
    },
    {
      value: 'system',
      icon: 'contrast',
      labelKey: 'nav.themeSystem',
      dividerBefore: true,
    },
  ];

  readonly mode = signal<ThemeMode>(this.readSavedMode());
  readonly resolved = signal<ResolvedTheme>('light');

  readonly currentIcon = computed(() => {
    const active = this.mode();
    return this.options.find((opt) => opt.value === active)?.icon ?? 'contrast';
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
      if (saved && VALID_MODES.has(saved)) {
        return saved as ThemeMode;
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
      document.documentElement.style.colorScheme = DARK_THEMES.has(next) ? 'dark' : 'light';
    }
  }
}
