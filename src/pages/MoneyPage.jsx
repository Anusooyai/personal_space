// src/pages/MoneyPage.jsx  —  Stage 5: Full Money Tracker
//
// Features:
//   ✅ Summary cards (Income / Spent / Remaining / Savings)
//   ✅ Spend-progress bar
//   ✅ Category donut chart (pure CSS)
//   ✅ Transaction list with filter tabs (All / Income / Expense)
//   ✅ Search transactions
//   ✅ Add / Edit transaction modal
//   ✅ Delete with swipe-style confirm
//   ✅ CSV export
//   ✅ Persisted in Dexie (IndexedDB) — seeds demo data on first run
//   ✅ Matches the app design system (glass cards, CSS vars, serif fonts)

import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react'
import {
  Plus, TrendingUp, TrendingDown, Wallet, PiggyBank,
  Search, X, Check, Download, ChevronDown, Trash2,
  ArrowLeft, Edit2,
} from 'lucide-react'
import { db } from '../db/db'
import { calcMoneySummary } from '../data/seedData'

// ─────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────
const CATEGORIES = [
  'Food', 'Transport', 'Skincare', 'Shopping', 'Education',
  'Fun', 'Health', 'Rent', 'Subscriptions', 'Other', 'Income',
]

const CATEGORY_EMOJI = {
  Food: '🍕', Transport: '🚇', Skincare: '🧴',
  Shopping: '🛍️', Education: '📚', Income: '💰',
  Fun: '🎉', Health: '💊', Rent: '🏠',
  Subscriptions: '📱', Other: '💸',
}

const CATEGORY_COLORS = {
  Food:          '#FF6B6B',
  Transport:     '#4ECDC4',
  Skincare:      '#FF6B9D',
  Shopping:      '#A78BFA',
  Education:     '#60A5FA',
  Income:        '#34C759',
  Fun:           '#FCD34D',
  Health:        '#FB923C',
  Rent:          '#94A3B8',
  Subscriptions: '#38BDF8',
  Other:         '#CBD5E1',
}

const fmt = (n) => '₹' + Number(n).toLocaleString('en-IN')

function todayStr() {
  return new Date().toISOString().slice(0, 10)
}

// ─────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────

