// src/db/db.js
// Dexie wraps IndexedDB so we can use it like a simple database.
// ALL notes data lives here — nothing in localStorage.

import Dexie from 'dexie'
import { SEED_FOLDERS, SEED_NOTES, SEED_TRANSACTIONS, SEED_TASKS, SEED_TASK_LISTS } from '../data/seedData'

// Create the database and name it
export const db = new Dexie('MyPersonalSpaceDB')

// Define all tables and their indexed columns.
// Only columns listed here can be searched/filtered efficiently.
// '++'  means auto-increment; '&' means unique; no prefix = regular index.
db.version(1).stores({
  // Notes app
  folders:      'id, name, emoji, sortOrder, createdAt',
  notes:        'id, folderId, title, pinned, deleted, deletedAt, createdAt, updatedAt',
  attachments:  'id, noteId, type, createdAt',

  // Money tracker (Stage 5)
  sheets:       'id, name, createdAt',
  transactions: 'id, sheetId, date, category, type',
  categories:   'id, name',
  budgets:      'id, categoryId',

  // Tasks (Stage 6)
  taskLists:    'id, name, emoji, color, createdAt',
  tasks:        'id, listId, done, dueDate, createdAt',
})

// ── Demo data loader (MANUAL ONLY) ───────────────────────────
// This function is ONLY invoked on an explicit user button tap in Settings.
// It NEVER runs automatically on startup, empty tables, or page loads.
// It inserts demo records non-destructively (only if matching ID doesn't already exist).
export async function loadDemoData() {
  const now = Date.now()

  // 1. Folders
  for (const [i, f] of SEED_FOLDERS.entries()) {
    const exists = await db.folders.get(f.id)
    if (!exists) {
      await db.folders.add({ ...f, sortOrder: i, createdAt: f.createdAt || now })
    }
  }

  // 2. Notes
  for (const n of SEED_NOTES) {
    const exists = await db.notes.get(n.id)
    if (!exists) {
      await db.notes.add({
        ...n,
        deleted: false,
        deletedAt: null,
      })
    }
  }

  // 3. Task lists
  for (const l of SEED_TASK_LISTS) {
    const exists = await db.taskLists.get(l.id)
    if (!exists) {
      await db.taskLists.add({ ...l, createdAt: now })
    }
  }

  // 4. Tasks
  for (const t of SEED_TASKS) {
    const exists = await db.tasks.get(t.id)
    if (!exists) {
      await db.tasks.add({ ...t, createdAt: now })
    }
  }

  // 5. Transactions
  for (const tx of SEED_TRANSACTIONS) {
    const exists = await db.transactions.get(tx.id)
    if (!exists) {
      await db.transactions.add({ ...tx, sheetId: 'default', createdAt: now })
    }
  }
}

// ── Clear all application data ────────────────────────────────
// Clears all 9 data tables in a single read-write Dexie transaction.
// Guarantees atomicity: all tables are cleared or none are.
// Leaves localStorage completely untouched (theme, mode, userName are preserved).
export async function clearAllApplicationData() {
  await db.transaction(
    'rw',
    [
      db.folders,
      db.notes,
      db.attachments,
      db.sheets,
      db.transactions,
      db.categories,
      db.budgets,
      db.taskLists,
      db.tasks,
    ],
    async () => {
      await db.folders.clear()
      await db.notes.clear()
      await db.attachments.clear()
      await db.sheets.clear()
      await db.transactions.clear()
      await db.categories.clear()
      await db.budgets.clear()
      await db.taskLists.clear()
      await db.tasks.clear()
    }
  )
}

// ── Note CRUD helpers ─────────────────────────────────────────

/** Get all non-deleted notes in a folder, newest first */
export async function getNotesInFolder(folderId) {
  return db.notes
    .where('folderId').equals(folderId)
    .filter(n => !n.deleted)
    .reverse()
    .sortBy('updatedAt')
}

/** Get ALL non-deleted notes across all folders */
export async function getAllNotes() {
  return db.notes
    .filter(n => !n.deleted)
    .reverse()
    .sortBy('updatedAt')
}

/** Get recently deleted notes (deleted within 30 days) */
export async function getDeletedNotes() {
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000
  return db.notes
    .filter(n => n.deleted && n.deletedAt > cutoff)
    .reverse()
    .sortBy('deletedAt')
}

/** Soft-delete: mark as deleted, keep for 30 days */
export async function softDeleteNote(id) {
  return db.notes.update(id, {
    deleted: true,
    deletedAt: Date.now(),
  })
}

