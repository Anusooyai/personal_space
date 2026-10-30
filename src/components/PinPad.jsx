// src/components/PinPad.jsx
// An iOS-inspired PIN entry keypad matching the app's theme.
// Supports 4 to 6 digits (6 by default), hardware keyboard numeric input,
// haptic/shake animation on incorrect entries, and 44px+ touch targets.

import React, { useState, useEffect, useRef } from 'react'
import { Delete, Lock, AlertTriangle, Check, X } from 'lucide-react'

const KEYPAD_NUMS = [
  { num: '1', letters: '' },
  { num: '2', letters: 'ABC' },
  { num: '3', letters: 'DEF' },
  { num: '4', letters: 'GHI' },
  { num: '5', letters: 'JKL' },
  { num: '6', letters: 'MNO' },
  { num: '7', letters: 'PQRS' },
  { num: '8', letters: 'TUV' },
  { num: '9', letters: 'WXYZ' },
]

export default function PinPad({
  title = 'Enter PIN',
  subtitle = '',
  targetLength = 6, // 6 by default
  allowVariableLength = true, // allows 4-6 digits with OK button
  onComplete,
  errorText = '',
  warningText = '',
  lockoutSeconds = 0,
  onForgotPin = null,
  onCancel = null,
}) {
  const [pin, setPin] = useState('')
  const [shake, setShake] = useState(false)
  const hiddenInputRef = useRef(null)

  // Trigger shake animation on error and clear pin immediately
  useEffect(() => {
    if (errorText) {
      setShake(true)
      const timer = setTimeout(() => {
        setShake(false)
        setPin('')
      }, 450)
      return () => clearTimeout(timer)
    }
  }, [errorText])

  const submitPin = (pinToSubmit) => {
    if (pinToSubmit.length >= 4 && pinToSubmit.length <= 6) {
      const copy = pinToSubmit
      setPin('') // Immediately clear from component state
      onComplete(copy)
    }
  }

  const handleKeyPress = (char) => {
    if (lockoutSeconds > 0) return
    if (pin.length < 6) {
      const nextPin = pin + char
      setPin(nextPin)
      // Auto-submit if targetLength is reached (default 6)
      if (nextPin.length === targetLength) {
        submitPin(nextPin)
      }
    }
  }

  const handleDelete = () => {
    if (lockoutSeconds > 0) return
    setPin(prev => prev.slice(0, -1))
  }

  // Support hardware keyboard numbers on laptop / desktop
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (lockoutSeconds > 0) return
      if (e.key >= '0' && e.key <= '9') {
        handleKeyPress(e.key)
      } else if (e.key === 'Backspace') {
        handleDelete()
      } else if (e.key === 'Enter' && pin.length >= 4) {
        submitPin(pin)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [pin, lockoutSeconds, targetLength])

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        maxWidth: 340,
        margin: '0 auto',
        padding: '16px 12px',
        userSelect: 'none',
      }}
    >
      {/* Hidden input for password manager / screen reader accessibility */}
      <input
        ref={hiddenInputRef}
        type="password"
        inputMode="numeric"
        autoComplete="off"
        pattern="[0-9]*"
        maxLength={6}
        value={pin}
        onChange={() => {}}
        style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 0, height: 0 }}
        aria-label="PIN Input"
      />

      {/* Optional Cancel button */}
      {onCancel && (
        <button
          onClick={onCancel}
          style={{
            alignSelf: 'flex-start',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            padding: 8,
            minHeight: 44,
            minWidth: 44,
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            fontSize: 14,
            marginBottom: 4,
          }}
        >
          <X size={18} /> Cancel
        </button>
      )}

      {/* Lock Icon */}
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: '50%',
          background: 'var(--accent-soft)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 12,
          boxShadow: '0 4px 14px rgba(0,0,0,0.06)',
        }}
      >
        <Lock size={22} color="var(--accent)" />
      </div>

      {/* Title & Subtitle */}
      <h2
        className="title-serif"
        style={{ fontSize: 22, fontWeight: 700, margin: '0 0 6px', color: 'var(--text-primary)', textAlign: 'center' }}
      >
        {title}
      </h2>
      {subtitle && (
        <p style={{ fontSize: 13, color: 'var(--text-tertiary)', margin: '0 0 16px', textAlign: 'center', lineHeight: 1.4 }}>
          {subtitle}
        </p>
      )}

      {/* Dot Indicators (display 6 dots by default) */}
      <div
        style={{
          display: 'flex',
          gap: 14,
          justifyContent: 'center',
          alignItems: 'center',
          margin: '12px 0 20px',
          animation: shake ? 'pinShake 350ms ease-in-out' : 'none',
        }}
      >
        {Array.from({ length: targetLength }).map((_, i) => {
          const isFilled = i < pin.length
          return (
            <div
              key={i}
              style={{
                width: 14,
                height: 14,
                borderRadius: '50%',
                border: `2px solid ${isFilled ? 'var(--accent)' : 'var(--divider)'}`,
                background: isFilled ? 'var(--accent)' : 'transparent',
                transition: 'all 150ms ease',
                transform: isFilled ? 'scale(1.15)' : 'scale(1)',
              }}
            />
          )
        })}
      </div>

      {/* Lockout, Error or Warning Message */}
      {lockoutSeconds > 0 ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 14, color: '#FF3B30' }}>
          <AlertTriangle size={15} />
          <span style={{ fontSize: 13, fontWeight: 600 }}>
            Too many attempts. Try again in {lockoutSeconds}s
          </span>
        </div>
      ) : errorText ? (
        <p style={{ fontSize: 13, color: '#FF3B30', fontWeight: 600, margin: '0 0 14px', textAlign: 'center' }}>
          {errorText}
        </p>
      ) : warningText ? (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          margin: '0 0 14px',
          color: '#FF9500',
          fontSize: 12,
          background: 'rgba(255, 149, 0, 0.1)',
          padding: '6px 10px',
          borderRadius: 8,
        }}>
          <AlertTriangle size={14} style={{ flexShrink: 0 }} />
          <span>{warningText}</span>
        </div>
      ) : (
        <div style={{ height: 28 }} />
      )}

      {/* iOS-Style Number Pad Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '12px 20px',
          width: '100%',
          maxWidth: 280,
          opacity: lockoutSeconds > 0 ? 0.35 : 1,
          pointerEvents: lockoutSeconds > 0 ? 'none' : 'auto',
        }}
      >
        {KEYPAD_NUMS.map(({ num, letters }) => (
          <button
            key={num}
            type="button"
            onClick={() => handleKeyPress(num)}
            className="bounce-on-click"
            style={{
              width: 68,
              height: 68,
              minWidth: 44,
              minHeight: 44,
              borderRadius: '50%',
              border: '1px solid var(--divider)',
              background: 'var(--bg-card)',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: 'var(--shadow-card)',
              margin: '0 auto',
            }}
          >
            <span style={{ fontSize: 24, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1 }}>
              {num}
            </span>
            {letters && (
              <span style={{ fontSize: 9, fontWeight: 600, color: 'var(--text-tertiary)', letterSpacing: 1, marginTop: 2 }}>
                {letters}
              </span>
            )}
          </button>
        ))}

        {/* Bottom-left: OK button when 4-5 digits entered, or spacer */}
        {allowVariableLength && pin.length >= 4 && pin.length < targetLength ? (
          <button
            type="button"
            onClick={() => submitPin(pin)}
            className="bounce-on-click"
            aria-label="Confirm PIN"
            style={{
              width: 68,
              height: 68,
              minWidth: 44,
              minHeight: 44,
              borderRadius: '50%',
              border: 'none',
              background: 'var(--accent)',
              color: 'var(--accent-text)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto',
              fontWeight: 700,
              fontSize: 14,
            }}
          >
            <Check size={24} />
          </button>
        ) : (
          <div style={{ width: 68, height: 68 }} />
        )}

        {/* 0 Key */}
        <button
          type="button"
          onClick={() => handleKeyPress('0')}
          className="bounce-on-click"
          style={{
            width: 68,
            height: 68,
            minWidth: 44,
            minHeight: 44,
            borderRadius: '50%',
            border: '1px solid var(--divider)',
            background: 'var(--bg-card)',
            cursor: 'pointer',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: 'var(--shadow-card)',
            margin: '0 auto',
          }}
        >
          <span style={{ fontSize: 24, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1 }}>
            0
          </span>
        </button>

        {/* Delete Key */}
        <button
          type="button"
          onClick={handleDelete}
          disabled={pin.length === 0}
          aria-label="Delete digit"
          style={{
            width: 68,
            height: 68,
            minWidth: 44,
            minHeight: 44,
            borderRadius: '50%',
            border: 'none',
            background: 'transparent',
            cursor: pin.length > 0 ? 'pointer' : 'default',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto',
            color: pin.length > 0 ? 'var(--text-secondary)' : 'transparent',
          }}
        >
          <Delete size={22} />
        </button>
      </div>

      {/* Forgot PIN Action */}
      {onForgotPin && (
        <button
          type="button"
          onClick={onForgotPin}
          style={{
            marginTop: 22,
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            fontSize: 13,
            color: 'var(--accent)',
            fontWeight: 600,
            padding: '10px 16px',
            minHeight: 44,
          }}
        >
          Forgot PIN?
        </button>
      )}

      {/* CSS Keyframe for Shake */}
      <style>{`
        @keyframes pinShake {
          0%, 100% { transform: translateX(0); }
          20%, 60% { transform: translateX(-10px); }
          40%, 80% { transform: translateX(10px); }
        }
      `}</style>
    </div>
  )
}
