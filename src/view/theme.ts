// The theme follows the system until the person picks one, which is remembered (ADR 0012). The
// inline script in index.html applies it before the first paint.
import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

/** Also read by the inline script in index.html. */
export const THEME_STORAGE_KEY = 'unpacked-theme'
const LIGHT_QUERY = '(prefers-color-scheme: light)'

function stored(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

const system = (): Theme => (matchMedia(LIGHT_QUERY).matches ? 'light' : 'dark')
let theme: Theme = stored() ?? system()
const listeners = new Set<() => void>()

function show(next: Theme) {
  theme = next
  document.documentElement.dataset.theme = next
  for (const listener of listeners) listener()
}

matchMedia(LIGHT_QUERY).addEventListener('change', () => {
  if (!stored()) show(system())
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, () => theme)
}

export function chooseTheme(next: Theme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next)
  } catch {
    // Private windows can refuse storage; the theme still applies for this visit.
  }
  show(next)
}
