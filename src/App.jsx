// src/App.jsx
// Root component with strict security gate architecture:
//   - While locked, pages (Routes, Notes, Money, etc.) are NOT mounted in the DOM.
//   - Privacy cover activates when backgrounded to protect app-switcher previews.
//   - Deep links remain preserved in browser history and load only after unlocking.

import React, { useEffect, useState } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'

// Pages
import HomePage         from './pages/HomePage'
import NotesPage        from './pages/NotesPage'
import FolderPage       from './pages/FolderPage'
import NoteEditorPage   from './pages/NoteEditorPage'
import MoneyPage        from './pages/MoneyPage'
import TasksPage        from './pages/TasksPage'
import SearchPage       from './pages/SearchPage'
import SettingsPage     from './pages/SettingsPage'

// Shared UI & Security
import BottomTabBar from './components/BottomTabBar'
import PinLockScreen from './components/PinLockScreen'
import { usePin } from './context/PinContext'

// The editor is full-screen — hide the tab bar on that route
const HIDE_TABS_ON = ['/notes/editor']

export default function App() {
  const { hasPin, isLocked } = usePin()
  const location = useLocation()
  const hideTabs = HIDE_TABS_ON.some(p => location.pathname.startsWith(p))

  // Service worker update state
  const [waitingWorker, setWaitingWorker] = useState(null)
  const [showUpdatePrompt, setShowUpdatePrompt] = useState(false)

  // Privacy cover state for iOS/Android app switcher screenshots
  const [isPrivacyCoverActive, setIsPrivacyCoverActive] = useState(false)

  // 1. Request persistent storage after first user interaction
  useEffect(() => {
    let triggered = false

    const handleFirstInteraction = async () => {
      if (triggered) return
      triggered = true
      window.removeEventListener('pointerdown', handleFirstInteraction)
      window.removeEventListener('keydown', handleFirstInteraction)

      if ('storage' in navigator && 'persist' in navigator.storage) {
        try {
          const isPersisted = await navigator.storage.persisted()
          if (!isPersisted) {
            await navigator.storage.persist()
          }
        } catch {
          // Non-blocking fallback if browser denies or errors
        }
      }
    }

    window.addEventListener('pointerdown', handleFirstInteraction, { passive: true })
    window.addEventListener('keydown', handleFirstInteraction, { passive: true })

    return () => {
      window.removeEventListener('pointerdown', handleFirstInteraction)
      window.removeEventListener('keydown', handleFirstInteraction)
    }
  }, [])

  // 2. Service Worker registration & PWA update detection
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').then((registration) => {
        if (registration.waiting) {
          setWaitingWorker(registration.waiting)
          setShowUpdatePrompt(true)
        }

        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing
          if (!newWorker) return

          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              setWaitingWorker(newWorker)
              setShowUpdatePrompt(true)
            }
          })
        })
      }).catch(() => {
        // SW registration failed (e.g. dev server without sw, or unsupported browser)
      })

      let refreshing = false
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!refreshing) {
          refreshing = true
          window.location.reload()
        }
      })
    }
  }, [])

  // 3. Privacy cover: show blank overlay when page is hidden / in app switcher
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        setIsPrivacyCoverActive(true)
      } else {
        setIsPrivacyCoverActive(false)
      }
    }

    const handlePageHide = () => setIsPrivacyCoverActive(true)
    const handlePageShow = () => setIsPrivacyCoverActive(false)

    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('pagehide', handlePageHide)
    window.addEventListener('pageshow', handlePageShow)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('pagehide', handlePageHide)
      window.removeEventListener('pageshow', handlePageShow)
    }
  }, [])

  const handleApplyUpdate = () => {
    if (waitingWorker) {
      waitingWorker.postMessage({ type: 'SKIP_WAITING' })
    } else {
      window.location.reload()
    }
  }

  // ── STRICT SECURITY GATE ────────────────────────────────────
  // If PIN is enabled and the app is locked, render ONLY the lock screen.
  // Routes and page components are NOT mounted; no queries run, no notes or amounts leak into the DOM.
  if (hasPin && isLocked) {
    return (
      <div style={{ minHeight: '100dvh', background: 'var(--bg-page)' }}>
        <PinLockScreen />
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg-page)' }}>
      {/* ── Privacy Cover (blank screen while app is in background / app switcher) ── */}
      {isPrivacyCoverActive && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 999999,
            background: 'var(--bg-page)',
          }}
        />
      )}

      {/* ── PWA Update Prompt ─────────────────────────────── */}
      {showUpdatePrompt && (
        <aside
          aria-label="App update available"
          style={{
            position: 'fixed',
            top: 'max(16px, env(safe-area-inset-top))',
            left: 16,
            right: 16,
            zIndex: 9999,
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            borderRadius: 16,
            padding: '12px 16px',
            boxShadow: '0 8px 30px rgba(0,0,0,0.18)',
            border: '1.5px solid var(--accent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            animation: 'fadeIn .25s ease-out',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <RefreshCw size={18} color="var(--accent)" style={{ flexShrink: 0 }} />
            <div style={{ fontSize: 13, lineHeight: 1.3 }}>
              <strong>New version available</strong>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Reload to update your app</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
            <button
              onClick={() => setShowUpdatePrompt(false)}
              style={{
                border: 'none',
                background: 'transparent',
                color: 'var(--text-tertiary)',
                padding: '6px 10px',
                borderRadius: 8,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              Later
            </button>
            <button
              onClick={handleApplyUpdate}
              style={{
                border: 'none',
                background: 'var(--accent)',
                color: 'var(--accent-text)',
                fontWeight: 700,
                padding: '6px 14px',
                borderRadius: 8,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              Reload
            </button>
          </div>
        </aside>
      )}

      {/* ── Page routing (Mounted only when unlocked) ─────── */}
      <Routes>
        <Route path="/"                       element={<HomePage        />} />
        <Route path="/notes"                  element={<NotesPage       />} />
        <Route path="/notes/folder/:folderId" element={<FolderPage      />} />
        <Route path="/notes/editor/:noteId"   element={<NoteEditorPage  />} />
        <Route path="/money"                  element={<MoneyPage        />} />
        <Route path="/tasks"                  element={<TasksPage        />} />
        <Route path="/search"                 element={<SearchPage       />} />
        <Route path="/settings"               element={<SettingsPage     />} />
      </Routes>

      {/* ── Bottom navigation (hidden in editor) ────────── */}
      {!hideTabs && <BottomTabBar />}
    </div>
  )
}
