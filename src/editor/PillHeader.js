// src/editor/PillHeader.js
// A custom TipTap block node that renders as an Apple Notes-style
// rounded pill section header — e.g.  ── 🌸 goals ──
//
// Usage in editor:  editor.chain().focus().insertPillHeader('goals').run()

import { Node, mergeAttributes } from '@tiptap/core'

export const PillHeader = Node.create({
  name: 'pillHeader',

  // Block node (like a paragraph or heading)
  group: 'block',

  // Can hold typed text and inline marks (bold, italic, colour…)
  content: 'inline*',

  // "defining: true" means pressing Enter at the end exits this
  // node and creates a new paragraph instead of another pill header
  defining: true,

  // Don't allow nesting pill headers
  isolating: false,

  // ── HTML serialisation ────────────────────────────────────
  parseHTML() {
    return [{ tag: 'div[data-type="pill-header"]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'pill-header',
        class: 'pill-header-node',
      }),
      0,   // 0 = render inline content here
    ]
  },

  // ── Commands ──────────────────────────────────────────────
  addCommands() {
    return {
      /**
       * Insert a pill header at the current cursor position.
       * @example editor.chain().focus().insertPillHeader('goals').run()
       */
      insertPillHeader:
        (text = 'Section') =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            content: text
              ? [{ type: 'text', text }]
              : [],
          })
        },
    }
  },
})
