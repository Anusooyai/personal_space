// src/components/PinLockScreen.jsx
// Full-screen PIN lock screen rendered when the app is locked.
// Implements two-level recovery:
//   1. Recovery Code (keeps all data, requires 16-char code)
//   2. Erase and Reset (permanent data wipe, requires typing ERASE)

import React, { useState, useEffect } from 'react'
import {
  KeyRound,
  AlertTriangle,
  Copy,
  Check,
  ArrowLeft,
  Trash2,
} from 'lucide-react'
import { usePin } from '../context/PinContext'
import { checkObviousPin } from '../utils/crypto'
import PinPad from './PinPad'

export default function PinLockScreen() {
  const {
    isLocked,
    lockoutSeconds,
    unlock,
    verifyRecoveryCode,
    setNewPin,
    emergencyEraseAllDataAndReset,
  } = usePin()

  const [errorText, setErrorText] = useState('')
  const [currentView, setCurrentView] = useState('pin') // 'pin' | 'forgot_menu' | 'recovery_code' | 'erase_confirm' | 'reset_pin_after_recovery'

  // Recovery code input state
  const [recoveryInput, setRecoveryInput] = useState('')
  const [recoveryError, setRecoveryError] = useState('')

  // Post-recovery PIN reset states
  const [resetPinStep, setResetPinStep] = useState(1)
  const [tempNewPin, setTempNewPin] = useState('')
  const [resetPinWarning, setResetPinWarning] = useState('')
  const [newIssuedRecoveryCode, setNewIssuedRecoveryCode] = useState('')
  const [hasCopiedCode, setHasCopiedCode] = useState(false)
  const [hasConfirmedSaved, setHasConfirmedSaved] = useState(false)

  // Erase confirmation text
  const [eraseInput, setEraseInput] = useState('')

  // Set document title generic while locked
  useEffect(() => {
    if (isLocked) {
      document.title = 'My Personal Space'
    }
  }, [isLocked])

  // ── Unlock Attempt ──────────────────────────────────────────
  const handleUnlockAttempt = async (enteredPin) => {
    setErrorText('')
    const res = await unlock(enteredPin)
    if (!res.success) {
      setErrorText(res.error || 'Incorrect PIN')
    }
  }

  // ── Recovery Code Verification ──────────────────────────────
  const handleVerifyRecovery = async (e) => {
    if (e) e.preventDefault()
    setRecoveryError('')

    const res = await verifyRecoveryCode(recoveryInput)
    if (res.success) {
      // Proceed to reset PIN and receive a new recovery code
      setCurrentView('reset_pin_after_recovery')
      setResetPinStep(1)
      setTempNewPin('')
      setRecoveryInput('')
    } else {
      setRecoveryError(res.error || 'Invalid recovery code.')
    }
  }

  // ── Post-Recovery Set New PIN ────────────────────────────────
  const handleResetPinComplete = async (enteredPin) => {
    setErrorText('')
    setResetPinWarning('')

    if (resetPinStep === 1) {
      const warning = checkObviousPin(enteredPin)
      if (warning) {
        setResetPinWarning(warning)
      }
      setTempNewPin(enteredPin)
      setResetPinStep(2)
    } else if (resetPinStep === 2) {
      if (enteredPin === tempNewPin) {
        const res = await setNewPin(enteredPin)
        setNewIssuedRecoveryCode(res.recoveryCode)
        setResetPinStep(3) // Step 3 shows the new recovery code to copy
      } else {
        setErrorText('PINs do not match. Try again.')
        setResetPinStep(1)
        setTempNewPin('')
      }
    }
  }

  // ── Render: Recovery Code Entry Screen ───────────────────────
  if (currentView === 'recovery_code') {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 9999,
          background: 'var(--bg-page)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
        }}
      >
        <div className="card" style={{ maxWidth: 360, width: '100%', padding: 24, textAlign: 'center' }}>
          <div style={{
            width: 48, height: 48, borderRadius: '50%', background: 'var(--accent-soft)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px',
          }}>
            <KeyRound size={22} color="var(--accent)" />
          </div>

          <h3 className="title-serif" style={{ fontSize: 20, fontWeight: 700, margin: '0 0 6px', color: 'var(--text-primary)' }}>
            Enter Recovery Code
          </h3>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, margin: '0 0 16px' }}>
            Enter the 16-character recovery code you saved when setting up your PIN. Your notes and data will be kept.
          </p>

          <form onSubmit={handleVerifyRecovery} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input
              type="text"
              autoFocus
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck="false"
              placeholder="XXXX-XXXX-XXXX-XXXX"
              value={recoveryInput}
              onChange={(e) => setRecoveryInput(e.target.value.toUpperCase())}
              style={{
                padding: '12px',
                borderRadius: 12,
                border: '1.5px solid var(--divider)',
                background: 'var(--bg-card)',
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-mono)',
                fontSize: 16,
                textAlign: 'center',
                letterSpacing: 2,
                outline: 'none',
              }}
            />

            {lockoutSeconds > 0 ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, color: '#FF3B30', fontSize: 13, fontWeight: 600 }}>
                <AlertTriangle size={15} />
                <span>Rate limited. Try again in {lockoutSeconds}s</span>
              </div>
            ) : recoveryError ? (
              <p style={{ fontSize: 13, color: '#FF3B30', fontWeight: 600, margin: 0 }}>
                {recoveryError}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={recoveryInput.trim().length < 8 || lockoutSeconds > 0}
              style={{
                minHeight: 44,
                padding: '10px',
                borderRadius: 12,
                border: 'none',
                background: 'var(--accent)',
                color: 'var(--accent-text)',
                fontWeight: 700,
                fontSize: 14,
                cursor: 'pointer',
                opacity: recoveryInput.trim().length < 8 || lockoutSeconds > 0 ? 0.5 : 1,
              }}
            >
              Verify & Reset PIN
            </button>

            <button
              type="button"
              onClick={() => {
                setCurrentView('pin')
                setRecoveryError('')
                setRecoveryInput('')
              }}
              style={{
                minHeight: 44,
                background: 'none',
                border: 'none',
                color: 'var(--text-secondary)',
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              Back to PIN pad
            </button>
          </form>
        </div>
      </div>
    )
  }

  // ── Render: Post-Recovery New PIN & Recovery Code Display ────
  if (currentView === 'reset_pin_after_recovery') {
    if (resetPinStep <= 2) {
      return (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'var(--bg-page)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <PinPad
            title={resetPinStep === 1 ? 'Choose a New PIN' : 'Confirm New PIN'}
            subtitle={resetPinStep === 1 ? '6 digits recommended (4–6 allowed)' : 'Re-enter your new PIN'}
            targetLength={6}
            allowVariableLength
            onComplete={handleResetPinComplete}
            errorText={errorText}
            warningText={resetPinWarning}
          />
        </div>
      )
    }

    // Step 3: Show new recovery code
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'var(--bg-page)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <div className="card" style={{ maxWidth: 360, width: '100%', padding: 24, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--accent-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto' }}>
            <KeyRound size={22} color="var(--accent)" />
          </div>

          <h3 className="title-serif" style={{ fontSize: 20, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
            Your New Recovery Code
          </h3>

          <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.4, margin: 0 }}>
            Save this code somewhere safe outside this app (password manager or screenshot). It will not be shown again.
          </p>

          <div style={{
            background: 'var(--bg-header)',
            padding: '12px 14px',
            borderRadius: 12,
            fontFamily: 'var(--font-mono)',
            fontSize: 17,
            letterSpacing: 2,
            fontWeight: 700,
            color: 'var(--text-primary)',
            userSelect: 'all',
          }}>
            {newIssuedRecoveryCode}
          </div>

          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(newIssuedRecoveryCode)
              setHasCopiedCode(true)
            }}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              minHeight: 44, padding: '10px', borderRadius: 12, border: '1.5px solid var(--divider)',
              background: 'var(--bg-card2)', color: 'var(--text-primary)', cursor: 'pointer', fontSize: 14,
            }}
          >
            {hasCopiedCode ? <Check size={18} color="var(--accent)" /> : <Copy size={18} />}
            {hasCopiedCode ? 'Copied to Clipboard!' : 'Copy Recovery Code'}
          </button>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, textAlign: 'left', fontSize: 12, color: 'var(--text-secondary)', cursor: 'pointer', marginTop: 4 }}>
            <input
              type="checkbox"
              checked={hasConfirmedSaved}
              onChange={(e) => setHasConfirmedSaved(e.target.checked)}
              style={{ width: 18, height: 18, accentColor: 'var(--accent)' }}
            />
            <span>I have saved my recovery code in a safe place.</span>
          </label>

          <button
            type="button"
            disabled={!hasConfirmedSaved}
            onClick={() => {
              setCurrentView('pin')
            }}
            style={{
              minHeight: 44,
              padding: '11px',
              borderRadius: 12,
              border: 'none',
              background: 'var(--accent)',
              color: 'var(--accent-text)',
              fontWeight: 700,
              fontSize: 14,
              cursor: 'pointer',
              opacity: hasConfirmedSaved ? 1 : 0.45,
            }}
          >
            Done & Unlock
          </button>
        </div>
      </div>
    )
  }

  // ── Render: Erase & Reset Confirmation Screen ────────────────
  if (currentView === 'erase_confirm') {
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'var(--bg-page)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <div className="card" style={{ maxWidth: 360, width: '100%', padding: 24, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#FF3B3022', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto' }}>
            <Trash2 size={24} color="#FF3B30" />
          </div>

          <h3 style={{ fontSize: 19, fontWeight: 700, margin: 0, color: '#FF3B30' }}>
            Permanent Erase & Reset
          </h3>

          <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
            This will permanently delete all notes, spending records, tasks, attachments, and budgets on this device.
            <br /><br />
            Your theme and display name will be kept. You can restore your data afterwards from a JSON backup file.
          </p>

          <div style={{ textAlign: 'left', fontSize: 12, color: 'var(--text-tertiary)' }}>
            Type <strong>ERASE</strong> below to confirm:
          </div>

          <input
            type="text"
            autoFocus
            autoCapitalize="characters"
            placeholder="Type ERASE"
            value={eraseInput}
            onChange={(e) => setEraseInput(e.target.value.toUpperCase())}
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              border: '1.5px solid #FF3B30',
              background: 'var(--bg-card)',
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-mono)',
              fontSize: 15,
              textAlign: 'center',
              outline: 'none',
            }}
          />

          <button
            type="button"
            disabled={eraseInput.trim() !== 'ERASE'}
            onClick={emergencyEraseAllDataAndReset}
            style={{
              minHeight: 44,
              padding: '11px',
              borderRadius: 12,
              border: 'none',
              background: '#FF3B30',
              color: '#fff',
              fontWeight: 700,
              fontSize: 14,
              cursor: 'pointer',
              opacity: eraseInput.trim() === 'ERASE' ? 1 : 0.45,
            }}
          >
            Permanently Erase Everything
          </button>

          <button
            type="button"
            onClick={() => {
              setCurrentView('pin')
              setEraseInput('')
            }}
            style={{
              minHeight: 44,
              background: 'none',
              border: 'none',
              color: 'var(--text-secondary)',
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
        </div>
      </div>
    )
  }

  // ── Render: Forgot PIN Options Menu ──────────────────────────
  if (currentView === 'forgot_menu') {
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'var(--bg-page)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <div className="card" style={{ maxWidth: 360, width: '100%', padding: 24, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--accent-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto' }}>
            <AlertTriangle size={24} color="#FF9500" />
          </div>

          <h3 className="title-serif" style={{ fontSize: 20, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
            Forgot PIN?
          </h3>

          <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
            Because this app works 100% locally on your device without accounts or servers, choose a recovery option:
          </p>

          <div style={{
            background: 'var(--bg-header)',
            borderRadius: 10,
            padding: '10px 12px',
            fontSize: 12,
            color: 'var(--text-tertiary)',
            textAlign: 'left',
            lineHeight: 1.4,
          }}>
            💡 <strong>Notice:</strong> This PIN is a screen lock. It stops casual access, but does not encrypt local storage files.
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
            <button
              type="button"
              onClick={() => setCurrentView('recovery_code')}
              style={{
                minHeight: 48,
                padding: '12px 14px',
                borderRadius: 12,
                border: 'none',
                background: 'var(--accent)',
                color: 'var(--accent-text)',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 2 }}>
                1. Use Recovery Code
              </div>
              <div style={{ fontSize: 12, opacity: 0.9 }}>
                Keeps all your notes, expenses and data intact.
              </div>
            </button>

            <button
              type="button"
              onClick={() => setCurrentView('erase_confirm')}
              style={{
                minHeight: 48,
                padding: '12px 14px',
                borderRadius: 12,
                border: '1.5px solid #FF3B3055',
                background: 'var(--bg-card2)',
                color: '#FF3B30',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 2 }}>
                2. Erase All Data & Reset PIN
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Permanent wipe. You can restore from a backup afterwards.
              </div>
            </button>

            <button
              type="button"
              onClick={() => setCurrentView('pin')}
              style={{
                minHeight: 44,
                background: 'none',
                border: 'none',
                color: 'var(--text-secondary)',
                fontSize: 13,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
              }}
            >
              <ArrowLeft size={16} /> Back to PIN pad
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ── Render: Default Unlocking PIN Screen ─────────────────────
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'var(--bg-page)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <PinPad
        title="My Personal Space"
        subtitle="Enter your PIN to unlock"
        targetLength={6} // Default 6 dots
        allowVariableLength // allows 4-6 digits
        onComplete={handleUnlockAttempt}
        errorText={errorText}
        lockoutSeconds={lockoutSeconds}
        onForgotPin={() => setCurrentView('forgot_menu')}
      />
    </div>
  )
}