/** Permanently delete a note */
export async function permanentDeleteNote(id) {
  return db.notes.delete(id)
}

/** Restore a deleted note back to its folder */
export async function restoreNote(id) {
  return db.notes.update(id, { deleted: false, deletedAt: null })
}

/** Toggle pin on a note */
export async function togglePin(id) {
  const note = await db.notes.get(id)
  if (!note) return
  return db.notes.update(id, { pinned: !note.pinned })
}

/** Create a new empty note and return its id.
 * If no folderId is provided or a virtual folder is given, assigns to the first folder
 * or automatically creates a default 'Personal' folder on demand.
 */
export async function createNote(folderId) {
  let targetFolderId = folderId
  if (!targetFolderId || targetFolderId === 'all' || targetFolderId === 'deleted') {
    const firstFolder = await db.folders.orderBy('sortOrder').first()
    if (firstFolder) {
      targetFolderId = firstFolder.id
    } else {
      targetFolderId = await createFolder('Personal', '📓')
    }
  }

  const id = 'n_' + Date.now() + '_' + Math.random().toString(36).slice(2)
  const now = Date.now()
  await db.notes.add({
    id,
    folderId: targetFolderId,
    title: '',
    body: '',           // TipTap JSON string
    preview: '',
    pinned: false,
    deleted: false,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
  })
  return id
}

/** Save note content (called by autosave in editor) */
export async function saveNote(id, { title, body, preview }) {
  return db.notes.update(id, {
    title,
    body,
    preview,
    updatedAt: Date.now(),
  })
}

// ── Folder CRUD helpers ───────────────────────────────────────

/** Create a new folder */
export async function createFolder(name, emoji) {
  const id = 'f_' + Date.now()
  const count = await db.folders.count()
  await db.folders.add({
    id,
    name: `${emoji} ${name}`,
    emoji,
    sortOrder: count,
    createdAt: Date.now(),
  })
  return id
}

/** Rename a folder */
export async function renameFolder(id, name, emoji) {
  return db.folders.update(id, { name: `${emoji} ${name}`, emoji })
}

/**
 * Safely delete a folder in a single atomic Dexie read-write transaction.
 * Never hard-deletes user notes.
 * @param {Object} options
 * @param {string} options.folderId - ID of folder to delete
 * @param {'none'|'move'|'trash'} options.action - Action for active notes in this folder
 * @param {string} [options.destinationFolderId] - Destination folder ID for moved notes or trashed note reassignments
 */
export async function deleteFolderSafely({ folderId, action = 'none', destinationFolderId = null }) {
  await db.transaction('rw', [db.folders, db.notes], async () => {
    const now = Date.now()

    // Determine a fallback destination folder if needed
    let targetDestId = destinationFolderId
    if (!targetDestId && (action === 'move' || action === 'trash')) {
      const otherFolder = await db.folders.where('id').notEqual(folderId).first()
      if (otherFolder) {
        targetDestId = otherFolder.id
      } else if (action === 'move') {
        // Create a default 'Notes' folder if moving notes with no other folder
        targetDestId = 'f_' + Date.now()
        await db.folders.add({
          id: targetDestId,
          name: '📓 Notes',
          emoji: '📓',
          sortOrder: 0,
          createdAt: now,
        })
      }
    }

    // 1. Handle active notes
    if (action === 'move') {
      if (!targetDestId) {
        throw new Error('A destination folder is required to move notes.')
      }
      await db.notes
        .where('folderId').equals(folderId)
        .filter(n => !n.deleted)
        .modify({ folderId: targetDestId })
    } else if (action === 'trash') {
      await db.notes
        .where('folderId').equals(folderId)
        .filter(n => !n.deleted)
        .modify({
          deleted: true,
          deletedAt: now,
          ...(targetDestId ? { folderId: targetDestId } : {}),
        })
    }

    // 2. Reassign any notes already in Recently Deleted that point to this folder
    // This guarantees that "Restore Note" works and no orphaned references exist.
    if (targetDestId) {
      await db.notes
        .where('folderId').equals(folderId)
        .filter(n => n.deleted)
        .modify({ folderId: targetDestId })
    }

    // 3. Remove the folder record
    await db.folders.delete(folderId)
  })
}

// Backward-compatible alias for existing imports
export const deleteFolder = deleteFolderSafely

// ── Auto-purge notes older than 30 days from Recently Deleted ─
export async function purgeOldDeletedNotes() {
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000
  await db.notes
    .filter(n => n.deleted && n.deletedAt < cutoff)
    .delete()
}
