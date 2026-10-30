// src/utils/backup.js
// Handles full JSON export and import for all 9 Dexie database tables.
// Supports safe merging (skipping existing IDs) or complete replacement.

import { db } from '../db/db'

const ALL_TABLE_NAMES = [
  'folders',
  'notes',
  'attachments',
  'sheets',
  'transactions',
  'categories',
  'budgets',
  'taskLists',
  'tasks',
]

/**
 * Exports all database tables to a single formatted JSON file.
 * Records the backup timestamp in localStorage for the 14-day reminder.
 */
export async function exportFullBackup() {
  const backupData = {
    app: 'My Personal Space',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {},
  }

  let totalRecords = 0

  for (const tableName of ALL_TABLE_NAMES) {
    if (db[tableName]) {
      const rows = await db[tableName].toArray()
      backupData.data[tableName] = rows
      totalRecords += rows.length
    }
  }

  // Record backup date in localStorage
  localStorage.setItem('lastBackupDate', Date.now().toString())

  const jsonStr = JSON.stringify(backupData, null, 2)
  const blob = new Blob([jsonStr], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `my_personal_space_backup_${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)

  return { success: true, totalRecords }
}

/**
 * Validates and imports a JSON backup file.
 * @param {File|string} fileOrText - JSON file or string content
 * @param {'merge'|'replace'} mode - 'merge' skips duplicates; 'replace' clears first
 * @returns {Promise<{ success: boolean, imported: number, skipped: number }>}
 */
export async function importFullBackup(fileOrText, mode = 'merge') {
  let content = fileOrText
  if (fileOrText instanceof File) {
    content = await fileOrText.text()
  }

  let parsed
  try {
    parsed = JSON.parse(content)
  } catch {
    throw new Error('Invalid JSON file format.')
  }

  if (!parsed || !parsed.data || typeof parsed.data !== 'object') {
    throw new Error('Unrecognized backup format. Missing data sections.')
  }

  let importedCount = 0
  let skippedCount = 0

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
      // If replace mode, clear all tables first
      if (mode === 'replace') {
        for (const tableName of ALL_TABLE_NAMES) {
          if (db[tableName]) {
            await db[tableName].clear()
          }
        }
      }

      for (const tableName of ALL_TABLE_NAMES) {
        const rows = parsed.data[tableName]
        if (Array.isArray(rows) && db[tableName]) {
          for (const row of rows) {
            if (!row || !row.id) continue

            if (mode === 'merge') {
              const existing = await db[tableName].get(row.id)
              if (existing) {
                skippedCount++
                continue
              }
            }

            await db[tableName].add(row)
            importedCount++
          }
        }
      }
    }
  )

  return { success: true, imported: importedCount, skipped: skippedCount }
}

/**
 * Checks if a backup has not been performed in the last 14 days.
 * @returns {boolean}
 */
export function isBackupOverdue() {
  const lastBackupStr = localStorage.getItem('lastBackupDate')
  if (!lastBackupStr) return true
  const lastBackup = parseInt(lastBackupStr, 10)
  if (isNaN(lastBackup)) return true
  const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000
  return Date.now() - lastBackup > fourteenDaysMs
}

/**
 * Gets human-readable last backup date.
 */
export function getLastBackupText() {
  const lastBackupStr = localStorage.getItem('lastBackupDate')
  if (!lastBackupStr) return 'Never'
  const ts = parseInt(lastBackupStr, 10)
  if (isNaN(ts)) return 'Never'
  return new Date(ts).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}
