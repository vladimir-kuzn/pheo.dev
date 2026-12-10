import type { Theme, ThemePreference, themeConfig } from '../config/site.ts';

export interface ThemeLabels {
  themeDark: string;
  themeLight: string;
  automaticPreference: string;
  switchToLight: string;
  switchToDark: string;
}

interface ThemeRuntimeConfig {
  key: string;
  theme: typeof themeConfig;
  labels: ThemeLabels;
}

export function parseTheme(value: unknown): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'auto';
}

export function resolveTheme(preference: ThemePreference, system: Theme): Theme {
  return preference === 'auto' ? system : preference;
}

export function nextThemePreference(preference: ThemePreference, system: Theme): ThemePreference {
  const next = resolveTheme(preference, system) === 'dark' ? 'light' : 'dark';
  return next === system ? 'auto' : next;
}

export function installTheme(config: ThemeRuntimeConfig): void {
  const root = document.documentElement;
  const media = window.matchMedia(config.theme.mediaQuery);
  const read = (): ThemePreference => {
    try {
      return parseTheme(localStorage.getItem(config.key));
    } catch {
      return 'auto';
    }
  };
  const save = (value: ThemePreference): void => {
    try {
      if (value === 'auto') localStorage.removeItem(config.key);
      else localStorage.setItem(config.key, value);
    } catch {
      // Manual preferences still apply to this document.
    }
  };
  let preference = read();
  const system = (): Theme => (media.matches ? 'dark' : 'light');
  const current = (): Theme => resolveTheme(preference, system());
  function apply(): void {
    if (preference === 'auto') delete root.dataset.theme;
    else root.dataset.theme = preference;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', config.theme.colors[current()]);
  }
  // This function is executed inline in the head, before the first paint.
  apply();
  const initialize = (): void => {
    const button = document.getElementById('theme-preference');
    function sync(): void {
      if (!(button instanceof HTMLButtonElement)) return;
      const mode = current();
      button.dataset.mode = mode;
      const t = config.labels;
      const label =
        (mode === 'dark' ? t.themeDark : t.themeLight) +
        (preference === 'auto' ? ' (' + t.automaticPreference + ')' : '') +
        '. ' +
        (mode === 'dark' ? t.switchToLight : t.switchToDark);
      button.setAttribute('aria-label', label);
      button.setAttribute('title', label);
    }
    sync();
    if (button instanceof HTMLButtonElement) {
      button.hidden = false;
      button.addEventListener('click', () => {
        preference = nextThemePreference(preference, system());
        save(preference);
        apply();
        sync();
      });
    }
    media.addEventListener('change', () => {
      if (preference === 'auto') apply();
      sync();
    });
    window.addEventListener('storage', (event) => {
      if (event.key === null || event.key === config.key) {
        preference = read();
        apply();
        sync();
      }
    });
  };
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
}
