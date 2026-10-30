// src/components/BottomTabBar.jsx
// The 5-tab navigation bar fixed to the bottom of the screen.
// Uses lucide-react icons that match the Apple Notes style.

import React from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Home, StickyNote, Wallet, CheckSquare, Search, Settings } from 'lucide-react'

const TABS = [
  { path: '/',        label: 'Home',     Icon: Home        },
  { path: '/notes',   label: 'Notes',    Icon: StickyNote  },
  { path: '/search',  label: 'Search',   Icon: Search      },
  { path: '/money',   label: 'Money',    Icon: Wallet      },
  { path: '/tasks',   label: 'Tasks',    Icon: CheckSquare },
  { path: '/settings',label: 'Settings', Icon: Settings    },
]

export default function BottomTabBar() {
  const location = useLocation()
  const navigate = useNavigate()

  return (
    <nav className="tab-bar" role="navigation" aria-label="Main navigation">
      {TABS.map(({ path, label, Icon }) => {
        // A tab is "active" when the current URL starts with its path.
        // The Home tab is special: only active if path is exactly '/'.
        const isActive = path === '/'
          ? location.pathname === '/'
          : location.pathname.startsWith(path)

        return (
          <button
            key={path}
            id={`tab-${label.toLowerCase()}`}
            className={`tab-item ${isActive ? 'active' : ''}`}
            onClick={() => navigate(path)}
            aria-label={label}
            aria-current={isActive ? 'page' : undefined}
          >
            {/* Icon — slightly larger when active for emphasis */}
            <Icon
              size={isActive ? 23 : 21}
              strokeWidth={isActive ? 2.2 : 1.7}
              className="tab-icon transition-all duration-200"
            />
            <span style={{ fontSize: 9.5, fontWeight: isActive ? 600 : 400 }}>
              {label}
            </span>
          </button>
        )
      })}
    </nav>
  )
}
