// src/pages/HomePage.jsx
// Redesigned Home — clean, spacious, Apple-inspired.
//
// Layout:
//   1. Greeting hero  (minimal, no busy gradient)
//   2. Single unified money card (4 numbers, one card)
//   3. Quick-add row  (3 icon buttons, very subtle)
//   4. Tabbed section: [Transactions] [Notes] [Tasks]
//      — only one panel shows at a time, no overwhelming stacking

import React, { useMemo, useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  TrendingUp, TrendingDown, Wallet, PiggyBank,
  Plus, ChevronRight, RotateCcw,
} from 'lucide-react'
import { calcMoneySummary } from '../data/seedData'
import { db } from '../db/db'

// ── Helpers ───────────────────────────────────────────────────
const fmt = (n) => '₹' + n.toLocaleString('en-IN')

function greeting() {
  const h = new Date().getHours()
  if (h < 5)  return 'Still up? 🌙'
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  if (h < 21) return 'Good evening'
  return 'Good night'
}

function timeAgo(ts) {
  const diff = Date.now() - ts
  const mins = Math.floor(diff / 60000)
  if (mins < 1)   return 'just now'
  if (mins < 60)  return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24)   return `${hrs}h ago`
  return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

const CATEGORY_EMOJI = {
  Food: '🍕', Transport: '🚇', Skincare: '🧴',
  Shopping: '🛍️', Education: '📚', Income: '💰',
  Fun: '🎉', Other: '💸',
}

// ── Money metric — one of the 4 boxes inside the summary card ─
function Metric({ label, value, color, Icon }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
        <div style={{ width: 6, height: 6, borderRadius: '50%', background: color, flexShrink: 0 }} />
        <span style={{ fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '.4px' }}>
          {label}
        </span>
      </div>
      <span style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-serif)', letterSpacing: '-.3px' }}>
        {value}
      </span>
    </div>
  )
}

// ── Segmented tab control ─────────────────────────────────────
function SegmentedControl({ options, value, onChange }) {
  return (
    <div
      style={{
        display: 'flex',
        background: 'var(--bg-header)',
        borderRadius: 12,
        padding: 3,
        gap: 2,
      }}
    >
      {options.map(opt => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          style={{
            flex: 1,
            padding: '7px 0',
            borderRadius: 10,
            border: 'none',
            cursor: 'pointer',
            fontSize: 13,
            fontWeight: value === opt.value ? 600 : 400,
            color: value === opt.value ? 'var(--text-primary)' : 'var(--text-secondary)',
            background: value === opt.value ? 'var(--bg-card)' : 'transparent',
            boxShadow: value === opt.value ? '0 1px 4px rgba(0,0,0,.1)' : 'none',
            transition: 'all 200ms ease',
            fontFamily: 'var(--font-sans)',
          }}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}

// ── Transaction row ───────────────────────────────────────────
function TxRow({ tx }) {
  const isIncome = tx.type === 'income'
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0' }}>
      <div style={{
        width: 38, height: 38, borderRadius: 12,
        background: isIncome ? 'rgba(52,199,89,.12)' : 'var(--bg-page)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 17, flexShrink: 0,
      }}>
        {CATEGORY_EMOJI[tx.category] || '💸'}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {tx.description}
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 1 }}>
          {tx.category} · {tx.date}
        </div>
      </div>
      <span style={{ fontSize: 14, fontWeight: 600, color: isIncome ? '#34C759' : 'var(--text-primary)', flexShrink: 0 }}>
        {isIncome ? '+' : '−'}{fmt(tx.amount)}
      </span>
    </div>
  )
}

// ── Pinned note card ──────────────────────────────────────────
function NoteCard({ note }) {
  const navigate = useNavigate()
  return (
    <button
      onClick={() => navigate(`/notes/editor/${note.id}?from=all`)}
      style={{
        background: 'var(--accent-soft)',
        borderRadius: 16, padding: '14px 16px',
        border: '1px solid rgba(0,0,0,.04)',
        cursor: 'pointer', textAlign: 'left',
        width: 200, flexShrink: 0,
        display: 'flex', flexDirection: 'column', gap: 6,
        transition: 'transform 150ms',
      }}
      onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
      onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
    >
      <div style={{ fontSize: 14, fontWeight: 600, fontFamily: 'var(--font-serif)', color: 'var(--text-primary)', lineHeight: 1.3 }}>
        {note.title}
      </div>
      <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
        {note.preview}
      </div>
      <div style={{ fontSize: 10, color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)', marginTop: 2 }}>
        {timeAgo(note.updatedAt)}
      </div>
    </button>
  )
}

// ── Task row ──────────────────────────────────────────────────
function TaskRow({ task, onToggle }) {
  const [done, setDone] = useState(task.done)
  return (
    <div
      style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', cursor: 'pointer' }}
      onClick={() => {
        const next = !done
        setDone(next)
        if (onToggle) onToggle(task, next)
      }}
    >
      {/* Round checkbox */}
      <div style={{
        width: 22, height: 22, borderRadius: '50%',
        border: done ? 'none' : '2px solid var(--divider)',
        background: done ? 'var(--accent)' : 'transparent',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0, transition: 'all 200ms',
      }}>
        {done && (
          <div style={{
            width: 6, height: 10,
            borderRight: '2.5px solid var(--accent-text)',
            borderBottom: '2.5px solid var(--accent-text)',
            transform: 'rotate(42deg) translate(-1px,-1px)',
          }} />
        )}
      </div>
      <span style={{
        flex: 1, fontSize: 14,
        color: done ? 'var(--text-tertiary)' : 'var(--text-primary)',
        textDecoration: done ? 'line-through' : 'none',
        transition: 'all 200ms',
      }}>
        {task.text}
      </span>
      {task.dueDate && !done && (
        <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 500, flexShrink: 0 }}>
          {task.dueDate.slice(5)} {/* e.g. "10-28" */}
        </span>
      )}
    </div>
  )
}

