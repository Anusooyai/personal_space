// src/pages/NoteEditorPage.jsx
// The full note editor — Apple Notes style.
//
// Layout:
//   [← Back]    [Undo] [Redo]   [Done]
//   ─────────────────────────────────
//   [Big italic serif TITLE input]
//   [Date in mono]
//   ─────────────────────────────────
//   [TipTap editor body — scrollable]
//   ─────────────────────────────────
//   [Bottom toolbar: Checklist | Bold | Italic | H1 | • list]
//
// Autosave: 1 second after you stop typing, the note saves automatically.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import Placeholder from '@tiptap/extension-placeholder'

import {
  ChevronLeft,
  Undo2, Redo2,
  CheckSquare, Bold, Italic, Underline as UnderlineIcon,
  Heading1, List, ListOrdered,
  Minus,
  Pin, Trash2, MoreHorizontal,
} from 'lucide-react'

import { db, createNote, saveNote, togglePin, softDeleteNote } from '../db/db'

// ── Format date for the note header ──────────────────────────
function formatNoteDate(ts) {
  if (!ts) return ''
  return new Date(ts).toLocaleDateString('en-IN', {
    weekday: 'long', year: 'numeric',
    month: 'long', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
    hour12: true,
  })
}

// ── Toolbar button ────────────────────────────────────────────
function ToolBtn({ onClick, active, icon: Icon, label, disabled }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      style={{
        flex: 1,
        height: 40,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: active ? 'var(--accent-soft)' : 'transparent',
        border: 'none',
        cursor: disabled ? 'not-allowed' : 'pointer',
        borderRadius: 8,
        color: active ? 'var(--accent-text, var(--accent))' : disabled ? 'var(--text-tertiary)' : 'var(--text-primary)',
        transition: 'background 150ms',
      }}
    >
      <Icon size={18} strokeWidth={active ? 2.4 : 1.8} />
    </button>
  )
}

// ── Autosave indicator (shows "Saving…" / "Saved" / nothing) ─
function SaveIndicator({ status }) {
  if (!status) return null
  return (
    <span
      style={{
        fontSize: 11, color: status === 'saving' ? 'var(--text-tertiary)' : '#34C759',
        fontFamily: 'var(--font-mono)',
        transition: 'opacity 300ms',
      }}
    >
      {status === 'saving' ? 'Saving…' : '✓ Saved'}
    </span>
  )
}

