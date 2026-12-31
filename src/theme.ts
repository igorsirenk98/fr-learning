/** Тема оформления. Хранится для устройства, а не для профиля. */
export type Theme = 'auto' | 'light' | 'dark';
const KEY = 'fr-learning-theme';
const system = matchMedia('(prefers-color-scheme: dark)');

export function getTheme(): Theme {
  const t = localStorage.getItem(KEY);
  return t === 'light' || t === 'dark' ? t : 'auto';
}

/** Первый раз тему ставит скрипт в index.html, чтобы при запуске не мигал светлый экран. */
function apply() {
  const theme = getTheme();
  const dark = theme === 'dark' || (theme === 'auto' && system.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#000000' : '#0f6a50');
}

export function setTheme(theme: Theme) {
  if (theme === 'auto') localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, theme);
  apply();
}

export function watchTheme() {
  apply();
  system.addEventListener('change', apply);
}