// ── Summary metric card ────────────────────────────────────────
function SummaryCard({ label, value, color, Icon, pct }) {
  return (
    <div style={{
      background: 'var(--bg-card)',
      borderRadius: 18,
      padding: '16px 16px 14px',
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
      boxShadow: 'var(--shadow-card)',
      flex: '1 1 140px',
      minWidth: 0,
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* colour strip on left */}
      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, borderRadius: '18px 0 0 18px', background: color }} />

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.5px' }}>
          {label}
        </span>
        <div style={{ width: 30, height: 30, borderRadius: '50%', background: color + '22', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={14} color={color} />
        </div>
      </div>

      <div style={{ fontSize: 20, fontWeight: 700, fontFamily: 'var(--font-serif)', color: 'var(--text-primary)', letterSpacing: '-.3px' }}>
        {value}
      </div>

      {pct !== undefined && (
        <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
          {pct}% of income
        </div>
      )}
    </div>
  )
}

// ── Donut chart (pure CSS, no library) ───────────────────────
function DonutChart({ data, total }) {
  // data = [{ label, amount, color }]
  // Build conic-gradient segments
  const segments = useMemo(() => {
    let cumulative = 0
    return data.map(d => {
      const pct = total > 0 ? (d.amount / total) * 100 : 0
      const start = cumulative
      cumulative += pct
      return { ...d, pct, start }
    })
  }, [data, total])

  const gradient = segments
    .map(s => `${s.color} ${s.start.toFixed(1)}% ${(s.start + s.pct).toFixed(1)}%`)
    .join(', ')

  return (
    <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
      {/* Donut */}
      <div style={{ position: 'relative', flexShrink: 0 }}>
        <div style={{
          width: 120, height: 120,
          borderRadius: '50%',
          background: total > 0
            ? `conic-gradient(${gradient})`
            : 'var(--bg-header)',
        }} />
        {/* hole */}
        <div style={{
          position: 'absolute',
          inset: 18,
          borderRadius: '50%',
          background: 'var(--bg-card)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textAlign: 'center', lineHeight: 1.3 }}>
            {segments.length}<br />
            <span style={{ fontWeight: 400, fontSize: 10 }}>cats</span>
          </span>
        </div>
      </div>

      {/* Legend */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minWidth: 0 }}>
        {segments.slice(0, 6).map(s => (
          <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 8, height: 8, borderRadius: 2, background: s.color, flexShrink: 0 }} />
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {CATEGORY_EMOJI[s.label] || '💸'} {s.label}
            </span>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', flexShrink: 0 }}>
              {s.pct.toFixed(0)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Transaction row ───────────────────────────────────────────
// ── Confirm dialog ────────────────────────────────────────────
function ConfirmDialog({ message, confirmLabel = 'Delete', onConfirm, onCancel }) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(0,0,0,.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div className="card" style={{ padding: 24, maxWidth: 320, width: '100%', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <p style={{ fontSize: 15, color: 'var(--text-primary)', lineHeight: 1.5 }}>{message}</p>
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={onCancel} style={{ flex: 1, minHeight: 44, padding: '11px', borderRadius: 12, border: '1.5px solid var(--divider)', background: 'var(--bg-card2)', cursor: 'pointer', fontSize: 14, color: 'var(--text-secondary)' }}>Cancel</button>
          <button onClick={onConfirm} style={{ flex: 1, minHeight: 44, padding: '11px', borderRadius: 12, border: 'none', background: '#FF3B30', cursor: 'pointer', fontSize: 14, fontWeight: 600, color: '#fff' }}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  )
}

function TxRow({ tx, onEdit, onDelete }) {
  const isIncome = tx.type === 'income'

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 0', position: 'relative' }}>
      {/* Category icon */}
      <div style={{
        width: 40, height: 40, borderRadius: 13,
        background: isIncome ? 'rgba(52,199,89,.12)' : `${CATEGORY_COLORS[tx.category] || '#CBD5E1'}18`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 18, flexShrink: 0,
      }}>
        {CATEGORY_EMOJI[tx.category] || '💸'}
      </div>

      {/* Info */}
      <div style={{ flex: 1, minWidth: 0, cursor: 'pointer' }} onClick={() => onEdit(tx)}>
        <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {tx.description}
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 1 }}>
          {tx.category} · {tx.date}
        </div>
      </div>

      {/* Amount */}
      <span style={{ fontSize: 15, fontWeight: 700, color: isIncome ? '#34C759' : 'var(--text-primary)', flexShrink: 0 }}>
        {isIncome ? '+' : '−'}{fmt(tx.amount)}
      </span>

      {/* Delete button with 44×44px touch target */}
      <button
        onClick={() => onDelete(tx)}
        style={{
          width: 44,
          height: 44,
          minWidth: 44,
          minHeight: 44,
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-tertiary)',
          borderRadius: 8,
          flexShrink: 0,
          marginRight: -6,
        }}
        aria-label="Delete transaction"
        title="Delete transaction"
      >
        <Trash2 size={16} />
      </button>
    </div>
  )
}

// ── Add / Edit Transaction Modal ───────────────────────────────
function TxModal({ initial, onSave, onClose }) {
  const [form, setForm] = useState({
    type:        initial?.type        || 'expense',
    description: initial?.description || '',
    amount:      initial?.amount      ? String(initial.amount) : '',
    category:    initial?.category    || 'Food',
    date:        initial?.date        || todayStr(),
  })
  const [error, setError] = useState('')
  const descRef = useRef(null)

  useEffect(() => { descRef.current?.focus() }, [])

  function handleSave() {
    if (!form.description.trim()) return setError('Add a description')
    const amt = parseFloat(form.amount)
    if (!form.amount || isNaN(amt) || amt <= 0) return setError('Enter a valid amount')
    setError('')
    onSave({
      ...form,
      amount: amt,
      category: form.type === 'income' ? 'Income' : form.category,
    })
  }

  const inputStyle = {
    width: '100%',
    padding: '11px 14px',
    borderRadius: 12,
    border: '1.5px solid var(--divider)',
    background: 'var(--bg-page)',
    color: 'var(--text-primary)',
    fontSize: 15,
    fontFamily: 'var(--font-sans)',
    outline: 'none',
    transition: 'border-color 150ms',
  }

  const fieldStyle = { display: 'flex', flexDirection: 'column', gap: 6 }
  const labelStyle = { fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '.4px' }

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 200,
        background: 'rgba(0,0,0,.45)', backdropFilter: 'blur(6px)',
        display: 'flex', alignItems: 'flex-end',
      }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div
        className="page-enter"
        style={{
          width: '100%', maxWidth: 480, margin: '0 auto',
          background: 'var(--bg-card)', borderRadius: '24px 24px 0 0',
          padding: '24px 20px 36px',
          display: 'flex', flexDirection: 'column', gap: 18,
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 className="title-serif" style={{ fontSize: 20 }}>
            {initial ? 'Edit' : 'Add'} Transaction
          </h2>
          <button onClick={onClose} style={{ background: 'var(--bg-header)', border: 'none', cursor: 'pointer', borderRadius: '50%', width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <X size={16} color="var(--text-secondary)" />
          </button>
        </div>

        {/* Type toggle */}
        <div style={fieldStyle}>
          <span style={labelStyle}>Type</span>
          <div style={{ display: 'flex', background: 'var(--bg-page)', borderRadius: 12, padding: 3, gap: 3 }}>
            {['expense', 'income'].map(t => (
              <button
                key={t}
                onClick={() => setForm(f => ({ ...f, type: t, category: t === 'income' ? 'Income' : 'Food' }))}
                style={{
                  flex: 1, padding: '9px 0', borderRadius: 10, border: 'none', cursor: 'pointer',
                  fontSize: 14, fontWeight: form.type === t ? 600 : 400,
                  color: form.type === t ? '#fff' : 'var(--text-secondary)',
                  background: form.type === t ? (t === 'expense' ? '#FF3B30' : '#34C759') : 'transparent',
                  transition: 'all 200ms',
                  fontFamily: 'var(--font-sans)',
                }}
              >
                {t === 'expense' ? '💸 Expense' : '💰 Income'}
              </button>
            ))}
          </div>
        </div>

        {/* Description */}
        <div style={fieldStyle}>
          <span style={labelStyle}>Description</span>
          <input
            ref={descRef}
            style={inputStyle}
            value={form.description}
            onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
            placeholder="e.g. Swiggy order 🍕"
            onFocus={e => e.target.style.borderColor = 'var(--accent)'}
            onBlur={e => e.target.style.borderColor = 'var(--divider)'}
          />
        </div>

        {/* Amount + Date */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div style={fieldStyle}>
            <span style={labelStyle}>Amount (₹)</span>
            <input
              style={inputStyle}
              type="number"
              min="0"
              value={form.amount}
              onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
              placeholder="0"
              onFocus={e => e.target.style.borderColor = 'var(--accent)'}
              onBlur={e => e.target.style.borderColor = 'var(--divider)'}
            />
          </div>
          <div style={fieldStyle}>
            <span style={labelStyle}>Date</span>
            <input
              style={inputStyle}
              type="date"
              value={form.date}
              onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
              onFocus={e => e.target.style.borderColor = 'var(--accent)'}
              onBlur={e => e.target.style.borderColor = 'var(--divider)'}
            />
          </div>
        </div>

        {/* Category (only for expenses) */}
        {form.type === 'expense' && (
          <div style={fieldStyle}>
            <span style={labelStyle}>Category</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {CATEGORIES.filter(c => c !== 'Income').map(cat => (
                <button
                  key={cat}
                  onClick={() => setForm(f => ({ ...f, category: cat }))}
                  style={{
                    padding: '6px 12px', borderRadius: 20, border: 'none', cursor: 'pointer',
                    fontSize: 12, fontWeight: form.category === cat ? 600 : 400,
                    background: form.category === cat ? 'var(--accent)' : 'var(--bg-page)',
                    color: form.category === cat ? 'var(--accent-text)' : 'var(--text-secondary)',
                    transition: 'all 150ms',
                    fontFamily: 'var(--font-sans)',
                  }}
                >
                  {CATEGORY_EMOJI[cat]} {cat}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <p style={{ fontSize: 13, color: '#FF3B30', marginTop: -8 }}>{error}</p>
        )}

        {/* Save */}
        <button
          onClick={handleSave}
          style={{
            width: '100%', padding: '14px', borderRadius: 14, border: 'none', cursor: 'pointer',
            background: 'var(--accent)', color: 'var(--accent-text)',
            fontSize: 16, fontWeight: 700, fontFamily: 'var(--font-sans)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            transition: 'transform 150ms, box-shadow 150ms',
            boxShadow: '0 4px 16px rgba(0,0,0,.12)',
          }}
          onMouseDown={e => e.currentTarget.style.transform = 'scale(.97)'}
          onMouseUp={e => e.currentTarget.style.transform = 'scale(1)'}
        >
          <Check size={18} />
          {initial ? 'Save Changes' : 'Add Transaction'}
        </button>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// Main MoneyPage
// ─────────────────────────────────────────────────────────────
export default function MoneyPage() {
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading]           = useState(true)
  const [filter, setFilter]             = useState('all')   // 'all' | 'income' | 'expense'
  const [search, setSearch]             = useState('')
  const [showModal, setShowModal]       = useState(false)
  const [editTx, setEditTx]             = useState(null)    // tx being edited
  const [showChart, setShowChart]       = useState(false)
  const [deleteTargetTx, setDeleteTargetTx] = useState(null)

  // ── Load from DB ───────────────────────────────────────────
  const load = useCallback(async () => {
    const txs = await db.transactions.orderBy('date').reverse().toArray()
    setTransactions(txs)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  // ── Derived stats ──────────────────────────────────────────
  const { income, spent, remaining } = useMemo(
    () => calcMoneySummary(transactions), [transactions]
  )
  const savings = remaining

  const spentPct = income > 0 ? Math.min(100, (spent / income) * 100) : 0

  // Category breakdown for donut
  const categoryBreakdown = useMemo(() => {
    const map = {}
    transactions
      .filter(t => t.type === 'expense')
      .forEach(t => {
        map[t.category] = (map[t.category] || 0) + t.amount
      })
    return Object.entries(map)
      .map(([label, amount]) => ({ label, amount, color: CATEGORY_COLORS[label] || '#CBD5E1' }))
      .sort((a, b) => b.amount - a.amount)
  }, [transactions])

  // Filtered + searched list
  const visible = useMemo(() => {
    let list = transactions
    if (filter !== 'all') list = list.filter(t => t.type === filter)
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(t =>
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      )
    }
    return list
  }, [transactions, filter, search])

  // ── CRUD ───────────────────────────────────────────────────
  async function handleSave(form) {
    if (editTx) {
      await db.transactions.update(editTx.id, form)
    } else {
      const id = 'tx_' + Date.now() + '_' + Math.random().toString(36).slice(2)
      await db.transactions.add({ id, sheetId: 'default', createdAt: Date.now(), ...form })
    }
    setShowModal(false)
    setEditTx(null)
    await load()
  }

  async function handleConfirmDeleteTx() {
    if (!deleteTargetTx) return
    await db.transactions.delete(deleteTargetTx.id)
    setDeleteTargetTx(null)
    await load()
  }

  function handleDelete(tx) {
    setDeleteTargetTx(tx)
  }

  function openEdit(tx) {
    setEditTx(tx)
    setShowModal(true)
  }

  // ── CSV Export ─────────────────────────────────────────────
  function exportCSV() {
    const rows = [
      ['Date', 'Description', 'Category', 'Type', 'Amount'],
      ...transactions.map(t => [t.date, t.description, t.category, t.type, t.amount]),
    ]
    const csv  = rows.map(r => r.map(v => `"${v}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href     = url
    a.download = `transactions_${todayStr()}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  // ─────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="page-content" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div style={{ fontSize: 32 }}>💸</div>
      </div>
    )
  }

  return (
    <div className="page-content page-enter home-bg" style={{ paddingBottom: 100 }}>

      {/* ── HEADER ─────────────────────────────────────────── */}
      <div style={{ padding: '52px 20px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <p style={{ fontSize: 12, color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)', marginBottom: 4, letterSpacing: '.3px' }}>
            {new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
          </p>
          <h1 className="title-serif" style={{ fontSize: 28, lineHeight: 1.1 }}>
            Money Tracker 💸
          </h1>
        </div>
        <button
          onClick={exportCSV}
          title="Export CSV"
          style={{
            background: 'var(--bg-card)', border: '1px solid var(--divider)',
            borderRadius: 12, padding: '8px 12px', cursor: 'pointer',
            display: 'flex', alignItems: 'center', gap: 6,
            fontSize: 13, color: 'var(--text-secondary)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <Download size={14} />
          CSV
        </button>
      </div>

      <div style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 16 }}>

        {/* ── SUMMARY CARDS ─────────────────────────────────── */}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <SummaryCard label="Income"    value={fmt(income)}    color="#34C759" Icon={TrendingUp}   />
          <SummaryCard label="Spent"     value={fmt(spent)}     color="#FF3B30" Icon={TrendingDown}  />
          <SummaryCard label="Remaining" value={fmt(remaining)} color="#007AFF" Icon={Wallet}        pct={income > 0 ? ((remaining / income) * 100).toFixed(0) : undefined} />
          <SummaryCard label="Savings"   value={fmt(savings)}   color="#AF52DE" Icon={PiggyBank}     />
        </div>

        {/* ── SPEND PROGRESS BAR ────────────────────────────── */}
        <div className="glass-card" style={{ padding: '16px 18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>
              Budget used
            </span>
            <span style={{ fontSize: 13, fontWeight: 700, color: spentPct > 90 ? '#FF3B30' : spentPct > 75 ? '#FF9500' : '#34C759' }}>
              {spentPct.toFixed(0)}%
            </span>
          </div>
          <div style={{ height: 8, borderRadius: 99, background: 'var(--bg-page)', overflow: 'hidden' }}>
            <div style={{
              height: '100%',
              width: `${spentPct}%`,
              borderRadius: 99,
              background: spentPct > 90 ? '#FF3B30' : spentPct > 75 ? '#FF9500' : 'var(--accent)',
              transition: 'width 800ms cubic-bezier(.4,0,.2,1)',
            }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
            <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>₹0</span>
            <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{fmt(income)}</span>
          </div>
        </div>

        {/* ── CATEGORY BREAKDOWN ────────────────────────────── */}
        <div className="glass-card" style={{ padding: '16px 18px' }}>
          <button
            onClick={() => setShowChart(v => !v)}
            style={{
              display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center',
              background: 'none', border: 'none', cursor: 'pointer', padding: 0,
            }}
          >
            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
              📊 Spending by category
            </span>
            <ChevronDown
              size={16}
              color="var(--text-tertiary)"
              style={{ transform: showChart ? 'rotate(180deg)' : 'none', transition: 'transform 250ms' }}
            />
          </button>

          {showChart && categoryBreakdown.length > 0 && (
            <div style={{ marginTop: 16, animation: 'fadeIn 250ms ease both' }}>
              <DonutChart data={categoryBreakdown} total={spent} />
            </div>
          )}

          {showChart && categoryBreakdown.length === 0 && (
            <p style={{ marginTop: 12, fontSize: 13, color: 'var(--text-tertiary)', textAlign: 'center' }}>
              No expenses yet
            </p>
          )}
        </div>

        {/* ── FILTER TABS + SEARCH ──────────────────────────── */}
        <div className="glass-card" style={{ padding: '14px 14px 0' }}>

          {/* Filter tabs */}
          <div style={{ display: 'flex', background: 'var(--bg-page)', borderRadius: 12, padding: 3, gap: 2, marginBottom: 12 }}>
            {[
              { value: 'all',     label: '🗂️ All'     },
              { value: 'income',  label: '💰 Income'  },
              { value: 'expense', label: '💸 Expense' },
            ].map(tab => (
              <button
                key={tab.value}
                onClick={() => setFilter(tab.value)}
                style={{
                  flex: 1, padding: '8px 0', borderRadius: 10, border: 'none', cursor: 'pointer',
                  fontSize: 12, fontWeight: filter === tab.value ? 700 : 400,
                  color: filter === tab.value ? 'var(--text-primary)' : 'var(--text-secondary)',
                  background: filter === tab.value ? 'var(--bg-card)' : 'transparent',
                  boxShadow: filter === tab.value ? '0 1px 4px rgba(0,0,0,.1)' : 'none',
                  transition: 'all 200ms',
                  fontFamily: 'var(--font-sans)',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search bar */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg-page)', borderRadius: 12, padding: '8px 12px', marginBottom: 4 }}>
            <Search size={15} color="var(--text-tertiary)" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search transactions…"
              style={{
                flex: 1, border: 'none', background: 'transparent',
                fontSize: 14, color: 'var(--text-primary)',
                fontFamily: 'var(--font-sans)', outline: 'none',
              }}
            />
            {search && (
              <button onClick={() => setSearch('')} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2 }}>
                <X size={13} color="var(--text-tertiary)" />
              </button>
            )}
          </div>

          {/* Transaction list */}
          <div style={{ paddingBottom: 4 }}>
            {visible.length === 0 ? (
              <div style={{ padding: '32px 0', textAlign: 'center', color: 'var(--text-tertiary)' }}>
                <div style={{ fontSize: 36, marginBottom: 8 }}>{search ? '🔍' : '💸'}</div>
                <p style={{ fontSize: 14 }}>
                  {search ? `No transactions found matching "${search}"` : 'No transactions yet. Tap + to add your first one!'}
                </p>
              </div>
            ) : (
              visible.map((tx, i) => (
                <div key={tx.id}>
                  <TxRow
                    tx={tx}
                    onEdit={openEdit}
                    onDelete={handleDelete}
                  />
                  {i < visible.length - 1 && <div className="divider" />}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Count label */}
        <p style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-tertiary)' }}>
          {visible.length} transaction{visible.length !== 1 ? 's' : ''}
        </p>
      </div>

      {/* ── FAB ──────────────────────────────────────────────── */}
      <button
        id="btn-add-transaction"
        className="fab bounce-on-click"
        onClick={() => { setEditTx(null); setShowModal(true) }}
        style={{ position: 'fixed', bottom: 82, right: 20, zIndex: 50 }}
        aria-label="Add transaction"
      >
        <Plus size={26} color="var(--accent-text)" strokeWidth={2.5} />
      </button>

      {/* ── MODAL ────────────────────────────────────────────── */}
      {showModal && (
        <TxModal
          initial={editTx}
          onSave={handleSave}
          onClose={() => { setShowModal(false); setEditTx(null) }}
        />
      )}

      {/* Delete transaction confirm dialog */}
      {deleteTargetTx && (
        <ConfirmDialog
          message={`Delete transaction "${deleteTargetTx.description}" (${fmt(deleteTargetTx.amount)})? This cannot be undone.`}
          confirmLabel="Delete"
          onConfirm={handleConfirmDeleteTx}
          onCancel={() => setDeleteTargetTx(null)}
        />
      )}
    </div>
  )
}