// ── Main NoteEditorPage ───────────────────────────────────────
export default function NoteEditorPage() {
  const { noteId }         = useParams()
  const navigate           = useNavigate()
  const [searchParams]     = useSearchParams()
  const fromFolder         = searchParams.get('from') || 'all'  // where to go back

  const [note,        setNote]        = useState(null)
  const [title,       setTitle]       = useState('')
  const [saveStatus,  setSaveStatus]  = useState(null) // null | 'saving' | 'saved'
  const [actualId,    setActualId]    = useState(noteId === 'new' ? null : noteId)
  const [showMenu,    setShowMenu]    = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const autosaveTimer = useRef(null)
  const titleRef      = useRef('')    // keep latest title without re-renders
  const menuRef       = useRef(null)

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

  const handleTogglePin = async () => {
    const id = actualId || noteId
    if (!id || id === 'new') return
    await togglePin(id)
    const updated = await db.notes.get(id)
    setNote(updated)
    setShowMenu(false)
  }

  const handleDeleteNote = async () => {
    const id = actualId || noteId
    if (!id || id === 'new') return
    await softDeleteNote(id)
    setShowDeleteConfirm(false)
    navigate(fromFolder === 'all' ? '/notes/folder/all' : `/notes/folder/${fromFolder}`, { replace: true })
  }

  // ── TipTap editor setup ───────────────────────────────────
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        // StarterKit already includes History (undo/redo)
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      TaskList,
      TaskItem.configure({
        nested: true,           // allow sub-tasks
        HTMLAttributes: {
          class: 'task-item',
        },
      }),
      Placeholder.configure({
        placeholder: ({ node }) => {
          // Different placeholder per node type
          if (node.type.name === 'heading') return 'Heading…'
          return 'Start writing…'
        },
        emptyEditorClass: 'is-editor-empty',
      }),
    ],
    // Called on every keystroke
    onUpdate: ({ editor }) => {
      triggerAutosave(editor)
    },
    autofocus: false,  // we'll focus the title first
  })

  // ── Load the note from IndexedDB ─────────────────────────
  useEffect(() => {
    async function load() {
      let id = noteId

      // If "new", create the note in DB first, then update the URL
      if (noteId === 'new') {
        const folderId = searchParams.get('folderId') || fromFolder
        id = await createNote(folderId)
        setActualId(id)
        // Replace URL so the back button doesn't create another new note
        navigate(`/notes/editor/${id}?from=${fromFolder}`, { replace: true })
        return   // the new URL change will trigger this effect again
      }

      const loaded = await db.notes.get(id)
      if (!loaded) { navigate('/notes'); return }

      setNote(loaded)
      setActualId(id)
      setTitle(loaded.title || '')
      titleRef.current = loaded.title || ''

      // Restore editor content from saved JSON
      if (editor && loaded.body) {
        try {
          const json = JSON.parse(loaded.body)
          editor.commands.setContent(json, false)
        } catch {
          // If body isn't JSON (old plain text), just set it as text
          editor.commands.setContent(loaded.body || '', false)
        }
      }
    }

    load()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteId, editor])

  // ── Autosave logic ────────────────────────────────────────
  const triggerAutosave = useCallback((ed) => {
    setSaveStatus('saving')
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current)

    autosaveTimer.current = setTimeout(async () => {
      if (!actualId && noteId === 'new') return  // wait for actual ID
      const id = actualId || noteId

      const json = ed ? ed.getJSON() : null
      const text = ed ? ed.getText() : ''

      // First line of text is used as the preview (after title)
      const preview = text.slice(0, 120)

      await saveNote(id, {
        title: titleRef.current,
        body:  json ? JSON.stringify(json) : '',
        preview,
      })
      setSaveStatus('saved')
      // Fade out "Saved" after 2 seconds
      setTimeout(() => setSaveStatus(null), 2000)
    }, 1000) // wait 1 second after last keystroke
  }, [actualId, noteId])

  // Also trigger autosave on title change
  useEffect(() => {
    if (!actualId && noteId !== 'new') return
    if (!note && noteId !== 'new') return   // not loaded yet
    titleRef.current = title
    triggerAutosave(editor)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title])

  // ── Cleanup timer on unmount ──────────────────────────────
  useEffect(() => {
    return () => {
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current)
    }
  }, [])

  // ── Back navigation ───────────────────────────────────────
  const handleBack = () => {
    // Save immediately before leaving
    if (autosaveTimer.current) {
      clearTimeout(autosaveTimer.current)
    }
    if (actualId && editor) {
      const json = editor.getJSON()
      saveNote(actualId, {
        title: titleRef.current,
        body: JSON.stringify(json),
        preview: editor.getText().slice(0, 120),
      })
    }
    navigate(`/notes/folder/${fromFolder}`)
  }

  const isEditorReady = !!editor

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100dvh', background: 'var(--bg-card)', overflow: 'hidden' }}>

      {/* ── Top bar ─────────────────────────────────────── */}
      <div
        style={{
          display: 'flex', alignItems: 'center',
          padding: 'calc(env(safe-area-inset-top) + 8px) 8px 8px',
          borderBottom: '1px solid var(--divider)',
          gap: 4, flexShrink: 0,
          background: 'var(--bg-card)',
        }}
      >
        {/* Back button */}
        <button
          id="btn-back-from-editor"
          onClick={handleBack}
          style={{
            display: 'flex', alignItems: 'center', gap: 2,
            background: 'none', border: 'none', cursor: 'pointer',
            color: 'var(--accent)', fontSize: 16, fontWeight: 500,
            padding: '6px 4px', flexShrink: 0,
          }}
        >
          <ChevronLeft size={20} color="var(--accent)" strokeWidth={2.5} />
          <span style={{ fontSize: 15 }}>Notes</span>
        </button>

        {/* Spacer + save indicator */}
        <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
          <SaveIndicator status={saveStatus} />
        </div>

        {/* Undo / Redo */}
        <button
          onClick={() => editor?.chain().focus().undo().run()}
          disabled={!editor?.can().undo()}
          aria-label="Undo"
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: editor?.can().undo() ? 'var(--accent)' : 'var(--text-tertiary)', padding: 8 }}
        >
          <Undo2 size={20} />
        </button>
        <button
          onClick={() => editor?.chain().focus().redo().run()}
          disabled={!editor?.can().redo()}
          aria-label="Redo"
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: editor?.can().redo() ? 'var(--accent)' : 'var(--text-tertiary)', padding: 8 }}
        >
          <Redo2 size={20} />
        </button>

        {/* Done button */}
        <button
          onClick={handleBack}
          style={{
            background: 'var(--accent-soft)',
            border: 'none', cursor: 'pointer',
            color: 'var(--accent-text, var(--accent))',
            padding: '6px 14px', borderRadius: 20,
            fontSize: 14, fontWeight: 600,
            minHeight: 36,
          }}
        >
          Done
        </button>

        {/* Note options menu */}
        <div style={{ position: 'relative' }} ref={menuRef}>
          <button
            onClick={() => setShowMenu(v => !v)}
            aria-label="Note options"
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--text-secondary)',
              minWidth: 44,
              minHeight: 44,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 10,
            }}
          >
            <MoreHorizontal size={20} />
          </button>

          {showMenu && (
            <div
              style={{
                position: 'absolute',
                right: 0,
                top: 46,
                zIndex: 100,
                background: 'var(--bg-card)',
                borderRadius: 14,
                boxShadow: 'var(--shadow-float)',
                overflow: 'hidden',
                minWidth: 170,
                border: '1px solid var(--divider)',
              }}
            >
              <button
                onClick={handleTogglePin}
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
                {note?.pinned ? 'Unpin Note' : 'Pin Note'}
              </button>
              <div style={{ height: 1, background: 'var(--divider)' }} />
              <button
                onClick={() => {
                  setShowMenu(false)
                  setShowDeleteConfirm(true)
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
            </div>
          )}
        </div>
      </div>

      {/* ── Scrollable editor content ─────────────────── */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
        {/* Title — big italic serif input */}
        <textarea
          id="note-title-input"
          value={title}
          onChange={e => setTitle(e.target.value)}
          onKeyDown={e => {
            // Pressing Enter in the title moves focus to the editor body
            if (e.key === 'Enter') {
              e.preventDefault()
              editor?.commands.focus('start')
            }
          }}
          placeholder="Title"
          rows={1}
          style={{
            width: '100%',
            fontFamily: 'var(--font-serif)',
            fontStyle: 'italic',
            fontSize: 26,
            fontWeight: 600,
            color: 'var(--text-primary)',
            background: 'transparent',
            border: 'none',
            outline: 'none',
            resize: 'none',
            lineHeight: 1.3,
            overflowY: 'hidden',
            marginBottom: 4,
          }}
          onInput={e => {
            // Auto-resize the textarea to fit the content
            e.target.style.height = 'auto'
            e.target.style.height = e.target.scrollHeight + 'px'
          }}
        />

        {/* Date line */}
        <p className="subtitle-mono" style={{ marginBottom: 14, fontSize: 12 }}>
          {formatNoteDate(note?.updatedAt || note?.createdAt)}
        </p>

        {/* Thin divider */}
        <div className="divider" style={{ marginBottom: 16 }} />

        {/* TipTap editor */}
        {isEditorReady && (
          <EditorContent
            editor={editor}
            id="tiptap-editor"
            style={{ minHeight: 300 }}
          />
        )}

        {/* Bottom padding so content isn't hidden behind the toolbar */}
        <div style={{ height: 80 }} />
      </div>

      {/* ── Bottom formatting toolbar ─────────────────── */}
      <div
        style={{
          borderTop: '1px solid var(--divider)',
          background: 'var(--bg-card)',
          paddingBottom: 'env(safe-area-inset-bottom)',
          display: 'flex', alignItems: 'center',
          padding: '4px 8px',
          gap: 2,
          flexShrink: 0,
        }}
      >
        <ToolBtn
          icon={CheckSquare}
          label="Toggle Checklist"
          active={editor?.isActive('taskList')}
          onClick={() => editor?.chain().focus().toggleTaskList().run()}
        />
        <ToolBtn
          icon={Bold}
          label="Bold"
          active={editor?.isActive('bold')}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        />
        <ToolBtn
          icon={Italic}
          label="Italic"
          active={editor?.isActive('italic')}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        />
        <ToolBtn
          icon={UnderlineIcon}
          label="Underline"
          active={editor?.isActive('underline')}
          onClick={() => editor?.chain().focus().toggleUnderline().run()}
        />
        <ToolBtn
          icon={Heading1}
          label="Heading"
          active={editor?.isActive('heading', { level: 1 })}
          onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
        />
        <ToolBtn
          icon={List}
          label="Bullet List"
          active={editor?.isActive('bulletList')}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        />
        <ToolBtn
          icon={ListOrdered}
          label="Ordered List"
          active={editor?.isActive('orderedList')}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        />
        <ToolBtn
          icon={Minus}
          label="Horizontal Rule"
          active={false}
          onClick={() => editor?.chain().focus().setHorizontalRule().run()}
        />
      </div>

      {/* In-app delete confirmation modal */}
      {showDeleteConfirm && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(0,0,0,.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <div className="card" style={{ padding: 24, maxWidth: 320, width: '100%', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <p style={{ fontSize: 15, color: 'var(--text-primary)', lineHeight: 1.5 }}>
              Move this note to Recently Deleted? It will be kept for 30 days.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={() => setShowDeleteConfirm(false)}
                style={{ flex: 1, minHeight: 44, padding: '11px', borderRadius: 12, border: '1.5px solid var(--divider)', background: 'var(--bg-card2)', cursor: 'pointer', fontSize: 14, color: 'var(--text-secondary)' }}
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteNote}
                style={{ flex: 1, minHeight: 44, padding: '11px', borderRadius: 12, border: 'none', background: '#FF3B30', cursor: 'pointer', fontSize: 14, fontWeight: 600, color: '#fff' }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
