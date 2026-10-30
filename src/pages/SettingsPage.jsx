// src/pages/SettingsPage.jsx  —  Stage 7: Settings + Polish
//
// Features:
//   ✅ Theme colour picker (yellow / pink / lavender / mint)
//   ✅ Dark / Light mode toggle
//   ✅ Display name customisation
//   ✅ Clear all data (with double-confirm)
//   ✅ Export all notes as .txt
//   ✅ App info section (version, storage used)
//   ✅ About / credits

import React, { useState, useEffect, useRef } from 'react'
import {
  Sun, Moon, Trash2, Download, Upload, User, Palette,
  Info, ChevronRight, Check, AlertTriangle, Database, Sparkles,
  Lock, KeyRound, ShieldAlert, Clock, Key, Copy,
} from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { usePin } from '../context/PinContext'
import { checkObviousPin } from '../utils/crypto'
import { getAllNotes, clearAllApplicationData, loadDemoData } from '../db/db'
import { exportFullBackup, importFullBackup, isBackupOverdue, getLastBackupText } from '../utils/backup'
import PinPad from '../components/PinPad'

// ─────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────
const THEMES = [
  { id: 'yellow',   label: 'Notes Yellow', color: '#FFCC02' },
  { id: 'pink',     label: 'Pink Blush',   color: '#FF6B9D' },
  { id: 'lavender', label: 'Lavender',     color: '#A78BFA' },
  { id: 'mint',     label: 'Mint',         color: '#34C759' },
]

