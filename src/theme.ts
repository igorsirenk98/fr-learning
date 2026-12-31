/** Тема оформления. Хранится для устройства, а не для профиля. Пока её не переключали, она такая же, как на устройстве. */
const KEY = 'fr-learning-theme';
const system = matchMedia('(prefers-color-scheme: dark)');

export const isDark = () => document.documentElement.dataset.theme === 'dark';

/** Первый раз тему ставит скрипт в index.html, чтобы при запуске не мигал светлый экран. */
function apply() {
  const saved = localStorage.getItem(KEY);
  const dark = saved === 'dark' || (saved !== 'light' && system.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#000000' : '#161616');
}

export function setDark(dark: boolean) {
  localStorage.setItem(KEY, dark ? 'dark' : 'light');
  apply();
}

export function watchTheme() {
  apply();
  system.addEventListener('change', apply);
}
