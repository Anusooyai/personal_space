// src/pages/TasksPage.jsx  —  Stage 6: Full Task Lists
//
// Features:
//   ✅ Multiple named task lists with emoji + accent color
//   ✅ Create / rename / delete lists
//   ✅ Add tasks with optional due date
//   ✅ Round animated checkboxes (tick + strikethrough)
//   ✅ Due date badge (overdue = red, today = orange, future = accent)
//   ✅ Swipe-to-delete tasks (uses SwipeableRow)
//   ✅ Completed tasks collapse into a "Completed" section
//   ✅ List selector (horizontal scroll pill tabs)
//   ✅ All persisted in Dexie (IndexedDB)
//   ✅ Seeds demo data on first open

import React, {
  useEffect, useState, useCallback, useRef, useMemo,
} from 'react'
import {
  Plus, Trash2, Check, X, ChevronDown, CheckSquare,
  Calendar, MoreHorizontal, Edit2, Smile,
} from 'lucide-react'
import { db } from '../db/db'
import SwipeableRow from '../components/SwipeableRow'

// ─────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────
const LIST_COLORS = [
  '#007AFF', '#FF6B9D', '#34C759', '#FF9500',
  '#AF52DE', '#A78BFA', '#00C7BE', '#FF3B30',
]

const LIST_EMOJIS = [
  '📋','🎓','🛍️','🏠','💼','🎨','✈️','❤️',
  '⭐','🎵','🍜','📸','🏋️','💊','🌸','🌱',
]

function todayStr() {
  return new Date().toISOString().slice(0, 10)
}

function dueDateStatus(dateStr) {
  if (!dateStr) return null
  const today = todayStr()
  if (dateStr < today)  return 'overdue'
  if (dateStr === today) return 'today'
  return 'future'
}

function formatDueDate(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr + 'T00:00:00')
  const today = new Date(); today.setHours(0,0,0,0)
  const diff = Math.round((d - today) / 86400000)
  if (diff === 0)  return 'Today'
  if (diff === 1)  return 'Tomorrow'
  if (diff === -1) return 'Yesterday'
  if (diff < -1)   return `${Math.abs(diff)}d overdue`
  if (diff < 7)    return d.toLocaleDateString('en-IN', { weekday: 'short' })
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

// ─────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────

// ── Round animated checkbox ────────────────────────────────────
function RoundCheck({ checked, color, onChange }) {
  return (
    <button
      onClick={onChange}
      aria-label={checked ? 'Mark incomplete' : 'Mark complete'}
      style={{
        width: 24, height: 24, borderRadius: '50%', flexShrink: 0,
        border: checked ? 'none' : `2px solid ${color}55`,
        background: checked ? color : 'transparent',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: 'pointer',
        transition: 'all 220ms cubic-bezier(.4,0,.2,1)',
        transform: checked ? 'scale(1.05)' : 'scale(1)',
      }}
    >
      {checked && (
        <div style={{
          width: 6, height: 10,
          borderRight: '2.5px solid #fff',
          borderBottom: '2.5px solid #fff',
          transform: 'rotate(42deg) translate(-1px, -1px)',
        }} />
      )}
    </button>
  )
}

