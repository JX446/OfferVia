export type Theme = 'dark' | 'light'

export const THEME_KEY = 'offervia_theme'

export function getInitialTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_KEY)
    if (stored === 'light' || stored === 'dark') return stored
  } catch {}
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
  window.offerviaBridge?.setNativeTheme?.(theme)
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {}
}