// ─────────────────────────────────────────────────────────────
// Section wrapper
// ─────────────────────────────────────────────────────────────
function Section({ title, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
      <p style={{
        fontSize: 12, fontWeight: 600,
        color: 'var(--text-tertiary)',
        textTransform: 'uppercase', letterSpacing: '.5px',
        padding: '0 4px', marginBottom: 6,
      }}>
        {title}
      </p>
      <div style={{
        background: 'var(--bg-card)',
        borderRadius: 18,
        overflow: 'hidden',
        boxShadow: 'var(--shadow-card)',
      }}>
        {children}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// Row variants
// ─────────────────────────────────────────────────────────────
function SettingRow({ icon, label, value, onClick, danger, children, noBorder }) {
  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 14,
        padding: '14px 16px',
        cursor: onClick ? 'pointer' : 'default',
        borderBottom: noBorder ? 'none' : '1px solid var(--divider)',
        transition: 'background 150ms',
      }}
      onMouseEnter={e => { if (onClick) e.currentTarget.style.background = 'var(--bg-card2)' }}
      onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
    >
      {icon && (
        <div style={{
          width: 34, height: 34, borderRadius: 10,
          background: danger ? '#FF3B3022' : 'var(--accent-soft)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0,
        }}>
          {React.cloneElement(icon, { size: 16, color: danger ? '#FF3B30' : 'var(--accent)' })}
        </div>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: 15,
          color: danger ? '#FF3B30' : 'var(--text-primary)',
          fontWeight: 400,
        }}>
          {label}
        </div>
        {value && (
          <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 1 }}>
            {value}
          </div>
        )}
      </div>
      {children}
      {onClick && !children && (
        <ChevronRight size={16} color="var(--text-tertiary)" />
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// Main SettingsPage
// ─────────────────────────────────────────────────────────────
export default function SettingsPage() {
  const { theme, mode, setTheme, toggleMode } = useTheme()
  const {
    hasPin,
    setNewPin,
    changePin,
    removePin,
    regenerateRecoveryCode,
    lockNow,
    lockTimeout,
    setLockTimeout,
  } = usePin()

  const [name, setName]           = useState(() => localStorage.getItem('userName') || 'Anu')
  const [editingName, setEditingName] = useState(false)
  const [tempName, setTempName]   = useState(name)
  const [clearStep, setClearStep] = useState(0)  // 0=idle, 1=confirm, 2=done
  const [storageKB, setStorageKB] = useState(null)
  const [showDemoConfirm, setShowDemoConfirm] = useState(false)
  const [demoNotice, setDemoNotice] = useState(null)

  // PIN modal management
  const [pinModalMode, setPinModalMode] = useState(null) // null | 'set' | 'change' | 'disable' | 'regen_code'
  const [pinStep, setPinStep]           = useState(1)
  const [tempOldPin, setTempOldPin]     = useState('')
  const [tempNewPin, setTempNewPin]     = useState('')
  const [pinError, setPinError]         = useState('')
  const [pinWarning, setPinWarning]     = useState('')
  const [issuedRecoveryCode, setIssuedRecoveryCode] = useState('')
  const [hasCopiedCode, setHasCopiedCode]           = useState(false)
  const [hasConfirmedSaved, setHasConfirmedSaved]   = useState(false)

  // Backup states
  const [backupNotice, setBackupNotice] = useState(null)
  const [pendingImportFile, setPendingImportFile] = useState(null)
  const [isImporting, setIsImporting]   = useState(false)
  const fileInputRef                    = useRef(null)

  // ── Estimate storage used ──────────────────────────────────
  useEffect(() => {
    if ('storage' in navigator && 'estimate' in navigator.storage) {
      navigator.storage.estimate().then(({ usage }) => {
        setStorageKB(usage ? Math.round(usage / 1024) : null)
      })
    }
  }, [])

  // ── Save display name ──────────────────────────────────────
  function saveName() {
    const trimmed = tempName.trim() || 'Anu'
    setName(trimmed)
    localStorage.setItem('userName', trimmed)
    setEditingName(false)
  }

  // ── Full JSON Export ───────────────────────────────────────
  async function handleExportFullBackup() {
    try {
      const res = await exportFullBackup()
      setBackupNotice(`Exported ${res.totalRecords} records to JSON!`)
      setTimeout(() => setBackupNotice(null), 4000)
    } catch (err) {
      alert('Backup export failed: ' + err.message)
    }
  }

  // ── Full JSON Import ───────────────────────────────────────
  function handleFileSelected(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setPendingImportFile(file)
    e.target.value = '' // reset input
  }

  async function handleExecuteImport(mode) {
    if (!pendingImportFile) return
    setIsImporting(true)
    try {
      const res = await importFullBackup(pendingImportFile, mode)
      setPendingImportFile(null)
      setIsImporting(false)
      setBackupNotice(`Successfully imported ${res.imported} records (${res.skipped} skipped)!`)
      setTimeout(() => {
        setBackupNotice(null)
        window.location.reload()
      }, 1500)
    } catch (err) {
      setIsImporting(false)
      alert('Import failed: ' + err.message)
    }
  }

  // ── PIN Setup / Change / Disable / Regen Handler ───────────
  const handlePinPadComplete = async (enteredPin) => {
    setPinError('')
    setPinWarning('')

    if (pinModalMode === 'set') {
      if (pinStep === 1) {
        const warning = checkObviousPin(enteredPin)
        if (warning) setPinWarning(warning)
        setTempNewPin(enteredPin)
        setPinStep(2)
      } else if (pinStep === 2) {
        if (enteredPin === tempNewPin) {
          const res = await setNewPin(enteredPin)
          setIssuedRecoveryCode(res.recoveryCode)
          setHasCopiedCode(false)
          setHasConfirmedSaved(false)
          setPinStep(3) // Step 3 displays the recovery code
        } else {
          setPinError('PINs do not match. Try again.')
          setPinStep(1)
          setTempNewPin('')
        }
      }
    } else if (pinModalMode === 'change') {
      if (pinStep === 1) {
        setTempOldPin(enteredPin)
        setPinStep(2)
      } else if (pinStep === 2) {
        const warning = checkObviousPin(enteredPin)
        if (warning) setPinWarning(warning)
        setTempNewPin(enteredPin)
        setPinStep(3)
      } else if (pinStep === 3) {
        if (enteredPin === tempNewPin) {
          const res = await changePin(tempOldPin, enteredPin)
          if (res.success) {
            setIssuedRecoveryCode(res.recoveryCode)
            setHasCopiedCode(false)
            setHasConfirmedSaved(false)
            setPinStep(4) // Step 4 displays new recovery code
          } else {
            setPinError(res.error || 'Failed to update PIN')
            setPinStep(1)
            setTempOldPin('')
            setTempNewPin('')
          }
        } else {
          setPinError('New PINs do not match. Try again.')
          setPinStep(2)
          setTempNewPin('')
        }
      }
    } else if (pinModalMode === 'regen_code') {
      const res = await regenerateRecoveryCode(enteredPin)
      if (res.success) {
        setIssuedRecoveryCode(res.recoveryCode)
        setHasCopiedCode(false)
        setHasConfirmedSaved(false)
        setPinStep(2) // Step 2 displays recovery code
      } else {
        setPinError(res.error || 'Incorrect PIN')
      }
    } else if (pinModalMode === 'disable') {
      const res = await removePin(enteredPin)
      if (res.success) {
        setPinModalMode(null)
        setBackupNotice('PIN lock turned off.')
        setTimeout(() => setBackupNotice(null), 3000)
      } else {
        setPinError(res.error || 'Incorrect PIN')
      }
    }
  }

  // ── Export notes as .txt ───────────────────────────────────
  async function exportNotes() {
    const notes = await getAllNotes()
    if (notes.length === 0) return alert('No notes to export!')
    const text = notes.map(n => {
      const body = (() => {
        try {
          const doc = JSON.parse(n.body)
          return doc.content
            ?.flatMap(node => node.content?.map(c => c.text || '').filter(Boolean) || [])
            .join('\n') || ''
        } catch { return n.preview || '' }
      })()
      return `━━━ ${n.title || 'Untitled'} ━━━\n${body}\n`
    }).join('\n')

    const blob = new Blob([text], { type: 'text/plain' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href     = url
    a.download = `mynotes_export_${new Date().toISOString().slice(0,10)}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  // ── Load demo data (Manual Action Only) ────────────────────
  async function handleLoadDemoData() {
    await loadDemoData()
    setShowDemoConfirm(false)
    setDemoNotice('Demo data loaded successfully!')
    setTimeout(() => setDemoNotice(null), 3000)
    if ('storage' in navigator && 'estimate' in navigator.storage) {
      const { usage } = await navigator.storage.estimate()
      setStorageKB(usage ? Math.round(usage / 1024) : null)
    }
  }

  // ── Clear all data ─────────────────────────────────────────
  async function clearAllData() {
    // 1. Clear all 9 IndexedDB tables inside a single atomic read-write transaction
    await clearAllApplicationData()
    // 2. Preferences (theme, mode, and userName) are intentionally PRESERVED in localStorage.
    setClearStep(2)
    if ('storage' in navigator && 'estimate' in navigator.storage) {
      const { usage } = await navigator.storage.estimate()
      setStorageKB(usage ? Math.round(usage / 1024) : null)
    }
    // 3. Reload automatically so all page view states refresh to clean empty states
    setTimeout(() => window.location.reload(), 1200)
  }

  return (
    <div className="page-content page-enter" style={{ paddingBottom: 100 }}>

      {/* ── HEADER ─────────────────────────────────────────── */}
      <div style={{ padding: '52px 20px 24px' }}>
        <p style={{ fontSize: 12, color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)', marginBottom: 4, letterSpacing: '.3px' }}>
          Preferences
        </p>
        <h1 className="title-serif" style={{ fontSize: 28 }}>Settings ⚙️</h1>
      </div>

      <div style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 24 }}>

        {/* ── PROFILE ──────────────────────────────────────── */}
        <Section title="Profile">
          <SettingRow
            icon={<User />}
            label="Display name"
            value={name}
            noBorder
            onClick={() => { setTempName(name); setEditingName(true) }}
          />
          {editingName && (
            <div style={{
              padding: '0 16px 14px',
              display: 'flex', gap: 8, alignItems: 'center',
              borderBottom: 'none',
            }}>
              <input
                autoFocus
                value={tempName}
                onChange={e => setTempName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') saveName() }}
                style={{
                  flex: 1, padding: '9px 12px', borderRadius: 10,
                  border: '1.5px solid var(--accent)', background: 'var(--bg-page)',
                  color: 'var(--text-primary)', fontSize: 14,
                  fontFamily: 'var(--font-sans)', outline: 'none',
                }}
              />
              <button
                onClick={saveName}
                style={{ background: 'var(--accent)', border: 'none', cursor: 'pointer', borderRadius: 10, padding: '9px 14px', color: 'var(--accent-text)', fontWeight: 700, fontSize: 13 }}
              >
                Save
              </button>
              <button
                onClick={() => setEditingName(false)}
                style={{ background: 'var(--bg-header)', border: 'none', cursor: 'pointer', borderRadius: 10, padding: '9px 12px', color: 'var(--text-secondary)', fontSize: 13 }}
              >
                Cancel
              </button>
            </div>
          )}
        </Section>

        {/* ── APPEARANCE ───────────────────────────────────── */}
        <Section title="Appearance">
          {/* Dark / Light toggle */}
          <SettingRow
            icon={mode === 'dark' ? <Moon /> : <Sun />}
            label={mode === 'dark' ? 'Dark mode' : 'Light mode'}
            value="Tap to toggle"
            onClick={toggleMode}
          >
            <div style={{
              width: 44, height: 26, borderRadius: 99,
              background: mode === 'dark' ? 'var(--accent)' : 'var(--bg-header)',
              position: 'relative', cursor: 'pointer', transition: 'background 250ms',
              flexShrink: 0,
            }}
              onClick={toggleMode}
            >
              <div style={{
                position: 'absolute',
                top: 3, left: mode === 'dark' ? 21 : 3,
                width: 20, height: 20, borderRadius: '50%',
                background: '#fff',
                transition: 'left 250ms cubic-bezier(.4,0,.2,1)',
                boxShadow: '0 2px 4px rgba(0,0,0,.2)',
              }} />
            </div>
          </SettingRow>

          {/* Theme picker */}
          <SettingRow
            icon={<Palette />}
            label="Colour theme"
            value={THEMES.find(t => t.id === theme)?.label}
            noBorder
          >
            <div /> {/* spacer — no chevron */}
          </SettingRow>
          <div style={{ padding: '0 16px 16px', display: 'flex', gap: 10 }}>
            {THEMES.map(t => (
              <button
                key={t.id}
                onClick={() => setTheme(t.id)}
                title={t.label}
                style={{
                  flex: 1, height: 36, borderRadius: 10, border: 'none', cursor: 'pointer',
                  background: t.color,
                  outline: theme === t.id ? `3px solid ${t.color}` : 'none',
                  outlineOffset: theme === t.id ? 2 : 0,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  transition: 'all 150ms',
                  boxShadow: theme === t.id ? `0 4px 12px ${t.color}66` : 'none',
                }}
              >
                {theme === t.id && <Check size={16} color="#fff" strokeWidth={3} />}
              </button>
            ))}
          </div>
        </Section>

        {/* ── SECURITY ─────────────────────────────────────── */}
        <Section title="Security">
          {/* Lock timeout setting */}
          <SettingRow
            icon={<Clock />}
            label="Lock after"
            value="When returning to the app"
          >
            <select
              value={lockTimeout}
              onChange={(e) => setLockTimeout(e.target.value)}
              style={{
                background: 'var(--bg-header)',
                color: 'var(--text-primary)',
                border: '1px solid var(--divider)',
                borderRadius: 10,
                padding: '6px 10px',
                fontSize: 13,
                fontFamily: 'var(--font-sans)',
                cursor: 'pointer',
                outline: 'none',
              }}
            >
              <option value="0">Immediately</option>
              <option value="60000">After 1 minute (default)</option>
              <option value="300000">After 5 minutes</option>
              <option value="900000">After 15 minutes</option>
            </select>
          </SettingRow>

          {!hasPin ? (
            <SettingRow
              icon={<Lock />}
              label="Set PIN"
              value="6 digits recommended (4–6 allowed)"
              noBorder
              onClick={() => {
                setPinModalMode('set')
                setPinStep(1)
                setPinError('')
                setPinWarning('')
                setTempNewPin('')
              }}
            />
          ) : (
            <>
              <SettingRow
                icon={<Lock />}
                label="Lock now"
                value="Lock application immediately"
                onClick={lockNow}
              />
              <SettingRow
                icon={<KeyRound />}
                label="Change PIN"
                value="Update your existing lock PIN"
                onClick={() => {
                  setPinModalMode('change')
                  setPinStep(1)
                  setPinError('')
                  setPinWarning('')
                  setTempOldPin('')
                  setTempNewPin('')
                }}
              />
              <SettingRow
                icon={<Key />}
                label="New recovery code"
                value="Generate a replacement 16-char code"
                onClick={() => {
                  setPinModalMode('regen_code')
                  setPinStep(1)
                  setPinError('')
                  setTempOldPin('')
                }}
              />
              <SettingRow
                icon={<ShieldAlert />}
                label="Turn off PIN"
                value="Remove PIN lock protection"
                danger
                noBorder
                onClick={() => {
                  setPinModalMode('disable')
                  setPinStep(1)
                  setPinError('')
                }}
              />
            </>
          )}
        </Section>

        {/* ── DATA & BACKUP ─────────────────────────────────── */}
        <Section title="Data & Backup">
          {/* 14-day overdue reminder */}
          {isBackupOverdue() && (
            <div style={{
              padding: '12px 16px',
              background: 'rgba(255, 149, 0, 0.12)',
              borderBottom: '1px solid rgba(255, 149, 0, 0.25)',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}>
              <AlertTriangle size={18} color="#FF9500" style={{ flexShrink: 0 }} />
              <div style={{ fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.4 }}>
                <strong>Backup overdue:</strong> You haven&apos;t exported a backup in over 14 days. Save a copy of your data below.
              </div>
            </div>
          )}

          {backupNotice && (
            <div style={{
              padding: '10px 16px',
              background: 'var(--accent-soft)',
              color: 'var(--accent-text)',
              fontSize: 13,
              fontWeight: 600,
              borderBottom: '1px solid var(--divider)',
            }}>
              {backupNotice}
            </div>
          )}

          <SettingRow
            icon={<Download />}
            label="Export backup (JSON)"
            value={getLastBackupText()}
            onClick={handleExportFullBackup}
          />

          <SettingRow
            icon={<Upload />}
            label="Import backup (JSON)"
            value="Restore or merge data from a .json file"
            onClick={() => fileInputRef.current?.click()}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleFileSelected}
          />

          <SettingRow
            icon={<Download />}
            label="Export notes (.txt)"
            value="Download all notes as plain text"
            onClick={exportNotes}
          />

          <SettingRow
            icon={<Sparkles />}
            label="Load demo data"
            value="Add sample folders, notes, tasks & expenses"
            onClick={() => setShowDemoConfirm(true)}
          />

          {demoNotice && (
            <div style={{ padding: '8px 16px', background: 'var(--accent-soft)', color: 'var(--accent)', fontSize: 13, fontWeight: 600 }}>
              {demoNotice}
            </div>
          )}

          <SettingRow
            icon={<Database />}
            label="Storage used"
            value={storageKB !== null ? `~${storageKB} KB` : 'Calculating…'}
            noBorder
          />
        </Section>

        {/* ── DANGER ZONE ──────────────────────────────────── */}
        <Section title="Danger zone">
          {clearStep === 0 && (
            <SettingRow
              icon={<Trash2 />}
              label="Clear all data"
              value="Permanently delete everything"
              danger
              noBorder
              onClick={() => setClearStep(1)}
            />
          )}

          {clearStep === 1 && (
            <div style={{ padding: '16px' }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 12 }}>
                <AlertTriangle size={18} color="#FF3B30" style={{ flexShrink: 0, marginTop: 2 }} />
                <div style={{ fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.5 }}>
                  <p style={{ marginBottom: 6 }}>
                    This will <strong>permanently delete</strong> all your folders, notes, tasks, transactions, and budgets across all database tables. This cannot be undone.
                  </p>
                  <p style={{ color: 'var(--text-secondary)', fontSize: 12, marginBottom: 6 }}>
                    💡 Tip: We strongly recommend exporting a JSON backup above before proceeding.
                  </p>
                  <p style={{ color: 'var(--accent)', fontSize: 12, fontWeight: 600 }}>
                    ✓ Your theme, light/dark mode, display name, and PIN lock will be kept.
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  onClick={clearAllData}
                  style={{
                    flex: 1, padding: '11px', borderRadius: 12, border: 'none', cursor: 'pointer',
                    background: '#FF3B30', color: '#fff',
                    fontSize: 14, fontWeight: 700, fontFamily: 'var(--font-sans)',
                  }}
                >
                  Yes, delete everything
                </button>
                <button
                  onClick={() => setClearStep(0)}
                  style={{
                    flex: 1, padding: '11px', borderRadius: 12, border: 'none', cursor: 'pointer',
                    background: 'var(--bg-header)', color: 'var(--text-secondary)',
                    fontSize: 14, fontFamily: 'var(--font-sans)',
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {clearStep === 2 && (
            <div style={{ padding: '20px 16px', textAlign: 'center', color: 'var(--text-tertiary)' }}>
              <div style={{ fontSize: 28, marginBottom: 6 }}>✅</div>
              <p style={{ fontSize: 14 }}>All data cleared. Reloading…</p>
            </div>
          )}
        </Section>

        {/* ── IMPORT BACKUP MODAL ──────────────────────────── */}
        {pendingImportFile && (
          <div style={{
            position: 'fixed', inset: 0, zIndex: 300,
            background: 'rgba(0,0,0,.6)', backdropFilter: 'blur(8px)', display: 'flex',
            alignItems: 'center', justifyContent: 'center', padding: 20,
          }}>
            <div className="card" style={{ padding: 22, maxWidth: 380, width: '100%', display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--accent-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Upload size={18} color="var(--accent)" />
                </div>
                <div>
                  <h3 style={{ fontSize: 17, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                    Import Backup
                  </h3>
                  <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>
                    {pendingImportFile.name} ({(pendingImportFile.size / 1024).toFixed(1)} KB)
                  </div>
                </div>
              </div>

              <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
                Choose how you want to restore this backup:
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button
                  disabled={isImporting}
                  onClick={() => handleExecuteImport('merge')}
                  style={{
                    padding: '12px 14px', borderRadius: 12,
                    background: 'var(--accent)', color: 'var(--accent-text)',
                    border: 'none', cursor: 'pointer', textAlign: 'left',
                    opacity: isImporting ? 0.6 : 1,
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 2 }}>
                    Merge with existing data
                  </div>
                  <div style={{ fontSize: 12, opacity: 0.85 }}>
                    Adds new records from backup without duplicating existing records.
                  </div>
                </button>

                <button
                  disabled={isImporting}
                  onClick={() => {
                    if (window.confirm('Replace all data? This will overwrite your current database with the backup file contents.')) {
                      handleExecuteImport('replace')
                    }
                  }}
                  style={{
                    padding: '12px 14px', borderRadius: 12,
                    background: 'var(--bg-card2)', color: '#FF3B30',
                    border: '1.5px solid #FF3B3055', cursor: 'pointer', textAlign: 'left',
                    opacity: isImporting ? 0.6 : 1,
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 2 }}>
                    Replace all data
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    Clears current data first, then restores the backup.
                  </div>
                </button>

                <button
                  disabled={isImporting}
                  onClick={() => setPendingImportFile(null)}
                  style={{
                    padding: '10px', borderRadius: 12,
                    background: 'transparent', color: 'var(--text-secondary)',
                    border: 'none', cursor: 'pointer', textAlign: 'center', fontSize: 13,
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── PIN CONFIGURATION & RECOVERY MODAL ───────────── */}
        {pinModalMode && (
          <div style={{
            position: 'fixed', inset: 0, zIndex: 300,
            background: 'rgba(0,0,0,.65)', backdropFilter: 'blur(8px)', display: 'flex',
            alignItems: 'center', justifyContent: 'center', padding: 20,
          }}>
            <div className="card" style={{
              padding: '24px 20px', maxWidth: 360, width: '100%', display: 'flex',
              flexDirection: 'column', alignItems: 'center', gap: 14,
              background: 'var(--bg-card)', borderRadius: 24,
            }}>
              {/* If we are at the Recovery Code Display step */}
              {((pinModalMode === 'set' && pinStep === 3) ||
                (pinModalMode === 'change' && pinStep === 4) ||
                (pinModalMode === 'regen_code' && pinStep === 2)) ? (
                <>
                  <div style={{
                    width: 48, height: 48, borderRadius: '50%', background: 'var(--accent-soft)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <KeyRound size={22} color="var(--accent)" />
                  </div>

                  <div style={{ textAlign: 'center' }}>
                    <h3 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 6px', color: 'var(--text-primary)' }}>
                      Save Your Recovery Code
                    </h3>
                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>
                      If you ever forget your PIN, this code allows you to unlock your space without losing your data.
                    </p>
                  </div>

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
                    textAlign: 'center',
                    width: '100%',
                  }}>
                    {issuedRecoveryCode}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(issuedRecoveryCode)
                      setHasCopiedCode(true)
                    }}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                      width: '100%', minHeight: 44, padding: '10px', borderRadius: 12,
                      border: '1.5px solid var(--divider)', background: 'var(--bg-card2)',
                      color: 'var(--text-primary)', cursor: 'pointer', fontSize: 14,
                    }}
                  >
                    {hasCopiedCode ? <Check size={18} color="var(--accent)" /> : <Copy size={18} />}
                    {hasCopiedCode ? 'Copied to Clipboard!' : 'Copy Recovery Code'}
                  </button>

                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, textAlign: 'left', fontSize: 12, color: 'var(--text-secondary)', cursor: 'pointer' }}>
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
                      setPinModalMode(null)
                      setPinStep(1)
                      setIssuedRecoveryCode('')
                      setBackupNotice('Security PIN & recovery code configured successfully!')
                      setTimeout(() => setBackupNotice(null), 3500)
                    }}
                    style={{
                      width: '100%', minHeight: 44, padding: '11px', borderRadius: 12, border: 'none',
                      background: 'var(--accent)', color: 'var(--accent-text)', fontWeight: 700,
                      fontSize: 14, cursor: 'pointer', opacity: hasConfirmedSaved ? 1 : 0.45,
                    }}
                  >
                    Done
                  </button>
                </>
              ) : (
                <>
                  {/* Notice banner on first step of setting PIN */}
                  {pinModalMode === 'set' && pinStep === 1 && (
                    <div style={{
                      background: 'var(--bg-header)', borderRadius: 10, padding: '10px 12px',
                      fontSize: 12, color: 'var(--text-tertiary)', textAlign: 'left', lineHeight: 1.4, width: '100%',
                    }}>
                      💡 <strong>Notice:</strong> This PIN is a screen lock. It stops casual access, but does not encrypt local storage files. We recommend exporting a backup first.
                    </div>
                  )}

                  <PinPad
                    key={`${pinModalMode}-${pinStep}`}
                    title={
                      pinModalMode === 'set' ? (pinStep === 1 ? 'Choose a PIN' : 'Confirm PIN') :
                      pinModalMode === 'change' ? (
                        pinStep === 1 ? 'Enter Current PIN' :
                        pinStep === 2 ? 'Choose New PIN' : 'Confirm New PIN'
                      ) :
                      pinModalMode === 'regen_code' ? 'Enter Current PIN' : 'Turn Off PIN'
                    }
                    subtitle={
                      pinModalMode === 'set' ? (pinStep === 1 ? '6 digits recommended (4–6 allowed)' : 'Re-enter your PIN to verify') :
                      pinModalMode === 'change' ? (
                        pinStep === 1 ? 'Verify current PIN to continue' :
                        pinStep === 2 ? '6 digits recommended (4–6 allowed)' : 'Re-enter your new PIN to confirm'
                      ) :
                      pinModalMode === 'regen_code' ? 'Verify current PIN to generate new recovery code' :
                      'Enter your current PIN to turn off lock screen'
                    }
                    targetLength={6}
                    allowVariableLength
                    onComplete={handlePinPadComplete}
                    errorText={pinError}
                    warningText={pinWarning}
                  />

                  <button
                    onClick={() => {
                      setPinModalMode(null)
                      setPinStep(1)
                      setPinError('')
                      setPinWarning('')
                      setTempOldPin('')
                      setTempNewPin('')
                      setIssuedRecoveryCode('')
                    }}
                    style={{
                      background: 'none', border: 'none', cursor: 'pointer',
                      color: 'var(--text-secondary)', fontSize: 14, padding: '8px 16px',
                      fontFamily: 'var(--font-sans)', minHeight: 44,
                    }}
                  >
                    Cancel
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* ── LOAD DEMO CONFIRMATION MODAL ─────────────────── */}
        {showDemoConfirm && (
          <div style={{
            position: 'fixed', inset: 0, zIndex: 300,
            background: 'rgba(0,0,0,.5)', display: 'flex',
            alignItems: 'center', justifyContent: 'center', padding: 20,
          }}>
            <div className="card" style={{ padding: 22, maxWidth: 340, width: '100%', display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--accent-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Sparkles size={18} color="var(--accent)" />
                </div>
                <h3 style={{ fontSize: 17, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                  Load Demo Data?
                </h3>
              </div>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
                This will add sample folders, notes, tasks, and spending records to your space.
                <br /><br />
                <strong>Your existing records will NOT be deleted or overwritten.</strong>
              </p>
              <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                <button
                  onClick={() => setShowDemoConfirm(false)}
                  style={{
                    flex: 1, padding: '10px', borderRadius: 12,
                    border: '1.5px solid var(--divider)', background: 'var(--bg-card2)',
                    cursor: 'pointer', fontSize: 14, color: 'var(--text-secondary)',
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleLoadDemoData}
                  style={{
                    flex: 1, padding: '10px', borderRadius: 12,
                    border: 'none', background: 'var(--accent)',
                    cursor: 'pointer', fontSize: 14, fontWeight: 700, color: 'var(--accent-text)',
                  }}
                >
                  Load Data
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── ABOUT ────────────────────────────────────────── */}
        <Section title="About">
          <SettingRow
            icon={<Info />}
            label="My Personal Space"
            value="Version 1.0 · Built with React + Dexie"
            noBorder
          />
        </Section>

        <p style={{ textAlign: 'center', fontSize: 11, color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)', paddingBottom: 8 }}>
          All data stored locally on your device 🔒
        </p>
      </div>
    </div>
  )
}