// ── Single task row ────────────────────────────────────────────
function TaskRow({ task, listColor, onToggle, onDelete, onEdit }) {
  const status = dueDateStatus(task.dueDate)
  const dateColor = status === 'overdue' ? '#FF3B30'
                  : status === 'today'   ? '#FF9500'
                  : listColor

  return (
    <SwipeableRow
      actions={[
        {
          label: 'Delete',
          color: '#FF3B30',
          icon: <Trash2 size={16} color="#fff" />,
          onClick: () => onDelete(task),
        },
      ]}
    >
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12,
        padding: '11px 16px',
        background: 'var(--bg-card)',
      }}>
        <RoundCheck
          checked={task.done}
          color={listColor}
          onChange={() => onToggle(task)}
        />

        <div style={{ flex: 1, minWidth: 0, cursor: 'pointer' }} onClick={() => onEdit(task)}>
          <span style={{
            fontSize: 15,
            color: task.done ? 'var(--text-tertiary)' : 'var(--text-primary)',
            textDecoration: task.done ? 'line-through' : 'none',
            transition: 'all 200ms',
            display: 'block',
            lineHeight: 1.4,
          }}>
            {task.text}
          </span>

          {task.dueDate && !task.done && (
            <span style={{
              fontSize: 11, fontWeight: 600, color: dateColor,
              display: 'flex', alignItems: 'center', gap: 3, marginTop: 3,
            }}>
              <Calendar size={10} />
              {formatDueDate(task.dueDate)}
            </span>
          )}
        </div>

        {/* Visible Delete button with min 44×44px touch target */}
        <button
          data-no-swipe="true"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            onDelete(task)
          }}
          aria-label="Delete task"
          title="Delete task"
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
        >
          <Trash2 size={16} />
        </button>
      </div>
    </SwipeableRow>
  )
}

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

// ── Add / Edit task modal (bottom sheet) ───────────────────────
function TaskModal({ initial, listColor, onSave, onClose }) {
  const [text, setText]       = useState(initial?.text    || '')
  const [dueDate, setDueDate] = useState(initial?.dueDate || '')
  const [error, setError]     = useState('')
  const inputRef = useRef(null)

  useEffect(() => { inputRef.current?.focus() }, [])

  function handleSave() {
    if (!text.trim()) return setError('Task text cannot be empty')
    onSave({ text: text.trim(), dueDate: dueDate || null })
  }

  const inputStyle = {
    width: '100%', padding: '11px 14px', borderRadius: 12,
    border: '1.5px solid var(--divider)', background: 'var(--bg-page)',
    color: 'var(--text-primary)', fontSize: 15,
    fontFamily: 'var(--font-sans)', outline: 'none',
    transition: 'border-color 150ms',
  }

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
          padding: '24px 20px 40px',
          display: 'flex', flexDirection: 'column', gap: 18,
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 className="title-serif" style={{ fontSize: 20 }}>
            {initial ? 'Edit Task' : 'New Task'}
          </h2>
          <button
            onClick={onClose}
            style={{
              background: 'var(--bg-header)', border: 'none', cursor: 'pointer',
              borderRadius: '50%', width: 32, height: 32,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <X size={16} color="var(--text-secondary)" />
          </button>
        </div>

        {/* Task text */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '.4px' }}>
            Task
          </span>
          <textarea
            ref={inputRef}
            value={text}
            onChange={e => { setText(e.target.value); setError('') }}
            placeholder="What needs to be done?"
            rows={2}
            style={{
              ...inputStyle,
              resize: 'none',
              lineHeight: 1.5,
              onFocus: e => e.target.style.borderColor = listColor,
              onBlur:  e => e.target.style.borderColor = 'var(--divider)',
            }}
            onFocus={e => e.target.style.borderColor = listColor}
            onBlur={e => e.target.style.borderColor = 'var(--divider)'}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSave() } }}
          />
        </div>

        {/* Due date */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '.4px' }}>
            Due date (optional)
          </span>
          <input
            type="date"
            value={dueDate}
            onChange={e => setDueDate(e.target.value)}
            style={inputStyle}
            onFocus={e => e.target.style.borderColor = listColor}
            onBlur={e => e.target.style.borderColor = 'var(--divider)'}
          />
          {dueDate && (
            <button
              onClick={() => setDueDate('')}
              style={{
                alignSelf: 'flex-start', background: 'none', border: 'none',
                cursor: 'pointer', fontSize: 12, color: 'var(--text-tertiary)',
                padding: 0, display: 'flex', alignItems: 'center', gap: 4,
              }}
            >
              <X size={11} /> Clear date
            </button>
          )}
        </div>

        {error && <p style={{ fontSize: 13, color: '#FF3B30', marginTop: -8 }}>{error}</p>}

        {/* Save */}
        <button
          onClick={handleSave}
          style={{
            width: '100%', padding: 14, borderRadius: 14, border: 'none', cursor: 'pointer',
            background: listColor, color: '#fff',
            fontSize: 16, fontWeight: 700, fontFamily: 'var(--font-sans)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            transition: 'transform 150ms', boxShadow: '0 4px 16px rgba(0,0,0,.15)',
          }}
          onMouseDown={e => e.currentTarget.style.transform = 'scale(.97)'}
          onMouseUp={e => e.currentTarget.style.transform = 'scale(1)'}
        >
          <Check size={18} />
          {initial ? 'Save Changes' : 'Add Task'}
        </button>
      </div>
    </div>
  )
}

