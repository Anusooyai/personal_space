// src/context/ThemeContext.jsx
// Manages which colour theme (yellow/pink/lavender/mint) and
// which mode (light/dark) is active.  Reads/writes to localStorage.

import React, { createContext, useContext, useEffect, useState } from 'react'

// ── Types (just as comments — no TypeScript needed) ──────────
// theme: 'yellow' | 'pink' | 'lavender' | 'mint'
// mode:  'light'  | 'dark'

const ThemeContext = createContext(null)

export function ThemeProvider({ children }) {
  // Default: yellow theme, light mode
  const [theme, setThemeState] = useState(
    () => localStorage.getItem('theme') || 'yellow'
  )
  const [mode, setModeState] = useState(
    () => localStorage.getItem('mode') || 'light'
  )

  // Whenever theme or mode changes, update the <html> element's
  // data attributes so our CSS variables kick in automatically
  useEffect(() => {
    const html = document.documentElement
    html.setAttribute('data-theme', theme)
    html.setAttribute('data-mode', mode)
    // Also update the PWA theme-color meta tag to match accent
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) {
      meta.setAttribute('content', mode === 'dark' ? '#000000' : '#F2F2F7')
    }
  }, [theme, mode])

  const setTheme = (t) => {
    setThemeState(t)
    localStorage.setItem('theme', t)
  }

  const setMode = (m) => {
    setModeState(m)
    localStorage.setItem('mode', m)
  }

  const toggleMode = () => setMode(mode === 'light' ? 'dark' : 'light')

  return (
    <ThemeContext.Provider value={{ theme, mode, setTheme, setMode, toggleMode }}>
      {children}
    </ThemeContext.Provider>
  )
}

// Custom hook — components call: const { theme, toggleMode } = useTheme()
export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>')
  return ctx
}
