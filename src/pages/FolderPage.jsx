// src/pages/FolderPage.jsx
// Shows all notes inside a folder, grouped under:
//   📌 Pinned  |  Today  |  Previous 7 Days  |  Earlier
//
// Also handles the virtual "all" folder and "deleted" folder.
// Swipe left on a row → reveal pin and delete buttons.
// Tap the search icon to filter by title/preview.

import React, { useEffect, useState, useCallback, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ChevronLeft, Search, Plus, Pin, Trash2, X, RotateCcw, MoreHorizontal } from 'lucide-react'
import {
  db,
  getNotesInFolder, getAllNotes, getDeletedNotes,
  softDeleteNote, permanentDeleteNote, restoreNote, togglePin, createNote,
} from '../db/db'
import SwipeableRow from '../components/SwipeableRow'

// ── Format updatedAt timestamps for the note row ──────────────
function formatTime(ts) {
  const now = new Date()
  const d = new Date(ts)
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const weekStart  = new Date(todayStart - 6 * 24 * 60 * 60 * 1000)

  if (d >= todayStart) {
    // Show time e.g. "11:30 PM"
    return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
  } else if (d >= weekStart) {
    // Show day name e.g. "Monday"
    return d.toLocaleDateString('en-IN', { weekday: 'long' })
  } else {
    // Show date e.g. "Oct 22"
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  }
}

// ── Group notes into sections ─────────────────────────────────
function groupNotes(notes) {
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const weekStart  = new Date(todayStart - 6 * 24 * 60 * 60 * 1000)

  const pinned  = notes.filter(n => n.pinned)
  const unpinned = notes.filter(n => !n.pinned)

  const today   = unpinned.filter(n => new Date(n.updatedAt) >= todayStart)
  const week    = unpinned.filter(n => new Date(n.updatedAt) < todayStart && new Date(n.updatedAt) >= weekStart)
  const earlier = unpinned.filter(n => new Date(n.updatedAt) < weekStart)

  return { pinned, today, week, earlier }
}