// ── Create / Edit List modal ───────────────────────────────────
function ListModal({ initial, onSave, onClose }) {
  const [name,  setName]  = useState(initial?.name.replace(/^\S+\s/, '') || '')
  const [emoji, setEmoji] = useState(initial?.emoji || '📋')
  const [color, setColor] = useState(initial?.color || LIST_COLORS[0])
  const [error, setError] = useState('')
  const inputRef = useRef(null)

  useEffect(() => { inputRef.current?.focus() }, [])

  function handleSave() {
    if (!name.trim()) return setError('Give the list a name')
    onSave({ name: name.trim(), emoji, color })
  }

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
          padding: '24px 20px 40px',
          display: 'flex', flexDirection: 'column', gap: 18,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 className="title-serif" style={{ fontSize: 20 }}>
            {initial ? 'Edit List' : 'New List'}
          </h2>
          <button onClick={onClose} style={{ background: 'var(--bg-header)', border: 'none', cursor: 'pointer', borderRadius: '50%', width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <X size={16} color="var(--text-secondary)" />
          </button>
        </div>

        {/* Preview */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 52, height: 52, borderRadius: 16,
            background: color, display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 24, boxShadow: `0 4px 16px ${color}44`,
            transition: 'background 200ms',
          }}>
            {emoji}
          </div>
          <div>
            <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>
              {name || 'List name'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>New list</div>
          </div>
        </div>

        {/* Name */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '.4px' }}>List name</span>
          <input
            ref={inputRef}
            value={name}
            onChange={e => { setName(e.target.value); setError('') }}
            placeholder="e.g. College, Shopping…"
            style={{
              width: '100%', padding: '11px 14px', borderRadius: 12,
              border: '1.5px solid var(--divider)', background: 'var(--bg-page)',
              color: 'var(--text-primary)', fontSize: 15,
              fontFamily: 'var(--font-sans)', outline: 'none',
            }}
            onFocus={e => e.target.style.borderColor = color}
            onBlur={e => e.target.style.borderColor = 'var(--divider)'}
          />
        </div>

        {/* Emoji picker */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '.4px' }}>Emoji</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {LIST_EMOJIS.map(e => (
              <button
                key={e}
                onClick={() => setEmoji(e)}
                style={{
                  width: 38, height: 38, borderRadius: 10, border: 'none', cursor: 'pointer',
                  fontSize: 20, background: emoji === e ? color + '33' : 'var(--bg-page)',
                  outline: emoji === e ? `2px solid ${color}` : 'none',
                  transition: 'all 150ms',
                }}
              >
                {e}
              </button>
            ))}
          </div>
        </div>

        {/* Color picker */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '.4px' }}>Color</span>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {LIST_COLORS.map(c => (
              <button
                key={c}
                onClick={() => setColor(c)}
                style={{
                  width: 32, height: 32, borderRadius: '50%', border: 'none', cursor: 'pointer',
                  background: c,
                  outline: color === c ? `3px solid ${c}` : 'none',
                  outlineOffset: color === c ? 2 : 0,
                  transition: 'all 150ms',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                {color === c && <Check size={14} color="#fff" strokeWidth={3} />}
              </button>
            ))}
          </div>
        </div>

        {error && <p style={{ fontSize: 13, color: '#FF3B30' }}>{error}</p>}

        <button
          onClick={handleSave}
          style={{
            width: '100%', padding: 14, borderRadius: 14, border: 'none', cursor: 'pointer',
            background: color, color: '#fff',
            fontSize: 16, fontWeight: 700, fontFamily: 'var(--font-sans)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            transition: 'transform 150ms', boxShadow: `0 4px 16px ${color}44`,
          }}
          onMouseDown={e => e.currentTarget.style.transform = 'scale(.97)'}
          onMouseUp={e => e.currentTarget.style.transform = 'scale(1)'}
        >
          <Check size={18} />
          {initial ? 'Save List' : 'Create List'}
        </button>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// Main TasksPage
// ─────────────────────────────────────────────────────────────
export default function TasksPage() {
  const [lists,          setLists]          = useState([])
  const [tasks,          setTasks]          = useState([])
  const [activeListId,   setActiveListId]   = useState(null)
  const [loading,        setLoading]        = useState(true)
  const [showTaskModal,  setShowTaskModal]  = useState(false)
  const [showListModal,  setShowListModal]  = useState(false)
  const [editTask,       setEditTask]       = useState(null)
  const [editList,       setEditList]       = useState(null)
  const [showCompleted,  setShowCompleted]  = useState(false)
  const [listMenuId,     setListMenuId]     = useState(null)
  const [deleteTargetTask, setDeleteTargetTask] = useState(null)
  const [deleteTargetList, setDeleteTargetList] = useState(null)

  // ── Load from DB ─────────────────────────────────────────────
  const load = useCallback(async () => {
    const ls = await db.taskLists.orderBy('createdAt').toArray()
    const ts = await db.tasks.orderBy('createdAt').toArray()
    setLists(ls)
    setTasks(ts)

    // Auto-select first list
    setActiveListId(prev => {
      if (prev && ls.find(l => l.id === prev)) return prev
      return ls[0]?.id || null
    })
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  // Close list menu on outside click
  useEffect(() => {
    if (!listMenuId) return
    const handler = () => setListMenuId(null)
    document.addEventListener('click', handler)
    return () => document.removeEventListener('click', handler)
  }, [listMenuId])

  // ── Derived ──────────────────────────────────────────────────
  const activeList = useMemo(
    () => lists.find(l => l.id === activeListId) || null,
    [lists, activeListId]
  )

  const activeTasks = useMemo(
    () => tasks.filter(t => t.listId === activeListId),
    [tasks, activeListId]
  )

  const openTasks      = useMemo(() => activeTasks.filter(t => !t.done)
    .sort((a, b) => {
      // Overdue first, then by due date, then undated
      if (a.dueDate && !b.dueDate) return -1
      if (!a.dueDate && b.dueDate) return 1
      if (a.dueDate && b.dueDate)  return a.dueDate.localeCompare(b.dueDate)
      return 0
    }), [activeTasks])

  const doneTasks      = useMemo(() => activeTasks.filter(t => t.done), [activeTasks])
  const taskCountLabel = (id) => {
    const open = tasks.filter(t => t.listId === id && !t.done).length
    return open > 0 ? String(open) : ''
  }

  // ── Task CRUD ────────────────────────────────────────────────
  async function handleSaveTask({ text, dueDate }) {
    if (editTask) {
      await db.tasks.update(editTask.id, { text, dueDate })
    } else {
      let listId = activeListId
      // If no list exists yet, create a default list on demand
      if (!listId) {
        listId = 'tl_' + Date.now()
        await db.taskLists.add({
          id: listId,
          name: '📋 Tasks',
          emoji: '📋',
          color: '#007AFF',
          createdAt: Date.now(),
        })
        setActiveListId(listId)
      }
      const id = 'task_' + Date.now() + '_' + Math.random().toString(36).slice(2)
      await db.tasks.add({
        id,
        listId,
        text,
        done: false,
        dueDate,
        createdAt: Date.now(),
      })
    }
    setShowTaskModal(false)
    setEditTask(null)
    await load()
  }

  async function handleToggleTask(task) {
    await db.tasks.update(task.id, { done: !task.done })
    await load()
  }

  async function handleConfirmDeleteTask() {
    if (!deleteTargetTask) return
    await db.tasks.delete(deleteTargetTask.id)
    setDeleteTargetTask(null)
    await load()
  }

  function handleDeleteTask(task) {
    setDeleteTargetTask(task)
  }

  function openEditTask(task) {
    setEditTask(task)
    setShowTaskModal(true)
  }

  // ── List CRUD ────────────────────────────────────────────────
  async function handleSaveList({ name, emoji, color }) {
    if (editList) {
      await db.taskLists.update(editList.id, { name: `${emoji} ${name}`, emoji, color })
    } else {
      const id = 'tl_' + Date.now()
      await db.taskLists.add({ id, name: `${emoji} ${name}`, emoji, color, createdAt: Date.now() })
      setActiveListId(id)
    }
    setShowListModal(false)
    setEditList(null)
    await load()
  }

  async function handleConfirmDeleteList() {
    if (!deleteTargetList) return
    // Delete list + all its tasks
    await db.tasks.where('listId').equals(deleteTargetList.id).delete()
    await db.taskLists.delete(deleteTargetList.id)
    setDeleteTargetList(null)
    await load()
  }

  function promptDeleteList(list) {
    setDeleteTargetList(list)
    setListMenuId(null)
  }

  function openEditList(list) {
    setEditList(list)
    setShowListModal(true)
    setListMenuId(null)
  }

  // ─────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="page-content" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div style={{ fontSize: 40 }}>✅</div>
      </div>
    )
  }

  const listColor = activeList?.color || 'var(--accent)'

  return (
    <div className="page-content page-enter" style={{ paddingBottom: 100 }}>

      {/* ── HEADER ───────────────────────────────────────────── */}
      <div style={{ padding: '52px 20px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <p style={{ fontSize: 12, color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)', marginBottom: 4, letterSpacing: '.3px' }}>
            {openTasks.length} task{openTasks.length !== 1 ? 's' : ''} remaining
          </p>
          <h1 className="title-serif" style={{ fontSize: 28, lineHeight: 1.1 }}>
            My Tasks ✅
          </h1>
        </div>
        <button
          id="btn-new-list"
          onClick={() => { setEditList(null); setShowListModal(true) }}
          style={{
            background: 'var(--bg-card)', border: '1px solid var(--divider)',
            borderRadius: 12, padding: '8px 14px', cursor: 'pointer',
            display: 'flex', alignItems: 'center', gap: 6,
            fontSize: 13, color: 'var(--text-secondary)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <Plus size={14} /> New List
        </button>
      </div>

      {/* ── LIST SELECTOR (horizontal scroll tabs) ───────────── */}
      {lists.length === 0 ? (
        <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-tertiary)' }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>📋</div>
          <p style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>No lists yet</p>
          <p style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>Tap "New List" or add a task below to get started</p>
          <button
            onClick={() => { setEditTask(null); setShowTaskModal(true) }}
            style={{
              marginTop: 16,
              background: 'var(--accent)', color: 'var(--accent-text)',
              border: 'none', borderRadius: 12, padding: '10px 18px',
              fontSize: 14, fontWeight: 600, cursor: 'pointer',
            }}
          >
            + Add First Task
          </button>
        </div>
      ) : (
        <>
          <div style={{
            display: 'flex', gap: 10, overflowX: 'auto', padding: '0 20px 16px',
            scrollbarWidth: 'none',
          }}>
            {lists.map(list => {
              const isActive = list.id === activeListId
              const count = taskCountLabel(list.id)
              return (
                <button
                  key={list.id}
                  onClick={() => setActiveListId(list.id)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    padding: '8px 14px', borderRadius: 99, border: 'none', cursor: 'pointer',
                    background: isActive ? list.color : 'var(--bg-card)',
                    color: isActive ? '#fff' : 'var(--text-secondary)',
                    fontWeight: isActive ? 700 : 400,
                    fontSize: 13, flexShrink: 0,
                    boxShadow: isActive ? `0 4px 14px ${list.color}44` : 'var(--shadow-card)',
                    transition: 'all 200ms',
                    fontFamily: 'var(--font-sans)',
                  }}
                >
                  <span style={{ fontSize: 16 }}>{list.emoji}</span>
                  {list.name.replace(/^\S+\s/, '')}
                  {count && (
                    <span style={{
                      background: isActive ? 'rgba(255,255,255,.3)' : list.color + '22',
                      color: isActive ? '#fff' : list.color,
                      borderRadius: 99, padding: '1px 7px',
                      fontSize: 11, fontWeight: 700,
                    }}>
                      {count}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {/* ── ACTIVE LIST DETAIL ──────────────────────────── */}
          {activeList && (
            <div style={{ padding: '0 16px' }}>

              {/* List title + options */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: 12,
                marginBottom: 16, position: 'relative',
              }}>
                <div style={{
                  width: 44, height: 44, borderRadius: 14,
                  background: activeList.color,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 22, boxShadow: `0 4px 16px ${activeList.color}44`,
                }}>
                  {activeList.emoji}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>
                    {activeList.name.replace(/^\S+\s/, '')}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                    {openTasks.length} remaining · {doneTasks.length} done
                  </div>
                </div>

                {/* ⋯ menu */}
                <button
                  onClick={e => { e.stopPropagation(); setListMenuId(v => v === activeList.id ? null : activeList.id) }}
                  aria-label="List options"
                  style={{ background: 'var(--bg-header)', border: 'none', cursor: 'pointer', borderRadius: 12, minWidth: 44, minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <MoreHorizontal size={18} color="var(--text-secondary)" />
                </button>

                {listMenuId === activeList.id && (
                  <div
                    onClick={e => e.stopPropagation()}
                    style={{
                      position: 'absolute', right: 0, top: 48, zIndex: 50,
                      background: 'var(--bg-card)', borderRadius: 14,
                      boxShadow: 'var(--shadow-float)', overflow: 'hidden',
                      minWidth: 160, border: '1px solid var(--divider)',
                    }}
                  >
                    <button
                      onClick={() => openEditList(activeList)}
                      style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '12px 16px', minHeight: 44, textAlign: 'left', border: 'none', background: 'none', cursor: 'pointer', fontSize: 14, color: 'var(--text-primary)' }}
                    >
                      <Edit2 size={14} color="var(--text-secondary)" /> Edit List
                    </button>
                    <div style={{ height: 1, background: 'var(--divider)' }} />
                    <button
                      onClick={() => promptDeleteList(activeList)}
                      style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '12px 16px', minHeight: 44, textAlign: 'left', border: 'none', background: 'none', cursor: 'pointer', fontSize: 14, color: '#FF3B30' }}
                    >
                      <Trash2 size={14} color="#FF3B30" /> Delete List
                    </button>
                  </div>
                )}
              </div>

              {/* ── OPEN TASKS ─────────────────────────────── */}
              <div style={{ background: 'var(--bg-card)', borderRadius: 20, overflow: 'hidden', boxShadow: 'var(--shadow-card)', marginBottom: 12 }}>
                {openTasks.length === 0 ? (
                  <div style={{ padding: '32px 20px', textAlign: 'center', color: 'var(--text-tertiary)' }}>
                    <div style={{ fontSize: 36, marginBottom: 8 }}>🎉</div>
                    <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>All done!</p>
                    <p style={{ fontSize: 12, marginTop: 4 }}>Tap + to add a new task</p>
                  </div>
                ) : (
                  openTasks.map((task, i) => (
                    <div key={task.id}>
                      <TaskRow
                        task={task}
                        listColor={listColor}
                        onToggle={handleToggleTask}
                        onDelete={handleDeleteTask}
                        onEdit={openEditTask}
                      />
                      {i < openTasks.length - 1 && (
                        <div style={{ height: 1, background: 'var(--divider)', marginLeft: 52 }} />
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* ── COMPLETED SECTION ──────────────────────── */}
              {doneTasks.length > 0 && (
                <div style={{ background: 'var(--bg-card)', borderRadius: 20, overflow: 'hidden', boxShadow: 'var(--shadow-card)' }}>
                  <button
                    onClick={() => setShowCompleted(v => !v)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 8,
                      width: '100%', padding: '14px 16px',
                      background: 'none', border: 'none', cursor: 'pointer',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <CheckSquare size={15} color="var(--text-tertiary)" />
                      Completed ({doneTasks.length})
                    </span>
                    <ChevronDown
                      size={16}
                      color="var(--text-tertiary)"
                      style={{ transform: showCompleted ? 'rotate(180deg)' : 'none', transition: 'transform 250ms' }}
                    />
                  </button>

                  {showCompleted && (
                    <div style={{ borderTop: '1px solid var(--divider)', animation: 'fadeIn 200ms ease both' }}>
                      {doneTasks.map((task, i) => (
                        <div key={task.id}>
                          <TaskRow
                            task={task}
                            listColor={listColor}
                            onToggle={handleToggleTask}
                            onDelete={handleDeleteTask}
                            onEdit={openEditTask}
                          />
                          {i < doneTasks.length - 1 && (
                            <div style={{ height: 1, background: 'var(--divider)', marginLeft: 52 }} />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ── FAB ──────────────────────────────────────────────── */}
      {activeList && (
        <button
          id="btn-add-task"
          className="fab bounce-on-click"
          onClick={() => { setEditTask(null); setShowTaskModal(true) }}
          style={{
            position: 'fixed', bottom: 82, right: 20, zIndex: 50,
            background: listColor,
            boxShadow: `0 6px 24px ${listColor}55`,
          }}
          aria-label="Add task"
        >
          <Plus size={26} color="#fff" strokeWidth={2.5} />
        </button>
      )}

      {/* ── MODALS ───────────────────────────────────────────── */}
      {showTaskModal && (
        <TaskModal
          initial={editTask}
          listColor={listColor}
          onSave={handleSaveTask}
          onClose={() => { setShowTaskModal(false); setEditTask(null) }}
        />
      )}

      {showListModal && (
        <ListModal
          initial={editList}
          onSave={handleSaveList}
          onClose={() => { setShowListModal(false); setEditList(null) }}
        />
      )}

      {/* Task delete confirm dialog */}
      {deleteTargetTask && (
        <ConfirmDialog
          message={`Delete task "${deleteTargetTask.text}"? This cannot be undone.`}
          confirmLabel="Delete"
          onConfirm={handleConfirmDeleteTask}
          onCancel={() => setDeleteTargetTask(null)}
        />
      )}

      {/* List delete confirm dialog */}
      {deleteTargetList && (
        <ConfirmDialog
          message={`Delete list "${deleteTargetList.name.replace(/^\S+\s/, '')}"? All ${activeTasks.length} task${activeTasks.length !== 1 ? 's' : ''} inside will also be permanently deleted.`}
          confirmLabel="Delete List"
          onConfirm={handleConfirmDeleteList}
          onCancel={() => setDeleteTargetList(null)}
        />
      )}
    </div>
  )
}
