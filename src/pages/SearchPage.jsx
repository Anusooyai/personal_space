// src/pages/SearchPage.jsx  —  Stage 7: Global Search
//
// Searches across:
//   ✅ Notes (title + preview)
//   ✅ Tasks (text)
//   ✅ Transactions (description + category)
// Results grouped by type with instant filtering as you type.

import React, { useState, useMemo, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, X, StickyNote, CheckSquare, Wallet, ChevronRight } from 'lucide-react'
import { db } from '../db/db'

function timeAgo(ts) {
  const diff = Date.now() - ts
  const mins = Math.floor(diff / 60000)
  if (mins < 1)  return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24)  return `${hrs}h ago`
  return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

function Highlight({ text, query }) {
  if (!query || !text) return <span>{text}</span>
  const idx = text.toLowerCase().indexOf(query.toLowerCase())
  if (idx === -1) return <span>{text}</span>
  return (
    <span>
      {text.slice(0, idx)}
      <mark style={{ background: 'var(--accent)', color: 'var(--accent-text)', borderRadius: 3, padding: '0 2px' }}>
        {text.slice(idx, idx + query.length)}
      </mark>
      {text.slice(idx + query.length)}
    </span>
  )
}

function ResultGroup({ icon, label, color, children }) {
  if (!children || (Array.isArray(children) && children.length === 0)) return null
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 4px', marginBottom: 6 }}>
        {React.cloneElement(icon, { size: 13, color })}
        <span style={{ fontSize: 11, fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '.5px' }}>
          {label}
        </span>
      </div>
      <div style={{ background: 'var(--bg-card)', borderRadius: 16, overflow: 'hidden', boxShadow: 'var(--shadow-card)' }}>
        {children}
      </div>
    </div>
  )
}

