// src/components/SwipeableRow.jsx
// A row that you can swipe left on (mobile) to reveal action buttons.
// On desktop it shows action buttons on hover instead.
//
// Usage:
//   <SwipeableRow
//     actions={[
//       { label: 'Pin', color: 'var(--accent)', onClick: handlePin },
//       { label: 'Delete', color: '#FF3B30', onClick: handleDelete },
//     ]}
//   >
//     <YourRowContent />
//   </SwipeableRow>

import React, { useRef, useState, useCallback } from 'react'
import { Pin, Trash2 } from 'lucide-react'

const ACTION_WIDTH = 72   // px width of each revealed action button
const SWIPE_THRESHOLD = 30 // px of drag before we "commit" to opening

export default function SwipeableRow({ children, actions = [], style = {} }) {
  const [offset, setOffset] = useState(0)       // how far left the row is slid
  const [isOpen, setIsOpen] = useState(false)   // true = actions visible
  const [isHovered, setIsHovered] = useState(false)
  const startX = useRef(null)
  const startOffset = useRef(0)
  const rowRef = useRef(null)

  const maxSlide = actions.length * ACTION_WIDTH

  // ── Pointer (touch + mouse) handlers ─────────────────────────
  const onPointerDown = useCallback((e) => {
    // If the click is directly on an action button, do NOT capture pointer on the row
    if (e.target.closest('button') || e.target.closest('[data-no-swipe]')) {
      return
    }
    startX.current = e.clientX
    startOffset.current = offset
    rowRef.current?.setPointerCapture(e.pointerId)
  }, [offset])

  const onPointerMove = useCallback((e) => {
    if (startX.current === null) return
    const delta = startX.current - e.clientX   // positive = swiping left
    const newOffset = Math.max(0, Math.min(maxSlide, startOffset.current + delta))
    setOffset(newOffset)
  }, [maxSlide])

  const onPointerUp = useCallback(() => {
    startX.current = null
    // Snap: if slid more than half way, open fully; otherwise snap shut
    if (offset > maxSlide / 2) {
      setOffset(maxSlide)
      setIsOpen(true)
    } else {
      setOffset(0)
      setIsOpen(false)
    }
  }, [offset, maxSlide])

  const close = () => {
    setOffset(0)
    setIsOpen(false)
  }

  return (
    <div
      style={{ position: 'relative', overflow: 'hidden', ...style }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* ── Revealed action buttons (sit behind the row) ── */}
      <div
        style={{
          position: 'absolute',
          right: 0, top: 0, bottom: 0,
          display: 'flex',
          width: maxSlide,
          zIndex: 0,
        }}
      >
        {actions.map((action, i) => (
          <button
            key={i}
            data-no-swipe="true"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation()
              action.onClick()
              close()
            }}
            style={{
              flex: 1,
              minWidth: 44,
              minHeight: 44,
              background: action.color,
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 3,
              color: '#fff',
              fontSize: 11,
              fontWeight: 600,
            }}
          >
            {action.icon}
            {action.label}
          </button>
        ))}
      </div>

      {/* ── The actual row content (slides left) ── */}
      <div
        ref={rowRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{
          transform: `translateX(-${offset}px)`,
          transition: startX.current === null ? 'transform 250ms ease' : 'none',
          background: 'var(--bg-card)',
          position: 'relative',
          zIndex: 1,
          touchAction: 'pan-y',   // allow vertical scroll but intercept horizontal
        }}
      >
        {children}

        {/* Desktop hover actions (only show if no swipe offset) */}
        {isHovered && offset === 0 && (
          <div
            data-no-swipe="true"
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              right: 8, top: '50%',
              transform: 'translateY(-50%)',
              display: 'flex',
              gap: 6,
              zIndex: 2,
            }}
          >
            {actions.map((action, i) => (
              <button
                key={i}
                data-no-swipe="true"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); action.onClick() }}
                title={action.label}
                aria-label={action.label}
                style={{
                  minWidth: 36, minHeight: 36,
                  borderRadius: 10,
                  background: action.color,
                  border: 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
                }}
              >
                {action.icon}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
