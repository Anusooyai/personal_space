// src/pages/NotesPage.jsx
// Shows the list of folders (like the first screen in Apple Notes).
// Tap a folder → goes to FolderPage.
// Tap "+" → create a new folder.
// Tap a folder's "..." → rename or delete it.

import React, { useEffect, useState, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { Plus, ChevronRight, Search, Folder, Trash2, MoreHorizontal, Check, X } from 'lucide-react'
import { db, createFolder, renameFolder, deleteFolderSafely } from '../db/db'

// ── Emoji list for the picker when creating/editing folders ───
const EMOJI_OPTIONS = ['📓','🎓','💡','📖','🛍️','🌱','🏠','💼','🎨','✈️','❤️','⭐','🎵','🍜','📸','🏋️','💊','🌸']

// ── A single folder row ───────────────────────────────────────
function FolderRow({ folder, noteCount, onPress, onEdit, onDelete, canDelete = true }) {
  const [showMenu, setShowMenu] = useState(false)
  const [menuPos, setMenuPos] = useState({ top: 0, right: 0 })
  const buttonRef = useRef(null)

  const handleToggleMenu = (e) => {
    e.stopPropagation()
    if (!showMenu && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect()
      const right = Math.max(16, window.innerWidth - rect.right)
      const top = rect.bottom + 4
      setMenuPos({ top, right })
      setShowMenu(true)
    } else {
      setShowMenu(false)
    }
  }

  useEffect(() => {
    if (!showMenu) return
    const handleDismiss = () => setShowMenu(false)
    window.addEventListener('scroll', handleDismiss, true)
    window.addEventListener('resize', handleDismiss)
    return () => {
      window.removeEventListener('scroll', handleDismiss, true)
      window.removeEventListener('resize', handleDismiss)
    }
  }, [showMenu])

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 16px',
        cursor: 'pointer',
      }}
      onClick={onPress}
    >
      {/* Emoji icon in a rounded square */}
      <div
        style={{
          width: 36, height: 36,
          borderRadius: 10,
          background: 'var(--accent)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 18,
          flexShrink: 0,
          boxShadow: '0 2px 6px rgba(0,0,0,.1)',
        }}
      >
        {folder.emoji}
      </div>

      {/* Folder name */}
      <span style={{ flex: 1, fontSize: 16, color: 'var(--text-primary)', fontWeight: 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {folder.name.replace(/^\S+\s/, '')}
      </span>

      {/* Note count */}
      <span style={{ fontSize: 14, color: 'var(--text-tertiary)', flexShrink: 0 }}>
        {noteCount}
      </span>

      {/* "..." context menu button with min 44×44px touch target */}
      <button
        ref={buttonRef}
        onClick={handleToggleMenu}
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
          padding: 0,
          flexShrink: 0,
          margin: '0 -8px 0 -4px',
        }}
        aria-label="Folder options"
      >
        <MoreHorizontal size={20} />
      </button>

      <ChevronRight size={15} color="var(--text-tertiary)" style={{ flexShrink: 0 }} />

      {/* Dropdown menu rendered in React Portal to prevent clipping by overflow:hidden containers */}
      {showMenu && createPortal(
        <>
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9998,
              background: 'transparent',
            }}
            onClick={(e) => {
              e.stopPropagation()
              setShowMenu(false)
            }}
            onTouchStart={(e) => {
              e.stopPropagation()
              setShowMenu(false)
            }}
          />
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: menuPos.top,
              right: menuPos.right,
              zIndex: 9999,
              background: 'var(--bg-card)',
              borderRadius: 14,
              boxShadow: '0 8px 24px rgba(0,0,0,0.18), var(--shadow-float)',
              minWidth: 160,
              border: '1px solid var(--divider)',
              overflow: 'hidden',
            }}
          >
            <button
              onClick={(e) => {
                e.stopPropagation()
                setShowMenu(false)
                onEdit()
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
                fontSize: 15,
                fontWeight: 500,
                color: 'var(--text-primary)',
              }}
            >
              <span style={{ fontSize: 16 }}>✏️</span> Rename
            </button>
            {canDelete && (
              <>
                <div className="divider" style={{ margin: 0 }} />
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
                    fontSize: 15,
                    fontWeight: 500,
                    color: '#FF3B30',
                  }}
                >
                  <Trash2 size={16} color="#FF3B30" /> Delete folder
                </button>
              </>
            )}
          </div>
        </>,
        document.body
      )}
    </div>
  )
}