export default function SearchPage() {
  const navigate = useNavigate()
  const [query, setQuery]   = useState('')
  const [notes, setNotes]   = useState([])
  const [tasks, setTasks]   = useState([])
  const [txs, setTxs]       = useState([])
  const inputRef = useRef(null)

  useEffect(() => { inputRef.current?.focus() }, [])

  // Load all data once
  useEffect(() => {
    db.notes.filter(n => !n.deleted).toArray().then(setNotes)
    db.tasks.toArray().then(setTasks)
    db.transactions.toArray().then(setTxs)
  }, [])

  const q = query.trim().toLowerCase()

  const matchedNotes = useMemo(() =>
    q ? notes.filter(n =>
      n.title?.toLowerCase().includes(q) ||
      n.preview?.toLowerCase().includes(q)
    ).slice(0, 8) : [],
    [notes, q]
  )

  const matchedTasks = useMemo(() =>
    q ? tasks.filter(t => t.text?.toLowerCase().includes(q)).slice(0, 8) : [],
    [tasks, q]
  )

  const matchedTxs = useMemo(() =>
    q ? txs.filter(t =>
      t.description?.toLowerCase().includes(q) ||
      t.category?.toLowerCase().includes(q)
    ).slice(0, 8) : [],
    [txs, q]
  )

  const totalResults = matchedNotes.length + matchedTasks.length + matchedTxs.length

  return (
    <div className="page-content page-enter" style={{ paddingBottom: 100 }}>

      {/* ── HEADER + SEARCH BAR ──────────────────────────── */}
      <div style={{ padding: '52px 16px 16px' }}>
        <h1 className="title-serif" style={{ fontSize: 28, marginBottom: 16 }}>Search 🔍</h1>

        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          background: 'var(--bg-card)', borderRadius: 16,
          padding: '12px 16px',
          boxShadow: 'var(--shadow-card)',
          border: '2px solid var(--accent)',
        }}>
          <Search size={18} color="var(--accent)" style={{ flexShrink: 0 }} />
          <input
            ref={inputRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search notes, tasks, transactions…"
            style={{
              flex: 1, border: 'none', background: 'transparent',
              fontSize: 16, color: 'var(--text-primary)',
              fontFamily: 'var(--font-sans)', outline: 'none',
            }}
          />
          {query && (
            <button
              onClick={() => { setQuery(''); inputRef.current?.focus() }}
              style={{ background: 'var(--bg-header)', border: 'none', cursor: 'pointer', borderRadius: '50%', width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
            >
              <X size={13} color="var(--text-secondary)" />
            </button>
          )}
        </div>

        {q && (
          <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 10, marginLeft: 2 }}>
            {totalResults} result{totalResults !== 1 ? 's' : ''} for "{query}"
          </p>
        )}
      </div>

      {/* ── EMPTY STATE ──────────────────────────────────── */}
      {!q && (
        <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-tertiary)' }}>
          <div style={{ fontSize: 52, marginBottom: 12 }}>🔍</div>
          <p style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
            Search everything
          </p>
          <p style={{ fontSize: 13, lineHeight: 1.6 }}>
            Notes, tasks, and transactions —<br />all in one place.
          </p>
        </div>
      )}

      {/* ── NO RESULTS ───────────────────────────────────── */}
      {q && totalResults === 0 && (
        <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-tertiary)' }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>😶</div>
          <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-secondary)' }}>Nothing found</p>
          <p style={{ fontSize: 13, marginTop: 4 }}>Try a different keyword</p>
        </div>
      )}

      {/* ── RESULTS ──────────────────────────────────────── */}
      {q && totalResults > 0 && (
        <div style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 20 }}>

          {/* Notes */}
          <ResultGroup icon={<StickyNote />} label="Notes" color="var(--accent)">
            {matchedNotes.map((note, i) => (
              <div key={note.id}>
                <div
                  onClick={() => navigate(`/notes/editor/${note.id}?from=search`)}
                  style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', cursor: 'pointer' }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 2 }}>
                      <Highlight text={note.title || 'Untitled'} query={query} />
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      <Highlight text={note.preview} query={query} />
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2, fontFamily: 'var(--font-mono)' }}>
                      {timeAgo(note.updatedAt)}
                    </div>
                  </div>
                  <ChevronRight size={14} color="var(--text-tertiary)" />
                </div>
                {i < matchedNotes.length - 1 && <div style={{ height: 1, background: 'var(--divider)', marginLeft: 16 }} />}
              </div>
            ))}
          </ResultGroup>

          {/* Tasks */}
          <ResultGroup icon={<CheckSquare />} label="Tasks" color="#007AFF">
            {matchedTasks.map((task, i) => (
              <div key={task.id}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px' }}>
                  <div style={{
                    width: 20, height: 20, borderRadius: '50%', flexShrink: 0,
                    border: task.done ? 'none' : '2px solid var(--divider)',
                    background: task.done ? '#007AFF' : 'transparent',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    {task.done && <div style={{ width: 5, height: 8, borderRight: '2px solid #fff', borderBottom: '2px solid #fff', transform: 'rotate(42deg) translate(-1px,-1px)' }} />}
                  </div>
                  <span style={{
                    flex: 1, fontSize: 14,
                    color: task.done ? 'var(--text-tertiary)' : 'var(--text-primary)',
                    textDecoration: task.done ? 'line-through' : 'none',
                  }}>
                    <Highlight text={task.text} query={query} />
                  </span>
                  {task.dueDate && (
                    <span style={{ fontSize: 11, color: 'var(--text-tertiary)', flexShrink: 0 }}>
                      {task.dueDate}
                    </span>
                  )}
                </div>
                {i < matchedTasks.length - 1 && <div style={{ height: 1, background: 'var(--divider)', marginLeft: 16 }} />}
              </div>
            ))}
          </ResultGroup>

          {/* Transactions */}
          <ResultGroup icon={<Wallet />} label="Transactions" color="#34C759">
            {matchedTxs.map((tx, i) => (
              <div key={tx.id}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, color: 'var(--text-primary)', fontWeight: 500 }}>
                      <Highlight text={tx.description} query={query} />
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 1 }}>
                      <Highlight text={tx.category} query={query} /> · {tx.date}
                    </div>
                  </div>
                  <span style={{
                    fontSize: 14, fontWeight: 700, flexShrink: 0,
                    color: tx.type === 'income' ? '#34C759' : 'var(--text-primary)',
                  }}>
                    {tx.type === 'income' ? '+' : '−'}₹{Number(tx.amount).toLocaleString('en-IN')}
                  </span>
                </div>
                {i < matchedTxs.length - 1 && <div style={{ height: 1, background: 'var(--divider)', marginLeft: 16 }} />}
              </div>
            ))}
          </ResultGroup>

        </div>
      )}
    </div>
  )
}
