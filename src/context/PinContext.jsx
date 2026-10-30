// src/context/PinContext.jsx
// Manages security PIN state, auto-lock on configurable timeouts,
// exponential attempt lockout throttles, PBKDF2-SHA-256 verification,
// and 16-character recovery codes.

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react'
import {
  hashSecret,
  verifySecret,
  generateRecoveryCode,
  normalizeRecoveryCode,
} from '../utils/crypto'
import { clearAllApplicationData } from '../db/db'

const PinContext = createContext(null)

export function PinProvider({ children }) {
  // Check if PIN is configured in preferences storage
  const [hasPin, setHasPin] = useState(() => localStorage.getItem('pin_enabled') === 'true')

  // Unlocked state lives purely in React memory. Never stored in localStorage / cookies.
  // Refresh or cold launch always initializes to locked if a PIN exists.
  const [isLocked, setIsLocked] = useState(() => localStorage.getItem('pin_enabled') === 'true')

  // Lock timeout options: 0 (Immediately), 60000 (1 min, default), 300000 (5 min), 900000 (15 min)
  const [lockTimeout, setLockTimeoutState] = useState(() => {
    return parseInt(localStorage.getItem('pin_lock_timeout') || '60000', 10)
  })

  // Failed attempts & lockout state (persisted across refresh)
  const [failedAttempts, setFailedAttempts] = useState(() => {
    return parseInt(localStorage.getItem('pin_failed_attempts') || '0', 10)
  })

  const [lockoutSeconds, setLockoutSeconds] = useState(0)
  const lastHiddenTimeRef = useRef(null)
  const lockoutTimerRef = useRef(null)

  // ── Calculate remaining lockout ──────────────────────────────
  const checkLockout = useCallback(() => {
    const lockoutUntil = parseInt(localStorage.getItem('pin_lockout_until') || '0', 10)
    const now = Date.now()
    if (lockoutUntil > now) {
      const remainingSec = Math.ceil((lockoutUntil - now) / 1000)
      setLockoutSeconds(remainingSec)
      return remainingSec
    } else {
      setLockoutSeconds(0)
      localStorage.removeItem('pin_lockout_until')
      return 0
    }
  }, [])

  // Calculate exponential lockout delay in seconds
  // 5th = 30s, 6th = 60s, 7th = 120s, 8th = 240s, 9th = 480s, 10th = 960s, 11th = 1920s, 12+ = 3600s
  const calculateLockoutDelay = (attempts) => {
    if (attempts < 5) return 0
    const exponent = attempts - 5
    const delay = 30 * Math.pow(2, exponent)
    return Math.min(delay, 3600) // Capped at 1 hour (3600s)
  }

  // Tick lockout countdown timer
  useEffect(() => {
    checkLockout()
    lockoutTimerRef.current = setInterval(() => {
      checkLockout()
    }, 1000)
    return () => clearInterval(lockoutTimerRef.current)
  }, [checkLockout])

  // ── Configurable Background Auto-Lock ────────────────────────
  useEffect(() => {
    function onHide() {
      lastHiddenTimeRef.current = Date.now()
    }

    function onShow() {
      if (!lastHiddenTimeRef.current || !hasPin) return

      const elapsed = Date.now() - lastHiddenTimeRef.current
      const currentTimeout = parseInt(localStorage.getItem('pin_lock_timeout') || '60000', 10)

      if (currentTimeout === 0 || elapsed >= currentTimeout) {
        setIsLocked(true)
      }
      lastHiddenTimeRef.current = null
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'hidden') {
        onHide()
      } else if (document.visibilityState === 'visible') {
        onShow()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('pagehide', onHide)
    window.addEventListener('pageshow', onShow)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('pagehide', onHide)
      window.removeEventListener('pageshow', onShow)
    }
  }, [hasPin])

  // ── Change "Lock after" setting ──────────────────────────────
  const setLockTimeout = (timeoutMs) => {
    const val = parseInt(timeoutMs, 10)
    localStorage.setItem('pin_lock_timeout', String(val))
    setLockTimeoutState(val)
  }

  // ── Manual "Lock Now" ────────────────────────────────────────
  const lockNow = () => {
    if (hasPin) {
      setIsLocked(true)
    }
  }

  // ── Unlock with candidate PIN ────────────────────────────────
  const unlock = async (candidatePin) => {
    const remaining = checkLockout()
    if (remaining > 0) {
      return { success: false, error: `Locked out. Please wait ${remaining}s.` }
    }

    const payloadRaw = localStorage.getItem('pin_auth_payload')
    if (!payloadRaw) {
      setIsLocked(false)
      return { success: true }
    }

    let payload
    try {
      payload = JSON.parse(payloadRaw)
    } catch {
      payload = null
    }

    const isValid = await verifySecret(candidatePin, payload)

    if (isValid) {
      setIsLocked(false)
      setFailedAttempts(0)
      setLockoutSeconds(0)
      localStorage.removeItem('pin_failed_attempts')
      localStorage.removeItem('pin_lockout_until')
      return { success: true }
    } else {
      const newAttempts = failedAttempts + 1
      setFailedAttempts(newAttempts)
      localStorage.setItem('pin_failed_attempts', String(newAttempts))

      const delaySec = calculateLockoutDelay(newAttempts)
      if (delaySec > 0) {
        const lockUntil = Date.now() + delaySec * 1000
        localStorage.setItem('pin_lockout_until', String(lockUntil))
        setLockoutSeconds(delaySec)
      }

      return {
        success: false,
        error: 'Incorrect PIN',
        attempts: newAttempts,
      }
    }
  }

  // ── Verify Recovery Code ─────────────────────────────────────
  const verifyRecoveryCode = async (candidateCode) => {
    const remaining = checkLockout()
    if (remaining > 0) {
      return { success: false, error: `Locked out. Please wait ${remaining}s.` }
    }

    const recoveryRaw = localStorage.getItem('recovery_auth_payload')
    if (!recoveryRaw) {
      return { success: false, error: 'No recovery code found.' }
    }

    let payload
    try {
      payload = JSON.parse(recoveryRaw)
    } catch {
      return { success: false, error: 'Invalid recovery state.' }
    }

    const normalized = normalizeRecoveryCode(candidateCode)
    const isValid = await verifySecret(normalized, payload)

    if (isValid) {
      // Recovery success resets failed lockout and unlocks
      setFailedAttempts(0)
      setLockoutSeconds(0)
      localStorage.removeItem('pin_failed_attempts')
      localStorage.removeItem('pin_lockout_until')
      return { success: true }
    } else {
      const newAttempts = failedAttempts + 1
      setFailedAttempts(newAttempts)
      localStorage.setItem('pin_failed_attempts', String(newAttempts))

      const delaySec = calculateLockoutDelay(newAttempts)
      if (delaySec > 0) {
        const lockUntil = Date.now() + delaySec * 1000
        localStorage.setItem('pin_lockout_until', String(lockUntil))
        setLockoutSeconds(delaySec)
      }

      return {
        success: false,
        error: 'Invalid recovery code.',
        attempts: newAttempts,
      }
    }
  }

  // ── Set New PIN (generates fresh recovery code) ──────────────
  const setNewPin = async (newPinStr) => {
    // 1. Hash PIN with PBKDF2-SHA-256 (310,000 iterations)
    const pinPayload = await hashSecret(newPinStr)

    // 2. Generate random 16-char base32 recovery code
    const rawRecoveryCode = generateRecoveryCode()
    const normalizedRecovery = normalizeRecoveryCode(rawRecoveryCode)
    const recoveryPayload = await hashSecret(normalizedRecovery)

    // 3. Persist to preferences (localStorage)
    localStorage.setItem('pin_auth_payload', JSON.stringify(pinPayload))
    localStorage.setItem('recovery_auth_payload', JSON.stringify(recoveryPayload))
    localStorage.setItem('pin_enabled', 'true')
    localStorage.setItem('pin_first_prompt_done', 'true')

    // Clean up old legacy keys if present
    localStorage.removeItem('pin_salt')
    localStorage.removeItem('pin_hash')
    localStorage.removeItem('pin_length')
    localStorage.removeItem('pin_failed_attempts')
    localStorage.removeItem('pin_lockout_until')

    setHasPin(true)
    setIsLocked(false)
    setFailedAttempts(0)
    setLockoutSeconds(0)

    return { recoveryCode: rawRecoveryCode }
  }

  // ── Change Existing PIN (requires current PIN first) ─────────
  const changePin = async (currentPinStr, newPinStr) => {
    const remaining = checkLockout()
    if (remaining > 0) {
      return { success: false, error: `Locked out. Please wait ${remaining}s.` }
    }

    const payloadRaw = localStorage.getItem('pin_auth_payload')
    if (!payloadRaw) {
      return { success: false, error: 'No PIN set.' }
    }

    const payload = JSON.parse(payloadRaw)
    const isValid = await verifySecret(currentPinStr, payload)
    if (!isValid) {
      const newAttempts = failedAttempts + 1
      setFailedAttempts(newAttempts)
      localStorage.setItem('pin_failed_attempts', String(newAttempts))
      const delaySec = calculateLockoutDelay(newAttempts)
      if (delaySec > 0) {
        const lockUntil = Date.now() + delaySec * 1000
        localStorage.setItem('pin_lockout_until', String(lockUntil))
        setLockoutSeconds(delaySec)
      }
      return { success: false, error: 'Current PIN is incorrect.' }
    }

    // Set new PIN & return newly issued recovery code
    const res = await setNewPin(newPinStr)
    return { success: true, recoveryCode: res.recoveryCode }
  }

  // ── Regenerate Recovery Code (requires current PIN) ──────────
  const regenerateRecoveryCode = async (currentPinStr) => {
    const remaining = checkLockout()
    if (remaining > 0) {
      return { success: false, error: `Locked out. Please wait ${remaining}s.` }
    }

    const payloadRaw = localStorage.getItem('pin_auth_payload')
    if (!payloadRaw) {
      return { success: false, error: 'No PIN set.' }
    }

    const payload = JSON.parse(payloadRaw)
    const isValid = await verifySecret(currentPinStr, payload)
    if (!isValid) {
      return { success: false, error: 'Current PIN is incorrect.' }
    }

    const rawRecoveryCode = generateRecoveryCode()
    const normalizedRecovery = normalizeRecoveryCode(rawRecoveryCode)
    const recoveryPayload = await hashSecret(normalizedRecovery)

    localStorage.setItem('recovery_auth_payload', JSON.stringify(recoveryPayload))
    return { success: true, recoveryCode: rawRecoveryCode }
  }

  // ── Remove / Disable PIN (requires current PIN) ───────────────
  const removePin = async (currentPinStr) => {
    const remaining = checkLockout()
    if (remaining > 0) {
      return { success: false, error: `Locked out. Please wait ${remaining}s.` }
    }

    const payloadRaw = localStorage.getItem('pin_auth_payload')
    if (!payloadRaw) {
      return { success: true }
    }

    const payload = JSON.parse(payloadRaw)
    const isValid = await verifySecret(currentPinStr, payload)
    if (!isValid) {
      const newAttempts = failedAttempts + 1
      setFailedAttempts(newAttempts)
      localStorage.setItem('pin_failed_attempts', String(newAttempts))
      const delaySec = calculateLockoutDelay(newAttempts)
      if (delaySec > 0) {
        const lockUntil = Date.now() + delaySec * 1000
        localStorage.setItem('pin_lockout_until', String(lockUntil))
        setLockoutSeconds(delaySec)
      }
      return { success: false, error: 'Current PIN is incorrect.' }
    }

    localStorage.removeItem('pin_auth_payload')
    localStorage.removeItem('recovery_auth_payload')
    localStorage.removeItem('pin_enabled')
    localStorage.removeItem('pin_failed_attempts')
    localStorage.removeItem('pin_lockout_until')
    localStorage.removeItem('pin_salt')
    localStorage.removeItem('pin_hash')
    localStorage.removeItem('pin_length')

    setHasPin(false)
    setIsLocked(false)
    setFailedAttempts(0)
    setLockoutSeconds(0)

    return { success: true }
  }

  // ── Forgot PIN: Emergency Erase All Data & Reset PIN ─────────
  const emergencyEraseAllDataAndReset = async () => {
    // 1. Clear all IndexedDB application data tables atomically
    await clearAllApplicationData()

    // 2. Clear PIN & recovery payloads and lockouts from preferences
    localStorage.removeItem('pin_auth_payload')
    localStorage.removeItem('recovery_auth_payload')
    localStorage.removeItem('pin_enabled')
    localStorage.removeItem('pin_failed_attempts')
    localStorage.removeItem('pin_lockout_until')
    localStorage.removeItem('pin_first_prompt_done')
    localStorage.removeItem('pin_salt')
    localStorage.removeItem('pin_hash')
    localStorage.removeItem('pin_length')

    // Keep theme, mode, and userName
    setHasPin(false)
    setIsLocked(false)
    setFailedAttempts(0)
    setLockoutSeconds(0)

    window.location.reload()
  }

  return (
    <PinContext.Provider
      value={{
        hasPin,
        isLocked,
        setIsLocked,
        lockTimeout,
        setLockTimeout,
        lockNow,
        failedAttempts,
        lockoutSeconds,
        unlock,
        verifyRecoveryCode,
        setNewPin,
        changePin,
        regenerateRecoveryCode,
        removePin,
        emergencyEraseAllDataAndReset,
      }}
    >
      {children}
    </PinContext.Provider>
  )
}

export function usePin() {
  const ctx = useContext(PinContext)
  if (!ctx) throw new Error('usePin must be used inside <PinProvider>')
  return ctx
}