// ── Main HomePage ─────────────────────────────────────────────
export default function HomePage() {
  const navigate   = useNavigate()
  const userName   = localStorage.getItem('userName') || 'Anu'
  const [tab, setTab] = useState('transactions')

  const [transactions, setTransactions] = useState([])
  const [pinnedNotes, setPinnedNotes]   = useState([])
  const [openTasks, setOpenTasks]       = useState([])

  useEffect(() => {
    async function loadHomeData() {
      const txs = await db.transactions.orderBy('date').reverse().toArray()
      setTransactions(txs)
      const notes = await db.notes.filter(n => !n.deleted && n.pinned).reverse().sortBy('updatedAt')
      setPinnedNotes(notes)
      const tasks = await db.tasks.filter(t => !t.done).reverse().sortBy('createdAt')
      setOpenTasks(tasks)
    }
    loadHomeData()
  }, [])

  const { income, spent, remaining, savings } = useMemo(
    () => calcMoneySummary(transactions), [transactions]
  )
  const recentTxs = transactions.slice(0, 6)
  const spentPct = income > 0 ? (spent / income) * 100 : 0

  return (
    <div
      className="page-enter home-bg"
      style={{ paddingBottom: 88, minHeight: '100dvh', background: 'var(--bg-page)' }}
    >

      {/* ── 1. GREETING ──────────────────────────────────── */}
      <div style={{ padding: '56px 22px 24px' }}>
        <p style={{
          fontSize: 12, color: 'var(--text-tertiary)',
          fontFamily: 'var(--font-mono)', marginBottom: 6, letterSpacing: '.3px',
        }}>
          {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
        <h1
          className="title-serif-italic"
          style={{ fontSize: 30, lineHeight: 1.2, color: 'var(--text-primary)', marginBottom: 4 }}
        >
          {greeting()}, {userName} 🩷
        </h1>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          Here's what's happening today.
        </p>
      </div>

      <div style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 16 }}>

        {/* ── 2. MONEY SUMMARY — one glass card ──────────── */}
        <div
          className="glass-card fade-in"
          style={{ padding: '20px 20px 16px', display: 'flex', flexDirection: 'column', gap: 18 }}
        >
          {/* Card title row */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', letterSpacing: '.2px' }}>
              October 2026
            </span>
            <button
              onClick={() => navigate('/money')}
              style={{
                fontSize: 12, color: 'var(--accent)', background: 'none',
                border: 'none', cursor: 'pointer', fontWeight: 600,
                display: 'flex', alignItems: 'center', gap: 2,
              }}
            >
              Details <ChevronRight size={13} />
            </button>
          </div>

          {/* 2×2 metrics grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 24px' }}>
            <Metric label="Income"    value={fmt(income)}    color="#34C759" Icon={TrendingUp}   />
            <Metric label="Spent"     value={fmt(spent)}     color="#FF3B30" Icon={TrendingDown}  />
            <Metric label="Remaining" value={fmt(remaining)} color="#007AFF" Icon={Wallet}        />
            <Metric label="Savings"   value={fmt(savings)}   color="#AF52DE" Icon={PiggyBank}     />
          </div>

          {/* Subtle progress bar: spent / income */}
          <div>
            <div style={{
              height: 6, borderRadius: 99,
              background: 'var(--bg-page)',
              overflow: 'hidden',
            }}>
              <div style={{
                height: '100%',
                width: `${Math.min(100, spentPct).toFixed(1)}%`,
                borderRadius: 99,
                background: spentPct > 90
                  ? '#FF3B30'
                  : spentPct > 75
                    ? '#FF9500'
                    : 'var(--accent)',
                transition: 'width 600ms ease',
              }} />
            </div>
            <p style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 5, textAlign: 'right' }}>
              {spentPct.toFixed(0)}% of income spent
            </p>
          </div>
        </div>

        {/* ── 3. QUICK ACTIONS — subtle icon row ─────────── */}
        <div style={{ display: 'flex', gap: 8 }}>
          {[
            { emoji: '💸', label: 'Add Expense', path: '/money' },
            { emoji: '📝', label: 'New Note',    path: '/notes' },
            { emoji: '✅', label: 'Add Task',    path: '/tasks' },
          ].map(({ emoji, label, path }) => (
            <button
              key={label}
              onClick={() => navigate(path)}
              className="bounce-on-click"
              style={{
                flex: 1,
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5,
                padding: '12px 6px',
                borderRadius: 14,
                background: 'rgba(255,255,255,0.55)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                border: '1px solid rgba(255,255,255,0.65)',
                cursor: 'pointer',
                boxShadow: '0 4px 14px rgba(40,30,50,.07)',
                transition: 'transform 150ms',
              }}
            >
              <span style={{ fontSize: 22 }}>{emoji}</span>
              <span style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 500, whiteSpace: 'nowrap' }}>
                {label}
              </span>
            </button>
          ))}
        </div>

        {/* ── 4. TABBED SECTION ──────────────────────────── */}
        <div className="glass-card" style={{ padding: '16px 16px 4px', display: 'flex', flexDirection: 'column', gap: 14 }}>

          {/* Segment control */}
          <SegmentedControl
            value={tab}
            onChange={setTab}
            options={[
              { label: '💳 Transactions', value: 'transactions' },
              { label: '📌 Notes',        value: 'notes'        },
              { label: '✅ Tasks',        value: 'tasks'        },
            ]}
          />

          {/* ── TRANSACTIONS PANEL ── */}
          {tab === 'transactions' && (
            <div>
              {recentTxs.length === 0 ? (
                <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-tertiary)' }}>
                  <div style={{ fontSize: 32, marginBottom: 8 }}>💳</div>
                  <p style={{ fontSize: 13 }}>No transactions yet</p>
                </div>
              ) : (
                recentTxs.map((tx, i) => (
                  <div key={tx.id}>
                    <TxRow tx={tx} />
                    {i < recentTxs.length - 1 && <div className="divider" />}
                  </div>
                ))
              )}
              <button
                onClick={() => navigate('/money')}
                style={{
                  width: '100%', padding: '12px 0',
                  background: 'none', border: 'none', cursor: 'pointer',
                  fontSize: 13, color: 'var(--accent)', fontWeight: 600,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
                }}
              >
                View all in Money <ChevronRight size={14} />
              </button>
            </div>
          )}

          {/* ── NOTES PANEL ── */}
          {tab === 'notes' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              {pinnedNotes.length === 0 ? (
                <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-tertiary)' }}>
                  <div style={{ fontSize: 32, marginBottom: 8 }}>📌</div>
                  <p style={{ fontSize: 13 }}>No pinned notes yet</p>
                </div>
              ) : (
                <>
                  <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 10, fontWeight: 500 }}>
                    Pinned
                  </p>
                  {/* Horizontal scroll for pinned note cards */}
                  <div style={{
                    display: 'flex', gap: 10,
                    overflowX: 'auto', paddingBottom: 8,
                    scrollbarWidth: 'none',
                    margin: '0 -16px', padding: '0 16px 12px',
                  }}>
                    {pinnedNotes.map(note => <NoteCard key={note.id} note={note} />)}
                  </div>
                </>
              )}
              <button
                onClick={() => navigate('/notes')}
                style={{
                  width: '100%', padding: '12px 0',
                  background: 'none', border: 'none', cursor: 'pointer',
                  fontSize: 13, color: 'var(--accent)', fontWeight: 600,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
                }}
              >
                Open Notes <ChevronRight size={14} />
              </button>
            </div>
          )}

          {/* ── TASKS PANEL ── */}
          {tab === 'tasks' && (
            <div>
              {openTasks.length === 0 ? (
                <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-tertiary)' }}>
                  <div style={{ fontSize: 32, marginBottom: 8 }}>🎉</div>
                  <p style={{ fontSize: 13 }}>All caught up!</p>
                </div>
              ) : (
                openTasks.map((task, i) => (
                  <div key={task.id}>
                    <TaskRow
                      task={task}
                      onToggle={async (t, isDone) => {
                        await db.tasks.update(t.id, { done: isDone })
                        if (isDone) {
                          setOpenTasks(prev => prev.filter(x => x.id !== t.id))
                        }
                      }}
                    />
                    {i < openTasks.length - 1 && <div className="divider" />}
                  </div>
                ))
              )}
              <button
                onClick={() => navigate('/tasks')}
                style={{
                  width: '100%', padding: '12px 0',
                  background: 'none', border: 'none', cursor: 'pointer',
                  fontSize: 13, color: 'var(--accent)', fontWeight: 600,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
                }}
              >
                Open Tasks <ChevronRight size={14} />
              </button>
            </div>
          )}

        </div>

      </div>

      {/* bottom breathing room */}
      <div style={{ height: 16 }} />
    </div>
  )
}