// ── A single note row ─────────────────────────────────────────
function NoteRow({ note, onPress, onPin, onDelete, isDeleted }) {
  const [showMenu, setShowMenu] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!showMenu) return
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowMenu(false)
      }
    }
    document.addEventListener('pointerdown', handler)
    return () => document.removeEventListener('pointerdown', handler)
  }, [showMenu])

  const actions = isDeleted
    ? [
        { label: 'Restore', color: '#34C759', icon: <RotateCcw size={16} color="#fff" />, onClick: onPin /* reused for restore */ },
        { label: 'Delete',  color: '#FF3B30', icon: <Trash2 size={16} color="#fff" />,   onClick: onDelete },
      ]
    : [
        { label: note.pinned ? 'Unpin' : 'Pin', color: 'var(--accent)', icon: <Pin size={16} color="var(--accent-text)" />, onClick: onPin },
        { label: 'Delete', color: '#FF3B30', icon: <Trash2 size={16} color="#fff" />, onClick: onDelete },
      ]

  return (
    <SwipeableRow actions={actions}>
      <div
        onClick={onPress}
        style={{
          padding: '11px 16px',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          position: 'relative',
        }}
      >
        {/* Pin indicator */}
        {note.pinned && (
          <Pin size={14} color="var(--accent)" style={{ flexShrink: 0 }} />
        )}

        <div style={{ flex: 1, minWidth: 0 }}>
          {/* Title + time on same line */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
            <span
              style={{
                fontSize: 15, fontWeight: 600,
                color: 'var(--text-primary)',
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                flex: 1,
              }}
            >
              {note.title || 'New Note'}
            </span>
            <span style={{ fontSize: 12, color: 'var(--text-tertiary)', flexShrink: 0 }}>
              {formatTime(note.updatedAt)}
            </span>
          </div>

          {/* Preview text — one line */}
          <p
            style={{
              fontSize: 13, color: 'var(--text-secondary)',
              marginTop: 2,
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}
          >
            {note.preview || 'No additional text'}
          </p>
        </div>

        {/* Visible "..." options button with min 44×44px touch target */}
        <button
          data-no-swipe="true"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            setShowMenu(v => !v)
          }}
          aria-label="Note options"
          title="Note options"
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
            borderRadius: 10,
            flexShrink: 0,
            marginRight: -4,
          }}
        >
          <MoreHorizontal size={18} />
        </button>

        {/* In-row popup menu */}
        {showMenu && (
          <div
            ref={menuRef}
            data-no-swipe="true"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              right: 14,
              top: 46,
              zIndex: 100,
              background: 'var(--bg-card)',
              borderRadius: 14,
              boxShadow: 'var(--shadow-float)',
              overflow: 'hidden',
              minWidth: 160,
              border: '1px solid var(--divider)',
            }}
          >
            {!isDeleted ? (
              <>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    setShowMenu(false)
                    onPin()
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    width: '100%',
                    padding: '12px 16px',
                    minHeight: 44,
                    textAlign: 'left',
                    border: 'none',
                    background: 'none',
                    cursor: 'pointer',
                    fontSize: 14,
                    color: 'var(--text-primary)',
                  }}
                >
                  <Pin size={16} color="var(--accent)" />
                  {note.pinned ? 'Unpin Note' : 'Pin Note'}
                </button>
                <div style={{ height: 1, background: 'var(--divider)' }} />
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    setShowMenu(false)
                    onDelete()
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    width: '100%',
                    padding: '12px 16px',
                    minHeight: 44,
                    textAlign: 'left',
                    border: 'none',
                    background: 'none',
                    cursor: 'pointer',
                    fontSize: 14,
                    color: '#FF3B30',
                  }}
                >
                  <Trash2 size={16} color="#FF3B30" />
                  Move to Trash
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    setShowMenu(false)
                    onPin()
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    width: '100%',
                    padding: '12px 16px',
                    minHeight: 44,
                    textAlign: 'left',
                    border: 'none',
                    background: 'none',
                    cursor: 'pointer',
                    fontSize: 14,
                    color: '#34C759',
                  }}
                >
                  <RotateCcw size={16} color="#34C759" />
                  Restore Note
                </button>
                <div style={{ height: 1, background: 'var(--divider)' }} />
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    setShowMenu(false)
                    onDelete()
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    width: '100%',
                    padding: '12px 16px',
                    minHeight: 44,
                    textAlign: 'left',
                    border: 'none',
                    background: 'none',
                    cursor: 'pointer',
                    fontSize: 14,
                    color: '#FF3B30',
                  }}
                >
                  <Trash2 size={16} color="#FF3B30" />
                  Delete Forever
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </SwipeableRow>
  )
}

