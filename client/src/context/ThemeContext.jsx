import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext(null);
const STORAGE_KEY = 'taskflow-theme';

export const THEMES = [
  {
    id: 'neobrutalism',
    label: 'Neobrutal',
    shortLabel: 'Neo',
    description: 'Bold 2px outlines, hard offset shadows, warm neutral canvas, and high-contrast yellow accents.',
  },
  {
    id: 'minimal',
    label: 'Minimal',
    shortLabel: 'Min',
    description: 'Swiss architectural flatness, hairline dividers, pure monochrome ink, and generous calm whitespace.',
  },
];

function getInitialTheme() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'minimal' || saved === 'neobrutalism') return saved;
  } catch {
    // ignore storage errors
  }
  return 'neobrutalism';
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(getInitialTheme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const setTheme = useCallback((next) => {
    if (next === 'minimal' || next === 'neobrutalism') {
      setThemeState(next);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'neobrutalism' ? 'minimal' : 'neobrutalism'));
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme, themes: THEMES }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