// ── New / Edit folder modal ───────────────────────────────────
function FolderModal({ initial = null, onSave, onClose }) {
  const [name,  setName]  = useState(initial?.rawName  || '')
  const [emoji, setEmoji] = useState(initial?.emoji    || '📓')

  const handleSave = () => {
    if (!name.trim()) return
    onSave(name.trim(), emoji)
    onClose()
  }

  return (
    /* Backdrop */
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 200,
        background: 'rgba(0,0,0,.4)',
        display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        className="card"
        style={{
          width: '100%', maxWidth: 480,
          borderRadius: '24px 24px 0 0',
          padding: '24px 20px 40px',
          display: 'flex', flexDirection: 'column', gap: 16,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 className="title-serif" style={{ fontSize: 18 }}>
            {initial ? 'Rename Folder' : 'New Folder'}
          </h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}>
            <X size={20} />
          </button>
        </div>

        {/* Emoji picker */}
        <div>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>Choose an icon</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {EMOJI_OPTIONS.map(e => (
              <button
                key={e}
                onClick={() => setEmoji(e)}
                style={{
                  width: 40, height: 40, borderRadius: 10,
                  border: emoji === e ? '2.5px solid var(--accent)' : '1.5px solid var(--divider)',
                  background: emoji === e ? 'var(--accent-soft)' : 'var(--bg-card2)',
                  fontSize: 20, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                {e}
              </button>
            ))}
          </div>
        </div>

        {/* Name input */}
        <input
          id="folder-name-input"
          autoFocus
          value={name}
          onChange={e => setName(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSave()}
          placeholder="Folder name…"
          style={{
            width: '100%', padding: '12px 14px',
            borderRadius: 12, border: '1.5px solid var(--divider)',
            background: 'var(--bg-card2)', color: 'var(--text-primary)',
            fontSize: 16, fontFamily: 'var(--font-sans)',
            outline: 'none',
          }}
        />

        {/* Save button */}
        <button
          onClick={handleSave}
          disabled={!name.trim()}
          style={{
            padding: '13px', borderRadius: 14,
            background: name.trim() ? 'var(--accent)' : 'var(--bg-header)',
            border: 'none', cursor: name.trim() ? 'pointer' : 'not-allowed',
            fontSize: 15, fontWeight: 600,
            color: name.trim() ? 'var(--accent-text)' : 'var(--text-tertiary)',
          }}
        >
          Save
        </button>
      </div>
    </div>
  )
}

// ── Delete Folder Dialog ──────────────────────────────────────
function DeleteFolderDialog({ target, onConfirm, onCancel }) {
  const { folder, activeCount, trashedCount, otherFolders } = target
  const folderName = folder.name.replace(/^\S+\s/, '')
  const totalNotes = activeCount + trashedCount

  const [action, setAction] = useState(otherFolders.length > 0 ? 'move' : 'trash')
  const [destId, setDestId] = useState(otherFolders[0]?.id || '')

  const isFormValid = action === 'trash' || (action === 'move' && (destId || otherFolders.length === 0))

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 300,
        background: 'rgba(0,0,0,.5)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        className="card"
        style={{
          padding: 22, maxWidth: 360, width: '100%',
          display: 'flex', flexDirection: 'column', gap: 14,
        }}
      >
        <h3 className="title-serif" style={{ fontSize: 18, margin: 0, color: 'var(--text-primary)' }}>
          Delete folder &ldquo;{folderName}&rdquo;?
        </h3>

        {totalNotes === 0 ? (
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
            This folder is empty. It will be permanently removed.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
              It contains <strong>{activeCount} note{activeCount === 1 ? '' : 's'}</strong>
              {trashedCount > 0 ? ` (${trashedCount} in Recently Deleted)` : ''}. Choose what to do before deleting:
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {/* Option 1: Move notes */}
              <label
                onClick={() => setAction('move')}
                style={{
                  display: 'flex', flexDirection: 'column', gap: 6,
                  padding: '10px 12px', borderRadius: 12,
                  border: action === 'move' ? '1.5px solid var(--accent)' : '1px solid var(--divider)',
                  background: action === 'move' ? 'var(--accent-soft)' : 'var(--bg-card2)',
                  cursor: 'pointer',
                  minHeight: 44,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="radio"
                    name="delete-action"
                    checked={action === 'move'}
                    onChange={() => setAction('move')}
                    style={{ accentColor: 'var(--accent)', cursor: 'pointer' }}
                  />
                  <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                    Move notes to another folder
                  </span>
                </div>

                {action === 'move' && (
                  <div style={{ paddingLeft: 24, paddingTop: 4 }}>
                    {otherFolders.length > 0 ? (
                      <select
                        value={destId}
                        onChange={e => setDestId(e.target.value)}
                        style={{
                          width: '100%', padding: '8px 10px', borderRadius: 8,
                          border: '1px solid var(--divider)', background: 'var(--bg-card)',
                          color: 'var(--text-primary)', fontSize: 13, fontFamily: 'var(--font-sans)',
                          cursor: 'pointer', outline: 'none',
                        }}
                      >
                        {otherFolders.map(f => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        A new default &ldquo;Notes&rdquo; folder will be created.
                      </span>
                    )}
                  </div>
                )}
              </label>

              {/* Option 2: Move to Recently Deleted */}
              <label
                onClick={() => setAction('trash')}
                style={{
                  display: 'flex', flexDirection: 'column', gap: 4,
                  padding: '10px 12px', borderRadius: 12,
                  border: action === 'trash' ? '1.5px solid #FF3B30' : '1px solid var(--divider)',
                  background: action === 'trash' ? '#FF3B3012' : 'var(--bg-card2)',
                  cursor: 'pointer',
                  minHeight: 44,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="radio"
                    name="delete-action"
                    checked={action === 'trash'}
                    onChange={() => setAction('trash')}
                    style={{ accentColor: '#FF3B30', cursor: 'pointer' }}
                  />
                  <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                    Move notes to Recently Deleted
                  </span>
                </div>
                <div style={{ paddingLeft: 24, fontSize: 12, color: 'var(--text-tertiary)' }}>
                  Soft delete (recoverable for 30 days)
                </div>
              </label>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
          <button
            onClick={onCancel}
            style={{
              flex: 1, minHeight: 44, padding: '11px', borderRadius: 12,
              border: '1.5px solid var(--divider)', background: 'var(--bg-card2)',
              cursor: 'pointer', fontSize: 14, color: 'var(--text-secondary)',
            }}
          >
            Cancel
          </button>
          <button
            disabled={!isFormValid}
            onClick={() => onConfirm({
              action: totalNotes === 0 ? 'none' : action,
              destinationFolderId: destId,
            })}
            style={{
              flex: 1, minHeight: 44, padding: '11px', borderRadius: 12,
              border: 'none', background: '#FF3B30',
              cursor: isFormValid ? 'pointer' : 'not-allowed',
              fontSize: 14, fontWeight: 600, color: '#fff',
              opacity: isFormValid ? 1 : 0.5,
            }}
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Main NotesPage ────────────────────────────────────────────
export default function NotesPage() {
  const navigate = useNavigate()
  const [folders,     setFolders]     = useState([])
  const [noteCounts,  setNoteCounts]  = useState({}) // { folderId: count }
  const [searchQuery, setSearchQuery] = useState('')
  const [showNewModal,setShowNewModal]= useState(false)
  const [editFolder,  setEditFolder]  = useState(null) // folder being renamed
  const [deleteTarget,setDeleteTarget]= useState(null) // { folder, activeCount, trashedCount, otherFolders }
  const [toastMessage,setToastMessage]= useState(null)

  // Load folders and note counts from IndexedDB
  const loadData = useCallback(async () => {
    const allFolders = await db.folders.orderBy('sortOrder').toArray()
    setFolders(allFolders)

    // Count notes per folder
    const counts = {}
    for (const f of allFolders) {
      counts[f.id] = await db.notes
        .where('folderId').equals(f.id)
        .filter(n => !n.deleted)
        .count()
    }
    // Also count "all" and "deleted"
    counts['all']     = await db.notes.filter(n => !n.deleted).count()
    const cutoff      = Date.now() - 30 * 24 * 60 * 60 * 1000
    counts['deleted'] = await db.notes.filter(n => n.deleted && n.deletedAt > cutoff).count()
    setNoteCounts(counts)
  }, [])

  useEffect(() => { loadData() }, [loadData])

  // ── Handlers ─────────────────────────────────────────────────

  const handleCreateFolder = async (name, emoji) => {
    await createFolder(name, emoji)
    loadData()
  }

  const handleRenameFolder = async (name, emoji) => {
    if (!editFolder) return
    await renameFolder(editFolder.id, name, emoji)
    setEditFolder(null)
    loadData()
  }

  const handleInitiateDelete = async (folder) => {
    if (folders.length <= 1) return

    const activeCount = await db.notes
      .where('folderId').equals(folder.id)
      .filter(n => !n.deleted)
      .count()

    const trashedCount = await db.notes
      .where('folderId').equals(folder.id)
      .filter(n => n.deleted)
      .count()

    const otherFolders = folders.filter(f => f.id !== folder.id)

    setDeleteTarget({
      folder,
      activeCount,
      trashedCount,
      otherFolders,
    })
  }

  const handleExecuteDelete = async ({ action, destinationFolderId }) => {
    if (!deleteTarget) return
    try {
      const folderName = deleteTarget.folder.name.replace(/^\S+\s/, '')
      const activeCount = deleteTarget.activeCount
      const destFolder = deleteTarget.otherFolders.find(f => f.id === destinationFolderId)
      const destName = destFolder ? destFolder.name.replace(/^\S+\s/, '') : 'Notes'

      await deleteFolderSafely({
        folderId: deleteTarget.folder.id,
        action,
        destinationFolderId,
      })

      setDeleteTarget(null)
      await loadData()

      if (action === 'move') {
        setToastMessage(`Folder deleted. ${activeCount} note${activeCount === 1 ? '' : 's'} moved to ${destName}.`)
      } else if (action === 'trash') {
        setToastMessage(`Folder deleted. ${activeCount} note${activeCount === 1 ? '' : 's'} moved to Recently Deleted.`)
      } else {
        setToastMessage(`Folder "${folderName}" deleted.`)
      }
      setTimeout(() => setToastMessage(null), 3500)
    } catch (err) {
      alert('Failed to delete folder: ' + err.message)
    }
  }

  // Filter folders by search query (searches folder names)
  const filteredFolders = searchQuery
    ? folders.filter(f => f.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : folders

  return (
    <div className="page-content page-enter">

      {/* ── Toast message ───────────────────────────────────── */}
      {toastMessage && (
        <div
          style={{
            position: 'fixed',
            bottom: 84,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            padding: '10px 16px',
            borderRadius: 14,
            boxShadow: 'var(--shadow-float)',
            border: '1px solid var(--divider)',
            fontSize: 13,
            fontWeight: 600,
            zIndex: 400,
            whiteSpace: 'nowrap',
          }}
        >
          {toastMessage}
        </div>
      )}

      {/* ── Header ─────────────────────────────────────────── */}
      <div style={{ padding: '52px 20px 8px', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <h1 className="title-serif" style={{ fontSize: 30 }}>Notes</h1>
        <button
          id="btn-new-folder"
          onClick={() => setShowNewModal(true)}
          style={{
            background: 'none', border: 'none', cursor: 'pointer',
            color: 'var(--accent)', fontSize: 14, fontWeight: 600,
            display: 'flex', alignItems: 'center', gap: 4,
          }}
        >
          <Plus size={18} /> Folder
        </button>
      </div>

      {/* ── Search bar ─────────────────────────────────────── */}
      <div style={{ padding: '0 16px 12px' }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          background: 'var(--bg-header)', borderRadius: 12,
          padding: '9px 14px',
        }}>
          <Search size={15} color="var(--text-tertiary)" />
          <input
            id="notes-search"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search folders…"
            style={{
              flex: 1, background: 'none', border: 'none', outline: 'none',
              fontSize: 14, color: 'var(--text-primary)',
              fontFamily: 'var(--font-sans)',
            }}
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)' }}>
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* ── Smart folders (All Notes + Recently Deleted) ─── */}
      <div className="card" style={{ margin: '0 16px 16px', overflow: 'hidden' }}>
        {/* All Notes */}
        <div
          onClick={() => navigate('/notes/folder/all')}
          style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 16px', cursor: 'pointer' }}
        >
          <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>
            📋
          </div>
          <span style={{ flex: 1, fontSize: 16 }}>All Notes</span>
          <span style={{ fontSize: 14, color: 'var(--text-tertiary)' }}>{noteCounts['all'] || 0}</span>
          <ChevronRight size={15} color="var(--text-tertiary)" />
        </div>
        <div className="divider" style={{ marginLeft: 64 }} />
        {/* Recently Deleted */}
        <div
          onClick={() => navigate('/notes/folder/deleted')}
          style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 16px', cursor: 'pointer' }}
        >
          <div style={{ width: 36, height: 36, borderRadius: 10, background: '#FF3B3022', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>
            🗑️
          </div>
          <span style={{ flex: 1, fontSize: 16 }}>Recently Deleted</span>
          <span style={{ fontSize: 14, color: 'var(--text-tertiary)' }}>{noteCounts['deleted'] || 0}</span>
          <ChevronRight size={15} color="var(--text-tertiary)" />
        </div>
      </div>

      {/* ── User folders ─────────────────────────────────── */}
      {filteredFolders.length > 0 && (
        <>
          <p style={{ padding: '0 20px 6px', fontSize: 13, color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.5px' }}>
            My Folders
          </p>
          <div className="card" style={{ margin: '0 16px', overflow: 'hidden' }}>
            {filteredFolders.map((folder, i) => (
              <React.Fragment key={folder.id}>
                <FolderRow
                  folder={folder}
                  noteCount={noteCounts[folder.id] || 0}
                  canDelete={true}
                  onPress={() => navigate(`/notes/folder/${folder.id}`)}
                  onEdit={() => setEditFolder({ ...folder, rawName: folder.name.replace(/^\S+\s/, '') })}
                  onDelete={() => handleInitiateDelete(folder)}
                />
                {i < filteredFolders.length - 1 && <div className="divider" style={{ marginLeft: 64 }} />}
              </React.Fragment>
            ))}
          </div>
        </>
      )}

      {filteredFolders.length === 0 && !searchQuery && (
        <div style={{ padding: '36px 20px', textAlign: 'center', color: 'var(--text-tertiary)' }}>
          <div style={{ fontSize: 36, marginBottom: 8 }}>📁</div>
          <p style={{ fontSize: 15, fontWeight: 500, color: 'var(--text-secondary)' }}>No folders yet</p>
          <p style={{ fontSize: 13, marginTop: 4 }}>Tap "+ Folder" above to create your first folder</p>
        </div>
      )}

      {filteredFolders.length === 0 && searchQuery && (
        <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-tertiary)' }}>
          No folders match "{searchQuery}"
        </div>
      )}

      {/* Modals */}
      {showNewModal && (
        <FolderModal onSave={handleCreateFolder} onClose={() => setShowNewModal(false)} />
      )}
      {editFolder && (
        <FolderModal
          initial={editFolder}
          onSave={handleRenameFolder}
          onClose={() => setEditFolder(null)}
        />
      )}
      {deleteTarget && (
        <DeleteFolderDialog
          target={deleteTarget}
          onConfirm={handleExecuteDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  )
}