// ── Section group header ──────────────────────────────────────
function GroupHeader({ label }) {
  return (
    <p style={{
      fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)',
      textTransform: 'uppercase', letterSpacing: '.6px',
      padding: '14px 20px 6px',
    }}>
      {label}
    </p>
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

// ── Main FolderPage ───────────────────────────────────────────
export default function FolderPage() {
  const { folderId } = useParams()    // from URL: /notes/folder/:folderId
  const navigate     = useNavigate()

  const isAll     = folderId === 'all'
  const isDeleted = folderId === 'deleted'

  const [folder,      setFolder]      = useState(null)
  const [notes,       setNotes]       = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [showSearch,  setShowSearch]  = useState(false)
  const [deleteTarget,setDeleteTarget]= useState(null) // { id, isPermanent }
  const [showEmptyTrashConfirm, setShowEmptyTrashConfirm] = useState(false)

  // ── Load folder info + notes ──────────────────────────────
  const loadData = useCallback(async () => {
    if (isAll) {
      setFolder({ name: 'All Notes', emoji: '📋' })
      setNotes(await getAllNotes())
    } else if (isDeleted) {
      setFolder({ name: 'Recently Deleted', emoji: '🗑️' })
      setNotes(await getDeletedNotes())
    } else {
      const f = await db.folders.get(folderId)
      setFolder(f)
      setNotes(await getNotesInFolder(folderId))
    }
  }, [folderId, isAll, isDeleted])

  useEffect(() => { loadData() }, [loadData])

  // ── Filter by search ──────────────────────────────────────
  const displayNotes = searchQuery
    ? notes.filter(n =>
        (n.title  || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (n.preview|| '').toLowerCase().includes(searchQuery.toLowerCase())
      )
    : notes

  // ── Grouped view (only for non-deleted) ───────────────────
  const groups = isDeleted
    ? null
    : groupNotes(displayNotes)

  // ── Handlers ─────────────────────────────────────────────
  const handleNewNote = async () => {
    if (isDeleted) return
    const targetFolder = isAll ? (await db.folders.orderBy('sortOrder').first())?.id : folderId
    const id = await createNote(targetFolder)
    navigate(`/notes/editor/${id}?from=${folderId}`)
  }

  const handlePin = async (note) => {
    await togglePin(note.id)
    loadData()
  }

  const handleDeletePress = (note) => {
    setDeleteTarget({ id: note.id, isPermanent: isDeleted })
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    if (deleteTarget.isPermanent) {
      await permanentDeleteNote(deleteTarget.id)
    } else {
      await softDeleteNote(deleteTarget.id)
    }
    setDeleteTarget(null)
    loadData()
  }

  const handleRestore = async (note) => {
    await restoreNote(note.id)
    loadData()
  }

  const handleEmptyTrash = async () => {
    const deletedNotes = await getDeletedNotes()
    for (const n of deletedNotes) {
      await permanentDeleteNote(n.id)
    }
    setShowEmptyTrashConfirm(false)
    loadData()
  }

  // ── Render a flat list of note rows ──────────────────────
  const renderNotes = (noteList) =>
    noteList.map((note, i) => (
      <React.Fragment key={note.id}>
        <NoteRow
          note={note}
          isDeleted={isDeleted}
          onPress={() => !isDeleted && navigate(`/notes/editor/${note.id}?from=${folderId}`)}
          onPin={() => isDeleted ? handleRestore(note) : handlePin(note)}
          onDelete={() => handleDeletePress(note)}
        />
        {i < noteList.length - 1 && (
          <div className="divider" style={{ marginLeft: 16 }} />
        )}
      </React.Fragment>
    ))

  const folderDisplayName = folder
    ? (folder.name || '').replace(/^\S+\s/, '') || folder.name
    : '…'

  return (
    <div className="page-content page-enter" style={{ paddingBottom: 80 }}>

      {/* ── Top bar ──────────────────────────────────────── */}
      <div style={{
        position: 'sticky', top: 0, zIndex: 50,
        background: 'var(--bg-page)',
        paddingTop: 'env(safe-area-inset-top)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', padding: '12px 8px 4px', gap: 4 }}>
          {/* Back to Notes folder list */}
          <button
            onClick={() => navigate('/notes')}
            style={{
              display: 'flex', alignItems: 'center', gap: 2,
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--accent)', fontSize: 16, fontWeight: 500,
              padding: '6px 8px',
            }}
          >
            <ChevronLeft size={20} color="var(--accent)" strokeWidth={2.5} />
            Notes
          </button>
          <div style={{ flex: 1 }} />
          {/* Empty Trash button (in Recently Deleted) */}
          {isDeleted && notes.length > 0 && (
            <button
              id="btn-empty-trash"
              onClick={() => setShowEmptyTrashConfirm(true)}
              style={{
                background: '#FF3B301A',
                border: 'none',
                cursor: 'pointer',
                color: '#FF3B30',
                fontSize: 13,
                fontWeight: 600,
                padding: '6px 12px',
                borderRadius: 10,
                minHeight: 44,
                display: 'flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              <Trash2 size={15} />
              Empty Trash
            </button>
          )}
          {/* Search toggle */}
          {!isDeleted && (
            <button
              onClick={() => setShowSearch(v => !v)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: showSearch ? 'var(--accent)' : 'var(--text-secondary)', padding: 8 }}
              aria-label="Toggle search"
            >
              <Search size={20} />
            </button>
          )}
          {/* New note */}
          {!isDeleted && (
            <button
              id="btn-new-note"
              onClick={handleNewNote}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: 'var(--accent)', padding: 8,
              }}
              aria-label="New note"
            >
              <Plus size={22} strokeWidth={2.2} />
            </button>
          )}
        </div>

        {/* Large folder title */}
        <h1 className="title-serif" style={{ fontSize: 28, padding: '0 20px 8px' }}>
          {folder?.emoji} {folderDisplayName}
        </h1>

        {/* Search bar (shows when toggled) */}
        {showSearch && (
          <div style={{ padding: '0 16px 10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg-header)', borderRadius: 12, padding: '9px 14px' }}>
              <Search size={15} color="var(--text-tertiary)" />
              <input
                id="note-search-input"
                autoFocus
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search notes…"
                style={{ flex: 1, background: 'none', border: 'none', outline: 'none', fontSize: 14, color: 'var(--text-primary)', fontFamily: 'var(--font-sans)' }}
              />
              {searchQuery && <button onClick={() => setSearchQuery('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)' }}><X size={14} /></button>}
            </div>
          </div>
        )}
      </div>

      {/* ── Notes list ───────────────────────────────────── */}
      {displayNotes.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-tertiary)', display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
          <span style={{ fontSize: 40 }}>{isDeleted ? '🗑️' : '📝'}</span>
          <p style={{ fontSize: 15 }}>
            {isDeleted ? 'Recently deleted notes show here for 30 days.' : 'No notes yet. Tap + to write your first one!'}
          </p>
        </div>
      ) : isDeleted ? (
        // Deleted: flat list, no grouping
        <div className="card" style={{ margin: '0 16px', overflow: 'hidden' }}>
          {renderNotes(displayNotes)}
        </div>
      ) : searchQuery ? (
        // Search results: flat list
        <div className="card" style={{ margin: '0 16px', overflow: 'hidden' }}>
          {renderNotes(displayNotes)}
        </div>
      ) : (
        // Grouped list
        <>
          {groups.pinned.length > 0 && (
            <>
              <GroupHeader label="📌 Pinned" />
              <div className="card" style={{ margin: '0 16px', overflow: 'hidden' }}>
                {renderNotes(groups.pinned)}
              </div>
            </>
          )}
          {groups.today.length > 0 && (
            <>
              <GroupHeader label="Today" />
              <div className="card" style={{ margin: '0 16px', overflow: 'hidden' }}>
                {renderNotes(groups.today)}
              </div>
            </>
          )}
          {groups.week.length > 0 && (
            <>
              <GroupHeader label="Previous 7 Days" />
              <div className="card" style={{ margin: '0 16px', overflow: 'hidden' }}>
                {renderNotes(groups.week)}
              </div>
            </>
          )}
          {groups.earlier.length > 0 && (
            <>
              <GroupHeader label="Earlier" />
              <div className="card" style={{ margin: '0 16px', overflow: 'hidden' }}>
                {renderNotes(groups.earlier)}
              </div>
            </>
          )}
        </>
      )}

      {/* Confirm delete dialog */}
      {deleteTarget && (
        <ConfirmDialog
          message={deleteTarget.isPermanent
            ? 'Permanently delete this note? It cannot be recovered.'
            : 'Move this note to Recently Deleted? It will be kept for 30 days.'}
          confirmLabel={deleteTarget.isPermanent ? 'Delete Forever' : 'Delete'}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {/* Confirm Empty Trash dialog */}
      {showEmptyTrashConfirm && (
        <ConfirmDialog
          message={`Permanently delete all ${notes.length} note${notes.length !== 1 ? 's' : ''} in Recently Deleted? This cannot be recovered.`}
          confirmLabel="Empty Trash"
          onConfirm={handleEmptyTrash}
          onCancel={() => setShowEmptyTrashConfirm(false)}
        />
      )}
    </div>
  )
}
